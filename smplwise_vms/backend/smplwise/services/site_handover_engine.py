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
from typing import Any

from .bill_pdf_engine import FONT_DIR, MAX_PDF_BYTES, LockedFetcher, RenderRefused, child_main, run_report_job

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
    shaping engine; a bracket inside a right-to-left run is mirrored (rule L4). Lines without Hebrew letters are returned unchanged."""
    if not any("\u0590" <= ch <= "\u05ff" for ch in text):
        return text
    from fpdf.bidi import BidiParagraph
    from fpdf.enums import TextDirection

    chars = BidiParagraph(text=text, base_direction=TextDirection.LTR).get_reordered_characters()
    return "".join(c.character.translate(_MIRROR) if c.embedding_level % 2 else c.character for c in chars)


def render_fpdf2(model: dict[str, Any], pictures: dict[str, bytes], max_pages: int = MAX_PAGES) -> bytes:
    from fpdf import FPDF

    from .site_handover import LABELS, camera_lines, has_picture, picture_note, plain_lines, tail_lines

    lang = model.get("lang") or "he"
    L = LABELS[lang]
    rtl = lang == "he"
    align = "R" if rtl else "L"
    pdf = FPDF(format="A4")
    pdf.set_creator("SmplWise Arx")
    pdf.add_font("HeeboHe", fname=str(FONT_DIR / "Heebo-he-400.ttf"))
    pdf.add_font("HeeboLa", fname=str(FONT_DIR / "Heebo-la-400.ttf"))
    # the English copy still prints Hebrew names (cameras, rooms, the site): the Hebrew subset is its fallback font, and its lines are put
    # in drawing order by visual_ltr (no shaping engine there); the Hebrew copy uses the shaping engine right to left
    pdf.set_fallback_fonts(["HeeboLa"] if rtl else ["HeeboHe"])
    margin = 14.0
    pdf.set_margins(margin, margin, margin)
    pdf.set_auto_page_break(True, margin=18)
    if rtl:
        pdf.set_text_shaping(use_shaping_engine=True, direction="rtl", script="hebr", language="heb")
    font = "HeeboHe" if rtl else "HeeboLa"
    shown = str if rtl else visual_ltr
    pdf.add_page()

    def check_pages() -> None:
        if pdf.page_no() > max_pages:
            raise RenderRefused("pdf_page_limit")

    def line(text: str, size: float = 9.0) -> None:
        pdf.set_font(font, size=size)
        pdf.multi_cell(0, size * 0.6, shown(text), align=align, new_x="LMARGIN", new_y="NEXT")
        check_pages()

    for text, size in plain_lines(model):
        line(text, size)
    line(L["cameras"], 12)
    if not model["cameras"]:
        line(L["no_cameras"], 8.5)
    img_w, img_h, gap = 50.0, 28.0, 4.0
    text_w = pdf.w - 2 * margin - img_w - gap
    for c in model["cameras"]:
        lines = camera_lines(c, lang)
        block = max(img_h, 5.0 + 3.6 * len(lines)) + 3
        if pdf.get_y() + block > pdf.h - 18:
            pdf.add_page()
            check_pages()
        top = pdf.get_y()
        img_x = pdf.w - margin - img_w if rtl else margin
        text_x = margin if rtl else margin + img_w + gap
        data = pictures.get(str((c.get("snapshot") or {}).get("ref"))) if has_picture(c) else None
        if data:
            pdf.image(io.BytesIO(data), x=img_x, y=top, w=img_w, h=img_h, keep_aspect_ratio=True)
        else:
            pdf.set_draw_color(213, 219, 230)
            pdf.rect(img_x, top, img_w, img_h)
            pdf.set_font(font, size=7)
            pdf.set_xy(img_x + 2, top + img_h / 2 - 2)
            pdf.multi_cell(img_w - 4, 3.5, shown(picture_note(c, lang)), align="C", new_x="LEFT", new_y="NEXT")
        pdf.set_xy(text_x, top)
        pdf.set_font(font, size=10)
        pdf.multi_cell(text_w, 5, shown(c["name"]), align=align, new_x="LEFT", new_y="NEXT")
        pdf.set_font(font, size=7.5)
        for text in lines:
            pdf.set_x(text_x)
            pdf.multi_cell(text_w, 3.6, shown(text), align=align, new_x="LEFT", new_y="NEXT")
        pdf.set_y(max(pdf.get_y(), top + img_h) + 3)
        pdf.set_x(margin)
    for text, size in tail_lines(model):
        line(text, size)
    site = model.get("site") or {}
    line(L["signatures"], 12)
    for who in ("installer", "customer"):
        pdf.ln(4)
        line(f'{L[who]} · {L["sign_name"]}: {site.get(who) or "____________________"}', 10)
        line(f'{L["signature"]}: ____________________    {L["date"]}: ____________', 10)
    pdf.set_font(font, size=7)
    pdf.multi_cell(0, 4, shown(f'{L["digest"]}: sha256 {model.get("digest", "")[:16]} · {model.get("zone", "")}'), align=align, new_x="LMARGIN", new_y="NEXT")
    check_pages()
    out = pdf.output()
    data = bytes(out) if not isinstance(out, bytes) else out
    if len(data) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return data


def run_job(job: dict[str, Any]) -> tuple[bytes, str]:
    pictures = {str(k): base64.b64decode(v) for k, v in (job.get("pictures") or {}).items() if isinstance(v, str)}
    return run_report_job(job, lambda page, pages: render_weasyprint(page, pictures, pages), lambda model, pages: render_fpdf2(model, pictures, pages))


def main() -> int:
    return child_main(run_job)


if __name__ == "__main__":
    os.environ.setdefault("HOME", "/tmp")
    raise SystemExit(main())
