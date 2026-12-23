"""TENANTS-UNIT-KIND-PARKING-2740 (docs/changes/TENANTS-UNIT-KIND-PARKING-2740.md): parking ("חניה") is a unit kind beside apartment, shop,
office, storage and vacant. A migration widens the kind check of `tenant_units` (SQLite cannot alter a CHECK: the table is rebuilt with
every row and every column kept), the file import reads the parking words, a payment demand by unit kind offers it, and the routes that
answer a unit's kind carry it. Existing storage units are left as they are.

Negative first: before the migration the database refuses the kind; an unknown kind is still refused (the check, the routes, the import);
the rebuild keeps every unit, every column (the area too), every child row and the foreign keys; no foreign key to the units table has a
delete action (the rebuild's DROP would run it); a storage unit stays storage (the migration, a re-import that names it parking); a
demand by kind does not charge a parking space unless it names an amount for parking (the default audience leaves parking out, as it
leaves out storage). Then the kind through every door: the import, the unit route, the quick start, the editor, the structure, the
apartment file, the demand by kind and its preview. Fakes only: no device, phone, network or site."""
from __future__ import annotations

import json
import shutil
import sqlite3
from pathlib import Path
from typing import get_args

import pytest
from fastapi.testclient import TestClient
from tenants_gate_world import API, build_gate
from test_tenants_payments_2690 import charge_body, create, detail, g, set_today  # noqa: F401 - the payments world (A-5, A-6, A-9, S-1 storage, 10 vacant)

from smplwise import db as dbmod
from smplwise.main import create_app

ROOT = Path(__file__).resolve().parents[3]
PKG = ROOT / "smplwise_vms" / "backend" / "smplwise"
REAL = dbmod.MIGRATIONS_DIR
# RELEASE-2740-TRAIN: 0257, the train's number (the branch's provisional 0259; 0256 is the committee, 0258 the committee items)
MIGRATION = "0257_tenants_unit_kind_parking.sql"
NUMBER = int(MIGRATION[:4])
OLD_KINDS = ("apartment", "shop", "office", "storage", "vacant")
KINDS = ("apartment", "shop", "office", "storage", "parking", "vacant")
UNIT_COLUMNS = ["id", "floor_id", "label", "kind", "entrance", "sort_order", "created_at", "updated_at", "deleted_at", "merged_into", "revision",
                "area_centi"]


# ---------------------------------------------------------------- helpers

@pytest.fixture()
def w(request):
    """The payments world (`g` of test_tenants_payments_2690) under this file's own name, so no test shadows the imported fixture."""
    return request.getfixturevalue("g")


def _before(tmp_path: Path) -> Path:
    """The migrations folder of the release before this row: every real file below its number."""
    folder = tmp_path / "before"
    folder.mkdir()
    for f in REAL.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < NUMBER:
            shutil.copy(f, folder / f.name)
    return folder


CHILD_TABLES = ("tenant_cards", "tenant_card_units", "tenant_charge_units", "tenant_charges", "tenant_activity")


def _columns(conn) -> dict[str, list[str]]:
    """The columns each table that points at the units table has now (a later migration may add one, e.g. 0259's phone_changed_us)."""
    return {t: [r[1] for r in conn.execute(f"PRAGMA table_info({t})")] for t in CHILD_TABLES}


def _snapshot(conn, cols: dict[str, list[str]] | None = None) -> dict[str, list[tuple]]:
    """Every row of the units table and of the tables that point at it (in a stable order); with `cols`, only those columns of the
    child tables (RELEASE-2750-TRAIN: the real migrations folder now runs past this row's number)."""
    out = {"tenant_units": [tuple(r) for r in conn.execute(f"SELECT {', '.join(UNIT_COLUMNS)} FROM tenant_units ORDER BY id")]}
    for table in CHILD_TABLES:
        what = ", ".join(cols[table]) if cols else "*"
        out[table] = [tuple(r) for r in conn.execute(f"SELECT {what} FROM {table} ORDER BY rowid")]
    return out


def _unit_sql(conn) -> str:
    return conn.execute("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'tenant_units'").fetchone()[0]


def _level(w, floor: str) -> int:
    return w.rows("SELECT level FROM floors WHERE id = ?", w.ids[floor])[0]["level"]


def _preview(w, lines: list[str], head: str = "קומה,דירה,סוג") -> dict:
    data = "\r\n".join([head, *lines]).encode("utf-8")
    r = w.c.post(f"{API}/tenants/import/preview", params={"building_id": w.ids["building"]}, content=data,
                 headers={"Content-Type": "application/octet-stream"})
    assert r.status_code == 200, r.text
    return r.json()


def _apply(w, plan_id: str) -> dict:
    r = w.c.post(f"{API}/tenants/import/apply", json={"plan_id": plan_id})
    assert r.status_code == 200, r.text
    return r.json()


def _kinds(w) -> dict[str, str]:
    return {r["label"]: r["kind"] for r in w.rows("SELECT label, kind FROM tenant_units WHERE deleted_at IS NULL")}


def _parking(w, label: str = "ח-1", floor: str = "floor3") -> str:
    from smplwise.services.tenants import store
    from smplwise.services.tenants.activity import SYSTEM

    with w.db.connection() as conn:
        w.ids[label] = store.create_unit(conn, floor_id=w.ids[floor], label=label, kind="parking", actor=SYSTEM)["id"]
    return w.ids[label]


def _revision(w, unit_id: str) -> int:
    return int(w.rows("SELECT revision FROM tenant_units WHERE id = ?", unit_id)[0]["revision"])


# ================================================================ the migration: the wider check, every row kept

@pytest.fixture()
def old(settings, monkeypatch, tmp_path):
    """The gate world on the schema of the release before this row, with a storage unit that has an area, a vacant unit, an extra unit
    of a card and a payment demand (rows in every table that points at the units table). UNIT-TYPES-2780: today's code writes the units
    on today's schema; the same rows are then copied to a database of the older schema, without the columns later releases added."""
    from smplwise.services.tenants import card_units, store
    from smplwise.services.tenants.activity import SYSTEM

    world = build_gate(settings, monkeypatch)
    with world.db.connection() as conn:
        world.ids["s1"] = store.create_unit(conn, floor_id=world.ids["floor3"], label="מחסן 1", kind="storage", actor=SYSTEM)["id"]
        world.ids["v1"] = store.create_unit(conn, floor_id=world.ids["floor3"], label="10", kind="vacant", actor=SYSTEM)["id"]
        store.update_unit(conn, world.ids["s1"], 1, {"area_centi": 650}, actor=SYSTEM)
        store.update_unit(conn, world.ids["a5"], 1, {"area_centi": 8550}, actor=SYSTEM)
        card = world.cards["דנה לוי"]
        card_units.add(conn, card["id"], card["revision"], world.ids["s1"], actor=SYSTEM)
    set_today(monkeypatch, "2027-03-01")
    create(world, kind_amounts={"apartment": 30000, "storage": 9000}, split="kind", amount_minor=None)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _before(tmp_path))
    older = dbmod.Database(tmp_path / "older.db")
    older.migrate()
    _copy_rows(settings.db_path, tmp_path / "older.db")
    world.db = older
    return world


def _copy_rows(source: Path, target: Path) -> None:
    """The site tree and the residents' tables of `source`, in the columns `target` has."""
    conn = sqlite3.connect(target)
    try:
        conn.execute("ATTACH DATABASE ? AS now", (str(source),))
        names = [r[0] for r in conn.execute("SELECT name FROM main.sqlite_master WHERE type = 'table' AND (name LIKE 'tenant%' OR name IN ('sites', 'buildings', 'floors'))")]
        for t in names:
            has = {r[1] for r in conn.execute(f"PRAGMA now.table_info({t})")}
            cols = ", ".join(r[1] for r in conn.execute(f"PRAGMA main.table_info({t})") if r[1] in has)
            conn.execute(f"INSERT OR IGNORE INTO main.{t}({cols}) SELECT {cols} FROM now.{t}")
        conn.commit()
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    finally:
        conn.close()


def test_before_the_migration_the_database_refuses_parking(old):
    assert NUMBER not in {r["version"] for r in old.rows("SELECT version FROM schema_migrations")}
    with old.db.connection() as conn:
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute("UPDATE tenant_units SET kind = 'parking' WHERE id = ?", (old.ids["a9"],))


def test_the_migration_widens_the_check_and_keeps_every_unit_column_and_child_row(old, monkeypatch):
    with old.db.connection(mode="read") as conn:
        cols = _columns(conn)
        before = _snapshot(conn, cols)
        index_before = conn.execute("SELECT sql FROM sqlite_master WHERE type = 'index' AND name = 'idx_tenant_units_floor'").fetchone()[0]
    assert before["tenant_card_units"] and before["tenant_charge_units"] and len(before["tenant_cards"]) == 3, "rows in every child table"
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL)
    applied = old.db.migrate()
    assert applied[0] == NUMBER, applied
    assert old.db.ensure_migration_objects() == []
    with old.db.connection(mode="read") as conn:
        assert _snapshot(conn, cols) == before, "every unit (the area, the revision, the storage kind) and every row that points at one is kept"
        now = [r[1] for r in conn.execute("PRAGMA table_info(tenant_units)")]
        assert now[:len(UNIT_COLUMNS)] == UNIT_COLUMNS, "the same columns in the same order; a later migration may add its own after them"
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        index_after = conn.execute("SELECT sql FROM sqlite_master WHERE type = 'index' AND name = 'idx_tenant_units_floor'").fetchone()[0]
        assert index_after == index_before
        assert not [r for r in conn.execute("SELECT name FROM sqlite_master WHERE name LIKE '%tenant_units%' AND name NOT IN "
                                            "('tenant_units', 'idx_tenant_units_floor', 'sqlite_autoindex_tenant_units_1')")], "no copy left"
        assert "'parking'" in _unit_sql(conn)
    assert _kinds(old)["מחסן 1"] == "storage", "an existing storage unit is left as it is"
    with old.db.connection() as conn:
        conn.execute("UPDATE tenant_units SET kind = 'parking' WHERE id = ?", (old.ids["a9"],))
        for bad in ("castle", "Parking", "חניה", ""):
            with pytest.raises(sqlite3.IntegrityError):
                conn.execute("UPDATE tenant_units SET kind = ? WHERE id = ?", (bad, old.ids["a9"]))
        with pytest.raises(sqlite3.IntegrityError):  # the foreign keys still hold after the rebuild
            conn.execute("UPDATE tenant_cards SET unit_id = 'no-such-unit' WHERE id = ?", (old.cards["דנה לוי"]["id"],))


def test_no_foreign_key_to_the_units_table_has_a_delete_action(settings, monkeypatch, tmp_path):
    """The rebuild drops the units table inside the migration's transaction (foreign keys deferred): a child with ON DELETE CASCADE or
    SET NULL would lose its rows or links there. Every foreign key that points at the units table, on the schema the rebuild runs on."""
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", _before(tmp_path))
    database = dbmod.Database(settings.db_path)
    database.migrate()
    with database.connection(mode="read") as conn:
        tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")]
        refs = [(t, fk[3], fk[6]) for t in tables for fk in conn.execute(f"PRAGMA foreign_key_list({t})") if fk[2] == "tenant_units"]
    assert {t for t, _c, _a in refs} >= {"tenant_cards", "tenant_card_units", "tenant_charge_units"}, refs
    assert all(action == "NO ACTION" for _t, _c, action in refs), refs


def test_the_migration_runs_on_a_database_that_has_no_area_column_yet(settings, monkeypatch, tmp_path):
    """RELEASE-2730-TRAIN: a database that ran the number watch's pilot as 0254 has no `tenant_units.area_centi` when the later migrations
    run (the start-up guard adds it after them, tests/test_migration_numbers_2730.py). The rebuild must not need that column."""
    folder = tmp_path / "pilot"
    folder.mkdir()
    for f in REAL.glob("*.sql"):
        if int(f.name.split("_", 1)[0]) < 254:
            shutil.copy(f, folder / f.name)
    shutil.copy(REAL / "0255_tenants_number_watch.sql", folder / "0254_tenants_number_watch.sql")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", folder)
    database = dbmod.Database(settings.db_path)
    database.migrate()
    with database.connection() as conn:
        assert "area_centi" not in {r[1] for r in conn.execute("PRAGMA table_info(tenant_units)")}
        now = "2027-01-01T00:00:00Z"
        conn.execute("INSERT INTO sites(id, name, created_at, updated_at) VALUES ('s', 'אתר', ?, ?)", (now, now))
        conn.execute("INSERT INTO buildings(id, site_id, name, created_at, updated_at) VALUES ('b', 's', 'בניין', ?, ?)", (now, now))
        conn.execute("INSERT INTO floors(id, building_id, name, level, created_at, updated_at) VALUES ('f', 'b', 'קומה 1', 1, ?, ?)", (now, now))
        conn.execute("INSERT INTO tenant_units(id, floor_id, label, kind, created_at, updated_at) VALUES ('u1', 'f', 'מחסן 1', 'storage', ?, ?)",
                     (now, now))
        conn.execute("INSERT INTO tenant_units(id, floor_id, label, kind, created_at, updated_at, revision) VALUES ('u2', 'f', '2', 'apartment', ?, ?, 4)",
                     (now, now))
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", REAL)
    assert NUMBER in database.migrate()
    database.ensure_migration_objects()
    with database.connection() as conn:
        rows = [tuple(r) for r in conn.execute("SELECT id, label, kind, revision, area_centi FROM tenant_units ORDER BY id")]
        assert rows == [("u1", "מחסן 1", "storage", 1, None), ("u2", "2", "apartment", 4, None)]
        conn.execute("UPDATE tenant_units SET kind = 'parking' WHERE id = 'u2'")
        conn.execute("UPDATE tenant_units SET area_centi = 1250 WHERE id = 'u2'")
    TestClient(create_app(settings))  # the start-up: nothing missing, nothing raised


def test_the_migration_is_a_rebuild_with_a_rollback_note_and_is_not_guarded():
    sql = (PKG / "migrations" / MIGRATION).read_text(encoding="utf-8")
    assert "PRAGMA defer_foreign_keys = ON;" in sql
    assert "-- Rollback:" in sql and "parking" in sql.split("-- Rollback:", 1)[1][:400]
    # the start-up guard repairs CREATE TABLE / ADD COLUMN statements; a rebuild is neither (it would run the rebuild at every start)
    assert MIGRATION[:4] not in dbmod.GUARDED_MIGRATIONS
    assert sorted(f.name for f in REAL.glob(f"{MIGRATION[:4]}_*.sql")) == [MIGRATION], "one file holds this number"


# ================================================================ the vocabulary and the wire

def test_the_kind_vocabulary_and_the_wire_types_name_parking():
    from smplwise.services.tenants import importer, model
    from smplwise.wire import tenants as wire_tenants
    from smplwise.wire import tenants_file, tenants_structure

    assert model.UNIT_KINDS == KINDS
    assert set(get_args(wire_tenants.UnitKind)) == set(KINDS)
    assert set(get_args(tenants_file.TenantFileUnit.model_fields["kind"].annotation)) == set(KINDS)
    assert set(get_args(tenants_structure.TenantsImportUnit.model_fields["kind"].annotation)) == set(KINDS)
    for word in ("חניה", "חנייה", "מקום חניה", "מקום חנייה", "parking", "Parking", "PARKING", "parking space", "parking spot"):
        assert importer.KIND_WORDS[importer._word(word)] == "parking", word
    assert importer.KIND_WORDS["מחסן"] == "storage", "the storage words are unchanged"
    assert set(importer.KIND_WORDS.values()) == set(KINDS)


# ================================================================ the import

def test_the_import_reads_the_parking_words_and_creates_parking_units(w):
    lv = _level(w, "floor3")
    p = _preview(w, [f"{lv},ח1,חניה", f"{lv},ח2,חנייה", f"{lv},P3,Parking", f"{lv},P4,parking space", f"{lv},ח5,מקום חניה", f"{lv},X6,castle"])
    rows = {r["unit"]: r for r in p["rows"]}
    assert rows["X6"]["errors"] == ["kind_unknown"], "an unknown word waits for an answer (UNIT-TYPES-2780) and is not saved without one"
    assert all(rows[u]["errors"] == [] for u in ("ח1", "ח2", "P3", "P4", "ח5"))
    assert {u["label"]: u["kind"] for u in p["units_new"]} == {"ח1": "parking", "ח2": "parking", "P3": "parking", "P4": "parking", "ח5": "parking"}
    _apply(w, p["plan_id"])
    kinds = _kinds(w)
    assert {k: kinds[k] for k in ("ח1", "ח2", "P3", "P4", "ח5")} == dict.fromkeys(("ח1", "ח2", "P3", "P4", "ח5"), "parking")
    assert "X6" not in kinds


def test_a_reimport_that_names_a_storage_unit_parking_leaves_it_storage(w):
    lv = _level(w, "floor3")
    p = _preview(w, [f"{lv},מחסן 1,חניה"])
    assert p["rows"][0]["warnings"] == ["kind_ignored"] and p["rows"][0]["errors"] == []
    _apply(w, p["plan_id"])
    assert _kinds(w)["מחסן 1"] == "storage"


# ================================================================ the routes that answer a unit's kind

def test_the_unit_route_the_editor_the_structure_and_the_apartment_file_carry_parking(w):
    uid = w.ids["a6"]
    r = w.c.patch(f"{API}/tenants/units/{uid}", json={"revision": _revision(w, uid), "kind": "parking"})
    assert r.status_code == 200, r.text
    assert r.json()["unit"]["kind"] == "parking"
    bad = w.c.patch(f"{API}/tenants/units/{uid}", json={"revision": _revision(w, uid), "kind": "castle"})
    assert bad.status_code == 422, bad.text
    editor = w.c.get(f"{API}/tenants/buildings/{w.ids['building']}/structure/editor")
    assert editor.status_code == 200, editor.text
    assert {u["id"]: u["kind"] for f in editor.json()["floors"] for u in f["units"]}[uid] == "parking"
    structure = w.c.get(f"{API}/tenants/buildings/{w.ids['building']}/structure")
    assert structure.status_code == 200, structure.text
    assert {u["id"]: u["kind"] for f in structure.json()["floors"] for u in f["units"]}[uid] == "parking"
    file = w.c.get(f"{API}/tenants/units/{uid}/file")
    assert file.status_code == 200, file.text
    assert file.json()["unit"]["kind"] == "parking"
    created = w.c.post(f"{API}/tenants/units", json={"floor_id": w.ids["floor2"], "label": "ח-2", "kind": "parking"})
    assert created.status_code == 201, created.text
    assert created.json()["unit"]["kind"] == "parking"
    assert _kinds(w)["מחסן 1"] == "storage"


def test_the_quick_start_takes_parking_as_the_floor_kind(w):
    # the world's floors already hold their units: a new floor gets its units from the default kind, a floor with an exception of kind
    # parking turns its kept units into parking spaces (a dry run: nothing is written)
    body = {"apply": False, "per_floor": 2, "numbering": "keep", "default_kind": "parking", "add_floors": [{"level": 40, "name": "חניון"}],
            "exceptions": [{"floor_id": w.ids["floor3"], "count": 2, "kind": "parking"}]}
    r = w.c.post(f"{API}/tenants/buildings/{w.ids['building']}/structure/wizard", json=body)
    assert r.status_code == 200, r.text
    floors = r.json()["floors"]
    added = [f for f in floors if f["new"]]
    assert len(added) == 1 and [(u["action"], u["kind"]) for u in added[0]["units"]] == [("create", "parking")] * 2
    third = next(f for f in floors if f["floor_id"] == w.ids["floor3"])
    assert {u["kind"] for u in third["units"] if u["action"] != "remove"} == {"parking"}
    r = w.c.post(f"{API}/tenants/buildings/{w.ids['building']}/structure/wizard", json={**body, "default_kind": "castle"})
    assert r.status_code == 422, r.text


# ================================================================ a payment demand by unit kind

def test_a_demand_by_kind_charges_parking_its_own_amount(w):
    pid = _parking(w)
    body = {"split": "kind", "amount_minor": None, "kind_amounts": {"apartment": 30000, "parking": 5000}}
    preview = w.c.post(f"{API}/tenants/charges/preview", json=charge_body(w, **body))
    assert preview.status_code == 200, preview.text
    units = {u["unit_id"]: u for u in preview.json()["units"]}
    assert units[pid]["unit_kind"] == "parking" and units[pid]["amount_minor"] == 5000 and units[pid]["problem"] is None
    assert w.ids["s1"] not in units, "a storage unit without an amount is not in the demand"
    c = create(w, **body)["charge"]
    assert c["kind_amounts"] == {"apartment": 30000, "parking": 5000}
    rows = {r["unit_id"]: r["amount_minor"] for r in detail(w, c["id"])["rows"]}
    assert rows == {w.ids["a5"]: 30000, w.ids["a6"]: 30000, w.ids["a9"]: 30000, pid: 5000}
    stored = json.loads(w.rows("SELECT kind_amounts_json FROM tenant_charges WHERE id = ?", c["id"])[0]["kind_amounts_json"])
    assert stored == {"apartment": 30000, "parking": 5000}


def test_the_default_audience_leaves_parking_out_and_a_named_kind_takes_it(w):
    pid = _parking(w)
    same = create(w)["charge"]
    assert pid not in {r["unit_id"] for r in detail(w, same["id"])["rows"]}, "like storage: not charged unless the audience names it"
    named = create(w, audience={"kinds": ["parking"]})["charge"]
    assert {r["unit_id"] for r in detail(w, named["id"])["rows"]} == {pid}
    r = w.c.post(f"{API}/tenants/charges", json=charge_body(w, audience={"kinds": ["garage"]}))
    assert r.status_code == 422, r.text
    unpriced = w.c.post(f"{API}/tenants/charges", json=charge_body(w, split="kind", amount_minor=None, kind_amounts={"apartment": 100},
                                                                     audience={"units": [w.ids["a5"], pid]}))
    assert unpriced.status_code == 422 and unpriced.json()["code"] == "tenants_split_units", unpriced.text
    assert [u["unit_id"] for u in unpriced.json()["details"]["units"]] == [pid], "a chosen parking space without an amount stops the demand"
