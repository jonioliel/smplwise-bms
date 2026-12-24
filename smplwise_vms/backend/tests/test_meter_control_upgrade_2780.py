"""METER-CONTROL-SERVER-2780: the upgrade of a 2.77 database (migrations up to 0260), and the bills. What was there before stays as it was, row by
row, and the bill of a period is the same before and after there is a tree, a history and alerts. Every name is invented."""
from __future__ import annotations

import datetime as dt
import shutil
import sqlite3

import pytest
from test_energy_integration import API, _draft, rid, world
from test_energy_store import add_meter

from smplwise import db as dbmod
from smplwise.services import energy_store, ha_sync, meter_history, meter_watch

AT = "2026-12-01T08:00:00Z"
__all__ = ["world"]


def _dump(conn: sqlite3.Connection, tables: dict[str, list[str]]) -> dict[str, list[tuple]]:
    return {t: [tuple(r) for r in conn.execute(f"SELECT {', '.join(cols)} FROM {t} ORDER BY 1, 2")] for t, cols in tables.items()}


def test_a_277_database_upgrades_and_keeps_every_row(settings, tmp_path, monkeypatch):
    real = dbmod.MIGRATIONS_DIR
    older = tmp_path / "at-277"
    older.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name[:4]) <= 260:
            shutil.copy(f, older / f.name)
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", older)
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == 260
    first = add_meter(database, "Meter 1")
    add_meter(database, "Meter 2")
    with database.connection() as conn:
        conn.execute("INSERT INTO energy_customers(id, customer_number, name, created_at, updated_at) VALUES ('c1', '0001', 'Example Ltd', ?, ?)", (AT, AT))
        conn.execute("INSERT INTO energy_tariffs(id, name, created_at, updated_at) VALUES ('t1', 'T', ?, ?)", (AT, AT))
        conn.execute("""INSERT INTO energy_accounts(id, name, customer_id, formula_json, tariff_id, period_months, period_anchor_day, first_period_start, timezone, created_at, updated_at)
                        VALUES ('a1', 'A', 'c1', '{}', 't1', 1, 1, '2026-12-01', 'Asia/Jerusalem', ?, ?)""", (AT, AT))
        conn.execute("INSERT INTO energy_account_meters(account_id, meter_id) VALUES ('a1', ?)", (first,))
    with database.connection(mode="read") as conn:
        tables = {t: [c[1] for c in conn.execute(f"PRAGMA table_info({t})")] for (t,) in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'energy_%'").fetchall()}
        before = _dump(conn, tables)
    assert before["energy_account_meters"] and "energy_meter_feeds" not in tables

    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    applied = database.migrate()
    assert 262 in applied and min(applied) > 260
    assert database.migrate() == [] and database.ensure_migration_objects() == []
    with database.connection(mode="read") as conn:
        assert _dump(conn, tables) == before
        assert conn.execute("SELECT COUNT(*) FROM energy_meter_feeds").fetchone()[0] == 0  # nothing is proposed into the table
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


@pytest.mark.parametrize("history", ["ran_as_0264", "262_was_another_file"])
def test_the_migration_is_0262_and_guarded_for_other_numberings(settings, tmp_path, monkeypatch, history):
    """The branch numbered it 0264, and 0262 was METERS-EASY-CONNECT-2780 until the order of release was set: both databases get the two tables."""
    real = dbmod.MIGRATIONS_DIR
    assert [f.name for f in real.glob("*_meter_control.sql")] == ["0262_meter_control.sql"] and "0262" in dbmod.GUARDED_MIGRATIONS
    pilot = tmp_path / "pilot"
    pilot.mkdir()
    for f in real.glob("*.sql"):
        if int(f.name[:4]) <= 260:
            shutil.copy(f, pilot / f.name)
    shutil.copy(real / "0261_meters_easy_connect.sql", pilot / "0262_meters_easy_connect.sql")
    if history == "ran_as_0264":
        shutil.copy(real / "0262_meter_control.sql", pilot / "0264_meter_control.sql")
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", pilot)
    database = dbmod.Database(settings.db_path)
    assert database.migrate()[-1] == (264 if history == "ran_as_0264" else 262)
    meter = add_meter(database, "Meter 1")
    if history == "ran_as_0264":
        with database.connection() as conn:
            conn.execute("INSERT INTO energy_meter_feeds(meter_id, parent_id, revision) VALUES (?, NULL, 3)", (meter,))
    monkeypatch.setattr(dbmod, "MIGRATIONS_DIR", real)
    assert 262 not in database.migrate()
    made = [x for x in database.ensure_migration_objects() if "energy_meter_feeds" in x or "energy_meter_alerts" in x]
    assert bool(made) == (history == "262_was_another_file")
    assert database.migrate() == [] and database.ensure_migration_objects() == [], "idempotent"
    with database.connection(mode="read") as conn:
        assert [tuple(r) for r in conn.execute("SELECT * FROM energy_meter_feeds")] == ([(meter, None, 3)] if history == "ran_as_0264" else [])
        assert conn.execute("SELECT COUNT(*) FROM energy_meter_alerts").fetchone()[0] == 0
        assert {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_energy_meter_alerts%'")} == {"idx_energy_meter_alerts_open", "idx_energy_meter_alerts_time"}
        assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


def rows_of(db: dbmod.Database, bill_id: str) -> list[tuple]:
    """The stored rows of a bill and of its events, as they are in the database."""
    with db.connection(mode="read") as conn:
        return [tuple(r) for sql in ("SELECT * FROM energy_bills WHERE id = ?", "SELECT * FROM energy_bill_events WHERE bill_id = ? ORDER BY rowid") for r in conn.execute(sql, (bill_id,))]


def _differ(a: object, b: object, path: str = "") -> list[str]:
    """Every place where two answers are not the same, by name: a difference must be seen, not only counted."""
    if isinstance(a, dict) and isinstance(b, dict):
        return [d for k in sorted(a.keys() | b.keys()) for d in _differ(a.get(k, "<none>"), b.get(k, "<none>"), f"{path}.{k}")]
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        return [d for i, (x, y) in enumerate(zip(a, b)) for d in _differ(x, y, f"{path}[{i}]")]
    return [] if a == b else [f"{path}: {a!r} -> {b!r}"]


def test_the_bill_of_a_period_is_the_same_before_and_after(world, monkeypatch):
    c, settings, db, _store, mid, acc = world

    def bill() -> dict:
        b = _draft(c, acc["id"])
        assert c.delete(f"{API}/bills/{b['id']}", params={"row_version": b["row_version"]}).status_code == 204  # the next draft of the period starts from nothing
        return {k: b[k] for k in ("kwh", "total", "snapshot")}

    def counters() -> list[tuple]:
        with sqlite3.connect(settings.data_dir / energy_store.FILE_NAME) as conn:
            return [tuple(r) for t in ("readings", "intervals", "daily") for r in conn.execute(f"SELECT * FROM {t} ORDER BY 1, 2")]

    before, raw = bill(), counters()
    again = bill()  # nothing happened between these two: only the id every new draft gets is another one
    assert [d.split(":")[0] for d in _differ(before, again)] == [".snapshot.bill.id"] and before["snapshot"]["bill"].pop("id") != again["snapshot"]["bill"].pop("id")
    assert before == again
    other = c.post(f"{API}/accounts", json={"name": "חשבון שהונפק", "customer_id": acc["customer"]["id"], "formula": {"text": "[לוח ראשי]"}, "tariff_id": acc["tariff"]["id"],
                                            "period_months": 1, "period_anchor_day": 1, "first_period_start": "2026-09-01", "auto_mode": "off"})
    assert other.status_code == 201, other.text
    draft = _draft(c, other.json()["id"])
    assert c.post(f"{API}/bills/{draft['id']}/issue", json={"row_version": draft["row_version"], "client_request_id": rid()}).status_code == 200
    sealed, stored = c.get(f"{API}/bills/{draft['id']}").json(), rows_of(db, draft["id"])
    assert sealed["snapshot_sha256"] and stored
    assert before["kwh"] == "776.20"

    below = add_meter(db, "Below")
    r = c.put(f"{API}/meter-tree", json={"revision": 0, "items": [{"meter_id": mid, "parent_id": None}, {"meter_id": below, "parent_id": mid}]})
    assert r.status_code == 200, r.text
    assert c.patch(f"{API}/settings", json={"energy.alert_gap_pct": 1, "energy.measure_detail_days": 1}).status_code == 200
    now = dt.datetime(2026, 10, 2, 9, 0, tzinfo=dt.timezone.utc).timestamp()
    meter_history.store_for(settings).add([(mid, int(now) - 86400 * d, {"p": 5000 * d}) for d in range(1, 40)])
    monkeypatch.setattr(ha_sync.STATE, "connected", True)
    assert meter_watch.run(db, settings, now)["began"] > 0, "something did happen between the two"
    meter_watch.retention(db, settings, now)

    after = bill()
    del after["snapshot"]["bill"]["id"]
    assert _differ(before, after) == [] and counters() == raw
    assert _differ(sealed, c.get(f"{API}/bills/{draft['id']}").json()) == [] and rows_of(db, draft["id"]) == stored, "a bill that was issued is the same, to the last byte"
    issued = _draft(c, acc["id"])
    seen = c.get(f"{API}/bills/{issued['id']}/before-issue").json()["revision"]  # BILL-SAME-DAYS-WARN-2800: the bill above has the same meter and days
    done = c.post(f"{API}/bills/{issued['id']}/issue", json={"row_version": issued["row_version"], "client_request_id": rid(), "seen": seen})
    assert done.status_code == 200 and done.json()["kwh"] == before["kwh"] and done.json()["total"] == before["total"]


@pytest.mark.parametrize("module", ["energy_store", "energy_provider", "energy_billing", "energy_billing_provider", "energy_counter"])
def test_the_code_of_the_bills_does_not_know_the_new_modules(module):
    text = (dbmod.MIGRATIONS_DIR.parent / "services" / f"{module}.py").read_text(encoding="utf-8")
    assert not any(name in text for name in ("meter_history", "meter_tree", "meter_alerts", "meter_watch", "meter_control", "energy_meter_feeds", "measure.db"))
