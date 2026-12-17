"""RECDB-CARD-2600: the database and storage card (live unused pages, the kept breakdown by table and data folder, "what takes the
most", recompute) and the recording storage per camera measured from the recorder's own file list (yesterday, `size=` of each
recording match). No device is contacted: the recording search is replaced by a fake that answers like the lab's file list."""
from __future__ import annotations

import datetime as dt
import sqlite3
import threading
import time
from dataclasses import replace
from types import SimpleNamespace

import pytest
from conftest import as_user
from fastapi.testclient import TestClient

from smplwise.db import now_iso
from smplwise.errors import ApiError
from smplwise.main import create_app
from smplwise.services import db_usage, nvr, recordings, recordings_usage, storage
from smplwise.services.recorders.provision_isr import VENDOR as PROVISION_VENDOR
from smplwise.services.timeutil import local_day_bounds, utc_to_nvr_wall, zone

TZ = "Asia/Jerusalem"
FRESH_MIN_S = getattr(recordings_usage, "FRESH_MIN_S", 60)  # the module's value (60 s); read so a build before the fix still runs the tests


# ---------------------------------------------------------------- the database card


class _DbstatConn:
    """A real SQLite connection whose `dbstat` answers are scripted (the PC's CPython has no dbstat module)."""

    def __init__(self, real: sqlite3.Connection, rows: list[tuple[str, int]], aggregate_ok: bool = True) -> None:
        self.real, self.rows, self.aggregate_ok, self.asked = real, rows, aggregate_ok, []

    def execute(self, sql: str, *args):
        if "dbstat" in sql:
            self.asked.append(sql)
            if "aggregate" in sql and not self.aggregate_ok:
                raise sqlite3.OperationalError("no such column: aggregate")
            return SimpleNamespace(fetchall=lambda: list(self.rows))
        return self.real.execute(sql, *args)


def _small_db() -> sqlite3.Connection:
    c = sqlite3.connect(":memory:")
    c.execute("CREATE TABLE events (id INTEGER PRIMARY KEY, v TEXT)")
    c.execute("CREATE INDEX ix_events_v ON events (v)")
    c.execute("CREATE TABLE cameras (id TEXT)")
    c.executemany("INSERT INTO events(v) VALUES (?)", [(str(i),) for i in range(5)])
    c.execute("INSERT INTO cameras VALUES ('a')")
    return c


def test_table_bytes_folds_indexes_into_their_table():
    real = _small_db()
    conn = _DbstatConn(real, [("events", 8192), ("ix_events_v", 4096), ("cameras", 4096), ("sqlite_schema", 4096)])
    out = db_usage.table_bytes(conn)
    assert out == [
        {"table": "events", "bytes": 12288, "rows": None},
        {"table": "cameras", "bytes": 4096, "rows": None},
        {"table": "sqlite_master", "bytes": 4096, "rows": None},
    ]
    assert "aggregate" in conn.asked[0], "the cheap aggregate form is asked first"


def test_table_bytes_without_the_aggregate_form_groups_pages():
    conn = _DbstatConn(_small_db(), [("events", 8192)], aggregate_ok=False)
    assert db_usage.table_bytes(conn) == [{"table": "events", "bytes": 8192, "rows": None}]
    assert "GROUP BY" in conn.asked[-1]


def test_breakdown_falls_back_to_row_counts_without_dbstat():
    real = _small_db()

    class NoDbstat(_DbstatConn):
        def execute(self, sql, *args):
            if "dbstat" in sql:
                raise sqlite3.OperationalError("no such table: dbstat")
            return self.real.execute(sql, *args)

    rows, method = db_usage.breakdown(NoDbstat(real, []))
    assert method == "rows"
    assert rows == [{"table": "events", "bytes": None, "rows": 5}, {"table": "cameras", "bytes": None, "rows": 1}]


def _fake_settings(tmp_path):
    data = tmp_path / "data"
    data.mkdir()
    return SimpleNamespace(db_path=data / "smplwise.db", data_dir=data, plans_dir=data / "plans")


def test_summary_unused_pages_top_and_recompute(tmp_path, monkeypatch):
    s = _fake_settings(tmp_path)
    conn = sqlite3.connect(s.db_path)
    conn.execute("CREATE TABLE big (b BLOB)")
    conn.executemany("INSERT INTO big VALUES (?)", [(b"x" * 4000,) for _ in range(200)])
    conn.commit()
    conn.execute("DELETE FROM big")
    conn.commit()
    (s.data_dir / "thumbs").mkdir()
    (s.data_dir / "thumbs" / "a.jpg").write_bytes(b"j" * 50_000)
    (s.data_dir / "backups").mkdir()
    (s.data_dir / "backups" / "b.tar").write_bytes(b"b" * 10_000)
    monkeypatch.setattr(db_usage, "table_bytes", lambda c: [{"table": "big", "bytes": 20_000, "rows": None}, {"table": "small", "bytes": 4096, "rows": None}])

    now = dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc)
    out = db_usage.summary(s, conn, now=now)
    page_size = conn.execute("PRAGMA page_size").fetchone()[0]
    free = conn.execute("PRAGMA freelist_count").fetchone()[0]
    assert free > 0, "the deleted rows left free pages"
    assert out["free_pages"] == free and out["unused_bytes"] == free * page_size and out["page_size"] == page_size
    assert out["unused_pct"] == round(100 * free / out["page_count"], 1)
    assert out["db_bytes"] == s.db_path.stat().st_size and out["method"] == "dbstat" and out["computed_at"] == "2026-12-08T10:00:00Z"
    assert out["tables"][0] == {"table": "big", "bytes": 20_000, "rows": None} and out["tables_total"] == 2
    assert out["other"] == {"tables": 0, "bytes": 0, "rows": None}
    folders = {f["name"]: f["bytes"] for f in out["folders"]}
    assert folders["thumbs"] == 50_000 and folders["backups"] == 10_000 and folders["plans"] == 0 and len(folders) == 5
    assert out["top"] == [
        {"kind": "folder", "name": "thumbs", "bytes": 50_000},
        {"kind": "table", "name": "big", "bytes": 20_000},
        {"kind": "folder", "name": "backups", "bytes": 10_000},
        {"kind": "table", "name": "small", "bytes": 4096},
    ]

    # kept: a second summary does not walk again; recompute does
    assert db_usage._state["computations"] == 1
    (s.data_dir / "thumbs" / "b.jpg").write_bytes(b"j" * 1000)
    assert {f["name"]: f["bytes"] for f in db_usage.summary(s, conn)["folders"]}["thumbs"] == 50_000
    assert db_usage._state["computations"] == 1
    again = db_usage.recompute(s, conn)
    assert db_usage._state["computations"] == 2 and {f["name"]: f["bytes"] for f in again["folders"]}["thumbs"] == 51_000


def test_summary_more_than_top_tables_and_rows_method(tmp_path, monkeypatch):
    s = _fake_settings(tmp_path)
    conn = sqlite3.connect(s.db_path)
    conn.execute("CREATE TABLE t (a)")
    conn.commit()
    tables = [{"table": f"t{i}", "bytes": None, "rows": 100 - i} for i in range(11)]
    monkeypatch.setattr(db_usage, "breakdown", lambda c: (tables, "rows"))
    out = db_usage.summary(s, conn)
    assert out["method"] == "rows" and len(out["tables"]) == db_usage.TOP_TABLES and out["tables_total"] == 11
    assert out["other"] == {"tables": 3, "bytes": None, "rows": 92 + 91 + 90}
    assert out["top"][0] == {"kind": "database", "name": "database", "bytes": s.db_path.stat().st_size}, "without table sizes the file is one item"


def test_database_routes_permission_audit_and_shape(client, settings):
    r = client.get("/api/v1/storage/database")
    assert r.status_code == 200
    d = r.json()
    assert d["method"] in ("dbstat", "rows") and d["tables_total"] > 10 and d["page_size"] > 0 and d["db_bytes"] > 0
    assert d["unused_bytes"] == d["free_pages"] * d["page_size"]
    assert len(d["tables"]) == db_usage.TOP_TABLES and d["top"]
    if d["method"] == "rows":
        assert all(t["bytes"] is None and t["rows"] is not None for t in d["tables"])
    assert client.get("/api/v1/storage/database", headers=as_user("nobody")).status_code == 403
    assert client.post("/api/v1/storage/database/recompute", headers=as_user("nobody")).status_code == 403
    first = d["computed_at"]
    r2 = client.post("/api/v1/storage/database/recompute")
    assert r2.status_code == 200 and r2.json()["computed_at"] >= first
    app = client.app
    with app.state.db.connection(mode="read") as conn:
        row = conn.execute("SELECT * FROM audit_log WHERE action = 'storage.database.recompute' ORDER BY id DESC LIMIT 1").fetchone()
    assert row is not None and row["decision"] == "allowed" and row["resource_type"] == "installation"


# ---------------------------------------------------------------- recordings per camera


def test_file_size_from_the_playback_address():
    assert recordings_usage.file_size("rtsp://nvr.local:554/Streaming/tracks/101/?starttime=a&endtime=b&name=ch01_1&size=1048576") == 1048576
    assert recordings_usage.file_size("rtsp://nvr.local/Streaming/tracks/101/?starttime=a&amp;endtime=b&amp;size=77") == 77
    assert recordings_usage.file_size("rtsp://nvr.local/Streaming/tracks/101/?starttime=a&endtime=b&name=x") is None
    assert recordings_usage.file_size("rtsp://nvr.local/x?filesize=9") is None
    assert recordings_usage.file_size("") is None


def _match(track: int, s: dt.datetime, e: dt.datetime, size: int | None) -> nvr.SearchMatch:
    tz = zone(TZ)
    uri = f"rtsp://nvr.local:554/Streaming/tracks/{track}/?starttime=x&endtime=y&name=f" + (f"&size={size}" if size is not None else "")
    return nvr.SearchMatch(track_id=track, start_raw=utc_to_nvr_wall(s, tz), end_raw=utc_to_nvr_wall(e, tz), playback_uri=uri, record_type="CMR")


@pytest.fixture
def rec_app(settings, monkeypatch):
    s = replace(settings, nvr_host="nvr.example", nvr_user="u", nvr_password="p")
    # FLAKES-2700: the app's startup runs a discovery of "nvr.example" (it fails), and after it two things that touch what these tests read:
    # `events_derive.run_once` searches the recordings of TODAY through `recordings.list_matches` (the fake below, so a call lands in `calls`
    # with another day's window), and `storage.warm(force=True)` rebuilds the storage report and then REPLACES `storage._cache["report"]`. How
    # long the failing discovery takes depends on the machine's load, so on a loaded one these landed in the middle of a test: the camera's
    # retention was gone, or `calls` held one search more than the report made (test_recordings_by_camera_cache_fresh_and_estimate failed both
    # ways, 2 of 18 runs under load). These tests are about the recordings report, not the startup work: none of it runs here, and a warm
    # left running by an earlier test has ended first.
    from smplwise.services import autosync, events_derive

    monkeypatch.setattr(autosync, "run_once", lambda *_a, **_k: None)
    monkeypatch.setattr(events_derive, "run_once", lambda *_a, **_k: 0)
    monkeypatch.setattr(storage, "warm", lambda *_a, **_k: False)
    deadline = time.monotonic() + 30
    while storage._warm_state.get("running") and time.monotonic() < deadline:
        time.sleep(0.05)
    app = create_app(s)
    c = TestClient(app)
    c.__enter__()
    ids = {}
    for ch, alias, track in ((1, "כניסה", 101), (2, "חניה", 201), (3, "מחסן", 301), (4, "ללא track", None), (5, "תקולה", 501)):
        cam = c.post("/api/v1/cameras", json={"channel": ch, "alias": alias}).json()
        ids[alias] = cam["id"]
        with app.state.db.connection() as conn:
            conn.execute("UPDATE cameras SET main_track = ? WHERE id = ?", (track, cam["id"]))
    now = now_iso()
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO recorders(id, name, created_at, vendor) VALUES ('standalone', 'x', ?, 'standalone') ON CONFLICT(id) DO NOTHING", (now,))
        conn.execute("INSERT INTO recorders(id, name, created_at, vendor) VALUES ('nvr-5', 'F', ?, 'frigate')", (now,))
        conn.execute("INSERT INTO recorders(id, name, created_at, vendor) VALUES ('nvr-6', 'H', ?, 'hikvision')", (now,))
        for cid, rid, ch, name in (("cam-sa", "standalone", 1, "שער"), ("cam-fr", "nvr-5", 1, "פריגייט"), ("cam-h6", "nvr-6", 1, "מקליט שני")):
            conn.execute("INSERT INTO cameras(id, recorder_id, channel, name_source, main_track, created_at, updated_at, source_ref) VALUES (?,?,?,?,?,?,?,?)",
                         (cid, rid, ch, name, 101, now, now, f"{rid}-{ch}"))
    calls: list[tuple[int, str, str]] = []

    def fake(settings_, cam, start, end, tz_name):
        assert tz_name == TZ
        calls.append((cam["main_track"], start.isoformat(), end.isoformat()))
        t = cam["main_track"]
        h = dt.timedelta(hours=1)
        if t == 101:  # two files with sizes; the first starts an hour before the day (counts whole, its time clipped)
            return [_match(101, start - h, start + h, 1000), _match(101, start + h, start + 3 * h, 3000)], "complete", 1, ""
        if t == 201:  # one file without a size
            return [_match(201, start, start + h, 500), _match(201, start + h, start + 2 * h, None)], "complete", 1, ""
        if t == 301:  # the recorder said there is more than the page cap
            return [_match(301, start, start + 2 * h, 9000)], "partial", 25, "page_cap"
        raise ApiError(502, "source_unavailable", "x", details={"error": "ConnectTimeout"})

    monkeypatch.setattr(recordings, "list_matches_why", fake)
    clock = {"t": 1_000_000.0}
    monkeypatch.setattr(recordings_usage, "_clock", lambda: clock["t"], raising=False)  # the module's clock seam
    yield SimpleNamespace(app=app, client=c, settings=s, ids=ids, calls=calls, clock=clock)
    c.__exit__(None, None, None)


def test_recordings_by_camera_measures_yesterday(rec_app):
    app, ids = rec_app.app, rec_app.ids
    now = dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc)
    start, end = local_day_bounds(dt.date(2026, 12, 7), zone(TZ))
    with app.state.db.connection(mode="read") as conn:
        rep = recordings_usage.report(rec_app.settings, conn, now=now)
    assert rep["day"] == "2026-12-07" and rep["timezone"] == TZ and rep["cached"] is False
    assert rep["window"] == {"from": "2026-12-06T22:00:00Z", "to": "2026-12-07T22:00:00Z"}
    assert sorted(rec_app.calls) == sorted([(101, start.isoformat(), end.isoformat()), (201, start.isoformat(), end.isoformat()),
                                            (301, start.isoformat(), end.isoformat()), (501, start.isoformat(), end.isoformat())]), \
        "only the ready Hikvision cameras with a track are asked, once each, for yesterday's local day"
    by = {c["camera_id"]: c for c in rep["cameras"]}
    one = by[ids["כניסה"]]
    assert (one["status"], one["bytes"], one["files"], one["missing_size"], one["recorded_s"], one["coverage"], one["reason"]) == ("measured", 4000, 2, 0, 3 * 3600, "complete", None)
    two = by[ids["חניה"]]
    assert (two["bytes"], two["missing_size"], two["coverage"], two["reason"]) == (500, 1, "partial", "missing_size"), "a file without a size makes the day partial"
    three = by[ids["מחסן"]]
    assert (three["bytes"], three["coverage"], three["reason"]) == (9000, "partial", "page_cap")
    assert by[ids["תקולה"]]["status"] == "error" and by[ids["תקולה"]]["reason"] == "source_unavailable · ConnectTimeout" and by[ids["תקולה"]]["bytes"] is None
    assert by[ids["ללא track"]]["status"] == "skipped" and by[ids["ללא track"]]["reason"] == "no_track"
    assert by["cam-sa"]["reason"] == "no_recorder" and by["cam-fr"]["reason"] == "not_supported" and by["cam-h6"]["reason"] == "recorder_not_ready"
    assert rep["measured_cameras"] == 3 and rep["total_bytes"] == 13500 and rep["partial"] is True
    assert [c["camera_id"] for c in rep["cameras"][:3]] == [ids["מחסן"], ids["כניסה"], ids["חניה"]], "largest first"
    assert all(c["held_estimate_bytes"] is None for c in rep["cameras"]), "no measured retention in memory: no estimate"


def test_the_startup_work_never_runs_beside_these_tests(rec_app):
    """FLAKES-2700: the fixture's app runs none of the startup work that reads the recorder or rewrites the storage cache, so nothing lands
    in `calls` or replaces a report a test put in the cache."""
    assert storage.warm(rec_app.app.state.db, rec_app.settings, force=True) is False
    assert storage._warm_state.get("running") is not True
    from smplwise.services import autosync, events_derive

    assert autosync.run_once(rec_app.app.state.db, rec_app.settings, "startup") is None
    assert events_derive.run_once(rec_app.app.state.db, rec_app.settings, TZ) == 0
    assert rec_app.calls == []


def test_recordings_by_camera_cache_fresh_and_estimate(rec_app):
    app, ids = rec_app.app, rec_app.ids
    now = dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc)
    with storage._lock:
        storage._cache["report"] = (9e18, {"cameras": [{"camera_id": ids["כניסה"], "retention_days": 12.5}]})
    clock = rec_app.clock
    with app.state.db.connection(mode="read") as conn:
        rep = recordings_usage.report(rec_app.settings, conn, now=now)
        n = len(rec_app.calls)
        assert recordings_usage.report(rec_app.settings, conn, now=now)["cached"] is True and len(rec_app.calls) == n
        clock["t"] += FRESH_MIN_S + 1
        assert recordings_usage.report(rec_app.settings, conn, fresh=True, now=now)["cached"] is False and len(rec_app.calls) == 2 * n
    one = next(c for c in rep["cameras"] if c["camera_id"] == ids["כניסה"])
    assert one["retention_days"] == 12.5 and one["held_estimate_bytes"] == 50_000


def test_recordings_by_camera_skips_a_provision_recorder(rec_app):
    s = replace(rec_app.settings, nvr_vendor=PROVISION_VENDOR)
    with rec_app.app.state.db.connection(mode="read") as conn:
        rep = recordings_usage.report(s, conn, fresh=True, now=dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc))
    assert rec_app.calls == [], "a Provision-ISR recorder is never searched here"
    assert {c["reason"] for c in rep["cameras"] if c["recorder_id"] == "nvr-1" and c["reason"] != "no_track"} == {"not_supported"}
    assert rep["measured_cameras"] == 0 and rep["total_bytes"] == 0 and rep["partial"] is False


def test_recordings_by_camera_route(rec_app):
    c = rec_app.client
    r = c.get("/api/v1/storage/recordings-by-camera")
    assert r.status_code == 200
    d = r.json()
    assert d["measured_cameras"] == 3 and d["window"]["from"] < d["window"]["to"] and len(d["cameras"]) == 8
    assert c.get("/api/v1/storage/recordings-by-camera").json()["cached"] is True
    assert c.get("/api/v1/storage/recordings-by-camera?fresh=true").json()["cached"] is True, "fresh inside FRESH_MIN_S: no new search"
    rec_app.clock["t"] += FRESH_MIN_S + 1
    assert c.get("/api/v1/storage/recordings-by-camera?fresh=true").json()["cached"] is False
    assert c.get("/api/v1/storage/recordings-by-camera", headers=as_user("nobody")).status_code == 403


# ---------------------------------------------------------------- review fixes (Fable 09.12): findings 10 and 17


def _blocking_breakdown(monkeypatch):
    """`breakdown` that holds the run until released, counting runs; `entered` is set when a run reads the pages."""
    state = {"runs": 0}
    entered, release = threading.Event(), threading.Event()

    def slow(_conn):
        state["runs"] += 1
        entered.set()
        assert release.wait(10), "the test never released the run"
        return [{"table": "t", "bytes": 4096, "rows": None}], "dbstat"

    monkeypatch.setattr(db_usage, "breakdown", slow)
    return state, entered, release


def _second_caller_arrived(monkeypatch):
    """Set once a second caller has read the run generation (it arrived while the first run was still reading). Without the seam
    (a build before the fix) it is never set and the test releases the first run after a short wait instead."""
    arrived = threading.Event()
    real = getattr(db_usage, "_generation", None)
    count = {"n": 0}

    def gen():
        count["n"] += 1
        out = real() if real else 0
        if count["n"] >= 3:  # 1st caller: before and after taking the lock; 2nd caller: on arrival
            arrived.set()
        return out

    monkeypatch.setattr(db_usage, "_generation", gen, raising=False)
    return arrived


@pytest.mark.parametrize("entry", ["recompute", "summary"])
def test_finding10_a_call_during_a_run_reuses_that_run(tmp_path, monkeypatch, entry):
    """Two "recompute" presses, or the first two GETs after a start: one run of the full scan, both answer its result."""
    s = _fake_settings(tmp_path)
    sqlite3.connect(s.db_path).execute("CREATE TABLE t (a)").connection.commit()
    state, entered, release = _blocking_breakdown(monkeypatch)
    arrived = _second_caller_arrived(monkeypatch)
    call = getattr(db_usage, entry)
    out: dict[str, dict] = {}

    def run(name):
        conn = sqlite3.connect(s.db_path, check_same_thread=False)
        out[name] = call(s, conn)

    first = threading.Thread(target=run, args=("first",))
    first.start()
    assert entered.wait(10)
    second = threading.Thread(target=run, args=("second",))
    second.start()
    arrived.wait(2)  # the second caller arrived while the first run was in progress (it cannot run its own scan before `release`)
    release.set()
    first.join(10)
    second.join(10)
    assert state["runs"] == 1 and db_usage._state["computations"] == 1, "the second caller reused the run in progress"
    assert out["first"]["computed_at"] == out["second"]["computed_at"] and out["second"]["tables"] == [{"table": "t", "bytes": 4096, "rows": None}]
    # a recompute pressed after the run ended reads again (the button still works)
    db_usage.recompute(s, sqlite3.connect(s.db_path))
    assert state["runs"] == 2


def test_finding10_fresh_has_a_minimum_interval(rec_app):
    now = dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc)
    clock = rec_app.clock
    with rec_app.app.state.db.connection(mode="read") as conn:
        recordings_usage.report(rec_app.settings, conn, now=now)
        n = len(rec_app.calls)
        clock["t"] += 30
        again = recordings_usage.report(rec_app.settings, conn, fresh=True, now=now)
        assert again["cached"] is True and len(rec_app.calls) == n, "fresh inside 60 s answers the report just built"
        clock["t"] += FRESH_MIN_S - 30 + 1
        assert recordings_usage.report(rec_app.settings, conn, fresh=True, now=now)["cached"] is False
        assert len(rec_app.calls) == 2 * n, "after 60 s fresh searches every camera again"
    assert recordings_usage.FRESH_MIN_S == 60


def test_finding10_yesterdays_answer_per_camera_is_kept_for_the_whole_day(rec_app):
    now = dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc)
    clock = rec_app.clock
    with rec_app.app.state.db.connection(mode="read") as conn:
        first = recordings_usage.report(rec_app.settings, conn, now=now)
        assert len(rec_app.calls) == 4
        for hours in (1, 5, 9):  # the hourly rebuild later the same (local) day: only the camera that failed is searched again
            clock["t"] += recordings_usage.CACHE_S + 1
            later = recordings_usage.report(rec_app.settings, conn, now=now + dt.timedelta(hours=hours))
            assert later["cached"] is False and later["day"] == first["day"]
            assert [t for t, _s, _e in rec_app.calls[4:]] == [501] * len(rec_app.calls[4:]), "only the failed camera is retried"
            assert {c["camera_id"]: c["bytes"] for c in later["cameras"]} == {c["camera_id"]: c["bytes"] for c in first["cameras"]}
        retried = len(rec_app.calls)
        # the next day: every camera is searched for the new yesterday
        clock["t"] += recordings_usage.CACHE_S + 1
        next_day = recordings_usage.report(rec_app.settings, conn, now=now + dt.timedelta(days=1))
        assert next_day["day"] == "2026-12-08" and len(rec_app.calls) == retried + 4


def test_finding17_a_camera_without_a_name_is_sent_without_hebrew(rec_app):
    with rec_app.app.state.db.connection() as conn:
        conn.execute("UPDATE cameras SET alias = NULL, name_source = '' WHERE id = ?", (rec_app.ids["כניסה"],))
    with rec_app.app.state.db.connection(mode="read") as conn:
        rep = recordings_usage.report(rec_app.settings, conn, now=dt.datetime(2026, 12, 8, 10, 0, tzinfo=dt.timezone.utc))
    one = next(c for c in rep["cameras"] if c["camera_id"] == rec_app.ids["כניסה"])
    assert one["name"] is None and one["channel"] == 1, "the screen names it from its channel in its own language"
    assert not any("ערוץ" in (c["name"] or "") for c in rep["cameras"])
    r = rec_app.client.get("/api/v1/storage/recordings-by-camera")
    assert r.status_code == 200 and any(c["name"] is None for c in r.json()["cameras"]), "the wire model allows the null name"
