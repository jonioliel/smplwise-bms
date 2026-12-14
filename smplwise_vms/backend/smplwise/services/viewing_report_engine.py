"""VIEWING-REPORT-2640: the render child of the camera viewing report PDF - exactly like the building report child
(services/building_report_engine.py, whose fetcher, limits and network lock come from services/bill_pdf_engine.py): one JSON job on stdin,
the PDF on stdout, no network.

Primary engine: WeasyPrint over the report HTML (services/viewing_report_doc.html_of, built in the parent; bundled fonts only).
Fallback engine: fpdf2 - the same figures as plain text lines (services/viewing_report_doc.plain_lines), used when WeasyPrint / Pango cannot load.
Its fonts are the bundled subsets the HTML uses too (Heebo Hebrew and Latin, Noto Sans Cyrillic and Arabic): a Russian or Arabic name has
its glyphs. Its limit: fpdf2 shapes the Hebrew document's lines only for Hebrew, and the English document's lines are reordered without
shaping, so an Arabic name prints its letters in the right order but unjoined (WeasyPrint, the primary engine, joins them)."""
from __future__ import annotations

import os
from typing import Any

from .bill_pdf_engine import FONT_DIR, MAX_PAGES, MAX_PDF_BYTES, RenderRefused, child_main, render_html_weasyprint, run_report_job
from .viewing_report_doc import ISOLATE, POP


render_weasyprint = render_html_weasyprint

_MIRROR = str.maketrans("()[]{}<>«»", ")(][}{><»«")
# the right-to-left scripts a name may carry: Hebrew, Arabic (with its supplement, extended blocks and presentation forms)
_RTL_RANGES = (("\u0590", "\u08ff"), ("\ufb1d", "\ufdff"), ("\ufe70", "\ufefc"))
_FONTS = (("HeeboHe", "Heebo-he-400.ttf"), ("HeeboLa", "Heebo-la-400.ttf"), ("NotoCy", "NotoSans-cy-400.ttf"), ("NotoAr", "NotoSansArabic-ar-400.ttf"))


def _rtl_letter(ch: str) -> bool:
    return any(lo <= ch <= hi for lo, hi in _RTL_RANGES)


def visual_ltr(text: str) -> str:
    """A line of the English report in drawing order. The English report still prints Hebrew names (people, cameras, places); without
    the shaping engine fpdf2 would draw a Hebrew run left to right, and with it a number after a Hebrew run lands on the wrong side. The
    line is reordered with fpdf2's own Unicode bidi levels (the approach of SITE-HANDOVER-2640's engine); a bracket inside a right-to-left
    run is mirrored. Lines without a Hebrew or Arabic letter are returned unchanged."""
    if not any(_rtl_letter(ch) for ch in text):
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
    loaded = []
    for family, file in _FONTS:
        if (FONT_DIR / file).is_file():  # the two Heebo subsets always ship; the Noto ones are bundled with them for the HTML engine
            pdf.add_font(family, fname=str(FONT_DIR / file))
            loaded.append(family)
    main = "HeeboHe" if rtl else "HeeboLa"
    pdf.set_fallback_fonts([f for f in loaded if f != main])  # the English report prints Hebrew names; either may print Cyrillic or Arabic ones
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
