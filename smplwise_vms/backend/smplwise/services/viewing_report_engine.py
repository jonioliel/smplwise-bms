"""VIEWING-REPORT-2640: the render child of the camera viewing report PDF - exactly like the building report child
(services/building_report_engine.py, whose fetcher, limits and network lock come from services/bill_pdf_engine.py): one JSON job on stdin,
the PDF on stdout, no network.

Primary engine: WeasyPrint over the report HTML (services/viewing_report_doc.html_of, built in the parent; bundled fonts only).
Fallback engine: fpdf2 - the same figures as plain text lines (services/viewing_report_doc.plain_lines), used when WeasyPrint / Pango cannot load."""
from __future__ import annotations

import os
from typing import Any

from .bill_pdf_engine import FONT_DIR, MAX_PAGES, MAX_PDF_BYTES, RenderRefused, child_main, render_html_weasyprint, run_report_job
from .viewing_report_doc import ISOLATE, POP


render_weasyprint = render_html_weasyprint

_MIRROR = str.maketrans("()[]{}<>«»", ")(][}{><»«")


def visual_ltr(text: str) -> str:
    """A line of the English report in drawing order. The English report still prints Hebrew names (people, cameras, places); without
    the shaping engine fpdf2 would draw a Hebrew run left to right, and with it a number after a Hebrew run lands on the wrong side. The
    line is reordered with fpdf2's own Unicode bidi levels (the approach of SITE-HANDOVER-2640's engine); a bracket inside a right-to-left
    run is mirrored. Lines without Hebrew letters are returned unchanged."""
    if not any("\u0590" <= ch <= "\u05ff" for ch in text):
        return _plain(text)
    from fpdf.bidi import BidiParagraph
    from fpdf.enums import TextDirection

    chars = BidiParagraph(text=text, base_direction=TextDirection.LTR).get_reordered_characters()
    return _plain("".join(c.character.translate(_MIRROR) if c.embedding_level % 2 else c.character for c in chars))


def _plain(text: str) -> str:
    """The line without the isolate marks of viewing_report_doc._i (the fonts have no glyph for them)."""
    return text.replace(ISOLATE, "").replace(POP, "")


def render_fpdf2(model: dict[str, Any], max_pages: int = MAX_PAGES) -> bytes:
    from fpdf import FPDF

    from .viewing_report_doc import plain_lines, words

    lang = model.get("lang") or "he"
    rtl = lang == "he"
    pdf = FPDF(format="A4")
    pdf.set_creator("SmplWise Arx")
    pdf.add_font("HeeboHe", fname=str(FONT_DIR / "Heebo-he-400.ttf"))
    pdf.add_font("HeeboLa", fname=str(FONT_DIR / "Heebo-la-400.ttf"))
    pdf.set_fallback_fonts(["HeeboLa"] if rtl else ["HeeboHe"])  # the English report still prints Hebrew names
    pdf.set_margins(14, 14, 14)
    pdf.set_auto_page_break(True, margin=18)
    if rtl:
        pdf.set_text_shaping(use_shaping_engine=True, direction="rtl", script="hebr", language="heb")
    pdf.add_page()
    for text, size in plain_lines(model):
        pdf.set_font("HeeboHe" if rtl else "HeeboLa", size=size)
        pdf.multi_cell(0, size * 0.6, _plain(text) if rtl else visual_ltr(text), align="R" if rtl else "L", new_x="LMARGIN", new_y="NEXT")
        if pdf.page_no() > max_pages:
            raise RenderRefused("pdf_page_limit")
    pdf.set_font("HeeboHe" if rtl else "HeeboLa", size=7)
    pdf.multi_cell(0, 4, f'{words(lang)["digest"]}: sha256 {model.get("digest", "")[:16]} · {model["period"]["zone"]}', align="R" if rtl else "L",
                   new_x="LMARGIN", new_y="NEXT")
    out = pdf.output()
    data = bytes(out) if not isinstance(out, bytes) else out
    if len(data) > MAX_PDF_BYTES:
        raise RenderRefused("pdf_too_large")
    return data


def run_job(job: dict[str, Any]) -> tuple[bytes, str]:
    return run_report_job(job, render_weasyprint, render_fpdf2)


def main() -> int:
    return child_main(run_job)


if __name__ == "__main__":
    os.environ.setdefault("HOME", "/tmp")
    raise SystemExit(main())
