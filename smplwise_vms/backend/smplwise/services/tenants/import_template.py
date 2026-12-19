"""TENANTS-IMPORT-TEMPLATE-2740: the downloadable template of the resident import (docs/changes/TENANTS-IMPORT-TEMPLATE-2740.md).

The header row names EVERY column the importer reads, in the screen's language, taken from the importer's own table
(`importer.COLUMN_NAMES`, the one `map_columns` reads through `ALIASES`): a column added there reaches the template by itself, and the
template never writes a name the importer does not know. A column's header is its first name in that language; the unit column takes
the site kind's own word (`vocabulary.word("unit", ...)`: דירה / יחידה, Apartment / Unit) when the importer knows that word. English
headers are written with a capital first letter (the importer compares names case-folded).

Under the header, one sample row that the import accepts as it is (tests/test_tenants_import_template_2740.py imports the file):
invented values only - the name says it is a sample, the number is from the invented 050-000-0xxx block of the tests, the note says
to replace or delete the row; the extra-units cell is empty (an extra unit must exist in the building or be created by another row).
The building cell is the building's own name (a name a spreadsheet would read as a formula is left out). The card cells follow the
caller's card right, the import's own rule (`importer.CARD_MODES`): without card rights the row holds no card field, without the
numbers it holds no number - so the row imports for the person who downloaded it.

Two formats, the two the import reads: Excel (xlsx, written here with the standard library as the importer reads it - no new
dependency; a right-to-left sheet for Hebrew, the header bold and frozen, the columns formatted as text so a number keeps its leading
zero) and CSV (UTF-8 with a BOM, comma, CRLF: what Excel opens with the Hebrew intact). Nothing of the moment goes into the file (the
archive dates are fixed), so the same template is the same bytes."""
from __future__ import annotations

import csv
import io
import zipfile
from xml.sax.saxutils import escape, quoteattr

from . import export_cells, importer, vocabulary

LANGS: tuple[str, ...] = ("he", "en")
FORMATS: tuple[str, ...] = ("xlsx", "csv")
MEDIA: dict[str, str] = {"xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "csv": "text/csv; charset=utf-8"}
SAMPLE_PHONE = "050-000-0101"  # the invented block of the tests (tests/tenants_gate_world.py)
# the card fields of a row (refused to a caller without card rights, importer `cards_not_allowed`); the number is the `names` mode's
CARD_FIELDS = frozenset({"name", "phone", "role", "lang", "wa_consent", "marketing_consent", "note", "extra_units"})
_FORMULA_START = ("=", "+", "-", "@", "\t", "\r", "\n")
_ZIP_TIME = (2026, 1, 1, 0, 0, 0)
_SHEET_BAD = str.maketrans({c: " " for c in "[]:*?/\\"})

# The sample row per language; a pair is (residential or mixed, commercial). A column without a value here is an empty cell.
SAMPLE: dict[str, dict[str, str | tuple[str, str]]] = {
    "he": {"floor": "1", "unit": "1", "kind": ("דירה", "משרד"), "entrance": "א", "name": ("דייר לדוגמה", "עסק לדוגמה"), "phone": SAMPLE_PHONE,
           "role": ("בעלים", "עסק"), "lang": "עברית", "wa_consent": "כן", "marketing_consent": "לא",
           "note": "שורת דוגמה: מחליפים אותה בנתונים או מוחקים אותה לפני הייבוא", "area": "85.5"},
    "en": {"floor": "1", "unit": "1", "kind": ("Apartment", "Office"), "entrance": "A", "name": ("Sample Resident", "Sample Business"),
           "phone": SAMPLE_PHONE, "role": ("Owner", "Business"), "lang": "English", "wa_consent": "Yes", "marketing_consent": "No",
           "note": "Sample row: replace it with your data or delete it before importing", "area": "85.5"},
}


def _of_lang(name: str, lang: str) -> bool:
    hebrew = any("֐" <= ch <= "׿" for ch in name)
    return hebrew if lang == "he" else (not hebrew and name.isascii())


def _check(lang: str, cards: str = "full") -> None:
    if lang not in LANGS:
        raise ValueError(lang)
    if cards not in importer.CARD_MODES:
        raise ValueError(cards)


def headers(lang: str, site_kind: str = "residential") -> list[tuple[str, str]]:
    """(field, header) for every column the importer reads, in the importer's order, each named in `lang` from its own table."""
    _check(lang)
    out: list[tuple[str, str]] = []
    for field, names in importer.COLUMN_NAMES.items():
        name = next((n for n in names if _of_lang(n, lang)), names[0])
        if field == "unit":
            word = vocabulary.word("unit", site_kind, lang)
            if importer.field_of(word) == "unit":
                name = word
        out.append((field, name[:1].upper() + name[1:] if lang == "en" else name))
    return out


def sample_row(lang: str, site_kind: str = "residential", *, cards: str = "full", building_name: str = "") -> dict[str, str]:
    """{field: cell} of the sample row - every column of `headers`, card cells as the caller's card right allows."""
    _check(lang, cards)
    pick = 1 if site_kind == "commercial" else 0
    out: dict[str, str] = {}
    for field in importer.COLUMN_NAMES:
        value = SAMPLE[lang].get(field, "")
        value = value[pick] if isinstance(value, tuple) else value
        if (cards == "none" and field in CARD_FIELDS) or (cards == "names" and field == "phone"):
            value = ""
        out[field] = value
    name = (building_name or "").strip()
    # RELEASE-2740-TRAIN: also a name the module's cell guard would change (a full-width starter, a direction mark or a zero-width space
    # before one), so the row still imports as it is and no name reaches the file as a formula
    formula = name.startswith(_FORMULA_START) or export_cells.cell(name) != name
    out["building"] = "" if not name or formula or len(name) > importer.MAX_CELL else name
    return out


def table(lang: str, site_kind: str = "residential", *, cards: str = "full", building_name: str = "") -> list[list[str]]:
    """The header row and the sample row."""
    head = headers(lang, site_kind)
    row = sample_row(lang, site_kind, cards=cards, building_name=building_name)
    return [[name for _f, name in head], [row[f] for f, _n in head]]


def to_csv(rows: list[list[str]]) -> bytes:
    buf = io.StringIO(newline="")
    csv.writer(buf, lineterminator="\r\n").writerows(rows)
    return ("﻿" + buf.getvalue()).encode("utf-8")


def _ref(col: int, row: int) -> str:
    letters = ""
    n = col + 1
    while n:
        n, r = divmod(n - 1, 26)
        letters = chr(65 + r) + letters
    return f"{letters}{row}"


_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
_PKG = "http://schemas.openxmlformats.org/package/2006/relationships"
_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
_STYLES = (f'<styleSheet xmlns="{_NS}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font>'
           '</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
           '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
           '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
           '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
           '<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>'
           '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
           '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')


def to_xlsx(rows: list[list[str]], *, sheet: str, rtl: bool) -> bytes:
    """A minimal Excel package of one sheet: inline text cells (style 1 = the bold header, 2 = text), every column text-formatted."""
    width = max((len(r) for r in rows), default=1)
    sheet = (sheet.translate(_SHEET_BAD).strip() or "Sheet1")[:31]
    body = []
    for r, line in enumerate(rows, start=1):
        cells = "".join(f'<c r="{_ref(c, r)}" s="{1 if r == 1 else 2}" t="inlineStr"><is><t>{escape(v)}</t></is></c>'
                        for c, v in enumerate(line) if v)
        body.append(f'<row r="{r}">{cells}</row>')
    chars = [max((len(r[c]) for r in rows if c < len(r)), default=0) for c in range(width)]
    widths = "".join(f'<col min="{c + 1}" max="{c + 1}" width="{min(40, max(10, n + 3))}" style="2" customWidth="1"/>' for c, n in enumerate(chars))
    direction = ' rightToLeft="1"' if rtl else ""
    view = (f'<sheetViews><sheetView workbookViewId="0"{direction}>'
            '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView></sheetViews>')
    parts: dict[str, str] = {
        "[Content_Types].xml": (
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'),
        "_rels/.rels": (f'<Relationships xmlns="{_PKG}"><Relationship Id="rId1" Type="{_REL}/officeDocument" Target="xl/workbook.xml"/>'
                        '</Relationships>'),
        "xl/workbook.xml": (f'<workbook xmlns="{_NS}" xmlns:r="{_REL}"><bookViews><workbookView/></bookViews>'
                            f'<sheets><sheet name={quoteattr(sheet)} sheetId="1" r:id="rId1"/></sheets></workbook>'),
        "xl/_rels/workbook.xml.rels": (f'<Relationships xmlns="{_PKG}">'
                                       f'<Relationship Id="rId1" Type="{_REL}/worksheet" Target="worksheets/sheet1.xml"/>'
                                       f'<Relationship Id="rId2" Type="{_REL}/styles" Target="styles.xml"/></Relationships>'),
        "xl/styles.xml": _STYLES,
        "xl/worksheets/sheet1.xml": f'<worksheet xmlns="{_NS}">{view}<cols>{widths}</cols><sheetData>{"".join(body)}</sheetData></worksheet>',
    }
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, text in parts.items():
            info = zipfile.ZipInfo(name, date_time=_ZIP_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, _HEAD + text)
    return buf.getvalue()


def build(fmt: str, lang: str, site_kind: str = "residential", *, cards: str = "full", building_name: str = "") -> bytes:
    """The template file: `fmt` xlsx | csv, the header in `lang`, the sample row for the caller's card right."""
    if fmt not in FORMATS:
        raise ValueError(fmt)
    # RELEASE-2740-TRAIN: every cell through the module's guard (tests/test_tenants_core_2690.py), like every other file it writes
    rows = [export_cells.row(r) for r in table(lang, site_kind, cards=cards, building_name=building_name)]
    if fmt == "csv":
        return to_csv(rows)
    return to_xlsx(rows, sheet=vocabulary.word("residents", site_kind, lang), rtl=lang == "he")


def file_name(fmt: str) -> str:
    """The download's ASCII name (the screen saves it under its own words: tenants/tenants-import.ts)."""
    return f"tenants-import-template.{fmt}"
