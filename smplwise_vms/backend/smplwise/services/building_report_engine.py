"""CR-INSIGHT215 part 1: the render child of the monthly building report PDF - exactly like the temperature report child
(services/temperature_pdf_engine.py, whose fetcher, limits and network lock come from services/bill_pdf_engine.py): one JSON job on stdin, the
PDF on stdout, no network.

Primary engine: WeasyPrint over the report HTML (services/building_report.html_of, built in the parent; bundled fonts only).
Fallback engine: fpdf2 - the same numbers as plain text lines (services/building_report.plain_lines), used when WeasyPrint / Pango cannot load."""
from __future__ import annotations

import os
import re
from typing import Any

from .bill_pdf_engine import FONT_DIR, MAX_PAGES, MAX_PDF_BYTES, RenderRefused, child_main, render_html_weasyprint, run_report_job


render_weasyprint = render_html_weasyprint  # CR-PDF-CHILD: the shared WeasyPrint step, under the name this module always had


def render_fpdf2(model: dict[str, Any], max_pages: int = MAX_PAGES) -> bytes:
    """MONTHLY-REPORT-EMAIL-2650: headings in bold, a running line (building · title · month) from page 2 and "page X of Y" on every page.
    The total is known only after a first pass (fpdf2's {nb} alias does not survive the RTL shaping), so the lines are laid out twice;
    the first pass only counts the pages (no output: the font subsetting is a quarter of a pass)."""
    pages = _fpdf2_pass(model, max_pages, None)[1]
    data = _fpdf2_pass(model, max_pages, pages)[0]
    if len(data) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return data


_HEB_END = re.compile(r"([\u0590-\u05ff])(?=[^\u0590-\u05ff\s]|\s+[^\u0590-\u05ff\s]|\s*$)")


def _ltr_marks(text: str) -> str:
    """MONTHLY-REPORT-EMAIL-2650: on a left-to-right page a Hebrew name followed by ": 21 / 19" pulls the colon and the numbers into its
    right-to-left run (the bidirectional algorithm), printing ":אחזקה21 / 19". A left-to-right mark after each Hebrew run ends it."""
    return _HEB_END.sub("\\1\u200e", text)


# a number as the report prints it: an optional sign, an optional currency sign, digits with separators, an optional percent sign
_NUM = re.compile(r"(?<!\w)([+\-\u2212]?[\u20aa$\u20ac]?\d[\d,.]*%?)")
_LEADS = frozenset("+-\u2212\u20aa$\u20ac")


def _rtl_numbers(text: str) -> str:
    """Review 4: in a right-to-left line a leading "+" / "-" (and a currency sign) is neutral and lands on the far side of the number
    ("3.6%+", "6.8%-"). A left-to-right mark before every signed number, amount and percentage makes the whole token one left-to-right run
    (the mark is strong L: the digits become L, the sign between two L's is L): "+3.6%", "-6.8%", "₪1,200". fpdf2 does not honour the
    isolates (LRI / PDI), so the mark is used, as on the English page."""
    def mark(m: re.Match[str]) -> str:
        t = m.group(1)
        return "\u200e" + t if t[0] in _LEADS or t.endswith("%") else t
    return _NUM.sub(mark, text)


def _fpdf2_pass(model: dict[str, Any], max_pages: int, total: int | None) -> tuple[bytes, int]:
    """One layout of the lines. `total` None = the counting pass: the page count only (b"", pages); the footer is drawn inside the bottom
    margin, so it never moves a line and both passes break the pages alike."""
    from fpdf import FPDF

    from .building_report import LABELS, plain_lines
    from .building_report_extra import month_name

    lang = model.get("lang") or "he"
    rtl = lang == "he"
    L = LABELS[lang]
    base = "HeeboHe" if rtl else "HeeboLa"
    align = "R" if rtl else "L"
    site = ((model.get("site") or {}).get("name") or "").strip()
    band = " · ".join(x for x in (site, L.get(model.get("title_key") or "title", L["title"]), month_name(model.get("month", ""), lang)) if x)

    class Doc(FPDF):
        def header(self) -> None:  # noqa: D102 - fpdf2 hook
            if self.page_no() > 1:
                self.set_font(base, size=8)
                self.set_text_color(91, 106, 133)
                self.cell(0, 5, band, align=align, new_x="LMARGIN", new_y="NEXT")
                self.set_draw_color(213, 219, 230)
                self.line(self.l_margin, self.get_y(), self.w - self.r_margin, self.get_y())
                self.ln(4)
                self.set_text_color(29, 36, 51)

        def footer(self) -> None:  # noqa: D102 - fpdf2 hook
            if total is None:
                return
            self.set_y(-12)
            self.set_font(base, size=8)
            self.set_text_color(91, 106, 133)
            self.cell(0, 5, L["page_of"].format(n=self.page_no(), total=total), align="C")
            self.set_text_color(29, 36, 51)

    pdf = Doc(format="A4")
    pdf.set_creator("SmplWise Arx")
    for fam, f in (("HeeboHe", "Heebo-he"), ("HeeboLa", "Heebo-la")):
        pdf.add_font(fam, fname=str(FONT_DIR / f"{f}-400.ttf"))
        pdf.add_font(fam, style="B", fname=str(FONT_DIR / f"{f}-700.ttf"))
    # MONTHLY-REPORT-EMAIL-2650: each family falls back to the other - an English report keeps a Hebrew name (a meter, a department) and
    # the shekel sign, which the Latin face lacks (before, they were dropped); the Hebrew face lacks "·" and "³", the Latin one has them
    pdf.set_fallback_fonts(["HeeboLa" if rtl else "HeeboHe"])
    pdf.set_margins(14, 14, 14)
    pdf.set_auto_page_break(True, margin=18)
    if rtl:
        pdf.set_text_shaping(use_shaping_engine=True, direction="rtl", script="hebr", language="heb")
    else:  # a left-to-right page; a Hebrew name inside a line is still drawn right to left (the bidirectional algorithm)
        pdf.set_text_shaping(use_shaping_engine=True, direction="ltr")
    pdf.add_page()
    for text, size in plain_lines(model):
        text = _rtl_numbers(text) if rtl else _ltr_marks(text)
        heading = size >= 11
        if heading and size < 16:
            pdf.ln(2.5)
        pdf.set_font(base, style="B" if heading else "", size=size)
        pdf.multi_cell(0, size * 0.6, text, align=align, new_x="LMARGIN", new_y="NEXT")
        if pdf.page_no() > max_pages:
            raise RenderRefused("pdf_page_limit")
    pdf.ln(2)
    pdf.set_font(base, size=7)
    pdf.multi_cell(0, 4, f'{L["digest"]}: sha256 {model.get("digest", "")[:16]} · {model.get("zone", "")}', align=align,
                   new_x="LMARGIN", new_y="NEXT")
    if total is None:
        return b"", pdf.page_no()
    out = pdf.output()
    return (bytes(out) if not isinstance(out, bytes) else out), pdf.page_no()


def run_job(job: dict[str, Any]) -> tuple[bytes, str]:
    return run_report_job(job, render_weasyprint, render_fpdf2)  # the two names are read here, at each job


def main() -> int:
    return child_main(run_job)


if __name__ == "__main__":
    os.environ.setdefault("HOME", "/tmp")
    raise SystemExit(main())
