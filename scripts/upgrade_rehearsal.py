"""UPGRADE-REHEARSAL-2820: the upgrade to this tree, rehearsed on data that the older versions wrote themselves.

The tests of the migrations run the migration files of an older version with the code of this one. Here the older code itself runs
(`git archive` of its tag): it makes the database, the settings, the rows and a backup file, and only then this tree starts on them.

  python scripts/upgrade_rehearsal.py --from v2.63.2 v2.78.0 v2.79.0 v2.80.0 <2.81 ref> [--work DIR] [--cuts all|ends|none] [--jobs N] [--keep]

For every older version:
  fill     the older code: a site, people, settings, maintenance, notifications, handovers, residents, three days of readings of an electricity
           and a water meter and of the measurements; three backups (with the readings; with a password; sealed for another place); two rows in
           every other table (a second database)
  start    this tree starts on it: every row, setting and reading is still there with the same values, the next reading goes on from the last one,
           the pages answer, the copy from before the upgrade exists
  every    the migrations alone, on the database with rows in every table: nothing is lost or changed
  cut      the process is killed after each statement of each new migration, of the main database and of the readings: the tables are then those
           of the last migration that ended, no half of one, and the next start ends like an upgrade that was not cut
  restore  the backup of the older version into a new installation of this tree, and into an upgraded one that has a shift team
  locked   the backups with a password and with a key: refused with a plain answer and nothing changed without the right one, whole with it
  late     a restore that is stopped at its end: what the tables and the readings say afterwards
When the older code cannot fill a database here, that is a failure and its migrations are still tried on tables filled by rule (every, cut).

Exit 0: everything held. 1: something did not (the lines that begin with FAIL). 2: it could not run. Every name here is invented; nothing outside --work is written."""
from __future__ import annotations

import argparse
import concurrent.futures
import contextlib
import dataclasses
import datetime as dt
import io
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
import time
import zipfile
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
BACKEND = "smplwise_vms/backend"
API = "/api/v1"
CUT_EXIT = 86
# what the older code fills with rows that hang together; the pages read these
REAL = ("maint_tasks", "maint_records", "maint_tags", "notifications", "notification_recipients", "notification_deliveries", "notification_events", "shift_handovers",
        "shift_handover_reads", "tenant_units", "tenant_cards", "tenant_card_units", "page_access")
# a value that changed here is a failure; in another table it is a line to read (the start has clean-ups and repairs of its own). A row that is gone is a failure everywhere
STRICT = {*REAL, "sites", "buildings", "floors", "users", "bindings", "groups", "group_members", "custom_roles", "identity_links"}
SETTINGS_MAY_CHANGE = {"app.version", "permission_revision", "backup.pre_upgrade.failed", "report.uptime.upgrade"}
NOT_ROWS = {"schema_migrations", "energy_schema_migrations", "measure_schema_migrations", "sqlite_sequence", "sqlite_stat1", "sqlite_stat4"}
PAGES = ("/me", "/sites?tree=true", "/settings", "/health/report", "/health/summary", "/backups", "/notifications", "/maintenance/tasks", "/maintenance/tags", "/shift-handovers", "/shift-handovers/current",
         "/shift/access", "/shift/now", "/shift/board", "/shift/teams", "/shift/people", "/shift/settings", "/tenants/summary", "/tenants/documents", "/access/page-access/role/viewer",
         "/energy/meters", "/energy/meter-tree", "/energy/virtual-meters", "/energy/control")
OPTIONAL_PAGES = {"/tenants/summary", "/tenants/documents", "/energy/control"}  # the module may be closed: 403 / 404 is an answer, 500 is not

ZONE = ZoneInfo("Asia/Jerusalem")
STORES = {"energy": ("energy.db", "em-1", 250), "water": ("water.db", "wm-1", 5000), "measure": ("measure.db", "em-1", 0)}  # the file, its meter, what it adds in 15 minutes
BACKUP_WORDS, SIGN_IN_WORDS, ITEM_SECRET = "rehearsal backup words", "rehearsal sign in words", "a1" * 32  # invented, of this rehearsal only

failed: list[str] = []


def say(text: str) -> None:
    print(text, flush=True)


def check(ok: bool, text: str) -> bool:
    if not ok:
        failed.append(text)
    say(("  ok   " if ok else "  FAIL ") + text)
    return ok


def finish() -> None:
    raise SystemExit(1 if failed else 0)


# ---------------------------------------------------------------- rows

def connect(path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(path, isolation_level=None)
    conn.row_factory = sqlite3.Row
    return conn


def tables(conn: sqlite3.Connection) -> list[str]:
    return [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND sql NOT LIKE 'CREATE VIRTUAL%' ORDER BY name") if r[0] not in NOT_ROWS]


def plain(v: Any) -> Any:
    return "0x" + v.hex() if isinstance(v, bytes) else v


def snapshot(path: Path) -> dict[str, dict[str, Any]]:
    """{table: {"key": the columns of the key, "rows": [row]}}; a table without a key is compared by whole rows."""
    out = {}
    with contextlib.closing(connect(path)) as conn:
        for t in tables(conn):
            info = conn.execute(f'PRAGMA table_info("{t}")').fetchall()
            out[t] = {"key": [r["name"] for r in sorted(info, key=lambda r: r["pk"]) if r["pk"]], "rows": [{k: plain(r[k]) for k in r.keys()} for r in conn.execute(f'SELECT * FROM "{t}"')]}
    return out


def compare(old: dict[str, Any], new: dict[str, Any], strict: set[str] | None, what: str) -> None:
    """Every old row is there with its old values. `strict` None: any difference is a failure."""
    lost, changed, notes, count = [], [], [], 0
    for t, was in old.items():
        if t not in new:
            lost.append(f"{t}: the table is gone")
            continue
        key = was["key"]
        now = {json.dumps([r.get(k) for k in key]): r for r in new[t]["rows"]} if key else {}
        whole = [] if key else [json.dumps(r, sort_keys=True) for r in new[t]["rows"]]
        for r in was["rows"]:
            count += 1
            if not key:
                if not any(all(json.loads(x).get(k) == v for k, v in r.items()) for x in whole):
                    lost.append(f"{t}: a row")
                continue
            name = json.dumps([r[k] for k in key], ensure_ascii=False)
            if t == "settings" and r[key[0]] in SETTINGS_MAY_CHANGE:
                continue
            got = now.get(json.dumps([r[k] for k in key]))
            if got is None:
                lost.append(f"{t} {name}")
                continue
            diff = [k for k, v in r.items() if got.get(k) != v]
            if diff:
                (changed if strict is None or t in strict or t == "settings" else notes).append(f"{t} {name}: {', '.join(diff)}")
    check(not lost, f"{what}: no row is lost ({count} rows in {len(old)} tables)" + (f" - lost: {'; '.join(lost[:12])}" + (f" and {len(lost) - 12} more" if len(lost) > 12 else "") if lost else ""))
    check(not changed, f"{what}: no value is changed" + (f" - changed: {'; '.join(changed[:12])}" if changed else ""))
    for n in notes[:12]:
        say(f"  read {what}: changed by the start: {n}")


def allowed(sql: str) -> dict[str, list[Any]]:
    """{column: the values its CHECK allows}, read from the definition of the table."""
    return {m.group(1): [int(n) if n else t for t, n in re.findall(r"'((?:[^']|'')*)'|(-?\d+)", m.group(2))] for m in re.finditer(r"(\w+)\s+IN\s*\(([^)]*)\)", sql, flags=re.I)}


def value(col: str, kind: str, n: int, known: dict[str, Any], choices: dict[str, list[Any]], now: str) -> Any:
    if col in known:
        return known[col]
    if choices.get(col):
        return choices[col][0]
    kind = kind.upper()
    if "INT" in kind or "BOOL" in kind:
        return 1 if n % 2 else 0
    if any(x in kind for x in ("REAL", "FLOA", "DOUB", "NUM")):
        return 1.0
    if "BLOB" in kind:
        return b"rehearsal"
    if col.endswith("_json") or col in ("payload", "params", "body"):
        return "[]" if any(x in col for x in ("items", "list", "ids", "pages", "open", "closed", "checklist")) else "{}"
    if re.search(r"(_at|^at|_until|_seen|^ts)$", col):
        return now
    if re.search(r"(day|date|_on)$", col):
        return now[:10]
    return f"r-{col}-{n}"


def fill(conn: sqlite3.Connection, table: str, count: int, known: dict[str, Any], full: bool) -> int:
    """Rows of one table from its own definition: the columns that must have a value, or (`full`) all of them. How many went in."""
    sql = conn.execute("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", (table,)).fetchone()[0]
    choices, now, done = allowed(sql), dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), 0
    info = conn.execute(f'PRAGMA table_info("{table}")').fetchall()
    for n in range(count):
        for every in ((True, False) if full else (False,)):
            cols = [c for c in info if every or c["name"] in known or c["pk"] or (c["notnull"] and c["dflt_value"] is None)]
            row = {c["name"]: value(c["name"], c["type"], n, known, choices, now) for c in cols}
            for c in cols:  # the key tells the rows apart
                if c["pk"] and c["name"] not in choices and isinstance(row[c["name"]], (int, float)):
                    row[c["name"]] = 900000 + n
            try:
                conn.execute(f'INSERT INTO "{table}" ({", ".join(chr(34) + k + chr(34) for k in row)}) VALUES ({", ".join("?" * len(row))})', tuple(row.values()))
                done += 1
                break
            except sqlite3.Error:
                continue
    return done


def put(conn: sqlite3.Connection, table: str, **row: Any) -> None:
    """One row, as far as the table of that version knows its columns; no such table: nothing."""
    have = {r["name"] for r in conn.execute(f'PRAGMA table_info("{table}")')}
    row = {k: v for k, v in row.items() if k in have}
    if row:
        conn.execute(f"INSERT INTO {table}({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", tuple(row.values()))


def every_table(source: Path, to: Path) -> None:
    """The second database: two rows in every table, whatever they say. Only the migrations run on it, never the application."""
    with contextlib.closing(connect(source)) as conn:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    shutil.copy(source, to)
    with contextlib.closing(connect(to)) as conn:
        conn.execute("PRAGMA foreign_keys=OFF")
        none = [t for t in tables(conn) if not (fill(conn, t, 1, {}, True) + fill(conn, t, 1, {"id": "r-second"}, False)) and not conn.execute(f'SELECT 1 FROM "{t}"').fetchone()]
        conn.execute("PRAGMA journal_mode=DELETE")
        say(f"  read tables in all: {len(tables(conn))}, still empty: {', '.join(none) or 'none'}")


def dangling(path: Path) -> set[str]:
    with contextlib.closing(connect(path)) as conn:
        return {f"{r[0]} {r[1]} to {r[2]}" for r in conn.execute("PRAGMA foreign_key_check")}


# ---------------------------------------------------------------- the readings: files of their own

def store_of(name: str, data: Path) -> Any:
    from smplwise.services import energy_store, water_meters

    if name == "measure":
        from smplwise.services import meter_history

        return meter_history.store_for(settings_of(data))
    return (energy_store if name == "energy" else water_meters).store_for(settings_of(data))


def by_meter(path: Path) -> list[str]:
    """Every reading with the name of its meter: the number of a meter is another one after a restore."""
    if not path.exists():
        return []
    with contextlib.closing(connect(path)) as conn:
        names, out = {r["meter_id"]: r["ext_id"] for r in conn.execute("SELECT meter_id, ext_id FROM meter_map")}, []
        for t in ("readings", "intervals", "daily", "detail", "hours"):
            if conn.execute("SELECT 1 FROM sqlite_master WHERE name = ?", (t,)).fetchone():
                for r in conn.execute(f"SELECT * FROM {t}"):
                    row = dict(r)
                    out.append(json.dumps([t, names.get(row.pop("meter_id", row.pop("m", None))), row], sort_keys=True))
    return sorted(out)


def read_on(name: str, data: Path, ts: int, value_: int) -> None:
    from smplwise.services import energy_store

    store_of(name, data).apply([energy_store.Sample(ext_id=STORES[name][1], ts=ts, value_wh=value_, epoch_id=f"{STORES[name][1]}-life")], ZONE)


def fill_stores(data: Path) -> dict[str, Any]:
    """Three days of readings, written by the older code itself."""
    end = int(time.time()) // 900 * 900 - 1800
    out: dict[str, Any] = {"end": end, "last": {}, "rows": {}, "by_meter": {}}
    for name in ("energy", "water"):
        value_, step = 1_000_000, STORES[name][2]
        for n in range(289):
            read_on(name, data, end - (288 - n) * 900, value_ + n * step)
        out["last"][name] = value_ + 288 * step
    try:
        from smplwise.services import meter_history
    except ImportError:
        say("  read this version has no history of measurements")
    else:
        store = meter_history.store_for(settings_of(data))
        store.add([("em-1", end - n * 300, {"p": 1000 + n, "u1": 2300, "i1": 430, "f": 950}) for n in range(864)])
        store.roll(end)
    for name, (file, _meter, _step) in STORES.items():
        if (data / file).exists():
            with contextlib.closing(connect(data / file)) as conn:
                conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            out["rows"][name], out["by_meter"][name] = snapshot(data / file), by_meter(data / file)
            say(f"  read {file}: {len(out['by_meter'][name])} rows")
    return out


# ---------------------------------------------------------------- the application, of whichever version is on the path

def settings_of(data: Path) -> Any:
    from smplwise.config import Settings

    given = {"data_dir": data, "www_dir": None, "in_addon": False, "trusted_proxies": ("127.0.0.1",), "dev_user": "joni", "bootstrap_admin_username": "joni", "nvr_host": "nvr-placeholder.test",
             "nvr_http_port": 80, "nvr_user": None, "nvr_password": None, "go2rtc_url": None, "log_level": "warning"}
    names = {f.name for f in dataclasses.fields(Settings)}
    return Settings(**{k: v for k, v in given.items() if k in names})


def client(data: Path, version: str | None = None) -> Any:
    import smplwise

    if version:
        smplwise.__version__ = version  # the tree of a version that was not cut yet still has the number of the one before
    data.mkdir(parents=True, exist_ok=True)
    from fastapi.testclient import TestClient

    from smplwise.main import create_app

    return TestClient(create_app(settings_of(data)))


def ok(r: Any, *codes: int) -> Any:
    if r.status_code not in (codes or (200, 201)):
        raise RuntimeError(f"{r.request.method} {r.request.url.path}: {r.status_code} {r.text[:400]}")
    return r.json() if r.content else None


def db_file(data: Path) -> Path:
    return Path(settings_of(data).db_path)


def keep_backup(c: Any, to: Path, body: dict[str, Any]) -> None:
    name = ok(c.post(f"{API}/backups", json=body))["name"]
    blob = c.get(f"{API}/backups/{name}/download")
    if blob.status_code != 200:
        raise RuntimeError("the backup of the older version could not be read")
    to.write_bytes(blob.content)


def stage_plain(home: Path) -> None:
    """The older code, its migrations only."""
    import smplwise
    from smplwise.db import Database

    path = home / "plain.db"
    Database(path).migrate()
    every_table(path, home / "every.db")
    say(f"  ok   the tables of {smplwise.__version__}, filled by rule")


def stage_fill(data: Path) -> None:
    """The older code."""
    import smplwise

    c = client(data)
    ok(c.get(f"{API}/me"))
    site = ok(c.post(f"{API}/sites", json={"name": "אתר החזרה", "address": "רחוב 1"}))["id"]
    building = ok(c.post(f"{API}/sites/{site}/buildings", json={"name": "מבנה א"}))["id"]
    floor = ok(c.post(f"{API}/buildings/{building}/floors", json={"name": "קומה 2", "level": 2}))["id"]
    for u in ("shay", "noa"):
        ok(c.get(f"{API}/me", headers={"X-SW-Dev-User": u}))
    ok(c.patch(f"{API}/settings", json={"ui.design": "b"}))
    with contextlib.closing(connect(db_file(data))) as conn:
        users = {r["username"]: r["id"] for r in conn.execute("SELECT id, username FROM users")}
        for k in ("maintenance.enabled", "reports.shift.enabled", "tickets.enabled", "tenants.enabled", "water.enabled", "energy.include_history_in_backup", "water.include_history_in_backup"):
            conn.execute("INSERT INTO settings(key, value) VALUES (?, 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'", (k,))
        conn.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('multimedia.item_secret', ?)", (ITEM_SECRET,))
        for role, who, kind, place in (("operator", "shay", "installation", "*"), ("viewer", "noa", "building", building)):
            put(conn, "bindings", id=f"b-{who}", subject_kind="user", subject_id=users[who], role_id=role, scope_type=kind, scope_id=place, effect="allow", permission_revision=1, assigned_by="test", created_at="2026-12-01T00:00:00Z")
        places = {"site_id": site, "building_id": building, "floor_id": floor, "user_id": users["shay"], "created_by": users["shay"]}
        now = dt.datetime.now(dt.timezone.utc)
        iso = lambda hours: (now - dt.timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M:%SZ")  # noqa: E731
        soon = (now + dt.timedelta(days=9)).date().isoformat()
        checklist = json.dumps([{"key": "k1", "label": "ברז ראשי", "kind": "check", "required": True}], ensure_ascii=False)
        for tid, kind in (("m-round", "round"), ("m-plan", "preventive"), ("m-cert", "certificate")):
            put(conn, "maint_tasks", id=tid, kind=kind, title=f"משימה {tid}", notes="הערה", site_id=site, building_id=building, due_date=soon, interval_unit="month", interval_count=3, checklist_json=checklist if kind == "round" else "[]",
                created_by=users["shay"], created_at=iso(300), updated_at=iso(200))
        put(conn, "maint_records", id="mr-done", task_id="m-round", kind="run", status="done", started_by=users["shay"], started_by_name="שי", started_at=iso(50), finished_at=iso(49), result="issues", note="נזילה", checklist_json=checklist,
            answers_json=json.dumps({"k1": {"ok": False, "note": "מטפטף", "at": iso(49)}}, ensure_ascii=False))
        put(conn, "maint_records", id="mr-open", task_id="m-round", kind="run", status="open", started_by=users["noa"], started_by_name="נועה", started_at=iso(1), checklist_json=checklist)
        for nid, severity, state in (("n-open", "critical", "open"), ("n-done", "alert", "resolved")):
            put(conn, "notifications", id=nid, source="door.held", category="access", severity=severity, subject_kind="door", subject_id=nid, title="דלת פתוחה", body="שער ראשי", dedupe_key=nid, first_at=iso(5), last_at=iso(4), created_at=iso(5), state=state)
            put(conn, "notification_recipients", notification_id=nid, user_id=users["shay"], added_at=iso(5))
            put(conn, "notification_deliveries", id=f"d-{nid}", notification_id=nid, user_id=users["shay"], channel="push", status="sent", created_at=iso(5), sent_at=iso(5))
        put(conn, "shift_handovers", id="h1", created_at=iso(8), window_from=iso(20), window_to=iso(8), author_user_id=users["shay"], author_name="שי", notes="השער הצפוני נתקע", items_json=json.dumps(["תאורת הכניסה כבויה"], ensure_ascii=False))
        put(conn, "shift_handover_reads", handover_id="h1", user_id=users["noa"], user_name="נועה", read_at=iso(7))
        tenant = {**places, "unit_id": "tu-1", "card_id": "tc-1"}
        own: dict[str, dict[str, Any]] = {
            "tenant_units": {**places, "id": "tu-1", "label": "דירה 1"}, "tenant_cards": {**tenant, "id": "tc-1", "name": "דנה"}, "tenant_card_units": {**tenant, "id": "tcu-1"},
            "maint_tags": {**places, "target_kind": "task", "target_id": "m-round"}, "notification_events": {**places, "notification_id": "n-open", "id": 1},
            "page_access": {"subject_kind": "user", "subject_id": users["noa"], "mode": "perm"},
            "energy_meters": {"id": "em-1", "display_name": "מונה ראשי", "unit": "kWh", "unit_factor": 1000, "source_ref": "sensor.rehearsal_energy", "status": "active"},
            "energy_meter_epochs": {"id": "em-1-life", "meter_id": "em-1", "source_ref": "sensor.rehearsal_energy", "started_at": iso(100)},
            "water_meters": {"id": "wm-1", "display_name": "מונה מים", "unit": "m3", "unit_factor": 1000000000, "source_ref": "sensor.rehearsal_water", "status": "active", "medium": "water"},
            "water_meter_epochs": {"id": "wm-1-life", "meter_id": "wm-1", "source_ref": "sensor.rehearsal_water", "started_at": iso(100)}}
        have = set(tables(conn))
        for t, known in own.items():
            if t in have and not fill(conn, t, 1, known, False):
                raise RuntimeError(f"no row could be written to {t}")
        from smplwise.services import local_passwords

        phc, params = local_passwords.hash_password(SIGN_IN_WORDS)
        put(conn, "users", id="local-1", username="dana", display_name="דנה", source="local", active=1, first_seen_at=iso(90), last_seen_at=iso(9))
        put(conn, "auth_local_credentials", user_id="local-1", password_hash=phc, params_version=params, set_at=iso(90), set_by="self", created_at=iso(90), updated_at=iso(90))
    stores = fill_stores(data)
    keep_backup(c, data.parent / "older.zip", {"note": "rehearsal"})
    ok(c.patch(f"{API}/settings", json={"ui.design": "a"}))  # the backup says b
    with contextlib.closing(connect(db_file(data))) as conn:  # the usual backup: the days, not the readings
        conn.execute("UPDATE settings SET value = 'false' WHERE key IN ('energy.include_history_in_backup', 'water.include_history_in_backup')")
    keep_backup(c, data.parent / "older-locked.zip", {"note": "rehearsal", "backup_password": BACKUP_WORDS})
    from smplwise.services import backup_offbox

    key = os.urandom(32)
    (data.parent / "offbox.key").write_bytes(key)
    backup_offbox.seal_file(data.parent / "older.zip", data.parent / "older.swxb", key)
    del c
    with contextlib.closing(connect(db_file(data))) as conn:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    (data.parent / "older.json").write_text(json.dumps({"version": smplwise.__version__, "rows": snapshot(db_file(data)), "dangling": sorted(dangling(db_file(data))), "phc": phc, "stores": stores}, ensure_ascii=False), encoding="utf-8")
    every_table(db_file(data), data.parent / "every.db")
    say(f"  ok   filled by {smplwise.__version__}")


# ---------------------------------------------------------------- the new code

def older(home: Path) -> dict[str, Any]:
    return json.loads((home / "older.json").read_text(encoding="utf-8"))


def answers(c: Any, what: str) -> None:
    bad = []
    for p in PAGES:
        code = c.get(f"{API}{p}").status_code
        if code != 200 and not (p in OPTIONAL_PAGES and code < 500):
            bad.append(f"{p} {code}")
    check(not bad, f"{what}: {len(PAGES)} pages answer" + (f" - {', '.join(bad)}" if bad else ""))


def healthy(data: Path, what: str, was: set[str]) -> None:
    with contextlib.closing(connect(db_file(data))) as conn:
        check(conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok", f"{what}: the file is whole")
    bad = sorted(dangling(db_file(data)) - was)
    check(not bad, f"{what}: no row points at a row that is gone" + (f" - {bad[:12]}" if bad else ""))


def go_on(home: Path, data: Path, was: dict[str, Any]) -> None:
    """The readings after the start: all there, and the next one is counted from the last one the older version read."""
    for name, (file, meter, step) in STORES.items():
        if name not in was["rows"]:
            store_of(name, data)
            check((data / file).exists(), f"start: {file}, which the older version did not have, is made")
            continue
        store = store_of(name, data)
        compare(was["rows"][name], snapshot(data / file), None, f"start, {file}")
        if name == "measure":
            hours = store.hours(meter, "p", was["end"] - 86400, was["end"])
            check(len(hours) > 20, f"start, {file}: the hours of the last day are read ({len(hours)})")
            continue
        before = {(d["meter"], d["date"]): d["wh"] for d in store.export_daily()}
        read_on(name, data, was["end"] + 900, was["last"][name] + step)
        after = {(d["meter"], d["date"]): d["wh"] for d in store.export_daily()}
        added = sum(after.values()) - sum(before.values())
        check(added == step and sum(1 for k in after if after[k] != before.get(k)) <= 2, f"start, {file}: the next reading adds what was used since the last one ({added} of {step})")


def stage_start(home: Path, version: str) -> None:
    was, data = older(home), home / "start"
    shutil.copytree(home / "data", data)
    c = client(data, version)
    compare(was["rows"], snapshot(db_file(data)), STRICT, "start")
    answers(c, "start")
    healthy(data, "start", set(was["dangling"]))
    go_on(home, data, was["stores"])
    copies = [b for b in ok(c.get(f"{API}/backups"))["backups"] if b["kind"] == "auto-pre-upgrade"]
    check(len(copies) == 1, f"start: one copy from before the upgrade ({was['version']} to {version})")
    tasks = {t["id"] for t in _items(ok(c.get(f"{API}/maintenance/tasks")))}
    check({"m-round", "m-plan"} <= tasks, "start: the maintenance page lists the older tasks")
    show = ok(c.get(f"{API}/shift/access", headers={"X-SW-Dev-User": "shay"}))
    check(show["tabs"] == ["now"], f"start: an operator with the summary and no team keeps the page of now only ({show['tabs']})")
    rows = snapshot(db_file(data))
    del c
    client(data, version)
    compare(rows, snapshot(db_file(data)), STRICT, "second start")
    check(len(list((data / "backups").glob("auto-pre-upgrade-*.zip"))) == 1, "second start: no second copy")


def _items(answer: Any) -> list[Any]:
    return answer if isinstance(answer, list) else next((v for v in answer.values() if isinstance(v, list)), [])


def schema(path: Path) -> tuple[dict[str, str], dict[str, set[str]]]:
    with contextlib.closing(connect(path)) as conn:
        objects = {f"{r['type']} {r['name']}": re.sub(r"\s+", " ", r["sql"] or "") for r in conn.execute("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'")}
        return objects, {t: {r["name"] for r in conn.execute(f'PRAGMA table_info("{t}")')} for t in tables(conn)}


def series(name: str) -> tuple[Any, Any, str]:
    """(the class of the database, the module that names its migrations, the table that records them)"""
    if name == "main":
        from smplwise import db

        return db.Database, db, "schema_migrations"
    if name == "measure":
        from smplwise.services import meter_history

        return meter_history.MeasureDatabase, meter_history, "measure_schema_migrations"
    from smplwise.services import energy_store

    return energy_store.EnergyDatabase, energy_store, "energy_schema_migrations"


def recorded(path: Path, name: str = "main") -> frozenset[int]:
    if not path.exists():
        return frozenset()
    with contextlib.closing(connect(path)) as conn:
        try:
            return frozenset(r[0] for r in conn.execute(f"SELECT version FROM {series(name)[2]}"))
        except sqlite3.OperationalError:
            return frozenset()


def new_files(done: frozenset[int], name: str = "main") -> list[tuple[int, Path]]:
    return new_files_in(series(name)[1].MIGRATIONS_DIR, done)


def upgrade(path: Path, name: str = "main") -> None:
    database = series(name)[0](path)
    database.migrate()
    database.ensure_migration_objects()
    database.invalidate_pool()


def traced(path: Path, stop: int | None, name: str = "main") -> int:
    """Run the migrations and count their statements; at `stop` the process is gone, with no chance to tidy up."""
    database, seen, inside = series(name)[0](path), [0], [False]
    real = database._open

    def opened(*a: Any, **k: Any) -> sqlite3.Connection:
        conn = real(*a, **k)

        def each(statement: str) -> None:
            inside[0] = inside[0] or statement.strip().upper().startswith("BEGIN")
            if inside[0]:
                seen[0] += 1
                if seen[0] == stop:
                    os._exit(CUT_EXIT)
        conn.set_trace_callback(each)
        return conn
    database._open = opened
    database.migrate()
    return seen[0]


def fresh_copy(base: Path | None, path: Path) -> None:
    for tail in ("", "-wal", "-shm", "-journal"):
        Path(f"{path}{tail}").unlink(missing_ok=True)
    if base is not None:
        shutil.copy(base, path)


def steps(home: Path, base: Path | None, name: str) -> dict[frozenset[int], Any]:
    """{the migrations that ended: the tables there are then}, made by running them one after the other."""
    kind, module, _table = series(name)
    real, path, only = module.MIGRATIONS_DIR, home / f"steps-{name}.db", home / f"steps-{name}"
    fresh_copy(base, path)
    only.mkdir()
    out = {}
    try:
        module.MIGRATIONS_DIR = only
        for file in [None, *(f for _n, f in new_files_in(real, recorded(path, name)))]:
            if file is not None:
                shutil.copy(file, only / file.name)
            kind(path).migrate()
            out[recorded(path, name)] = schema(path)
    finally:
        module.MIGRATIONS_DIR = real
        shutil.rmtree(only)
    return out


def new_files_in(folder: Path, done: frozenset[int]) -> list[tuple[int, Path]]:
    found = [(int(re.sub(r"\D", "", f.name.split("_", 1)[0])), f) for f in sorted(folder.glob("*.sql"))]
    return [x for x in found if x[0] not in done]


def stage_every(home: Path) -> None:
    path = home / "every-new.db"
    shutil.copy(home / "every.db", path)
    was = snapshot(path)
    first = recorded(path)
    upgrade(path)
    compare(was, snapshot(path), None, "rows in every table")
    added = sorted(recorded(path) - first)
    check(added == [n for n, _f in new_files(first)], f"rows in every table: the new migrations ran ({added[0]} to {added[-1]})" if added else "rows in every table: there is nothing to upgrade")


def cut_one(home: Path, name: str, base: Path | None, k: int, goal: Any, at_step: dict[frozenset[int], Any], was: dict[str, Any]) -> tuple[list[str], list[str]]:
    path, half, wrong = home / f"cut-{name}-{k}.db", [], []
    fresh_copy(base, path)
    code = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--stage", "kill", str(path), str(k), name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False).returncode
    if code != CUT_EXIT:
        return [], [f"statement {k}: the process ended with {code} and was not cut"]
    ran = recorded(path, name)
    if at_step.get(ran) != schema(path):
        half.append(f"statement {k}: the tables are not those of migration {max(ran, default=0)}")
    upgrade(path, name)
    if schema(path) != goal:
        wrong.append(f"statement {k}: the next start does not end like an upgrade that was not cut")
    now = snapshot(path)
    for t, d in was.items():
        there = {json.dumps([x.get(c) for c in d["rows"][0]]) for x in now[t]["rows"]} if d["rows"] and t in now else set()
        if any(json.dumps(list(r.values())) not in there for r in d["rows"]):
            wrong.append(f"statement {k}: a row of {t} is lost or changed")
    fresh_copy(None, path)
    return half, wrong


def cut_series(home: Path, name: str, base: Path | None, cuts: str, jobs: int) -> None:
    what = f"cut, {name}" + ("" if base else ", a new file")
    clean = home / f"clean-{name}.db"
    fresh_copy(base, clean)
    at_step, was = steps(home, base, name), snapshot(base) if base else {}
    total = traced(clean, None, name)
    if not total:
        say(f"  read {what}: no new migration")
        return
    upgrade(clean, name)
    goal, at = schema(clean), list(range(1, total + 1))
    if cuts == "ends":  # the first, the middle and the last statements only
        at = sorted({1, 2, 3, total // 2, total - 2, total - 1, total} & set(at))
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        ends = list(pool.map(lambda k: cut_one(home, name, base, k, goal, at_step, was), at))
    half, wrong = [x for h, _w in ends for x in h], [x for _h, w in ends for x in w]
    check(not half, f"{what}: killed at {len(at)} of {total} statements, no half of a migration is left" + (f" - {'; '.join(half[:8])}" if half else ""))
    check(not wrong, f"{what}: the next start completes it and the older rows are as they were" + (f" - {'; '.join(wrong[:8])}" if wrong else ""))


def stage_cut(home: Path, cuts: str, jobs: int) -> None:
    cut_series(home, "main", home / "every.db", cuts, jobs)
    for name, (file, _meter, _step) in STORES.items():
        if name != "water" or (home / "data" / file).exists():  # the water has the tables of the electricity
            if (home / "data" / file).exists():
                cut_series(home, name, home / "data" / file, cuts, jobs)
        if name != "water":
            for old in home.glob(f"*{name}*.db*"):
                old.unlink()
            cut_series(home, name, None, cuts, jobs)


def archived(path: Path) -> dict[str, list[dict[str, Any]]]:
    with zipfile.ZipFile(path) as z:
        return {m[5:-5]: json.loads(z.read(m)) for m in z.namelist() if m.startswith("data/") and m.endswith(".json")}


def bring(c: Any, file: Path, **more: Any) -> Any:
    up = ok(c.post(f"{API}/backups/upload", files={"file": (file.name, file.read_bytes(), "application/zip")}))
    return c.post(f"{API}/backups/{up['name']}/restore", json={"mode": "replace", "scope": "project+access", "confirm": "RESTORE", **more})


def data_of(c: Any) -> Path:
    return Path(c.app.state.settings.data_dir)


def restored(c: Any, home: Path, what: str) -> None:
    was, had = older(home), dangling(db_file(data_of(c)))
    r = bring(c, home / "older.zip")
    if not check(r.status_code == 200, f"{what}: the restore answers 200" + ("" if r.status_code == 200 else f" - {r.status_code} {r.text[:300]}")):
        return
    data = archived(home / "older.zip")
    now = snapshot(db_file(data_of(c)))
    old = {t: {"key": now[t]["key"], "rows": rows} for t, rows in data.items() if t in now and (t in STRICT or t in ("energy_meters", "energy_meter_epochs", "water_meters", "water_meter_epochs"))}
    compare(old, now, STRICT - {"users", "bindings"}, what)
    say(f"  read {what}: tables in the backup {len(data)}, of them compared {len(old)}: {', '.join(sorted(old))}")
    ui = {r["key"]: r["value"] for r in now["settings"]["rows"]}
    check(ui.get("ui.design") == "b" and ui.get("maintenance.enabled") == "true", f"{what}: the settings came back")
    for name, rows in was["stores"]["by_meter"].items():
        missing = set(rows) - set(by_meter(data_of(c) / STORES[name][0]))
        check(bool(rows) and not missing, f"{what}, {STORES[name][0]}: all {len(rows)} rows of the readings came back" + (f" - {len(missing)} did not, for example {sorted(missing)[0]}" if missing else ""))
    answers(c, what)
    healthy(data_of(c), what, had | set(was["dangling"]))


def stage_locked(home: Path, version: str) -> None:
    was, file, what = older(home), home / "older-locked.zip", "backup with a password"
    c = client(home / "locked", version)
    ok(c.get(f"{API}/me"))
    path = db_file(data_of(c))

    def state() -> Any:
        now = snapshot(path)
        return {t: now[t]["rows"] for t in ("sites", "energy_meters", "auth_local_credentials")}, [u["id"] for u in now["users"]["rows"]], by_meter(data_of(c) / "energy.db")
    before = state()
    for code, more in (("backup_password_required", {}), ("backup_password_wrong", {"backup_password": BACKUP_WORDS + " no"})):
        r = bring(c, file, **more)
        body = r.json()
        text = next((str(body[k]) for k in ("user_message", "message") if isinstance(body.get(k), str)), "")
        check(r.status_code == 409 and body.get("code") == code, f"{what}: refused as {code} ({r.status_code} {body.get('code')})")
        check(bool(re.search("[\u05d0-\u05ea]", text)), f"{what}: the answer says why in plain words: {text}")
        check(state() == before, f"{what}: nothing changed after the refusal")

    def secrets() -> tuple[str | None, str | None]:
        with contextlib.closing(connect(path)) as conn:
            row = conn.execute("SELECT password_hash FROM auth_local_credentials WHERE user_id = 'local-1'").fetchone()
            item = conn.execute("SELECT value FROM settings WHERE key = 'multimedia.item_secret'").fetchone()
        return row and row[0], item and item[0]
    r = bring(c, file, skip_sensitive=True)
    check(r.status_code == 200 and secrets()[0] is None and secrets()[1] != ITEM_SECRET, f"{what}: without the password and by choice, everything but the passwords comes ({r.status_code})")
    r = bring(c, file, backup_password=BACKUP_WORDS)
    from smplwise.services import local_passwords

    check(r.status_code == 200 and secrets() == (was["phc"], ITEM_SECRET) and local_passwords.verify(SIGN_IN_WORDS, secrets()[0]), f"{what}: with the right one the passwords are back and work ({r.status_code})" + ("" if r.status_code == 200 else f" {r.text[:200]}"))
    for name in ("energy", "water"):  # the usual backup carries the days only
        days = {x for x in was["stores"]["by_meter"][name] if x.startswith('["daily"')}
        check(bool(days) and days <= set(by_meter(data_of(c) / STORES[name][0])), f"{what}, {STORES[name][0]}: the {len(days)} days came back without the readings")

    from smplwise.services import backup_offbox

    what, key, out = "backup sealed with a key", (home / "offbox.key").read_bytes(), home / "opened.zip"
    try:
        backup_offbox.open_file(home / "older.swxb", out, {backup_offbox.key_id(b"x" * 32): b"x" * 32})
        check(False, f"{what}: another key is refused")
    except backup_offbox.OffboxError as e:
        check(e.code == "key_mismatch" and not out.exists(), f"{what}: another key is refused as {e.code}, and no part of a file is left")
    backup_offbox.open_file(home / "older.swxb", out, {backup_offbox.key_id(key): key})
    check(out.read_bytes() == (home / "older.zip").read_bytes(), f"{what}: with the right key it is the same backup, byte for byte")


def stage_late(home: Path, version: str) -> None:
    """The readings are written before the tables are: what is left when the process ends between the two."""
    data, was = home / "late", older(home)["stores"]
    shutil.copytree(home / "data", data)
    c = client(data, version)
    ok(c.get(f"{API}/me"))
    read_on("energy", data, was["end"] + 900, was["last"]["energy"] + 250)  # newer than the backup
    del c
    tables_before, readings_before = snapshot(db_file(data)), by_meter(data / "energy.db")
    code = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--stage", "latekill", str(home), version], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False).returncode
    if not check(code == CUT_EXIT, f"restore stopped at its end: the process was stopped ({code})"):
        return
    client(data, version)  # the next start, which puts back what the restore changed outside the tables (RESTORE-SAFE-2820)
    now = snapshot(db_file(data))
    check(all(now[t]["rows"] == tables_before[t]["rows"] for t in STRICT - {"users"} if t in now), "restore stopped at its end: the tables are those from before it")
    same = by_meter(data / "energy.db") == readings_before
    text = "restore stopped at its end: the readings are " + ("those from before it too" if same else "those of the BACKUP already, while the tables are those from before it")
    if (ROOT / BACKEND / "smplwise/services/restore_files.py").exists():
        check(same, text)
    else:
        say(f"  read {text} (this tree is without RESTORE-SAFE-2820)")
    check(any(p.name.startswith("auto-pre-restore-") for p in (data / "backups").iterdir()), "restore stopped at its end: the safety backup from before it is there")


def late_kill(home: Path, version: str) -> None:
    c = client(home / "late", version)
    ok(c.get(f"{API}/me"))
    from smplwise.services.shifts import backup_lists

    backup_lists.after_restore = lambda *a, **k: os._exit(CUT_EXIT)
    bring(c, home / "older.zip")


def stage_restore(home: Path, version: str) -> None:
    fresh = client(home / "fresh", version)
    ok(fresh.get(f"{API}/me"))
    restored(fresh, home, "restore into a new installation")
    del fresh
    data = home / "again"
    shutil.copytree(home / "data", data)
    c = client(data, version)
    people = {r["username"]: r["id"] for r in snapshot(db_file(data))["users"]["rows"]}
    today = dt.date.today().isoformat()
    team = ok(c.post(f"{API}/shift/teams", json={"name": "אבטחה", "place": {"type": "installation", "id": "*"}, "kinds": ["doors"], "manager_user_id": people["shay"], "backup_user_id": None, "take_minutes": None,
                                                "pattern": {"from_day": today, "days": [0, 1, 2, 3, 4, 5, 6], "rotate_days": 1, "order": [people["shay"], people["noa"]],
                                                            "parts": [{"key": "morning", "name": "", "start": "07:00", "end": "19:00", "need": 1}, {"key": "night", "name": "", "start": "19:00", "end": "07:00", "need": 1}]}}))
    s = ok(c.get(f"{API}/shift/settings"))
    ok(c.put(f"{API}/shift/settings", json={"revision": s["revision"], "rest": {"hours": 9}}))
    with contextlib.closing(connect(db_file(data))) as conn:  # a task of the team, as 2.82 writes it
        conn.execute("UPDATE maint_tasks SET owner_team_id = ?, due_time = '14:30' WHERE id = 'm-round'", (team["id"],))
    restored(c, home, "restore into an upgraded installation")
    after = ok(c.get(f"{API}/shift/teams"))["teams"]
    check([t["id"] for t in after] == [team["id"]], "restore into an upgraded installation: the shift team that the older backup does not know stays")
    check(ok(c.get(f"{API}/shift/settings"))["rest"]["hours"] == 9, "restore into an upgraded installation: the settings of the shift stay")
    check(bool(ok(c.get(f"{API}/shift/board"))["teams"]), "restore into an upgraded installation: the board draws the team")


# ---------------------------------------------------------------- the parent

def export(ref: str, to: Path) -> Path:
    blob = subprocess.run(["git", "-C", str(ROOT), "archive", ref, BACKEND], capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(blob)) as tar:
        tar.extractall(to, filter="data")
    return to / BACKEND


def child(backend: Path, *args: str) -> int:
    env = {**os.environ, "PYTHONPATH": str(backend), "PYTHONUTF8": "1", "SW_DEV_USER": "joni"}
    r = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--stage", *args], env=env, cwd=backend, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace", check=False)
    say(r.stdout.rstrip())
    if r.returncode not in (0, 1) or (r.returncode == 1 and "  FAIL " not in r.stdout):
        failed.append(f"{args[0]}: ended with {r.returncode}")
        say(f"  FAIL {args[0]} ended with {r.returncode}\n" + "\n".join(r.stderr.splitlines()[-25:]))
    elif r.returncode:
        failed.append(args[0])
    return r.returncode


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--from", dest="refs", nargs="+", default=["v2.63.2", "v2.78.0", "v2.79.0", "v2.80.0"], metavar="REF")
    p.add_argument("--work", type=Path)
    p.add_argument("--cuts", choices=("all", "ends", "none"), default="all")
    p.add_argument("--jobs", type=int, default=min(4, max(1, (os.cpu_count() or 2) // 2)), help="how many cuts at a time")
    p.add_argument("--as-version", default="2.82.0", help="the number this tree starts with")
    p.add_argument("--keep", action="store_true", help="leave the databases in --work")
    p.add_argument("--stage", nargs="+", help=argparse.SUPPRESS)
    a = p.parse_args()
    if a.stage:
        name, args = a.stage[0], a.stage[1:]
        if name == "kill":
            traced(Path(args[0]), int(args[1]), args[2])
            raise SystemExit(0)
        if name == "latekill":
            late_kill(Path(args[0]), args[1])
            raise SystemExit(0)
        {"fill": lambda: stage_fill(Path(args[0])), "start": lambda: stage_start(Path(args[0]), args[1]), "every": lambda: stage_every(Path(args[0])), "cut": lambda: stage_cut(Path(args[0]), args[1], int(args[2])),
         "plain": lambda: stage_plain(Path(args[0])), "locked": lambda: stage_locked(Path(args[0]), args[1]), "late": lambda: stage_late(Path(args[0]), args[1]), "restore": lambda: stage_restore(Path(args[0]), args[1])}[name]()
        finish()
    work = Path(tempfile.mkdtemp(prefix="upgrade-rehearsal-", dir=a.work))
    began = time.monotonic()
    try:
        for ref in a.refs:
            home = work / re.sub(r"\W+", "-", ref)
            (home / "data").mkdir(parents=True)
            say(f"== {ref}")
            try:
                code = export(ref, home / "code")
            except (subprocess.CalledProcessError, OSError, tarfile.TarError) as e:
                say(f"cannot read {ref}: {e}")
                raise SystemExit(2) from None
            new = ROOT / BACKEND
            alone = [(new, ("every", str(home)))] + ([(new, ("cut", str(home), a.cuts, str(a.jobs)))] if a.cuts != "none" else [])
            stages = [(code, ("fill", str(home / "data"))), (new, ("start", str(home), a.as_version)), *alone, *((new, (x, str(home), a.as_version)) for x in ("restore", "locked", "late"))]
            while stages:
                backend, args = stages.pop(0)
                t = time.monotonic()
                say(f"-- {args[0]}")
                if child(backend, *args) and args[0] == "fill":  # the migrations of this version at least
                    stages = [(code, ("plain", str(home))), *alone]
                say(f"  time {time.monotonic() - t:.0f} s")
            if not a.keep:
                shutil.rmtree(home, ignore_errors=True)
    finally:
        if not a.keep:
            shutil.rmtree(work, ignore_errors=True)
    say(f"== {'FAILED: ' + ', '.join(failed) if failed else 'everything held'} ({(time.monotonic() - began) / 60:.1f} minutes, from {', '.join(a.refs)})")
    finish()


if __name__ == "__main__":
    main()
