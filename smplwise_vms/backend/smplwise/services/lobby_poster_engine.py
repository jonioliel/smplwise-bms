"""TENANTS-LOBBY-QR-2750: the render child of the lobby poster PDF - one JSON job on stdin (the poster model of
services/tenants/lobby_poster.model), the PDF on stdout, no network (services/bill_pdf_engine.child_main). fpdf2 only, like the recording
certificate (services/recording_certificate_pdf.py says why); the bundled fonts only (Heebo Hebrew and Latin, Noto Cyrillic and Arabic for a
building name in those scripts).

One A4 portrait page, top to bottom: a blue rule; the building's name (shrunk to fit one line, from 30 pt down to 18 pt); the Hebrew title
and the English one; the short line in both languages; the QR code (services/qr_code.py over the model's `url` - the building's public join
link and nothing else) in a thin frame, with the site's host in words under it; "how to join" and the three steps in Hebrew (right to left,
the step number on the right) and in English (left to right); the notes; the privacy notice address when one is set; the foot: the poster
code and the day, Hebrew on the right and English on the left. The link itself is never printed in words.

Hebrew lines are drawn with the shaping engine (services/pdf_shaping.HEBREW) and the Latin cut as fallback; English lines and the
addresses without it, in the Latin cut. A Hebrew text is drawn sentence by sentence, each on its own line when it fits: fpdf2 2.8.9
garbled the last word of a wrapped Hebrew line (RECORDING-CERT-2650). Everything is placed on one page: a layout that would not fit
(a very long building name or privacy address) is drawn again with a smaller QR code, and refused (`pdf_page_limit`) only when even the
smallest does not fit."""
from __future__ import annotations

import datetime as dt
import os
from typing import Any

from .bill_pdf_engine import FONT_DIR, MAX_PDF_BYTES, RenderRefused, child_main
from .pdf_shaping import HEBREW

NAVY = (16, 32, 64)
BLUE = (37, 99, 235)
GREY = (84, 96, 120)
RULE = (208, 214, 225)
MARGIN = 16.0
FOOT_Y = 297.0 - 16.0  # the foot line's top (mm)
QR_SIZES = (86.0, 76.0, 66.0)  # mm, tried in this order until the page holds everything
NAME_MAX_PT, NAME_MIN_PT = 30, 18
_FONTS = (("HeeboHe", "Heebo-he"), ("HeeboLa", "Heebo-la"), ("NotoCy", "NotoSans-cy"), ("NotoAr", "NotoSansArabic-ar"))


def qr_matrix(model: dict[str, Any]) -> list[list[bool]]:
    """The poster's QR code: the model's `url` (the building's page address) - the only text the code carries."""
    from . import qr_code

    return qr_code.matrix(model["url"])


def sentences(text: str) -> list[str]:
    """A note in its sentences ("A. B." -> ["A.", "B."]), each drawn on its own line."""
    parts = [p.strip() for p in text.replace(". ", ".\n").split("\n")]
    return [p for p in parts if p]


def render_fpdf2(model: dict[str, Any], max_pages: int = 1) -> bytes:
    for qr_mm in QR_SIZES:
        pdf, fits = _draw(model, qr_mm)
        if fits:
            out = pdf.output()
            data = bytes(out) if not isinstance(out, bytes) else out
            if len(data) > MAX_PDF_BYTES:
                raise RenderRefused("pdf_too_large")
            return data
    raise RenderRefused("pdf_page_limit")


def _draw(model: dict[str, Any], qr_mm: float) -> tuple[Any, bool]:  # noqa: C901 - one page layout, top to bottom
    from fpdf import FPDF

    he_t, en_t = model["he"], model["en"]
    pdf = FPDF(format="A4")
    pdf.set_creator("SmplWise Arx")
    pdf.set_title(f'Lobby poster {model.get("code") or ""}'.strip())
    try:  # the same poster renders the same bytes
        pdf.set_creation_date(dt.datetime.fromisoformat(str(model["made_at"]).replace("Z", "+00:00")))
    except (ValueError, KeyError):
        pass
    loaded: list[str] = []
    for family, stem in _FONTS:
        for style, weight in (("", 400), ("B", 700)):
            path = FONT_DIR / f"{stem}-{weight}.ttf"
            if path.is_file():
                pdf.add_font(family, style=style, fname=str(path))
                if family not in loaded:
                    loaded.append(family)
    extra = [f for f in loaded if f not in ("HeeboHe", "HeeboLa")]
    pdf.set_margins(MARGIN, MARGIN, MARGIN)
    pdf.set_auto_page_break(False)
    pdf.set_text_shaping(**HEBREW)
    shaped = pdf.text_shaping
    pdf.add_page()
    width = pdf.w - 2 * MARGIN

    def rtl() -> None:  # a Hebrew line: shaped right to left, the Latin cut for digits and Latin letters
        pdf.set_fallback_fonts(["HeeboLa", *extra])
        pdf.text_shaping = shaped

    def ltr() -> None:  # an English line or an address: unshaped, in the Latin cut
        pdf.set_fallback_fonts(["HeeboHe", *extra])
        pdf.text_shaping = None

    def line(text: str, size: float, *, hebrew: bool, bold: bool = False, color: tuple[int, int, int] = NAVY, align: str = "C",
             gap: float = 0.0, x: float = MARGIN, w: float | None = None) -> None:
        (rtl if hebrew else ltr)()
        pdf.set_font("HeeboHe" if hebrew else "HeeboLa", "B" if bold else "", size)
        pdf.set_text_color(*color)
        w = w or width
        h = size * 0.5
        pdf.set_x(x)
        if pdf.get_string_width(text) <= w - 1:
            pdf.cell(w, h, text, align=align, new_x="LMARGIN", new_y="NEXT")
        else:
            pdf.multi_cell(w, h, text, align=align, new_x="LMARGIN", new_y="NEXT")
        if gap:
            pdf.ln(gap)

    def rule(gap_before: float = 2.5, gap_after: float = 3.5) -> None:
        pdf.ln(gap_before)
        pdf.set_draw_color(*RULE)
        pdf.set_line_width(0.3)
        y = pdf.get_y()
        pdf.line(MARGIN, y, MARGIN + width, y)
        pdf.ln(gap_after)

    def steps(items: list[str], hebrew: bool, size: float) -> None:
        num_w = 8.0
        for i, text in enumerate(items, start=1):
            y = pdf.get_y()
            ltr()
            pdf.set_font("HeeboLa", "B", size + 1)
            pdf.set_text_color(*BLUE)
            pdf.set_xy(MARGIN + width - num_w if hebrew else MARGIN, y)
            pdf.cell(num_w, size * 0.55, str(i), align="R" if hebrew else "L")
            pdf.set_xy(MARGIN if hebrew else MARGIN + num_w, y)
            line(text, size, hebrew=hebrew, align="R" if hebrew else "L", x=MARGIN if hebrew else MARGIN + num_w, w=width - num_w, gap=1.6)

    # ---------------------------------------------------------------- the head: the building and the titles
    pdf.set_fill_color(*BLUE)
    pdf.rect(MARGIN, 12.0, width, 1.4, style="F")
    pdf.set_y(19.0)
    name = str(model["building"]["name"])
    rtl()
    size = NAME_MAX_PT
    pdf.set_font("HeeboHe", "B", size)
    while size > NAME_MIN_PT and pdf.get_string_width(name) > width - 1:
        size -= 1
        pdf.set_font("HeeboHe", "B", size)
    line(name, size, hebrew=True, bold=True, gap=2.0)
    line(he_t["title"], 21, hebrew=True, bold=True, color=BLUE, gap=0.8)
    line(en_t["title"], 15, hebrew=False, gap=2.2)
    for s in sentences(he_t["lead"]):
        line(s, 11.5, hebrew=True, color=GREY)
    for s in sentences(en_t["lead"]):
        line(s, 10.5, hebrew=False, color=GREY)
    pdf.ln(4.0)

    # ---------------------------------------------------------------- the QR code and the site under it
    qr = qr_matrix(model)
    n = len(qr)
    module = qr_mm / (n + 8)  # four modules of white on every side
    qx, qy = (pdf.w - qr_mm) / 2, pdf.get_y()
    pdf.set_draw_color(*RULE)
    pdf.set_line_width(0.3)
    pdf.rect(qx - 2.0, qy - 2.0, qr_mm + 4.0, qr_mm + 4.0)
    pdf.set_fill_color(255, 255, 255)
    pdf.rect(qx, qy, qr_mm, qr_mm, style="F")
    pdf.set_fill_color(0, 0, 0)
    for row_i, row in enumerate(qr):
        col = 0
        while col < n:
            if not row[col]:
                col += 1
                continue
            start = col
            while col < n and row[col]:
                col += 1
            pdf.rect(qx + (4 + start) * module, qy + (4 + row_i) * module, (col - start) * module, module, style="F")
    pdf.set_y(qy + qr_mm + 3.5)
    line(str(model["site"]), 13, hebrew=False, bold=True)
    rule()

    # ---------------------------------------------------------------- how to join, in both languages
    line(he_t["how"], 14, hebrew=True, bold=True, align="R", gap=1.5)
    steps(list(he_t["steps"]), True, 11.5)
    pdf.ln(2.5)
    line(en_t["how"], 13, hebrew=False, bold=True, align="L", gap=1.5)
    steps(list(en_t["steps"]), False, 10.5)
    rule(1.0, 3.0)

    # ---------------------------------------------------------------- the notes, the privacy notice, the foot
    for s in sentences(he_t["note"]):
        line(s, 10, hebrew=True, color=GREY)
    pdf.ln(0.8)
    for s in sentences(en_t["note"]):
        line(s, 9.5, hebrew=False, color=GREY)
    notice = str(model.get("privacy_notice_url") or "")
    if notice:
        pdf.ln(2.0)
        line(f'{he_t["privacy"].rstrip(":")} · {en_t["privacy"].rstrip(":")}', 9, hebrew=True, color=GREY)
        line(notice, 9, hebrew=False, color=NAVY)
    fits = pdf.get_y() <= FOOT_Y - 2.0 and pdf.page_no() == 1
    rtl()
    pdf.set_font("HeeboHe", "", 9)
    pdf.set_text_color(*GREY)
    pdf.set_xy(MARGIN, FOOT_Y)
    pdf.cell(width, 5, he_t["foot"], align="R")
    ltr()
    pdf.set_font("HeeboLa", "", 9)
    pdf.set_xy(MARGIN, FOOT_Y)
    pdf.cell(width, 5, en_t["foot"], align="L")
    return pdf, fits


def run_job(job: dict[str, Any]) -> tuple[bytes, str]:
    return render_fpdf2(job["model"], int(job.get("max_pages") or 1)), "fpdf2"


def main() -> int:
    return child_main(run_job)


if __name__ == "__main__":
    os.environ.setdefault("HOME", "/tmp")
    raise SystemExit(main())
