"""Render engines of the bill PDF (CR-023 P3). Runs inside the isolated render subprocess (see bill_pdf.py).

Primary engine: WeasyPrint with a *closed* URL fetcher. Fallback engine: fpdf2 with HarfBuzz shaping (plain layout).
`python -m smplwise.services.bill_pdf_engine` reads one JSON job on stdin and writes the PDF on stdout; nothing else
is read or written, and the process has no network use at all: the fetcher below is the only thing WeasyPrint can
ask for resources, and it knows exactly five names (four bundled font files and the re-encoded logo).
"""
from __future__ import annotations

import base64
import io
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Callable

from ..count_form import counted
from .bill_pdf_html import (ASSET_SCHEME, BRAND_FILE, BRAND_URL, FONT_FILES, LOGO_URL, STATE_MARKS, build_html, chart_series, dmy, kwh, moment,
                            money, price, ratio_text, reading, shekel)
from .bill_pdf_model import BillSnapshot
from .bill_pdf_words import EN, HE, TRANSLATION_MARK, translation, words
from .pdf_shaping import ENGLISH, HEBREW
from ..sysnote import note

ASSET_DIR = Path(__file__).resolve().parent.parent / "assets" / "bill"
FONT_DIR = ASSET_DIR / "fonts"

MAX_PAGES = 40
MAX_PDF_BYTES = 10 * 1024 * 1024


class RenderRefused(Exception):
    """A hard limit was hit (pages, size); the fallback engine must not be tried for these."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


# ---------------------------------------------------------------------------------------------------- WeasyPrint
class LockedFetcher:
    """Resolves only the bundled fonts, the bundled SmplWise logo and the sanitised logo. Everything else (http, https, file, data, ftp,
    relative paths, redirects) is refused and recorded in `blocked`. It deliberately does not derive from WeasyPrint's
    URLFetcher, so no urllib opener, proxy handler or socket code exists in this object at all."""

    _fail_on_errors = False  # read by weasyprint.urls.fetch: a refused URL is a warning-level miss, not a crash

    def __init__(self, logo_png: bytes | None):
        self.logo_png = logo_png
        self.blocked: list[str] = []

    def fetch(self, url: str, headers: Any = None):  # signature of weasyprint.urls.URLFetcher.fetch
        from weasyprint.urls import URLFetcherResponse

        if url.startswith(ASSET_SCHEME):
            name = url[len(ASSET_SCHEME):]
            if name in FONT_FILES:  # exact allow-list, no path syntax can pass
                return URLFetcherResponse(url, (FONT_DIR / name).read_bytes(), {"Content-Type": "font/ttf"})
        elif url == BRAND_URL:  # one exact URL, one bundled file (NOTICEPUSH-295)
            return URLFetcherResponse(url, (ASSET_DIR / "brand" / BRAND_FILE).read_bytes(), {"Content-Type": "image/png"})
        elif url == LOGO_URL and self.logo_png:
            return URLFetcherResponse(url, self.logo_png, {"Content-Type": "image/png"})
        self.blocked.append(url[:200])
        raise ValueError("blocked by the bill renderer")

    def __call__(self, url: str, headers: Any = None):
        return self.fetch(url, headers)


def render_weasyprint(s: BillSnapshot, logo_png: bytes | None, max_pages: int = MAX_PAGES) -> bytes:
    import logging

    from weasyprint import HTML

    logging.getLogger("weasyprint").setLevel(logging.ERROR)  # the log would repeat user strings; keep it quiet
    fetcher = LockedFetcher(logo_png)
    logo_size = None
    if logo_png:
        from PIL import Image

        with Image.open(io.BytesIO(logo_png)) as img:  # the re-encoded PNG made by sanitize_logo
            logo_size = img.size
    doc = HTML(string=build_html(s, bool(logo_png), logo_size), base_url=None, url_fetcher=fetcher).render()
    if len(doc.pages) > max_pages:
        raise RenderRefused("pdf_page_limit")
    pdf = doc.write_pdf()
    if len(pdf) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return pdf


# ---------------------------------------------------------------------------------------------------- fpdf2
# On the English page: a label, and what somebody typed in Hebrew (an address with a house number, a note) up to the end of the text.
TYPED = re.compile(r"((?:[^\u0590-\u05ff]*[A-Za-z][^\u0590-\u05ff]*: )?)([^A-Za-z]*[\u0590-\u05ff][^A-Za-z]*)")


def render_fpdf2(s: BillSnapshot, logo_png: bytes | None, max_pages: int = MAX_PAGES) -> bytes:
    """Fallback layout: the same sections and numbers as the main layout, drawn by hand (no watermark rotation
    tricks, a simple bar chart, tables that break across pages with a repeated header). Used only when WeasyPrint
    or Pango cannot be loaded on the target. The English translation (`s.lang`) is the same drawing from left to right."""

    from fpdf import FPDF

    english = s.lang == EN
    w = words(s.lang)
    shaping, start, end = (ENGLISH, "L", "R") if english else (HEBREW, "R", "L")

    he_regular, la_regular = str(FONT_DIR / "Heebo-he-400.ttf"), str(FONT_DIR / "Heebo-la-400.ttf")
    mark = w(STATE_MARKS[s.mark]) if s.mark in STATE_MARKS else None

    class Doc(FPDF):
        def footer(self) -> None:  # noqa: D401
            self.set_y(-14)
            self.text_mode = "FILL"
            self.set_font("HeeboLa", size=8)
            self.set_text_shaping(False)
            self.cell(0, 6, (f"{TRANSLATION_MARK} · " if english else "") + f"{self.page_no()} / {{nb}}", align="C")
            self.set_x(self.l_margin)
            self.set_text_shaping(**shaping)
            self.set_font("HeeboHe", size=8)
            self.cell(0, 6, w("הופק ב-SmplWise Arx"), align=start)

        def header(self) -> None:  # noqa: D401
            if mark:
                with self.local_context(fill_opacity=0.10):
                    self.set_font("HeeboHe", "", 110)
                    self.set_text_color(39, 103, 237 if s.mark != "void" else 200)
                    self.set_text_shaping(**shaping)
                    with self.rotation(24, x=105, y=150):
                        self.text(40, 150, mark)
                self.set_text_color(29, 36, 51)

    pdf = Doc(format="A4")
    pdf.set_creator("SmplWise Arx")
    pdf.set_title(f"{s.title} {s.number or w('טיוטה')}" + (f" - {TRANSLATION_MARK}" if english else ""))
    pdf.add_font("HeeboHe", fname=he_regular)
    pdf.add_font("HeeboLa", fname=la_regular)
    # 2.0.2: Cyrillic and Arabic names fall through to the Noto subsets (glyph-level fallback; each run is
    # shaped as its own script, so the Arabic letters are joined - services/pdf_shaping.py)
    pdf.add_font("NotoCy", fname=str(FONT_DIR / "NotoSans-cy-400.ttf"))
    pdf.add_font("NotoAr", fname=str(FONT_DIR / "NotoSansArabic-ar-400.ttf"))
    pdf.set_fallback_fonts(["HeeboLa", "NotoCy", "NotoAr"])
    pdf.alias_nb_pages("{nb}")
    pdf.set_margins(14, 14, 14)
    pdf.set_auto_page_break(True, margin=20)
    pdf.add_page()
    pdf.set_text_color(29, 36, 51)
    page_w = 210 - 28
    right = 210 - 14

    def setf(size: float, bold: bool = False) -> None:
        """Regular Heebo; bold is faked with a thin outline (fpdf2's shaping cache mixes two files of one family)."""
        pdf.set_font("HeeboHe", "", size)
        pdf.text_mode = "FILL_STROKE" if bold else "FILL"
        pdf.set_line_width(size * 0.012 if bold else 0.2)
        pdf.set_draw_color(29, 36, 51)

    def write(text: str, size: float = 10, bold: bool = False) -> None:
        setf(size, bold)
        pdf.set_text_shaping(**shaping)
        pdf.set_x(pdf.l_margin)
        room, typed = page_w, TYPED.fullmatch(text) if english else None
        if typed:  # a line from left to right would put the numbers and the commas of a Hebrew text in the wrong places
            label, text = typed.groups()
            if label:
                wide = pdf.get_string_width(label) + 2 * pdf.c_margin
                pdf.multi_cell(wide, 5.2, label, align=start, new_x="RIGHT", new_y="TOP")
                pdf.set_x(pdf.l_margin + wide - 2 * pdf.c_margin)
                room -= wide - 2 * pdf.c_margin
            pdf.set_text_shaping(**HEBREW)
        pdf.multi_cell(room, 5.2, text, align=start, new_x="LMARGIN", new_y="NEXT")

    def line() -> None:
        y = pdf.get_y() + 1
        pdf.line(14, y, right, y)
        pdf.ln(3)

    def table(headers: list[str], rows: list[list[str]], widths: list[float], numeric_from: int = 1) -> None:
        def draw(cells: list[str], bold: bool, shade: bool) -> None:
            lines = 1
            for i, text in enumerate(cells):
                setf(8.5, bold)
                pdf.set_text_shaping(**shaping) if i < numeric_from or bold else pdf.set_text_shaping(False)
                lines = max(lines, len(pdf.multi_cell(widths[i], 4.6, text, dry_run=True, output="LINES")))
            h = lines * 4.6 + 1.6
            if pdf.get_y() + h > pdf.page_break_trigger:
                pdf.add_page()
                if not bold:
                    draw(headers, True, True)
            y = pdf.get_y()
            x = 14 if english else right
            for i, text in enumerate(cells):
                x -= 0 if english else widths[i]
                pdf.set_xy(x, y + 0.8)
                numeric = i >= numeric_from and not bold and not any("\u0590" <= ch <= "\u05ff" for ch in text)
                setf(8.5, bold)
                typed = english and TYPED.fullmatch(text)
                pdf.set_text_shaping(False) if numeric else pdf.set_text_shaping(**(HEBREW if typed and not typed[1] else shaping))
                pdf.multi_cell(widths[i], 4.6, text, align=end if numeric or (english and i >= numeric_from) else start, new_x="RIGHT", new_y="TOP")
                x += widths[i] if english else 0
            pdf.set_xy(14, y + h)
            pdf.text_mode = "FILL"
            pdf.set_line_width(0.2)
            pdf.set_draw_color(223, 227, 234)
            pdf.line(14, y + h, right, y + h)

        draw(headers, True, True)
        for r in rows:
            draw(r, False, False)
        pdf.ln(2)

    biz, cust = s.business, s.customer
    write(s.title, 16, True)
    write(s.subtitle, 9)
    write(f"{w('מספר:')} {s.number or w('טיוטה')}" + ("  " + w("(מחליף את {})").format(s.replaces_number) if s.replaces_number else ""))
    if s.issue_date:
        write(f"{w('תאריך הפקה:')} {dmy(s.issue_date)}")
    if english:  # what this file is, before anything it says
        for text, bold in zip(translation(s.number), (True, False)):
            write(text, 10, bold)
    write(biz.name, 11, True)
    for t in (w("ח.פ. {}").format(biz.reg_no) if biz.reg_no else "", biz.address, " · ".join(x for x in (biz.phone, biz.email) if x)):
        if t:
            write(t, 9)
    line()
    write(w("לכבוד") + ": " + cust.name, 10, True)
    for t in (cust.address, w("מספר לקוח: {}").format(cust.number) if cust.number else "",
              w("קבוצת מונים: {}").format(cust.account_name) if cust.account_name else ""):
        if t:
            write(t)
    begins, ends = (w("{} בשעה {}").format(dmy(d), t) if t else dmy(d) for d, t in ((s.period_start, s.start_time), (s.period_end, s.end_time)))
    write(f"{w('תקופת החשבון')}: {begins} - {ends} ({counted(s.days, w('ימים'))})", 10, True)
    if s.tariff_name:
        write(w("תעריף: {}").format(s.tariff_name))
    if s.due_date and s.due:
        write(w("לתשלום עד: {}").format(dmy(s.due_date)))
    sum_name = w("סה״כ לתשלום" if s.asks else "סה״כ החשבון")
    write(f"{sum_name}: {shekel(money(s.total), s.lang)}", 15, True)
    if s.before:
        b = s.before
        if b.settles:
            write(b.settles, 11, True)
        write(f"{w(b.label)} {shekel(money(b.total), s.lang)}", 10)
        write(w("מספר {}").format(b.number) + (f", {dmy(b.on)}" if b.on else ""), 9)
        write(f"{w(b.result)} {shekel(money(abs(b.difference)), s.lang)}" if b.result else w("אין הפרש"), 11, True)
    if s.credit:
        for no, amount in s.credit.items:
            write(f'{w("זכות מתשלום עודף בחשבון {}").format(no)} {shekel(money(-amount), s.lang)}', 10)
        write(f'{w("לתשלום")} {shekel(money(s.credit.to_pay), s.lang)}', 11, True)
    if s.pay:
        write(w("איך משלמים"), 10, True)
        for row in s.pay.lines:
            write("   ".join(f"{w(name)}: {value}" for name, value in row), 9)
        if s.pay.text:
            write(s.pay.text, 9)
    pdf.ln(2)
    flagged = [m for m in s.meters if m.last_report is not None]
    table([w("מונה"), w("קריאה בתחילת התקופה"), w("קריאה בסוף התקופה"), w("צריכה ({})").format(s.unit), w("חלק"), w("לחיוב ({})").format(s.unit)],
          [[m.name + (" *" if m.last_report is not None else ""), reading(m.start_reading, s.lang), reading(m.end_reading, s.lang),
            s.qty(m.consumption_kwh), m.share_text.replace("\u2212", "-"),
            s.qty(m.billed_kwh)] for m in s.meters], [48, 30, 30, 28, 16, 30])
    for m in s.meters:  # METERS-RATIO-2790: the number written on a meter with a transformer ratio
        sides = [f"{reading(f[0])} {w(where)}" for f, where in ((m.start_face, "בתחילת התקופה"), (m.end_face, "בסופה")) if f is not None]
        if sides:
            write(f"{m.name}: {ratio_text(m.start_face, m.end_face, s.lang)}. {w('על המונה: {}').format(', '.join(sides))}", 9)
    if s.formula_text:
        write(w("נוסחת החישוב: {}").format(s.formula_text), 9)
    pieces = {(c.period_start, c.period_end) for c in s.charges}
    rows = [[c.said(s.lang) + (f" {dmy(c.period_start)} - {dmy(c.period_end)}" if (len(pieces) > 1 or (len(s.charges) > 1 and not c.band and not c.name))
                        and c.period_start and c.period_end else ""), f"{s.qty(c.kwh)} {s.unit}", shekel(price(c.price_per_kwh), s.lang),
             money(c.amount)] for c in s.charges]
    rows.append([w("סה״כ לפני מע״מ"), "", "", money(s.subtotal)])
    rates: dict[Any, Any] = {}
    for c in s.charges:
        rates[c.vat_rate_pct] = rates.get(c.vat_rate_pct, 0) + c.vat_amount
    for rate, amount in rates.items():
        rows.append([w("מע״מ {}%").format(f"{rate.normalize():f}"), "", "", money(amount)])
    rows.append([sum_name, "", "", shekel(money(s.total), s.lang)])
    table([w("פירוט"), w("כמות"), w("מחיר ליחידה"), w("סכום (₪)")], rows, [80, 38, 32, 32])

    prev, ly = chart_series(s)
    if prev or ly:
        if pdf.get_y() > 200:
            pdf.add_page()
        write(w("צריכה בתקופות קודמות ({})").format(s.unit), 10, True)
        pts = [(p.period_end, p.kwh, "p") for p in prev] + [(s.period_end, s.total_kwh, "c")]
        if ly is not None:
            pts.append((ly.period_end, ly.kwh, "y"))
        vmax = max(v for _, v, _ in pts) or 1
        slot = page_w / len(pts)
        base = pdf.get_y() + 38
        pdf.set_draw_color(17, 17, 17)
        for i, (d, v, kind) in enumerate(pts):
            h = float(v / vmax) * 30
            x = 14 + slot * i + slot * 0.18
            bar = slot * 0.64
            pdf.set_fill_color(*((39, 103, 237) if kind == "c" else (255, 255, 255) if kind == "y" else (217, 222, 232)))
            pdf.rect(x, base - h, bar, h, style="DF")
            pdf.set_font("HeeboLa", size=7)
            pdf.set_text_shaping(False)
            pdf.set_xy(x - slot * 0.18, base - h - 4)
            pdf.cell(slot, 4, f"{v:,.0f}", align="C")
            pdf.set_xy(x - slot * 0.18, base + 0.5)
            pdf.cell(slot, 4, f"{d.month:02d}.{d.year % 100:02d}", align="C")
        pdf.set_xy(14, base + 6)
        pdf.ln(1)
        if ly is not None:
            write(w("העמודה הלבנה: אותה תקופה אשתקד"), 8)
    notes = []
    if s.price_note:
        notes.append(s.price_note)
    # I18N-SYSNOTES-2631: catalogue notes (smplwise/sysnote_text.py `bill.pdf_*`); the bill is a Hebrew document and prints their Hebrew
    notes.append(note("bill.pdf_readings_removed" if s.removed else "bill.pdf_readings").render(s.lang))
    if s.previous_kwh is not None:
        notes.append(note("bill.pdf_previous", kwh=kwh(s.previous_kwh)).render(s.lang))
    write(" ".join(notes), 9)
    for m in flagged:
        if m.report_note:
            extra = "" if dmy(m.last_report.date()) in m.report_note else w(" תאריך הדיווח האחרון: {}.").format(moment(m.last_report))
            write(f"* {m.report_note}{extra}", 9)
        else:
            write(w("* המונה {} לא דיווח בעת הפקת החשבון. תאריך הדיווח האחרון: {}. החשבון כולל רק מה שנמדד.").format(m.name, moment(m.last_report)), 9)
    if s.replaces_number:
        write(w("חשבון מתוקן: חשבון זה מחליף את חשבון מספר {}.").format(s.replaces_number), 9)
    if s.mark == "void":
        write(w("חשבון זה בוטל ואינו בתוקף."), 9, True)
    for text in s.notes:
        write(text, 9)
    if s.footer_note:
        write(w("הערות:") + " " + s.footer_note, 9)
    if s.tou_daily:  # EL5: the daily time-of-use table
        pdf.ln(2)
        write(w("פירוט יומי לפי שעות (קוט״ש)"), 10, True)
        n = len(s.tou_bands)
        band_w = min(30.0, (page_w - 40 - 26) / max(n, 1))
        table([w("תאריך"), *s.tou_bands, w("סה״כ")],
              [[dmy(d.day) + (f" {d.marker}" if d.marker else ""), *[kwh(v) if v is not None else "" for v in d.kwh], kwh(d.total)] for d in s.tou_daily],
              [page_w - band_w * n - 26, *([band_w] * n), 26])
        write(w("הפירוט היומי הוא לעיון; כל ערך מעוגל בנפרד, והחשבון מחושב מסיכום כל פס בתקופה."), 8)
    if pdf.page > max_pages:
        raise RenderRefused("pdf_page_limit")
    out = pdf.output()
    data = bytes(out) if not isinstance(out, bytes) else out
    if len(data) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return data


# ---------------------------------------------------------------------------------------------------- worker entry
def apply_limits(memory_bytes: int, cpu_seconds: int, fsize_bytes: int) -> None:
    """Resource limits of the render process, set by the process itself at start-up (a preexec_fn in the parent would
    not be thread-safe inside the web server). POSIX only; on other systems the parent's timeout still applies."""
    try:
        import resource
    except ImportError:  # pragma: no cover
        return
    for which, value in ((resource.RLIMIT_AS, memory_bytes), (resource.RLIMIT_CPU, cpu_seconds),
                         (resource.RLIMIT_FSIZE, fsize_bytes)):
        _soft, hard = resource.getrlimit(which)
        resource.setrlimit(which, (value if hard == resource.RLIM_INFINITY else min(value, hard), hard))


def deny_network() -> None:
    """Defence in depth for the render process: any attempt to resolve a name or open a socket raises. The URL fetcher
    already refuses every URL; this makes a library-level surprise fail loudly instead of reaching a network."""
    import socket

    def refuse(*_a: Any, **_k: Any):
        raise PermissionError("network access is disabled in the bill renderer")

    socket.socket.connect = refuse  # type: ignore[method-assign]
    socket.socket.connect_ex = refuse  # type: ignore[method-assign]
    socket.getaddrinfo = refuse  # type: ignore[assignment]
    socket.gethostbyname = refuse  # type: ignore[assignment]
    socket.create_connection = refuse  # type: ignore[assignment]


# ---------------------------------------------------------------- shared by the report children (CR-PDF-CHILD, review 04:F11)
# services/building_report_engine.py and services/temperature_pdf_engine.py were copies of each other from here down: the
# WeasyPrint step over a ready HTML page, the engine choice with its fallback, and the child's entry. Each keeps its own
# `render_fpdf2` (the plain fallback differs per report) and hands it in.

def render_html_weasyprint(page_html: str, max_pages: int = MAX_PAGES) -> bytes:
    """A ready HTML page (built in the parent) to PDF: no base URL, the locked fetcher, the page and size caps."""
    import logging

    from weasyprint import HTML

    logging.getLogger("weasyprint").setLevel(logging.ERROR)
    doc = HTML(string=page_html, base_url=None, url_fetcher=LockedFetcher(None)).render()
    if len(doc.pages) > max_pages:
        raise RenderRefused("pdf_page_limit")
    pdf = doc.write_pdf()
    if len(pdf) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return pdf


def run_report_job(job: dict[str, Any], weasyprint: Callable[[str, int], bytes], fpdf2: Callable[[dict[str, Any], int], bytes]) -> tuple[bytes, str]:
    """A report job `{html, model, engine, max_pages}`: WeasyPrint over `html` first (`auto` / `weasyprint`), the report's own fpdf2
    fallback over `model` when WeasyPrint cannot run (`auto`) or when `fpdf2` was asked. A refusal (page / size cap) is never retried
    on the other engine."""
    engine = job.get("engine") or "auto"
    max_pages = int(job.get("max_pages") or MAX_PAGES)
    if engine in ("auto", "weasyprint"):
        try:
            return weasyprint(job["html"], max_pages), "weasyprint"
        except RenderRefused:
            raise
        except Exception as exc:
            if engine == "weasyprint":
                raise
            print(f"weasyprint failed ({type(exc).__name__}); using fpdf2", file=sys.stderr)
    return fpdf2(job["model"], max_pages), "fpdf2"


def child_main(run: Callable[[dict[str, Any]], tuple[bytes, str]], selfcheck: Callable[[str], int] | None = None) -> int:
    """The entry of a render child: the network lock, ONE JSON job on stdin, the resource limits it names, the PDF on stdout and
    `engine=<name>` on stderr. Exit 3 with the refusal code on stderr for a page / size cap. `selfcheck` (the bill child only)
    answers a `{"selfcheck": true}` job."""
    deny_network()
    job = json.loads(sys.stdin.buffer.read())
    if selfcheck is not None and job.get("selfcheck"):
        return selfcheck(str(job.get("engine") or "auto"))
    if job.get("memory_bytes"):
        apply_limits(int(job["memory_bytes"]), int(job.get("cpu_seconds") or 30), int(job.get("fsize_bytes") or 12_000_000))
    try:
        pdf, engine = run(job)
    except RenderRefused as exc:
        print(exc.code, file=sys.stderr)
        return 3
    sys.stderr.write(f"engine={engine}\n")
    sys.stdout.buffer.write(pdf)
    sys.stdout.buffer.flush()
    return 0


def run_job(job: dict[str, Any]) -> tuple[bytes, str]:
    logo = base64.b64decode(job["logo"]) if job.get("logo") else None
    s = BillSnapshot.from_billing_snapshot(job["snapshot"], logo=logo, watermark=job.get("watermark"), lang=job.get("lang") or HE)
    max_pages = int(job.get("max_pages") or MAX_PAGES)
    engine = job.get("engine") or "auto"
    if engine in ("auto", "weasyprint"):
        try:
            return render_weasyprint(s, logo, max_pages), "weasyprint"
        except RenderRefused:
            raise
        except Exception as exc:
            if engine == "weasyprint":
                raise
            print(f"weasyprint failed ({type(exc).__name__}); using fpdf2", file=sys.stderr)
    return render_fpdf2(s, logo, max_pages), "fpdf2"


def self_check(engine: str) -> int:
    """Start-up self-check job: which engine can render here. Prints `engine=<name>` (and `reason=` for a fallback)."""
    reason = ""
    if engine in ("auto", "weasyprint"):
        try:
            import logging

            from weasyprint import HTML

            from .bill_pdf_html import _css

            logging.getLogger("weasyprint").setLevel(logging.ERROR)
            # the same bundled fonts and page CSS as a real bill (EL8: the add-on image has no system font at all, so a
            # page without the bundled @font-face rules crashes Pango there while every real bill renders fine)
            page = (f"<html><head><style>{_css('#1565c0')}</style></head><body><h1>\u05d1\u05d3\u05d9\u05e7\u05d4</h1>"
                    "<p>\u05d1\u05d3\u05d9\u05e7\u05d4 <span class=\"n\">2026-09-0001 497.35 \u20aa</span> SmplWise Arx</p></body></html>")
            HTML(string=page, base_url=None, url_fetcher=LockedFetcher(None)).render().write_pdf()
            sys.stdout.write("engine=weasyprint\n")
            return 0
        except Exception as exc:  # noqa: BLE001 - any failure of the stack means the fallback is in force
            reason = f"weasyprint unavailable: {type(exc).__name__}: {str(exc)[:100]}"
            if engine == "weasyprint":
                sys.stdout.write(f"reason={reason}\n")
                return 4
    try:
        from fpdf import FPDF

        pdf = FPDF(format="A4")
        pdf.add_font("HeeboHe", fname=str(FONT_DIR / "Heebo-he-400.ttf"))
        pdf.add_page()
        pdf.set_font("HeeboHe", size=10)
        pdf.cell(0, 6, "123")
        pdf.output()
        sys.stdout.write("engine=fpdf2\n" + (f"reason={reason}\n" if reason else ""))
        return 0
    except Exception as exc:  # noqa: BLE001
        sys.stdout.write(f"reason={reason + '; ' if reason else ''}fpdf2 unavailable: {type(exc).__name__}\n")
        return 4


def main() -> int:
    return child_main(run_job, self_check)  # the two names are read here, at each start


if __name__ == "__main__":
    os.environ.setdefault("HOME", "/tmp")
    raise SystemExit(main())
