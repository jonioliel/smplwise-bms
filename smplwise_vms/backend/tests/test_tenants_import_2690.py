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
                           "warnings": 0}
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
