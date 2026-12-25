"""UPGRADE-REHEARSAL-2820: the upgrade to this tree, rehearsed on data that the older versions wrote themselves.

The tests of the migrations run the migration files of an older version with the code of this one. Here the older code itself runs
(`git archive` of its tag): it makes the database, the settings, the rows and a backup file, and only then this tree starts on them.

  python scripts/upgrade_rehearsal.py --from v2.78.0 v2.79.0 v2.80.0 <2.81 ref> [--work DIR] [--cuts all|ends|none] [--keep]

For every older version:
  fill     the older code: a site, people, settings, maintenance, notifications, handovers, residents; a backup file; two rows in every other table (a second database)
  start    this tree starts on it: every row and setting is still there with the same values, the pages answer, the copy from before the upgrade exists
  every    the migrations alone, on the database with rows in every table: nothing is lost or changed
  cut      the process is killed after each statement of each new migration: a migration is there whole or not at all, and the next start ends like an upgrade that was not cut
  restore  the backup of the older version into a new installation of this tree, and into an upgraded one that has a shift team

Exit 0: everything held. 1: something did not (the lines that begin with FAIL). 2: it could not run. Every name here is invented; nothing outside --work is written."""
from __future__ import annotations

import argparse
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
NOT_ROWS = {"schema_migrations", "sqlite_sequence", "sqlite_stat1", "sqlite_stat4"}
PAGES = ("/me", "/sites?tree=true", "/settings", "/health/report", "/health/summary", "/backups", "/notifications", "/maintenance/tasks", "/maintenance/tags", "/shift-handovers", "/shift-handovers/current",
         "/shift/access", "/shift/now", "/shift/board", "/shift/teams", "/shift/people", "/shift/settings", "/tenants/summary", "/tenants/documents", "/access/page-access/role/viewer")
OPTIONAL_PAGES = {"/tenants/summary", "/tenants/documents"}  # the module may be closed: 403 / 404 is an answer, 500 is not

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


def allowed(sql: str) -> dict[str, list[str]]:
    """{column: the texts its CHECK allows}, read from the definition of the table."""
    return {m.group(1): re.findall(r"'((?:[^']|'')*)'", m.group(2)) for m in re.finditer(r"(\w+)\s+IN\s*\(([^)]*)\)", sql, flags=re.I) if "'" in m.group(2)}


def value(col: str, kind: str, n: int, known: dict[str, Any], choices: dict[str, list[str]], now: str) -> Any:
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
    from fastapi.testclient import TestClient

    from smplwise.main import create_app

    return TestClient(create_app(settings_of(data)))


def ok(r: Any, *codes: int) -> Any:
    if r.status_code not in (codes or (200, 201)):
        raise RuntimeError(f"{r.request.method} {r.request.url.path}: {r.status_code} {r.text[:400]}")
    return r.json() if r.content else None


def db_file(data: Path) -> Path:
    return Path(settings_of(data).db_path)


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
        for k in ("maintenance.enabled", "reports.shift.enabled", "tickets.enabled", "tenants.enabled"):
            conn.execute("INSERT INTO settings(key, value) VALUES (?, 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'", (k,))
        for role, who, kind, place in (("operator", "shay", "installation", "*"), ("viewer", "noa", "building", building)):
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) VALUES (?, 'user', ?, ?, ?, ?, 'allow', 1, 'test', ?)",
                         (f"b-{who}", users[who], role, kind, place, "2026-12-01T00:00:00Z"))
        places = {"site_id": site, "building_id": building, "floor_id": floor, "user_id": users["shay"], "created_by": users["shay"]}
        now = dt.datetime.now(dt.timezone.utc)
        iso = lambda hours: (now - dt.timedelta(hours=hours)).strftime("%Y-%m-%dT%H:%M:%SZ")  # noqa: E731
        put = lambda table, **row: conn.execute(f"INSERT INTO {table}({', '.join(row)}) VALUES ({', '.join('?' * len(row))})", tuple(row.values()))  # noqa: E731
        soon = (now + dt.timedelta(days=9)).date().isoformat()
        checklist = json.dumps([{"key": "k1", "label": "ברז ראשי", "kind": "check", "required": True}], ensure_ascii=False)
        for tid, kind in (("m-round", "round"), ("m-plan", "preventive"), ("m-cert", "certificate")):
            put("maint_tasks", id=tid, kind=kind, title=f"משימה {tid}", notes="הערה", site_id=site, building_id=building, due_date=soon, interval_unit="month", interval_count=3, checklist_json=checklist if kind == "round" else "[]",
                created_by=users["shay"], created_at=iso(300), updated_at=iso(200))
        put("maint_records", id="mr-done", task_id="m-round", kind="run", status="done", started_by=users["shay"], started_by_name="שי", started_at=iso(50), finished_at=iso(49), result="issues", note="נזילה", checklist_json=checklist,
            answers_json=json.dumps({"k1": {"ok": False, "note": "מטפטף", "at": iso(49)}}, ensure_ascii=False))
        put("maint_records", id="mr-open", task_id="m-round", kind="run", status="open", started_by=users["noa"], started_by_name="נועה", started_at=iso(1), checklist_json=checklist)
        for nid, severity, state in (("n-open", "critical", "open"), ("n-done", "alert", "resolved")):
            put("notifications", id=nid, source="door.held", category="access", severity=severity, subject_kind="door", subject_id=nid, title="דלת פתוחה", body="שער ראשי", dedupe_key=nid, first_at=iso(5), last_at=iso(4), created_at=iso(5), state=state)
            put("notification_recipients", notification_id=nid, user_id=users["shay"], added_at=iso(5))
            put("notification_deliveries", id=f"d-{nid}", notification_id=nid, user_id=users["shay"], channel="push", status="sent", created_at=iso(5), sent_at=iso(5))
        put("shift_handovers", id="h1", created_at=iso(8), window_from=iso(20), window_to=iso(8), author_user_id=users["shay"], author_name="שי", notes="השער הצפוני נתקע", items_json=json.dumps(["תאורת הכניסה כבויה"], ensure_ascii=False))
        put("shift_handover_reads", handover_id="h1", user_id=users["noa"], user_name="נועה", read_at=iso(7))
        have = set(tables(conn))
        for t in REAL:
            if t in have and not conn.execute(f"SELECT 1 FROM {t}").fetchone():
                say(f"  read rows of {t}: {fill(conn, t, 2, places, False)}")
        say(f"  read foreign keys that point nowhere in the older data: {len(conn.execute('PRAGMA foreign_key_check').fetchall())}")
    archive = ok(c.post(f"{API}/backups", json={"note": "rehearsal"}))
    blob = c.get(f"{API}/backups/{archive['name']}/download")
    if blob.status_code != 200:
        raise RuntimeError("the backup of the older version could not be read")
    (data.parent / "older.zip").write_bytes(blob.content)
    del c
    with contextlib.closing(connect(db_file(data))) as conn:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    (data.parent / "older.json").write_text(json.dumps({"version": smplwise.__version__, "rows": snapshot(db_file(data))}, ensure_ascii=False), encoding="utf-8")
    # the second database: two rows in every table, whatever they say. Only the migrations run on it, never the application
    every = data.parent / "every.db"
    shutil.copy(db_file(data), every)
    with contextlib.closing(connect(every)) as conn:
        conn.execute("PRAGMA foreign_keys=OFF")
        none = [t for t in tables(conn) if not (fill(conn, t, 1, {}, True) + fill(conn, t, 1, {"id": "r-second"}, False)) and not conn.execute(f'SELECT 1 FROM "{t}"').fetchone()]
        conn.execute("PRAGMA journal_mode=DELETE")
        say(f"  read tables in all: {len(tables(conn))}, still empty: {', '.join(none) or 'none'}")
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


def healthy(data: Path, what: str) -> None:
    with contextlib.closing(connect(db_file(data))) as conn:
        check(conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok", f"{what}: the file is whole")
        bad = conn.execute("PRAGMA foreign_key_check").fetchall()
        check(not bad, f"{what}: every row points at a row that exists" + (f" - {sorted({r[0] for r in bad})}" if bad else ""))


def stage_start(home: Path, version: str) -> None:
    was, data = older(home), home / "start"
    shutil.copytree(home / "data", data)
    c = client(data, version)
    compare(was["rows"], snapshot(db_file(data)), STRICT, "start")
    answers(c, "start")
    healthy(data, "start")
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


def new_files(done: set[int]) -> list[tuple[int, str, str]]:
    from smplwise import db

    found = [(int(f.name.split("_", 1)[0]), f.name, f.read_text(encoding="utf-8")) for f in sorted(db.MIGRATIONS_DIR.glob("*.sql"))]
    return [x for x in found if x[0] not in done]


def recorded(path: Path) -> set[int]:
    with contextlib.closing(connect(path)) as conn:
        return {r[0] for r in conn.execute("SELECT version FROM schema_migrations")}


def declared(sql: str) -> tuple[list[str], list[tuple[str, str]]]:
    sql = re.sub(r"--[^\n]*", "", sql)
    names = [f"table {t}" for t in re.findall(r"^\s*CREATE TABLE (?:IF NOT EXISTS )?(\w+)", sql, flags=re.M)] + [f"index {t}" for t in re.findall(r"^\s*CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?(\w+)", sql, flags=re.M)]
    return names, re.findall(r"^\s*ALTER TABLE (\w+) ADD COLUMN (\w+)", sql, flags=re.M)


def upgrade(path: Path) -> None:
    from smplwise.db import Database

    database = Database(path)
    database.migrate()
    database.ensure_migration_objects()
    database.invalidate_pool()


def traced(path: Path, stop: int | None) -> int:
    """Run the migrations and count their statements; at `stop` the process is gone, with no chance to tidy up."""
    from smplwise.db import Database

    database, seen, inside = Database(path), [0], [False]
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
    database._open = opened  # type: ignore[method-assign]
    database.migrate()
    return seen[0]


def stage_every(home: Path) -> None:
    path = home / "every-new.db"
    shutil.copy(home / "every.db", path)
    was = snapshot(path)
    first = recorded(path)
    upgrade(path)
    compare(was, snapshot(path), None, "rows in every table")
    added = sorted(recorded(path) - first)
    check(added == [n for n, _f, _s in new_files(first)], f"rows in every table: the new migrations ran ({added[0]} to {added[-1]})" if added else "rows in every table: there is nothing to upgrade")


def stage_cut(home: Path, cuts: str) -> None:
    done, clean = recorded(home / "every.db"), home / "clean.db"
    files, was = new_files(done), snapshot(home / "every.db")
    had, had_columns = schema(home / "every.db")  # an object that was there before says nothing about the new migration
    shutil.copy(home / "every.db", clean)
    total = traced(clean, None)
    upgrade(clean)
    goal, half, wrong, at = schema(clean), [], [], list(range(1, total + 1))
    if cuts == "ends":  # the first, the middle and the last statements only
        at = sorted({1, 2, 3, total // 2, total - 2, total - 1, total} & set(at))
    for k in at:
        path = home / "cut.db"
        for tail in ("", "-wal", "-shm", "-journal"):
            Path(f"{path}{tail}").unlink(missing_ok=True)
        shutil.copy(home / "every.db", path)
        code = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--stage", "kill", str(path), str(k)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False).returncode
        if code != CUT_EXIT:
            wrong.append(f"statement {k}: the process ended with {code} and was not cut")
            continue
        objects, columns = schema(path)
        ran = recorded(path)
        for n, name, sql in files:
            names, added = declared(sql)
            there = [x in objects for x in names if x not in had] + [c in columns.get(t, set()) for t, c in added if c not in had_columns.get(t, set())]
            if there and (not all(there) if n in ran else any(there)):
                half.append(f"statement {k}: {name} is {'recorded and not whole' if n in ran else 'not recorded and partly there'}")
        upgrade(path)
        if schema(path) != goal:
            wrong.append(f"statement {k}: the next start does not end like an upgrade that was not cut")
        now = snapshot(path)
        if any(r not in [{c: x.get(c) for c in r} for x in now[t]["rows"]] for t, d in was.items() for r in d["rows"]):
            wrong.append(f"statement {k}: an older row is lost or changed")
    check(not half, f"cut: {len(at)} of {total} statements, a migration is there whole or not at all" + (f" - {'; '.join(half[:8])}" if half else ""))
    check(not wrong, "cut: the next start completes it and the older rows are as they were" + (f" - {'; '.join(wrong[:8])}" if wrong else ""))


def archived(path: Path) -> dict[str, list[dict[str, Any]]]:
    with zipfile.ZipFile(path) as z:
        return {m[5:-5]: json.loads(z.read(m)) for m in z.namelist() if m.startswith("data/") and m.endswith(".json")}


def restored(c: Any, home: Path, what: str) -> None:
    up = ok(c.post(f"{API}/backups/upload", files={"file": ("older.zip", (home / "older.zip").read_bytes(), "application/zip")}))
    r = c.post(f"{API}/backups/{up['name']}/restore", json={"mode": "replace", "scope": "project+access", "confirm": "RESTORE"})
    if not check(r.status_code == 200, f"{what}: the restore answers 200" + ("" if r.status_code == 200 else f" - {r.status_code} {r.text[:300]}")):
        return
    data = archived(home / "older.zip")
    now = snapshot(db_file(Path(c.app.state.settings.data_dir)))
    old = {t: {"key": now[t]["key"], "rows": rows} for t, rows in data.items() if t in now and t in STRICT}
    compare(old, now, STRICT - {"users", "bindings"}, what)
    say(f"  read {what}: tables in the backup {len(data)}, of them compared {len(old)}: {', '.join(sorted(old))}")
    ui = {r["key"]: r["value"] for r in now["settings"]["rows"]}
    check(ui.get("ui.design") == "b" and ui.get("maintenance.enabled") == "true", f"{what}: the settings came back")
    answers(c, what)
    healthy(Path(c.app.state.settings.data_dir), what)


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
    p.add_argument("--from", dest="refs", nargs="+", default=["v2.78.0", "v2.79.0", "v2.80.0"], metavar="REF")
    p.add_argument("--work", type=Path)
    p.add_argument("--cuts", choices=("all", "ends", "none"), default="all")
    p.add_argument("--as-version", default="2.82.0", help="the number this tree starts with")
    p.add_argument("--keep", action="store_true", help="leave the databases in --work")
    p.add_argument("--stage", nargs="+", help=argparse.SUPPRESS)
    a = p.parse_args()
    if a.stage:
        name, args = a.stage[0], a.stage[1:]
        if name == "kill":
            traced(Path(args[0]), int(args[1]))
            raise SystemExit(0)
        {"fill": lambda: stage_fill(Path(args[0])), "start": lambda: stage_start(Path(args[0]), args[1]), "every": lambda: stage_every(Path(args[0])), "cut": lambda: stage_cut(Path(args[0]), args[1]),
         "restore": lambda: stage_restore(Path(args[0]), args[1])}[name]()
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
            stages = [(code, ("fill", str(home / "data"))), (ROOT / BACKEND, ("start", str(home), a.as_version)), (ROOT / BACKEND, ("every", str(home)))]
            stages += [(ROOT / BACKEND, ("cut", str(home), a.cuts))] if a.cuts != "none" else []
            for backend, args in [*stages, (ROOT / BACKEND, ("restore", str(home), a.as_version))]:
                t = time.monotonic()
                say(f"-- {args[0]}")
                if child(backend, *args) not in (0, 1) and args[0] == "fill":
                    break  # there is nothing to upgrade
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
