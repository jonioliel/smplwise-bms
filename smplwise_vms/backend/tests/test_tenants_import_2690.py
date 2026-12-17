"""TENANTS-STRUCT-2690 (docs/changes/TENANTS-STRUCT-2690.md; design docs/changes/CR-TENANTS-2690.md sections 8.1 "Import", 13
"Structure", 15.3): the CSV / Excel import of floors, units and resident cards - a preview that shows what will be created and which
rows are wrong before anything is stored, then an apply of exactly that preview, refused when the building changed in between.

Negative first: module off = 404; the committee may not import (audited 403), another building answers 404; the file-level refusals
(no floor or unit column, a duplicated column, an empty file, an old binary .xls, broken bytes, an encoding that is none of the
supported ones), the caps (bytes, rows, cells, an Excel package that inflates too far or carries a document type declaration); every
bad row is listed with its reason and never written; a stale, used, foreign or expired preview writes nothing. Then: Hebrew in
UTF-8 / UTF-8 with BOM / UTF-16 / Windows-1255 with comma, semicolon or tab gives one plan; an Excel file gives the same plan; a
formula-like cell is stored as the literal text; a re-import updates by phone number and changes nothing else; no full phone number
leaves in a preview. Fakes only: no network, no phone."""
from __future__ import annotations

import io
import json
import zipfile
from xml.sax.saxutils import escape

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database
from smplwise.main import create_app

API = "/api/v1"
HEADER = "בניין,קומה,דירה,שם,טלפון,תפקיד"
GOOD = [
    "מבנה א,2,5,דנה כהן,050-1234567,בעלים",
    "מבנה א,2,6,רון לוי,052-7654321,שוכר",
    "מבנה א,4,41,נועה אבן,054-1111111,",
    "מבנה א,3,9,,,",
]


@pytest.fixture()
def w(settings):
    c = TestClient(create_app(settings))
    c.get(f"{API}/me")  # joni bootstraps as system_admin
    ids = seed_tree(c)
    other = c.post(f"{API}/sites/{ids['site']}/buildings", json={"name": "מבנה ב"}).json()
    f1 = c.post(f"{API}/buildings/{other['id']}/floors", json={"name": "קומה 1", "level": 1}).json()
    ids.update(building_b=other["id"], floor_b1=f1["id"])
    world = {"c": c, "db": Database(settings.db_path), "settings": settings, "ids": ids}
    bind(c, settings, "mara", "tenants_manager", "building", ids["building"])
    bind(c, settings, "kobi", "tenants_committee", "building", ids["building"])
    bind(c, settings, "bmgr", "tenants_manager", "building", other["id"])
    bind(c, settings, "olga", "operator", "installation", "*")
    bind(c, settings, "tali", "tenants_treasurer", "building", ids["building"])  # the chairperson: no structure editor (owner Q23)
    return world


def turn_on(w) -> None:
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO settings(key, value) VALUES ('tenants.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = excluded.value")


def h(user: str | None) -> dict[str, str]:
    return as_user(user) if user else {}


def csv_bytes(lines: list[str], encoding: str = "utf-8", sep: str = ",") -> bytes:
    return "\r\n".join(line.replace(",", sep) for line in lines).encode(encoding)


def preview(w, data: bytes, user: str | None = None, expect: int = 200, building: str | None = None, word: str = "קומה") -> dict:
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": building or w["ids"]["building"], "floor_word": word},
                    content=data, headers={**h(user), "Content-Type": "application/octet-stream"})
    assert r.status_code == expect, r.text
    return r.json()


def apply(w, plan_id: str, user: str | None = None, expect: int = 200) -> dict:
    r = w["c"].post(f"{API}/tenants/import/apply", json={"plan_id": plan_id}, headers=h(user))
    assert r.status_code == expect, r.text
    return r.json()


def rows(w, sql: str, *args) -> list[dict]:
    with w["db"].connection(mode="read") as conn:
        return [dict(r) for r in conn.execute(sql, args).fetchall()]


def counts(w) -> tuple[int, int, int, int]:
    one = lambda sql: rows(w, sql)[0]["n"]  # noqa: E731
    return (one("SELECT COUNT(*) AS n FROM floors WHERE deleted_at IS NULL"), one("SELECT COUNT(*) AS n FROM tenant_units"),
            one("SELECT COUNT(*) AS n FROM tenant_cards"), one("SELECT COUNT(*) AS n FROM tenant_activity"))


def by_row(p: dict) -> dict[int, dict]:
    return {r["row"]: r for r in p["rows"]}


def xlsx(table: list[list], formulas: dict[str, str] | None = None, extra_parts: dict[str, bytes] | None = None,
         doctype: bool = False) -> bytes:
    """A minimal Excel package: shared strings for text, numbers as numbers, `formulas` {"D3": "1+2"} as formula cells."""
    shared: list[str] = []
    cells_xml = []
    for r, line in enumerate(table, start=1):
        cs = []
        for col, value in enumerate(line):
            ref = f"{chr(65 + col)}{r}"
            if formulas and ref in formulas:
                cs.append(f'<c r="{ref}" t="str"><f>{escape(formulas[ref])}</f><v>7</v></c>')
            elif value is None or value == "":
                continue
            elif isinstance(value, (int, float)):
                cs.append(f'<c r="{ref}"><v>{value}</v></c>')
            else:
                shared.append(str(value))
                cs.append(f'<c r="{ref}" t="s"><v>{len(shared) - 1}</v></c>')
        cells_xml.append(f'<row r="{r}">{"".join(cs)}</row>')
    dt = '<!DOCTYPE x [<!ENTITY a "aaaa">]>' if doctype else ""
    parts = {
        "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                               '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                               '<Default Extension="xml" ContentType="application/xml"/></Types>',
        "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                       '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        "xl/workbook.xml": '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
                           'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
                           '<sheet name="דיירים" sheetId="1" r:id="rId7"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                                      '<Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
                                      '</Relationships>',
        "xl/sharedStrings.xml": '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                                + "".join(f"<si><t>{escape(s)}</t></si>" for s in shared) + "</sst>",
        "xl/worksheets/sheet1.xml": f'<?xml version="1.0" encoding="UTF-8"?>{dt}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                                    f'<sheetData>{"".join(cells_xml)}</sheetData></worksheet>',
    }
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, text in parts.items():
            z.writestr(name, text)
        for name, data in (extra_parts or {}).items():
            z.writestr(name, data)
    return buf.getvalue()


# ---------------------------------------------------------------- negative first

def test_module_off_answers_404_and_reads_no_file(w):
    for user in (None, "mara"):
        r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=csv_bytes([HEADER, *GOOD]),
                        headers=h(user))
        assert r.status_code == 404 and r.json()["code"] == "not_found", r.text
        r = w["c"].post(f"{API}/tenants/import/apply", json={"plan_id": "0123456789abcdef"}, headers=h(user))
        assert r.status_code == 404, r.text


def test_the_committee_may_not_import_and_other_buildings_answer_404(w):
    turn_on(w)
    data = csv_bytes([HEADER, *GOOD])
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=data, headers=h("kobi"))
    assert r.status_code == 403, r.text
    assert rows(w, "SELECT id FROM audit_log WHERE action = 'tenants.structure' AND decision = 'denied'")
    for user in ("bmgr", "olga"):
        r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=data, headers=h(user))
        assert r.status_code == 404, (user, r.text)
    p = preview(w, data, user="mara")
    for user in ("bmgr", "kobi", None):  # a preview belongs to the person who made it
        r = w["c"].post(f"{API}/tenants/import/apply", json={"plan_id": p["plan_id"]}, headers=h(user))
        assert r.status_code == 404, (user, r.text)
    assert counts(w)[1:3] == (0, 0)


def test_file_level_refusals(w):
    turn_on(w)
    before = counts(w)
    cases = [
        (csv_bytes(["בניין,שם,טלפון", "מבנה א,דנה,050-1234567"]), 422, "tenants_import_header"),  # no floor / unit column
        (csv_bytes(["קומה,דירה,טלפון,נייד", "2,5,050-1234567,050-1234567"]), 422, "tenants_import_header"),  # the phone column twice
        (b"", 422, "tenants_import_empty"),
        (csv_bytes([HEADER]), 422, "tenants_import_empty"),
        (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + b"\x00" * 600, 415, "tenants_import_format"),  # an old binary .xls
        (b"PK\x03\x04garbage-that-is-no-zip" * 10, 422, "tenants_import_invalid"),
        (b"\x00\x01\x02 binary \x00 bytes", 422, "tenants_import_invalid"),
        ("קומה,דירה\n2,5\n".encode("cp1255") + b"\xff\xfe\xd9", 422, "tenants_import_encoding"),
    ]
    for data, status, code in cases:
        r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=data)
        assert r.status_code == status and r.json()["code"] == code, (data[:30], r.text)
    assert counts(w) == before


def test_size_caps(w):
    from smplwise.services.tenants import importer

    turn_on(w)
    row = "מבנה א,2,5,דנה כהן,050-1234567,בעלים" + " " * 200
    big = csv_bytes([HEADER] + [row] * (importer.MAX_FILE_BYTES // len(row.encode()) + 20))
    assert importer.MAX_FILE_BYTES < len(big) < 1024 * 1024  # above the import's cap, below the app-wide request cap
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=big)
    assert r.status_code == 413 and r.json()["code"] == "tenants_import_too_large", r.text
    huge = big * 3  # far above: the app-wide request cap answers before the route reads a byte
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=huge)
    assert r.status_code == 413 and r.json()["code"] in ("payload_too_large", "tenants_import_too_large"), r.text
    many = csv_bytes(["קומה,דירה"] + [f"2,{n}" for n in range(importer.MAX_ROWS + 1)])
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=many)
    assert r.status_code == 413 and r.json()["code"] == "tenants_import_too_many_rows", r.text
    p = preview(w, csv_bytes(["קומה,דירה,שם", "2,5," + "א" * (importer.MAX_CELL + 1), "2,6,רון"]))
    assert by_row(p)[2]["errors"] == ["cell_too_long"] and by_row(p)[3]["action"] == "create"
    bomb = xlsx([["קומה", "דירה"], [2, 5]], extra_parts={"xl/media/pad.bin": b"\x00" * (importer.XLSX_MAX_INFLATED + 1)})
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=bomb)
    assert r.status_code in (413, 422) and r.json()["code"] in ("tenants_import_too_large", "tenants_import_invalid"), r.text
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]},
                    content=xlsx([["קומה", "דירה"], [2, 5]], doctype=True))
    assert r.status_code == 422 and r.json()["code"] == "tenants_import_invalid", r.text
    assert counts(w)[1:3] == (0, 0)


def test_bad_rows_are_listed_per_row_and_only_good_rows_are_written(w):
    turn_on(w)
    lines = [
        HEADER,
        "מבנה א,2,5,דנה כהן,050-1234567,בעלים",   # 2 ok
        "מבנה א,2,5,דנה כהן,050-1234567,בעלים",   # 3 the same person twice in one apartment
        "מבנה א,abc,7,אבי בן,,",                  # 4 not a floor
        "מבנה א,999,8,גל דור,,",                  # 5 a floor out of range
        "מבנה א,3,5,הדס ורד,,",                   # 6 apartment 5 is on floor 2
        "מבנה א,2,,זיו חן,,",                     # 7 no apartment
        "מבנה א,2,10,טל ים,12345,",               # 8 not a phone number
        "מבנה א,2,11,כרם לב,050-2222222,מלך",     # 9 not a role
        "מבנה א,2,12,,050-3333333,",              # 10 a number without a name
        "מבנה ב,2,13,מור נס,,",                   # 11 another building's row
        "מבנה א,2,14,נגה סהר,,",                  # 12 ok, a card without a phone (warning)
    ]
    p = preview(w, csv_bytes(lines))
    expected = {3: ["duplicate_row"], 4: ["floor_invalid"], 5: ["floor_range"], 6: ["unit_other_floor"], 7: ["unit_missing"],
                8: ["phone_invalid"], 9: ["role_invalid"], 10: ["name_missing"], 11: ["building_other"]}
    got = {n: r["errors"] for n, r in by_row(p).items() if r["errors"]}
    assert got == expected
    assert by_row(p)[2]["action"] == "create" and by_row(p)[12]["warnings"] == ["no_phone"]
    assert p["totals"]["errors"] == 9 and p["totals"]["cards_new"] == 2 and p["totals"]["units_new"] == 2
    done = apply(w, p["plan_id"])
    assert done["totals"]["cards_new"] == 2
    assert sorted(r["name"] for r in rows(w, "SELECT name FROM tenant_cards")) == ["דנה כהן", "נגה סהר"]
    assert sorted(r["label"] for r in rows(w, "SELECT label FROM tenant_units")) == ["14", "5"]


def test_the_apartment_phone_limit_is_held_per_row(w):
    turn_on(w)
    doc = w["c"].get(f"{API}/tenants/settings").json()
    w["c"].put(f"{API}/tenants/settings", json={"revision": doc["revision"], "buildings": {w["ids"]["building"]: {"pairing.phones_per_unit": 1}}})
    p = preview(w, csv_bytes(["קומה,דירה,שם,טלפון", "2,5,דנה,050-1234567", "2,5,רון,052-7654321", "2,6,רון,052-7654321"]))
    assert {n: r["errors"] for n, r in by_row(p).items()} == {2: [], 3: ["phone_limit"], 4: []}


def test_a_stale_preview_is_refused_and_writes_nothing(w):
    turn_on(w)
    data = csv_bytes([HEADER, *GOOD])
    p = preview(w, data)
    u = w["c"].post(f"{API}/tenants/units", json={"floor_id": w["ids"]["floor3"], "label": "77"}).json()["unit"]
    before = counts(w)
    r = w["c"].post(f"{API}/tenants/import/apply", json={"plan_id": p["plan_id"]})
    assert r.status_code == 409 and r.json()["code"] == "tenants_import_stale", r.text
    assert counts(w) == before
    # a card added in the building also makes a preview stale
    p = preview(w, data)
    w["c"].post(f"{API}/tenants/cards", json={"unit_id": u["id"], "name": "חדש", "role": "tenant"})
    before = counts(w)
    assert w["c"].post(f"{API}/tenants/import/apply", json={"plan_id": p["plan_id"]}).status_code == 409
    assert counts(w) == before


def test_a_used_or_expired_preview_answers_gone(w, monkeypatch):
    from smplwise.services.tenants import importer

    turn_on(w)
    p = preview(w, csv_bytes([HEADER, *GOOD]))
    apply(w, p["plan_id"])
    r = w["c"].post(f"{API}/tenants/import/apply", json={"plan_id": p["plan_id"]})
    assert r.status_code == 404 and r.json()["code"] == "tenants_import_gone", r.text
    p = preview(w, csv_bytes(["קומה,דירה", "3,30"]))
    now = importer._clock()
    monkeypatch.setattr(importer, "_clock", lambda: now + importer.PLAN_TTL_S + 1)
    r = w["c"].post(f"{API}/tenants/import/apply", json={"plan_id": p["plan_id"]})
    assert r.status_code == 404 and r.json()["code"] == "tenants_import_gone", r.text
    assert not rows(w, "SELECT id FROM tenant_units WHERE label = '30'")


# ---------------------------------------------------------------- the flow

def test_the_preview_shows_what_will_be_created_and_writes_nothing(w):
    turn_on(w)
    before = counts(w)
    p = preview(w, csv_bytes([HEADER, *GOOD]), user="mara")
    assert counts(w) == before
    assert p["totals"] == {"rows": 4, "floors_new": 1, "units_new": 4, "cards_new": 3, "cards_updated": 0, "unchanged": 0, "errors": 0,
                           "warnings": 0, "consents": 0, "notes": 0}  # TENANTS-ANSWERS-B-2690 Q24: no consent or note column in this file
    assert p["floors_new"] == [{"level": 4, "name": "קומה 4"}]
    assert sorted((u["level"], u["label"]) for u in p["units_new"]) == [(2, "5"), (2, "6"), (3, "9"), (4, "41")]
    assert [c["field"] for c in p["columns"]] == ["building", "floor", "unit", "name", "phone", "role"]
    assert by_row(p)[4]["creates"] == ["floor", "unit", "card"] and by_row(p)[5]["creates"] == ["unit"]
    assert by_row(p)[2]["phone_masked"] == "••••••67" and p["file"]["kind"] == "csv"
    assert p["needs"] == {"structure": True, "manage": True} and p["can_apply"] is True


def test_apply_writes_exactly_the_preview(w):
    turn_on(w)
    p = preview(w, csv_bytes([HEADER, *GOOD]), user="mara")
    done = apply(w, p["plan_id"], user="mara")
    assert done["applied"] is True and done["totals"]["cards_new"] == 3
    view = done["structure"]
    got = {f["level"]: sorted(u["label"] for u in f["units"]) for f in view["floors"]}
    assert got == {2: ["5", "6"], 3: ["9"], 4: ["41"]}
    assert rows(w, "SELECT name FROM floors WHERE building_id = ? AND level = 4", w["ids"]["building"])[0]["name"] == "קומה 4"
    cards = rows(w, "SELECT name, role, phone, lang FROM tenant_cards ORDER BY name")
    assert cards == [{"name": "דנה כהן", "role": "owner", "phone": "972501234567", "lang": "he"},
                     {"name": "נועה אבן", "role": "tenant", "phone": "972541111111", "lang": "he"},
                     {"name": "רון לוי", "role": "tenant", "phone": "972527654321", "lang": "he"}]
    assert len(rows(w, "SELECT id FROM tenant_activity WHERE action = 'card.created'")) == 3
    assert len(rows(w, "SELECT id FROM tenant_activity WHERE action = 'unit.created'")) == 4
    audit = rows(w, "SELECT details_json FROM audit_log WHERE action = 'tenants.import' AND decision = 'allowed'")
    assert len(audit) == 1 and json.loads(audit[0]["details_json"])["cards_new"] == 3
    assert "972501234567" not in audit[0]["details_json"]


@pytest.mark.parametrize("encoding,sep", [("utf-8", ","), ("utf-8-sig", ","), ("utf-16", ","), ("cp1255", ","), ("utf-8", ";"),
                                          ("cp1255", ";"), ("utf-8", "\t")])
def test_hebrew_in_every_supported_encoding_and_delimiter_gives_one_plan(w, encoding, sep):
    turn_on(w)
    p = preview(w, csv_bytes([HEADER, *GOOD], encoding=encoding, sep=sep))
    assert p["totals"]["cards_new"] == 3 and p["totals"]["errors"] == 0, p["rows"]
    assert sorted(r["name"] for r in p["rows"] if r["name"]) == ["דנה כהן", "נועה אבן", "רון לוי"]


def test_an_excel_file_gives_the_same_plan_and_a_formula_cell_stays_text(w):
    turn_on(w)
    table = [["בניין", "קומה", "דירה", "שם", "טלפון", "תפקיד"],
             ["מבנה א", 2, 5, "דנה כהן", "050-1234567", "בעלים"],
             ["מבנה א", 2, 6, "רון לוי", "052-7654321", "שוכר"],
             ["מבנה א", 4, 41, "נועה אבן", "054-1111111", None],
             ["מבנה א", 3, 9, None, None, None],
             ["מבנה א", 3, 10, "placeholder", None, None]]
    p = preview(w, xlsx(table, formulas={"D6": 'HYPERLINK("http://x.test","y")'}))
    assert p["file"]["kind"] == "xlsx" and p["totals"]["errors"] == 0
    assert p["totals"]["cards_new"] == 4 and p["totals"]["floors_new"] == 1
    assert by_row(p)[6]["name"] == '=HYPERLINK("http://x.test","y")'
    apply(w, p["plan_id"])
    assert rows(w, "SELECT name FROM tenant_cards WHERE name LIKE '=%'") == [{"name": '=HYPERLINK("http://x.test","y")'}]
    assert {r["label"] for r in rows(w, "SELECT label FROM tenant_units")} == {"5", "6", "41", "9", "10"}


def test_formula_like_csv_cells_are_stored_as_literal_text(w):
    turn_on(w)
    p = preview(w, csv_bytes(["קומה,דירה,שם", "2,=1+2,@SUM(A1)", "2,+7,-cmd"]))
    assert p["totals"]["errors"] == 0
    apply(w, p["plan_id"])
    assert sorted(r["label"] for r in rows(w, "SELECT label FROM tenant_units")) == ["+7", "=1+2"]
    assert sorted(r["name"] for r in rows(w, "SELECT name FROM tenant_cards")) == ["-cmd", "@SUM(A1)"]


def test_a_reimport_updates_by_phone_number_and_changes_nothing_else(w):
    turn_on(w)
    apply(w, preview(w, csv_bytes([HEADER, *GOOD]))["plan_id"])
    first = {r["id"]: r for r in rows(w, "SELECT id, name, revision FROM tenant_cards")}
    again = preview(w, csv_bytes([HEADER, *GOOD]))
    assert again["totals"]["unchanged"] == 4 and again["totals"]["cards_new"] == 0 and again["totals"]["units_new"] == 0
    changed = [HEADER, "מבנה א,2,5,דנה כהן-לוי,050-1234567,בעלים", *GOOD[1:]]
    p = preview(w, csv_bytes(changed))
    assert p["totals"]["cards_updated"] == 1 and by_row(p)[2]["action"] == "update"
    apply(w, p["plan_id"])
    after = {r["id"]: r for r in rows(w, "SELECT id, name, revision FROM tenant_cards")}
    assert set(after) == set(first)
    diff = {cid for cid in after if after[cid] != first[cid]}
    assert len(diff) == 1 and after[diff.pop()]["name"] == "דנה כהן-לוי"


def test_no_full_phone_number_leaves_in_a_preview(w):
    turn_on(w)
    r = w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=csv_bytes([HEADER, *GOOD]))
    assert r.status_code == 200
    for digits in ("0501234567", "972501234567", "050-1234567", "1234567"):
        assert digits not in r.text, digits


# ---------------------------------------------------------------- review fixes (REVIEW 2026-12-15): tests first

def put_settings(w, values: dict) -> None:
    doc = w["c"].get(f"{API}/tenants/settings").json()
    r = w["c"].put(f"{API}/tenants/settings", json={"revision": doc["revision"], "values": values})
    assert r.status_code == 200, r.text


def raw_preview(w, data: bytes, user: str | None = None):
    return w["c"].post(f"{API}/tenants/import/preview", params={"building_id": w["ids"]["building"]}, content=data,
                       headers={**h(user), "Content-Type": "application/octet-stream"})


def sheet_package(sheet_xml: str, shared: list[str] | None = None) -> bytes:
    """An Excel package around a hand-written sheet (the hostile cases)."""
    base = xlsx([["קומה", "דירה"], [2, 5]])
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(base)) as src, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for info in src.infolist():
            if info.filename == "xl/worksheets/sheet1.xml":
                z.writestr(info.filename, sheet_xml)
            elif info.filename == "xl/sharedStrings.xml" and shared is not None:
                z.writestr(info.filename, '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
                           + "".join(f"<si><t>{escape(x)}</t></si>" for x in shared) + "</sst>")
            else:
                z.writestr(info.filename, src.read(info.filename))
    return out.getvalue()


SHEET = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>{}</sheetData></worksheet>'
HEAD_ROW = '<row r="1"><c r="A1" t="inlineStr"><is><t>קומה</t></is></c><c r="B1" t="inlineStr"><is><t>דירה</t></is></c></row>'


def test_a_preview_never_tells_a_number_to_a_caller_without_card_rights(w, monkeypatch):
    """F-01: a structure editor without card rights (TENANTS-ANSWERS-B-2690: since owner answer Q23 the chairperson is no editor and
    no built-in role edits the structure without `tenants.manage` - a narrower role, simulated here). A real and a wrong number for
    the same apartment answer the same, nothing is looked up, and every preview is audited."""
    from smplwise.services.tenants.access import Viewer
    from smplwise.services.tenants.model import MANAGE, PHONES

    turn_on(w)
    apply(w, preview(w, csv_bytes([HEADER, *GOOD]))["plan_id"])  # apartment 5 holds a card with 050-1234567
    real_holds = Viewer.holds
    monkeypatch.setattr(Viewer, "holds", lambda self, perm, bid: False if perm in (MANAGE, PHONES) and str(self.principal.user_id).endswith("mara")
                        else real_holds(self, perm, bid))
    p = preview(w, csv_bytes([HEADER, "מבנה א,2,5,דנה כהן,050-1234567,בעלים", "מבנה א,2,5,אחר,050-7777777,בעלים", "מבנה א,2,8,,,"]), user="mara")
    real, wrong, unit_only = by_row(p)[2], by_row(p)[3], by_row(p)[4]
    for r in (real, wrong):
        assert r["errors"] == ["cards_not_allowed"] and r["action"] == "error" and r["phone_masked"] is None, r
    assert {k: v for k, v in real.items() if k not in ("row", "name")} == {k: v for k, v in wrong.items() if k not in ("row", "name")}
    assert p["totals"]["cards_updated"] == 0 and p["totals"]["cards_new"] == 0 and p["totals"]["unchanged"] == 0
    assert unit_only["action"] == "create" and p["can_apply"] is True  # a structure-only row is the structure editor's to import
    done = apply(w, p["plan_id"], user="mara")
    assert done["totals"]["units_new"] == 1
    logged = rows(w, "SELECT actor_user_id, details_json FROM audit_log WHERE action = 'tenants.import.preview' ORDER BY rowid")
    assert len(logged) == 2 and logged[-1]["actor_user_id"].endswith("mara")  # the test sign-in prefixes the user id
    details = json.loads(logged[-1]["details_json"])
    assert details["rows"] == 3 and details["errors"] == 2 and details["cards"] == "none"
    assert "050" not in logged[-1]["details_json"] and "דנה" not in logged[-1]["details_json"]


def test_a_card_holder_without_numbers_cannot_match_by_number(w):
    """F-01 (b): a caller with card rights who does not see numbers gets one refusal for every row with a number; rows without a number
    still work. RELEASE-2690-TRAIN: since row CORE's review M3 (owner decision) a holder of `tenants.manage` - the system administrator
    and the management company - is never bound by the committee settings, and every shipped role with `tenants.manage` also holds
    `tenants.phones`; such a caller is a custom role that manages without the numbers (`committee.phones` off changes nothing for it)."""
    turn_on(w)
    apply(w, preview(w, csv_bytes([HEADER, *GOOD]))["plan_id"])
    with w["db"].connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('cards_no_numbers', 'כרטיסים בלי מספרים', ?, ?, ?)",
                     (json.dumps(["tenants.view", "tenants.manage", "tenants.structure"]), "2026-12-16T00:00:00Z", "2026-12-16T00:00:00Z"))
    bind(w["c"], w["settings"], "nina", "cards_no_numbers", "building", w["ids"]["building"])
    put_settings(w, {"committee.phones": False})
    p = preview(w, csv_bytes([HEADER, "מבנה א,2,5,דנה כהן,050-1234567,בעלים", "מבנה א,2,5,אחר,050-7777777,בעלים", "מבנה א,2,5,שם בלבד,,"]), user="nina")
    assert by_row(p)[2]["errors"] == by_row(p)[3]["errors"] == ["phones_not_allowed"]
    assert by_row(p)[2]["phone_masked"] is None and by_row(p)[3]["phone_masked"] is None
    assert by_row(p)[4]["action"] == "create" and p["totals"]["cards_new"] == 1
    assert json.loads(rows(w, "SELECT details_json FROM audit_log WHERE action = 'tenants.import.preview' ORDER BY rowid")[-1]["details_json"])["cards"] == "names"
    # the system administrator is not bound by the committee setting (review M3): the same file matches by number
    full = preview(w, csv_bytes([HEADER, "מבנה א,2,5,דנה כהן,050-1234567,בעלים", "מבנה א,2,5,אחר,050-7777777,בעלים", "מבנה א,2,5,שם בלבד,,"]))
    assert "phones_not_allowed" not in by_row(full)[2]["errors"] + by_row(full)[3]["errors"]


def test_hostile_excel_files_are_refused_at_once(w):
    """F-05: a small package that inflates to a huge sheet, a row of endless cells and a sheet of endless empty rows are each refused
    within seconds (the probe's 75 KiB file took 25 s before)."""
    import time

    turn_on(w)
    cases = [
        sheet_package(SHEET.format(HEAD_ROW + '<row r="2">' + '<c t="n"><v>1</v></c>' * 1_400_000 + "</row>")),
        sheet_package(SHEET.format(HEAD_ROW + '<row r="2">' + "<c/>" * 200_000 + "</row>")),
        sheet_package(SHEET.format(HEAD_ROW + "<row/>" * 450_000)),
    ]
    for data in cases:
        assert len(data) < 120 * 1024
        t0 = time.monotonic()
        r = raw_preview(w, data)
        took = time.monotonic() - t0
        assert r.status_code in (413, 422) and r.json()["code"] in ("tenants_import_too_large", "tenants_import_invalid"), r.text[:300]
        assert took < 6, took


def test_three_damaged_files_answer_the_imports_refusal_not_a_server_error(w):
    """F-06: a 5000-digit row number, a superscript row number and a damaged deflate stream."""
    turn_on(w)
    good = sheet_package(SHEET.format(HEAD_ROW + '<row r="2"><c r="A2"><v>2</v></c><c r="B2"><v>5</v></c></row>'))
    damaged = bytearray(good)
    at = damaged.find(b"xl/worksheets/sheet1.xml") + len("xl/worksheets/sheet1.xml") + 4  # inside the sheet's compressed bytes
    for i in range(at, at + 40):
        damaged[i] ^= 0x5A
    cases = [
        sheet_package(SHEET.format(HEAD_ROW + '<row r="' + "9" * 5000 + '"><c><v>2</v></c><c><v>5</v></c></row>')),
        sheet_package(SHEET.format(HEAD_ROW + '<row r="²"><c><v>2</v></c><c><v>5</v></c></row>')),
        bytes(damaged),
    ]
    for data in cases:
        r = raw_preview(w, data)
        assert r.status_code == 422 and r.json()["code"] == "tenants_import_invalid", r.text[:300]


def test_empty_excel_rows_are_ignored_like_empty_csv_rows_and_a_negative_shared_index_reads_nothing(w):
    """F-10, N-01."""
    turn_on(w)
    p = preview(w, sheet_package(SHEET.format(HEAD_ROW + '<row r="2"><c r="A2"><v>2</v></c><c r="B2"><v>5</v></c></row>' + "<row/>" * 5002)))
    assert p["totals"]["rows"] == 1 and p["totals"]["units_new"] == 1
    p = preview(w, sheet_package(SHEET.format('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>'
                                              '<row r="2"><c r="A2"><v>2</v></c><c r="B2" t="s"><v>-1</v></c></row>'), shared=["קומה", "דירה"]))
    assert by_row(p)[2]["errors"] == ["unit_missing"]


def test_only_one_preview_reads_a_file_at_a_time(w):
    """F-05: a second preview while one runs is told to wait (429), not queued behind it."""
    from smplwise.services.tenants import importer

    turn_on(w)
    assert importer._BUSY.acquire(blocking=False)
    try:
        r = raw_preview(w, csv_bytes([HEADER, *GOOD]))
        assert r.status_code == 429 and r.json()["code"] == "tenants_import_busy", r.text
    finally:
        importer._BUSY.release()
    preview(w, csv_bytes([HEADER, *GOOD]))


def test_the_import_holds_the_floor_cap_and_the_units_per_floor_cap(w, monkeypatch):
    """F-03 and F-07: a new floor past the building's cap and a new unit past the floor's cap are row errors."""
    from smplwise.services.tenants import structure

    turn_on(w)
    monkeypatch.setattr(structure, "FLOORS_MAX", 4)  # building A holds levels 2 and 3
    monkeypatch.setattr(structure, "PER_FLOOR_MAX", 2)
    p = preview(w, csv_bytes(["קומה,דירה", "4,41", "5,51", "6,61", "2,21", "2,22", "2,23", "2,21"]))
    rs = by_row(p)
    assert [rs[n]["errors"] for n in (2, 3, 4)] == [[], [], ["floor_limit"]]
    assert rs[5]["errors"] == [] and rs[6]["errors"] == [] and rs[7]["errors"] == ["floor_full"]
    assert p["totals"]["floors_new"] == 2 and p["totals"]["units_new"] == 4


def test_a_vacant_unit_never_takes_a_card_through_the_import(w):
    """F-08: a row that makes a unit vacant and names a resident, and a resident for an existing vacant unit, are row errors."""
    turn_on(w)
    apply(w, preview(w, csv_bytes(["קומה,דירה,סוג", "2,7,ריקה"]))["plan_id"])
    p = preview(w, csv_bytes(["קומה,דירה,סוג,שם", "2,8,ריקה,דנה כהן", "2,7,,רון לוי", "2,9,ריקה,"]))
    assert by_row(p)[2]["errors"] == ["vacant_with_card"] and by_row(p)[3]["errors"] == ["vacant_with_card"]
    assert by_row(p)[4]["action"] == "create"


def test_the_entrance_column_is_used_for_new_units_and_flagged_for_existing_ones(w):
    """F-09: a recognised column is never dropped silently."""
    turn_on(w)
    apply(w, preview(w, csv_bytes(["קומה,דירה,כניסה", "2,5,א"]))["plan_id"])
    assert rows(w, "SELECT entrance FROM tenant_units WHERE label = '5'")[0]["entrance"] == "א"
    p = preview(w, csv_bytes(["קומה,דירה,כניסה", "2,5,ב", "2,6,ב"]))
    assert by_row(p)[2]["warnings"] == ["entrance_ignored"] and by_row(p)[3]["action"] == "create"


def test_one_person_keeps_at_most_three_plans_and_an_expired_plan_leaves_memory(w, monkeypatch):
    """F-11: one person's previews cannot push out everyone else's plans, and a plan past its 30 minutes is dropped on the next look."""
    from smplwise.services.tenants import importer

    turn_on(w)
    other = preview(w, csv_bytes(["קומה,דירה", "3,31"]), user="mara")["plan_id"]
    mine = [preview(w, csv_bytes(["קומה,דירה", f"2,{n}"]))["plan_id"] for n in range(5, 9)]
    with importer._PLANS_LOCK:
        held = set(importer._PLANS)
    assert mine[0] not in held and set(mine[1:]) <= held and other in held
    apply(w, mine[0], expect=404)
    later = importer._clock() + importer.PLAN_TTL_S + 1
    monkeypatch.setattr(importer, "_clock", lambda: later)
    assert importer.peek("0123456789abcdef", "nobody") is None
    with importer._PLANS_LOCK:
        assert not ({other, *mine} & set(importer._PLANS))
