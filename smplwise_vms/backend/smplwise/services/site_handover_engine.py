"""SITE-HANDOVER-2640: the render child of the site handover report PDF - like the building report child
(services/building_report_engine.py, whose limits, network lock and job runner come from services/bill_pdf_engine.py): one JSON job on
stdin, the PDF on stdout, no network.

Primary engine: WeasyPrint over the report HTML (services/site_handover.html_of, built in the parent; bundled fonts only). Its fetcher is
the bill renderer's closed one plus exactly the snapshot references of this job (`handover-snap:<ref>` -> the JPEG the parent re-encoded);
any other URL stays refused.
Fallback engine: fpdf2 - the same facts as text lines, each camera's picture beside its facts (used when WeasyPrint / Pango cannot load)."""
from __future__ import annotations

import base64
import io
import os
import re
from typing import Any

from ..count_form import fmt
from .bill_pdf_engine import FONT_DIR, MAX_PDF_BYTES, LockedFetcher, RenderRefused, child_main, run_report_job
from .pdf_shaping import HEBREW

MAX_PAGES = 80
SNAP_SCHEME = "handover-snap:"  # services/site_handover.SNAP_SCHEME (not imported: the child stays small)


class PictureFetcher(LockedFetcher):
    """The bill renderer's closed fetcher, plus this job's snapshot references - an exact dictionary lookup, no path syntax."""

    def __init__(self, pictures: dict[str, bytes]):
        super().__init__(None)
        self.pictures = pictures

    def fetch(self, url: str, headers: Any = None):  # signature of weasyprint.urls.URLFetcher.fetch
        if url.startswith(SNAP_SCHEME):
            data = self.pictures.get(url[len(SNAP_SCHEME):])
            if data is not None:
                from weasyprint.urls import URLFetcherResponse

                return URLFetcherResponse(url, data, {"Content-Type": "image/jpeg"})
            self.blocked.append(url[:200])
            raise ValueError("blocked by the handover renderer")
        return super().fetch(url, headers)


def render_weasyprint(page_html: str, pictures: dict[str, bytes], max_pages: int = MAX_PAGES) -> bytes:
    import logging

    from weasyprint import HTML

    logging.getLogger("weasyprint").setLevel(logging.ERROR)
    doc = HTML(string=page_html, base_url=None, url_fetcher=PictureFetcher(pictures)).render()
    if len(doc.pages) > max_pages:
        raise RenderRefused("pdf_page_limit")
    pdf = doc.write_pdf()
    if len(pdf) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return pdf


_MIRROR = str.maketrans("()[]{}<>«»", ")(][}{><»«")


def visual_ltr(text: str) -> str:
    """A line of the English copy in drawing order. The English copy prints Hebrew names (cameras, rooms, the site); fpdf2's shaping
    engine merges a number that ends a Hebrew run (level 2) with the English text after it (level 0), so "Site: <Hebrew> 1 · Date" drew
    the 1 on the wrong side of the name. The line is reordered here with fpdf2's own Unicode bidi levels (rule L2) and drawn without the
    shaping engine; a bracket inside a right-to-left run is mirrored (rule L4). Lines without Hebrew letters are returned unchanged. An
    isolated name (FSI ... PDI, site_handover_issues.issue_text) is reordered on its own and its marks are dropped."""
    if "\u2068" in text:
        return "".join(visual_ltr(part) for part in re.split("[\u2068\u2069]", text))
    if not any("\u0590" <= ch <= "\u05ff" for ch in text):
        return text
    from fpdf.bidi import BidiParagraph
    from fpdf.enums import TextDirection

    chars = BidiParagraph(text=text, base_direction=TextDirection.LTR).get_reordered_characters()
    return "".join(c.character.translate(_MIRROR) if c.embedding_level % 2 else c.character for c in chars)


# the fallback engine's look (the HTML's colours): navy text, grey labels, a light band, the brand blue under it
NAVY, GREY, RULE, BAND, BLUE = (29, 36, 51), (91, 106, 133), (213, 219, 230), (243, 246, 251), (22, 119, 255)
STATE_RGB = {"online": (31, 122, 69), "ok": (31, 122, 69), "offline": (179, 38, 30), "blocked": (179, 38, 30),
             "attention": (154, 91, 0), "pending": (154, 91, 0), "unknown": (154, 91, 0)}
MARGIN, TOP, BOTTOM, BAND_H = 14.0, 30.0, 20.0, 22.0
LOGO_H = 7.0
PIC_W, PIC_H, PAD = 52.0, 29.0, 3.0


def rtl_value(text: str) -> str:
    """A line of the Hebrew copy: a value without Hebrew letters (a date and time, a model, a serial, "40/100") is led by a left-to-right
    mark, so the right-to-left paragraph keeps it in reading order ("12.12.2026 14:46", not "14:46 12.12.2026"). The mark is invisible.
    The shaping engine orders an isolated name itself; only its marks are dropped."""
    text = re.sub("[\u2068\u2069]", "", text)
    if not text or any("\u0590" <= ch <= "\u05ff" for ch in text) or not any(ch.isalnum() for ch in text):
        return text
    return "\u200e" + text


def render_fpdf2(model: dict[str, Any], pictures: dict[str, bytes], max_pages: int = MAX_PAGES) -> bytes:
    """Two passes: the first counts the pages, the second prints "page X of Y" in every footer (the footer never moves the text, so the
    count is the same)."""
    total = _draw(model, pictures, max_pages, None).pages_count
    data = _output(_draw(model, pictures, max_pages, total))
    if len(data) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return data


def _output(pdf: Any) -> bytes:
    out = pdf.output()
    return bytes(out) if not isinstance(out, bytes) else out


def _draw(model: dict[str, Any], pictures: dict[str, bytes], max_pages: int, total: int | None) -> Any:  # noqa: C901 - one page layout
    from fpdf import FPDF
    from fpdf.fonts import FontFace

    from .bill_pdf_engine import ASSET_DIR, BRAND_FILE
    from .site_handover import LABELS, camera_facts, day_text, device_text, generated_text, has_picture, local_time, picture_note, state_text
    from .site_handover_issues import issue_text

    lang = model.get("lang") or "he"
    L = LABELS[lang]
    rtl = lang == "he"
    side = "R" if rtl else "L"  # the reading side
    shown = rtl_value if rtl else visual_ltr
    font = "HeeboHe" if rtl else "HeeboLa"
    site = model.get("site") or {}
    logo = ASSET_DIR / "brand" / BRAND_FILE
    band_site = site.get("name") or L["none"]
    band_sub = f'{L["title"]} · {L["copy_" + model["copy"]]} · {L["date"]}: {generated_text(model)[:10]}'
    digest = f'SmplWise Arx · {L["digest"]} sha256 {str(model.get("digest", ""))[:16]}'

    class Doc(FPDF):
        def header(self) -> None:  # the band of every page: the logo (left in Hebrew, right in English), the site and the date
            self.set_fill_color(*BAND)
            self.rect(0, 0, self.w, BAND_H, style="F")
            self.set_draw_color(*BLUE)
            self.set_line_width(0.6)
            self.line(0, BAND_H, self.w, BAND_H)
            logo_w = LOGO_H * 1024 / 162  # the bundled logo's own proportions
            text_w = self.w - 2 * MARGIN - logo_w - 8
            if logo.is_file():
                self.image(str(logo), x=MARGIN if rtl else self.w - MARGIN - logo_w, y=(BAND_H - LOGO_H) / 2, w=logo_w, h=LOGO_H)
            text_x = self.w - MARGIN - text_w if rtl else MARGIN
            self.set_text_color(*NAVY)
            self.set_font(font, "B", 11.5)
            self.set_xy(text_x, 5.2)
            self.cell(text_w, 6, shown(band_site), align=side)
            self.set_text_color(*GREY)
            self.set_font(font, "", 8)
            self.set_xy(text_x, 11.8)
            self.cell(text_w, 5, shown(band_sub), align=side)
            self.set_xy(MARGIN, TOP)

        def footer(self) -> None:  # the page number in the middle, the digest on the reading side
            self.set_draw_color(*RULE)
            self.set_line_width(0.2)
            self.line(MARGIN, self.h - 14, self.w - MARGIN, self.h - 14)
            self.set_text_color(*GREY)
            self.set_font(font, "", 8)
            self.set_xy(MARGIN, self.h - 12.5)
            word = L["page_of"].format(n=self.page_no(), total=total or "?")
            self.cell(self.w - 2 * MARGIN, 5, shown(word), align="C")
            self.set_font(font, "", 6.5)
            self.set_xy(MARGIN, self.h - 12.5)
            self.cell(60 if rtl else self.w - 2 * MARGIN, 5, shown(digest), align="R" if not rtl else "L")
            self.set_text_color(*NAVY)

    pdf = Doc(format="A4")
    pdf.set_creator("SmplWise Arx")
    for style, weight in (("", 400), ("B", 700)):
        pdf.add_font("HeeboHe", style=style, fname=str(FONT_DIR / f"Heebo-he-{weight}.ttf"))
        pdf.add_font("HeeboLa", style=style, fname=str(FONT_DIR / f"Heebo-la-{weight}.ttf"))
    # the English copy still prints Hebrew names (cameras, rooms, the site): the Hebrew subset is its fallback font, and its lines are put
    # in drawing order by visual_ltr (no shaping engine there); the Hebrew copy uses the shaping engine right to left
    pdf.set_fallback_fonts(["HeeboLa"] if rtl else ["HeeboHe"])
    pdf.set_margins(MARGIN, TOP, MARGIN)
    pdf.set_auto_page_break(True, margin=BOTTOM)
    if rtl:
        pdf.set_text_shaping(**HEBREW)
    width = pdf.w - 2 * MARGIN
    pdf.add_page()

    def check_pages() -> None:
        if pdf.page_no() > max_pages:
            raise RenderRefused("pdf_page_limit")

    def room() -> float:
        return pdf.page_break_trigger - pdf.get_y()

    def keep(height: float) -> None:
        """Start a new page unless `height` millimetres still fit on this one."""
        if room() < height:
            pdf.add_page()
            check_pages()

    def text(t: str, size: float = 9.0, color: tuple[int, int, int] = NAVY, bold: bool = False, gap: float = 0.0, h: float | None = None) -> None:
        pdf.set_text_color(*color)
        pdf.set_font(font, "B" if bold else "", size)
        pdf.set_x(MARGIN)
        pdf.multi_cell(width, h or size * 0.5, shown(t), align=side, new_x="LMARGIN", new_y="NEXT")
        if gap:
            pdf.ln(gap)
        check_pages()

    def heading(title: str, need: float = 24.0) -> None:
        """A section title with its rule; kept with at least `need` millimetres of what follows."""
        keep(need + 11)
        pdf.ln(3)
        text(title, 12.5, NAVY, bold=True, h=6.5)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.3)
        pdf.line(MARGIN, pdf.get_y() + 0.8, pdf.w - MARGIN, pdf.get_y() + 0.8)
        pdf.ln(3)

    def table(head: list[str], rows: list[list[tuple[str, str | None]]], weights: list[float], empty: str) -> None:
        """One table on the page grid: the full text width, columns in reading order, a light heading row repeated after a page break,
        a thin rule between rows; a state word in its colour."""
        if not rows:
            text(empty, 8.5, GREY, gap=1)
            return
        order = (lambda xs: list(reversed(xs))) if rtl else (lambda xs: list(xs))
        pdf.set_fill_color(0)  # the default fill = no cell background (a table seeds its cells with the current fill colour)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.2)
        pdf.set_font(font, "", 8.2)
        pdf.set_text_color(*NAVY)
        keep(18)
        with pdf.table(width=width, col_widths=tuple(order(weights)), text_align="RIGHT" if rtl else "LEFT", line_height=4.4, align="CENTER",
                       borders_layout="HORIZONTAL_LINES", padding=(1.4, 1.6), repeat_headings=1,
                       headings_style=FontFace(emphasis="B", color=GREY, fill_color=BAND)) as t:
            r = t.row()
            for h in order(head):
                r.cell(shown(h))
            for row in rows:
                r = t.row()
                for value, state in order(row):
                    r.cell(shown(value), style=FontFace(color=STATE_RGB[state]) if state in STATE_RGB else None)
        pdf.set_text_color(*NAVY)
        pdf.ln(1.5)
        check_pages()

    # ---------------------------------------------------------------- the title block (first page)
    text(L["title"], 19, NAVY, bold=True, h=9)
    who = " · ".join(f'{L[k]}: {site[k]}' for k in ("customer", "installer") if site.get(k))
    meta = f'{L["copy_" + model["copy"]]} · {L["generated"]} {generated_text(model)} ({model.get("zone", "")})' + (f" · {who}" if who else "")
    text(meta, 9, GREY, gap=1)
    if model.get("partial"):
        text(L["partial"], 9, NAVY, bold=True, gap=1)

    # ---------------------------------------------------------------- summary tiles
    k, ready = model["counts"], model["readiness"]
    heading(L["summary"], 18)
    tiles = [(L["recorders"], str(k["recorders"])), (L["cameras"], str(k["cameras"])), (L["online"], str(k["online"])),
             (L["offline"], str(k["offline"])), (L["readiness"], f'{ready["score"]}/100')]
    gap = 3.0
    tile_w = (width - gap * (len(tiles) - 1)) / len(tiles)
    top = pdf.get_y()
    for i, (label, value) in enumerate(tiles):
        x = pdf.w - MARGIN - (i + 1) * tile_w - i * gap if rtl else MARGIN + i * (tile_w + gap)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.3)
        pdf.rect(x, top, tile_w, 15, style="D", round_corners=True, corner_radius=2)
        pdf.set_xy(x + 2.5, top + 2)
        pdf.set_text_color(*GREY)
        pdf.set_font(font, "", 7.5)
        pdf.cell(tile_w - 5, 4, shown(label), align=side)
        pdf.set_xy(x + 2.5, top + 6.5)
        pdf.set_text_color(*NAVY)
        pdf.set_font(font, "B", 14)
        pdf.cell(tile_w - 5, 7, value, align=side)
    pdf.set_xy(MARGIN, top + 15 + 2)

    # ---------------------------------------------------------------- readiness
    heading(L["readiness"])
    text(f'{L["score"]}: {ready["score"]} {L["of100"]} · {ready["level_text"]}', 10, NAVY, bold=True, h=5.5)
    advice = L["advice_met" if ready["advice_met"] else "advice_not_met"].format(advice=ready["advice_score"])
    text(f'{advice} {fmt(L["readiness_how"], n=ready.get("applicable", len(ready["checks"])))}', 8.2, GREY, gap=1.5, h=4)
    table([L["check"], L["status"], L["details"]],
          [[(x["title"], None), (L.get("st_" + x["status"], x["status"]), x["status"]), (x["summary"], None)] for x in ready["checks"]],
          [34, 16, 50], L["none"])

    # ---------------------------------------------------------------- recorders
    heading(L["recorders"])
    network = model["options"]["network"]
    head = [L["name"], L["vendor"], L["model"], L["firmware"], L["camera_count"], L["state"], L["last_seen"]] + ([L["address"]] if network else [])
    rows = [[(r["name"], None), (r.get("vendor") or L["none"], None), (r.get("model") or L["none"], None), (r.get("firmware") or L["none"], None),
             (str(r["cameras"]), None), (state_text(r["state"], lang), r["state"]), (local_time(r.get("last_seen_at"), model), None)]
            + ([(r.get("address") or L["none"], None)] if network else []) for r in model["recorders"]]
    table(head, rows, [24, 14, 18, 16, 10, 12, 20] + ([18] if network else []), L["none"])

    # ---------------------------------------------------------------- cameras: one card each, never split across pages
    label_w = 26.0
    text_w = width - PIC_W - 3 * PAD
    value_w = text_w - label_w - 2

    def card(c: dict[str, Any]) -> tuple[list[tuple[str, str, str | None]], list[float], float]:
        facts = camera_facts(c, model)
        pdf.set_font(font, "", 7.6)
        heights = [max(1, len(pdf.multi_cell(value_w, 3.7, shown(v), dry_run=True, output="LINES"))) * 3.7 for _k, v, _s in facts]
        return facts, heights, max(PIC_H, 6.5 + sum(heights)) + 2 * PAD

    def fitted(name: str, room_w: float) -> str:
        """A name on ONE line of the card: cut with "…" when it would run off the page (in the font set now)."""
        if pdf.get_string_width(shown(name)) <= room_w - 2:
            return name
        while name and pdf.get_string_width(shown(name + "…")) > room_w - 2:
            name = name[:-1]
        return name.rstrip() + "…"

    cards = [card(c) for c in model["cameras"]]
    heading(L["cameras"], cards[0][2] + 2 if cards else 10)  # the title stays with the first card
    if not model["cameras"]:
        text(L["no_cameras"], 8.5, GREY)
    for c, (facts, heights, block) in zip(model["cameras"], cards):
        keep(block + 2)
        top = pdf.get_y()
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.3)
        pdf.rect(MARGIN, top, width, block, style="D", round_corners=True, corner_radius=2)
        pic_x = pdf.w - MARGIN - PAD - PIC_W if rtl else MARGIN + PAD
        text_x = MARGIN + PAD if rtl else MARGIN + 2 * PAD + PIC_W
        data = pictures.get(str((c.get("snapshot") or {}).get("ref"))) if has_picture(c) else None
        if data:
            pdf.image(io.BytesIO(data), x=pic_x, y=top + PAD, w=PIC_W, h=PIC_H, keep_aspect_ratio=True)
        else:
            pdf.set_fill_color(*BAND)
            pdf.rect(pic_x, top + PAD, PIC_W, PIC_H, style="F", round_corners=True, corner_radius=1.5)
            pdf.set_text_color(*GREY)
            pdf.set_font(font, "", 7)
            pdf.set_xy(pic_x + 2, top + PAD + PIC_H / 2 - 2)
            pdf.multi_cell(PIC_W - 4, 3.5, shown(picture_note(c, lang)), align="C", new_x="LEFT", new_y="NEXT")
        pdf.set_text_color(*NAVY)
        pdf.set_font(font, "B", 10.5)
        pdf.set_xy(text_x, top + PAD)
        pdf.cell(text_w, 5.5, shown(fitted(c["name"], text_w)), align=side)
        y = top + PAD + 6.5
        for (label, value, state), h in zip(facts, heights):
            lx = text_x + text_w - label_w if rtl else text_x
            vx = text_x if rtl else text_x + label_w + 2
            pdf.set_text_color(*GREY)
            pdf.set_font(font, "", 7.6)
            pdf.set_xy(lx, y)
            pdf.cell(label_w, 3.7, shown(label), align=side)
            pdf.set_text_color(*(STATE_RGB.get(state or "", NAVY)))
            pdf.set_xy(vx, y)
            pdf.multi_cell(value_w, 3.7, shown(value), align=side, new_x="LEFT", new_y="NEXT")
            y += h
        pdf.set_text_color(*NAVY)
        pdf.set_xy(MARGIN, top + block + 2.5)
        check_pages()
    if k.get("disabled"):
        text(fmt(L["disabled_note"], n=k["disabled"]), 8, GREY)

    # ---------------------------------------------------------------- stations, register, issues
    if model["stations"]:
        heading(L["stations"])
        table([L["name"], L["model"], L["firmware"], L["state"]],
              [[(x["name"], None), (x.get("model") or L["none"], None), (x.get("firmware") or L["none"], None), (state_text(x["state"], lang), x["state"])]
               for x in model["stations"]], [40, 22, 22, 16], L["none"])
    if model["options"]["register"]:
        heading(L["register"])
        serials = model["options"]["serials"]
        table([L["device"], L["installed"], L["warranty"], L["supplier"]] + ([L["serial"]] if serials else []),
              [[(device_text(r, lang), None), (day_text(r.get("installed_on"), lang), None), (day_text(r.get("warranty_until"), lang), None),
                (r.get("supplier_note") or L["none"], None)] + ([(r.get("serial") or L["none"], None)] if serials else []) for r in model["register"]],
              [34, 15, 15, 30] + ([24] if serials else []), L["register_empty"])
    if model["options"]["issues"]:
        heading(L["issues"])
        table([L["issues"], L["details"], L["since"]],
              [[(i["title"], None), (issue_text(i, lang), None), (local_time(i["since"], model) if i.get("since") else "", None)] for i in model["issues"]],
              [36, 46, 18], L["no_issues"])
        if model["issues_hidden"]:
            text(fmt(L["more_issues"], n=model["issues_hidden"]), 8.5, GREY, gap=1)
        text(L["personal_note"], 8.5, GREY, gap=1)

    # ---------------------------------------------------------------- signatures: one block, kept together (the last page)
    box_h, box_gap = 40.0, 8.0
    heading(L["signatures"], box_h + 4)
    top = pdf.get_y() + 1
    box_w = (width - box_gap) / 2
    for i, who_ in enumerate(("installer", "customer")):
        x = pdf.w - MARGIN - (i + 1) * box_w - i * box_gap if rtl else MARGIN + i * (box_w + box_gap)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.3)
        pdf.rect(x, top, box_w, box_h, style="D", round_corners=True, corner_radius=2)
        pdf.set_text_color(*NAVY)
        pdf.set_font(font, "B", 10.5)
        pdf.set_xy(x + 4, top + 3)
        pdf.cell(box_w - 8, 6, shown(L[who_]), align=side)
        for j, label in enumerate((f'{L["sign_name"]}: {site.get(who_) or ""}', L["signature"], L["date"])):
            y = top + 15 + j * 8.5
            pdf.set_draw_color(138, 148, 168)
            pdf.set_line_width(0.25)
            pdf.line(x + 4, y + 4.6, x + box_w - 4, y + 4.6)
            pdf.set_text_color(*GREY)
            pdf.set_font(font, "", 8)
            pdf.set_xy(x + 4, y)
            pdf.cell(box_w - 8, 4.5, shown(label), align=side)
    pdf.set_xy(MARGIN, top + box_h + 3)
    check_pages()
    return pdf


def run_job(job: dict[str, Any]) -> tuple[bytes, str]:
    pictures = {str(k): base64.b64decode(v) for k, v in (job.get("pictures") or {}).items() if isinstance(v, str)}
    return run_report_job(job, lambda page, pages: render_weasyprint(page, pictures, pages), lambda model, pages: render_fpdf2(model, pictures, pages))


def main() -> int:
    return child_main(run_job)


if __name__ == "__main__":
    os.environ.setdefault("HOME", "/tmp")
    raise SystemExit(main())
