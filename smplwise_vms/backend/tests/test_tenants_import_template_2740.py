"""TENANTS-IMPORT-TEMPLATE-2740 (docs/changes/TENANTS-IMPORT-TEMPLATE-2740.md): the resident import offers a template to download - an
Excel (xlsx) or CSV file whose header row names every column the import reads, in the screen's language, and one sample row the
import accepts as it is.

The check runs both ways: the template is imported through the real preview, and it fails when a column the importer reads is missing
from the template, and when a template column is one the importer does not read. The header names come from the importer's own table
(a column added there reaches the template by itself). Negative first: module off = 404; the committee may not download (audited 403),
another building answers 404, a format or language that is not offered is refused. Invented values only: the sample number is from the
050-000-0xxx block of the tests, no real name. No device, phone or network."""
from __future__ import annotations

import io
import zipfile

import pytest
import test_tenants_import_2690 as base
from test_tenants_import_2690 import API, apply, h, preview, rows, turn_on

from smplwise.services.tenants import importer

w = base.w  # the world of the import tests (a fixture: pytest finds it by this name)
HEBREW = range(0x0590, 0x0600)


def download(w, fmt: str = "xlsx", lang: str = "he", user: str | None = "mara", expect: int = 200, building: str | None = None):
    params = {"building_id": building or w["ids"]["building"], "format": fmt, "lang": lang}
    r = w["c"].get(f"{API}/tenants/import/template", params=params, headers=h(user))
    assert r.status_code == expect, r.text
    return r


def read_back(data: bytes) -> list[list[str]]:
    """The file as the importer itself reads it (header first)."""
    return importer.read_table(data)[1]


def mismatch(header: list[str]) -> tuple[list[str], list[str]]:
    """(fields the importer reads that no header names, headers the importer does not read) - the two-way check."""
    named = [importer.field_of(x) for x in header]
    accepted = sorted(set(importer.ALIASES.values()))
    return [f for f in accepted if f not in named], [x for x, f in zip(header, named) if f is None]


def is_hebrew(text: str) -> bool:
    return any(ord(ch) in HEBREW for ch in text)


def set_kind(w, kind: str) -> None:
    rev = w["c"].get(f"{API}/tenants/settings").json()["revision"]
    r = w["c"].put(f"{API}/tenants/settings", json={"revision": rev, "values": {"site.kind": kind}})
    assert r.status_code == 200, r.text


# ---------------------------------------------------------------- negative first

def test_module_off_answers_404(w):
    for user in (None, "mara"):
        r = download(w, user=user, expect=404)
        assert r.json()["code"] == "not_found", r.text


def test_the_committee_may_not_download_and_other_buildings_answer_404(w):
    turn_on(w)
    download(w, user="kobi", expect=403)
    assert rows(w, "SELECT id FROM audit_log WHERE action = 'tenants.structure' AND decision = 'denied'")
    for user in ("bmgr", "olga"):
        download(w, user=user, expect=404)
    download(w, user="mara", building="0123456789abcdef", expect=404)


@pytest.mark.parametrize("params", [{"format": "xls"}, {"format": "pdf"}, {"lang": "fr"}, {"lang": ""}])
def test_a_format_or_language_that_is_not_offered_is_refused(w, params):
    turn_on(w)
    r = w["c"].get(f"{API}/tenants/import/template", params={"building_id": w["ids"]["building"], **params}, headers=h("mara"))
    assert r.status_code == 422, r.text


def test_the_building_is_required(w):
    turn_on(w)
    r = w["c"].get(f"{API}/tenants/import/template", params={"format": "xlsx"}, headers=h("mara"))
    assert r.status_code == 422, r.text


# ---------------------------------------------------------------- the two-way check

@pytest.mark.parametrize("fmt", ["xlsx", "csv"])
@pytest.mark.parametrize("lang", ["he", "en"])
def test_the_template_names_every_column_the_import_reads_and_nothing_else(w, fmt, lang):
    turn_on(w)
    data = download(w, fmt, lang).content
    header = read_back(data)[0]
    missing, unknown = mismatch(header)
    assert missing == [], f"columns the importer reads that the template does not name: {missing}"
    assert unknown == [], f"template columns the importer does not read: {unknown}"
    assert len(header) == len(set(importer.ALIASES.values())), "each column once"
    p = preview(w, data, user="mara")  # the import itself reads the file
    assert [c["field"] for c in p["columns"]] == [importer.field_of(x) for x in header]
    assert all(c["field"] for c in p["columns"]), "no template column is ignored by the import"
    if lang == "he":
        assert all(is_hebrew(x) for x in header), header
    else:
        assert all(x.isascii() and not is_hebrew(x) for x in header), header


def test_the_check_fails_when_a_column_is_missing_or_unknown():
    from smplwise.services.tenants import import_template

    header = [name for _f, name in import_template.headers("he")]
    assert mismatch(header) == ([], [])
    dropped = importer.field_of(header[-1])
    assert mismatch(header[:-1]) == ([dropped], []), "a column the importer reads, missing from the template, fails the check"
    assert mismatch([*header, "קוד דלת"]) == ([], ["קוד דלת"]), "a template column the importer does not read fails the check"


def test_a_column_added_to_the_importer_reaches_the_template_by_itself(monkeypatch):
    from smplwise.services.tenants import import_template

    monkeypatch.setitem(importer.COLUMN_NAMES, "parking", ("חניה", "מספר חניה", "parking", "parking spot"))
    for name in ("חניה", "מספר חניה", "parking", "parking spot"):
        monkeypatch.setitem(importer.ALIASES, name, "parking")
    assert ("parking", "חניה") in import_template.headers("he")
    assert ("parking", "Parking") in import_template.headers("en")
    assert mismatch([name for _f, name in import_template.headers("en")]) == ([], [])


def test_the_header_names_come_from_the_importer_table():
    from smplwise.services.tenants import import_template

    for lang in ("he", "en"):
        for field, name in import_template.headers(lang):
            assert importer.field_of(name) == field, (lang, field, name)
            assert name.casefold() in [n.casefold() for n in importer.COLUMN_NAMES[field]], (lang, field, name)


def test_the_unit_column_takes_the_site_word(w):
    turn_on(w)
    assert read_back(download(w, "csv", "he").content)[0][2] == "דירה"
    assert read_back(download(w, "csv", "en").content)[0][2] == "Apartment"
    set_kind(w, "commercial")
    assert read_back(download(w, "csv", "he").content)[0][2] == "יחידה"
    assert read_back(download(w, "csv", "en").content)[0][2] == "Unit"


# ---------------------------------------------------------------- the sample row

@pytest.mark.parametrize("fmt", ["xlsx", "csv"])
@pytest.mark.parametrize("lang", ["he", "en"])
@pytest.mark.parametrize("kind", ["residential", "commercial"])
def test_the_sample_row_imports_as_it_is(w, fmt, lang, kind):
    turn_on(w)
    if kind != "residential":
        set_kind(w, kind)
    data = download(w, fmt, lang).content
    table = read_back(data)
    assert len(table) == 2, "the header and one sample row"
    p = preview(w, data, user="mara")
    assert p["totals"]["errors"] == 0 and p["totals"]["rows"] == 1, p["rows"]
    row = p["rows"][0]
    assert row["errors"] == [] and row["warnings"] == [] and row["action"] == "create", row
    assert set(row["sets"]) >= {"wa_consent", "marketing_consent", "note", "area"}, row["sets"]
    assert p["can_apply"] is True
    done = apply(w, p["plan_id"], user="mara")
    assert done["totals"]["errors"] == 0 and done["totals"]["cards_new"] == 1
    unit = rows(w, "SELECT label, kind, entrance, area_centi FROM tenant_units")
    assert unit == [{"label": "1", "kind": "office" if kind == "commercial" else "apartment", "entrance": "א" if lang == "he" else "A",
                     "area_centi": 8550}]
    card = rows(w, "SELECT name, role, lang, phone, wa_consent, marketing_consent FROM tenant_cards")
    assert len(card) == 1 and card[0]["phone"] == "972500000101"
    assert card[0]["role"] == ("business" if kind == "commercial" else "owner") and card[0]["lang"] == lang
    assert (card[0]["wa_consent"], card[0]["marketing_consent"]) == ("yes", "no")


def test_the_sample_row_holds_invented_values_only(w):
    from smplwise.services.tenants import import_template

    turn_on(w)
    for lang in ("he", "en"):
        table = read_back(download(w, "csv", lang).content)
        cell = dict(zip((importer.field_of(x) for x in table[0]), table[1]))
        assert cell["phone"] == import_template.SAMPLE_PHONE == "050-000-0101", "the invented block of the tests"
        assert ("לדוגמה" if lang == "he" else "Sample") in cell["name"]
        assert ("דוגמה" if lang == "he" else "Sample") in cell["note"]
        assert cell["building"] == "מבנה א", "the building's own name, so the row belongs to it"
        assert cell["extra_units"] == "", "an extra unit must exist in the building: left empty"


@pytest.mark.parametrize("mode", importer.CARD_MODES)
def test_the_sample_row_follows_the_card_right(w, mode):
    """A caller without card rights gets a sample without card fields, one who does not see numbers a sample without a number -
    the import's own rule, so the row imports for that caller too (the header still names every column)."""
    from smplwise.services.tenants import import_template

    turn_on(w)
    for lang in ("he", "en"):
        data = import_template.build("xlsx", lang, "residential", cards=mode, building_name="מבנה א")
        header, sample = read_back(data)
        assert mismatch(header) == ([], [])
        cell = dict(zip((importer.field_of(x) for x in header), sample + [""] * (len(header) - len(sample))))
        assert bool(cell["phone"]) == (mode == "full") and bool(cell["name"]) == (mode != "none")
        with w["db"].connection() as conn:
            out = importer.preview(conn, w["ids"]["building"], "מבנה א", data, user_id="dev-mara", cards=mode)
        assert out["totals"]["errors"] == 0, out["rows"]


def test_a_building_name_that_reads_as_a_formula_is_left_out():
    from smplwise.services.tenants import import_template

    for name in ("=HYPERLINK(1)", "+1", "-1", "@x", ""):
        assert import_template.sample_row("he", building_name=name)["building"] == ""
    assert import_template.sample_row("he", building_name="מבנה א")["building"] == "מבנה א"


def test_every_cell_goes_through_the_modules_cell_guard(monkeypatch):
    """RELEASE-2740-TRAIN (tests/test_tenants_core_2690.py: every Tenant Relations file that writes a CSV or a spreadsheet goes through
    export_cells). A name the shared guard reads as a formula - a full-width starter, or a direction mark or a zero-width space before
    `=` - is left out of the sample row like `=...` (so the row still imports as it is), and no cell of either file is written raw."""
    from smplwise.services.tenants import export_cells, import_template

    for name in ("＝HYPERLINK(1)", "\u200f=1+1", "\u200b+1", "＠x"):
        assert import_template.sample_row("he", building_name=name)["building"] == "", repr(name)
    seen: list[list[str]] = []
    real = export_cells.row
    monkeypatch.setattr(export_cells, "row", lambda values: seen.append(list(values)) or real(values))
    for fmt in import_template.FORMATS:
        seen.clear()
        import_template.build(fmt, "he", building_name="מבנה א")
        assert seen == import_template.table("he", building_name="מבנה א"), fmt


# ---------------------------------------------------------------- the files

def test_the_files_are_what_excel_opens(w):
    turn_on(w)
    x = download(w, "xlsx", "he")
    assert x.headers["content-type"] == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    assert x.headers["content-disposition"].startswith("attachment;") and x.headers["cache-control"] == "private, no-store"
    with zipfile.ZipFile(io.BytesIO(x.content)) as z:
        names = set(z.namelist())
        assert {"[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/worksheets/sheet1.xml",
                "xl/styles.xml"} <= names
        types = z.read("[Content_Types].xml").decode()
        assert "spreadsheetml.sheet.main+xml" in types and "spreadsheetml.worksheet+xml" in types and "spreadsheetml.styles+xml" in types
        assert 'rightToLeft="1"' in z.read("xl/worksheets/sheet1.xml").decode(), "a Hebrew sheet reads right to left"
    assert importer.read_table(x.content)[2] == "דיירים", "the sheet is named by the site word"
    with zipfile.ZipFile(io.BytesIO(download(w, "xlsx", "en").content)) as z:
        assert 'rightToLeft="1"' not in z.read("xl/worksheets/sheet1.xml").decode()
    c = download(w, "csv", "he")
    assert c.headers["content-type"].startswith("text/csv") and c.headers["content-disposition"].startswith("attachment;")
    assert c.content.startswith(b"\xef\xbb\xbf"), "UTF-8 with a BOM: Excel opens the Hebrew intact"
    assert c.content.count(b"\r\n") == 2, "the header and the sample, CRLF"
    assert download(w, "xlsx", "he").content == x.content, "the same template every time (nothing of the moment inside)"
