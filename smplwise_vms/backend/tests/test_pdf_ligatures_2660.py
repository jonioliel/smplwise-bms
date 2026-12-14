"""TEXTS-FLAKES-2660: the fallback PDF engine (fpdf2) printed "Lfit" for "Lift" inside a Hebrew line.

Every Hebrew page forced the Hebrew script on the shaping engine. HarfBuzz shapes a run in the native direction of its script, so it turned
the Latin run around ("tfiL"), joined the "fi" it then saw, and turned the result back: "L", "fi", "t". The joined pair stands for the
right two letters in the text layer ("if"), so copying the line gave "Lift" while the paper said "Lfit". These tests read the glyphs."""
from __future__ import annotations

import ast
from pathlib import Path

import pytest

import smplwise
from smplwise.services import pdf_shaping
from smplwise.services.bill_pdf_engine import FONT_DIR

pytest.importorskip("fpdf")
pytest.importorskip("uharfbuzz")

LATIN = {"400": "Heebo-la-400.ttf", "700": "Heebo-la-700.ttf"}


def ligatures(path: Path) -> dict[str, str]:
    """Glyph name -> the letters it shows, for every Latin ligature of the font ("fi", "ff", "ffi" ...)."""
    from fontTools.ttLib import TTFont

    font = TTFont(str(path))
    chars = {g: chr(c) for c, g in font.getBestCmap().items() if c < 0xFB00}
    out: dict[str, str] = {}
    for lookup in font["GSUB"].table.LookupList.Lookup if "GSUB" in font else ():
        for sub in lookup.SubTable:
            sub = getattr(sub, "ExtSubTable", sub)
            for first, ligs in getattr(sub, "ligatures", {}).items():
                for lig in ligs:
                    letters = [chars.get(g, "") for g in (first, *lig.Component)]
                    if all(len(x) == 1 and x.isascii() and x.isalpha() for x in letters):
                        out[lig.LigGlyph] = "".join(letters)
    return out


@pytest.fixture()
def shaped(monkeypatch):
    """[(the text of a run, the letters its glyphs show in drawing order)] of every run handed to the shaping engine."""
    from fpdf.fonts import TTFFont

    real, seen = TTFFont.perform_harfbuzz_shaping, []

    def spy(self, text, size, params):
        infos, positions = real(self, text, size, params)
        if text.isascii() and any(c.isalpha() for c in text):
            names = {g: chr(c) for c, g in self.ttfont.getBestCmap().items()}
            names.update(ligatures(Path(self.ttffile)))
            seen.append((text, "".join(names.get(self.ttfont.getGlyphName(i.codepoint), "?") for i in infos)))
        return infos, positions

    monkeypatch.setattr(TTFFont, "perform_harfbuzz_shaping", spy)
    return seen


def hebrew_page():
    from fpdf import FPDF

    pdf = FPDF(format="A4")
    for style, weight in (("", "400"), ("B", "700")):
        pdf.add_font("HeeboHe", style=style, fname=str(FONT_DIR / f"Heebo-he-{weight}.ttf"))
        pdf.add_font("HeeboLa", style=style, fname=str(FONT_DIR / LATIN[weight]))
    pdf.set_fallback_fonts(["HeeboLa"])
    pdf.set_text_shaping(**pdf_shaping.HEBREW)
    pdf.add_page()
    return pdf


def test_the_font_joins_letters_at_all():
    for name in LATIN.values():
        assert {"fi", "ff"} <= set(ligatures(FONT_DIR / name).values()), name


@pytest.mark.parametrize("weight", ["400", "700"])
@pytest.mark.parametrize("draw", ["cell", "multi_cell"])
def test_every_latin_ligature_reads_right_inside_a_hebrew_line(shaped, weight, draw):
    """Each joined group of the font as it is and turned around ("fi" and "if"), and whole words with both."""
    groups = sorted(set(ligatures(FONT_DIR / LATIN[weight]).values()))
    names = ["Lift", "Office", "Shelf", "Tariff", "Wolf", "Cliff flat", *(f"a{g}b" for g in groups), *(f"a{g[::-1]}b" for g in groups)]
    pdf = hebrew_page()
    pdf.set_font("HeeboHe", "B" if weight == "700" else "", 11)
    for name in names:
        getattr(pdf, draw)(180, 6, f"מעלית {name} 2 בבניין", align="R", new_x="LMARGIN", new_y="NEXT")
    wrong = sorted({f"{t} -> {g}" for t, g in shaped if g.replace("?", "") != t.replace(" ", "") and g != t})
    assert wrong == []
    assert {n.split()[0] for n in names} <= {t for t, _ in shaped}


def test_the_hebrew_around_it_still_runs_right_to_left():
    """The same line read back: the Hebrew words in reading order, the name and its number between them."""
    pymupdf = pytest.importorskip("pymupdf")
    pdf = hebrew_page()
    pdf.set_font("HeeboHe", "", 11)
    pdf.cell(180, 6, "מעלית Lift 2 (בניין) קומה", align="R")
    page = pymupdf.open(stream=bytes(pdf.output()), filetype="pdf")[0]
    words = sorted(page.get_text("words"), key=lambda x: -x[0])
    assert [w[4] for w in words] == ["מעלית", "2", "Lift", "(", "בניין", ")", "קומה"]


def test_the_handover_report_prints_the_name(settings, shaped):
    """The whole report through the real fallback engine, a camera and a recorder with such names."""
    from fastapi.testclient import TestClient

    from smplwise.db import Database, new_id, now_iso
    from smplwise.main import create_app
    from smplwise.services import site_handover_engine as eng
    from smplwise.services import site_handover_pdf as hpdf

    got: dict = {}
    hpdf.set_renderer(lambda model, pictures: got.update(model=model) or b"%PDF-1.4 fake")
    try:
        client = TestClient(create_app(settings))
        client.get("/api/v1/me")
        with Database(settings.db_path).connection() as conn:
            conn.execute("INSERT INTO recorders(id, name, created_at, vendor, enabled, sort_order) VALUES ('nvr-1', 'מקליט Shelf', ?, 'hikvision', 1, 1)", (now_iso(),))
            conn.execute("INSERT INTO cameras(id, recorder_id, channel, alias, enabled, sort_order, capabilities_json, created_at, updated_at) VALUES (?, 'nvr-1', 1, ?, 1, 1, '{}', ?, ?)",
                         (new_id(), "מצלמה Lift 2", now_iso(), now_iso()))
        assert client.get("/api/v1/reports/handover.pdf?lang=he&copy=installer").status_code == 200
    finally:
        hpdf.set_renderer(None)
    eng.render_fpdf2(got["model"], {})
    runs = {t.strip(): g.strip() for t, g in shaped}
    assert runs.get("Lift") == "Lift" and runs.get("Shelf") == "Shelf", {k: v for k, v in runs.items() if k != v}


def test_no_engine_forces_a_script_on_the_shaping_engine():
    """Every Hebrew page takes its settings from pdf_shaping.HEBREW."""
    root, found = Path(smplwise.__file__).resolve().parent, []
    for path in sorted(root.rglob("*.py")):
        text = path.read_text(encoding="utf-8")
        if "set_text_shaping" not in text:
            continue
        found += [f"{path.name}:{n.lineno}" for n in ast.walk(ast.parse(text))
                  if (isinstance(n, ast.keyword) and n.arg == "script") or (isinstance(n, ast.Constant) and n.value == "hebr")]
    assert found == []
    assert "script" not in pdf_shaping.HEBREW
