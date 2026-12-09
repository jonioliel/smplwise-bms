"""LIVE-LOGS-2610 (owner plan 2026-12-07 item 9): the live log screen - system administrators only, everything redacted like the export.

`GET /health/logs/live`: the ring's newest lines, filtered by level, component and a search that runs on the REDACTED text; per-component
error / warning counts; "after" for the screen's live polling; one audit row per opening or filter change (never per poll, never the
search text). Saved searches are the preference `logs.searches`. Fakes only: no device, no Home Assistant."""
from __future__ import annotations

import json
import logging

import pytest
from conftest import as_user, bind, seed_tree
from fastapi.testclient import TestClient

from smplwise.main import create_app
from smplwise.db import bump_permission_revision, new_id, now_iso, permission_revision
from smplwise.services import log_export as lx
from smplwise.services import log_live

URL = "/api/v1/health/logs/live"

SECRETS = {
    "rtsp_password": "Pa55word-rtsp",
    "token": "tok_8f3a9c2e71b04d5f",
    "jwt": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhcngtdGVzdCJ9.c2lnbmF0dXJlLXRlc3Q",
    "ip": "192.0.2.40",
    "mac": "a4:14:37:0b:cd:ef",
    "email": "owner@example.com",
    "phone": "052-7654321",
}


def _audit(app) -> list:
    with app.state.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM audit_log WHERE action LIKE 'health.logs.%' ORDER BY id").fetchall()]


def _noise() -> None:
    logging.getLogger("smplwise.services.ha_sync").error("ha socket to %s refused, token=%s", SECRETS["ip"], SECRETS["token"])
    logging.getLogger("smplwise.services.ha_sync").warning("reconnecting in 5 s")
    logging.getLogger("smplwise.services.events_ingest").warning("alert stream rtsp://admin:%s@%s:554/ch1 slow", SECRETS["rtsp_password"], SECRETS["ip"])
    logging.getLogger("smplwise.services.events_ingest.parser").error("bad frame from %s, owner %s phone %s jwt %s", SECRETS["mac"], SECRETS["email"],
                                                                      SECRETS["phone"], SECRETS["jwt"])
    logging.getLogger("smplwise.routers.cameras").info("discovery found 16 cameras")


def test_admin_sees_redacted_lines_newest_first_and_counts(settings, caplog):
    caplog.set_level(logging.INFO, logger="smplwise")  # the INFO line reaches the ring (the test run's loggers start at WARNING)
    app = create_app(settings)
    c = TestClient(app)
    lx.RING.clear()
    _noise()
    r = c.get(URL)
    assert r.status_code == 200, r.text
    assert r.headers.get("cache-control") == "no-store"
    for name, value in SECRETS.items():
        assert value not in r.text, f"{name} leaked into the live log"
    doc = r.json()
    mine = [x for x in doc["records"] if x["component"].startswith(("services.ha_sync", "services.events_ingest", "routers.cameras"))]
    assert [x["message"][:12] for x in mine] == ["discovery fo", "bad frame fr", "alert stream", "reconnecting", "ha socket to"]
    assert "rtsp://<credentials>@<ip>/ch1" in mine[2]["message"] and "token=<redacted>" in mine[4]["message"]
    assert all(x["seq"] > y["seq"] for x, y in zip(mine, mine[1:]))
    counts = {x["component"]: (x["errors"], x["warnings"]) for x in doc["components"]}
    assert counts["services.ha_sync"] == (1, 1) and counts["services.events_ingest"] == (0, 1) and counts["services.events_ingest.parser"] == (1, 0)
    assert doc["ring"]["capacity"] == lx.MAX_RECORDS and doc["last_seq"] >= mine[0]["seq"]


def test_filters_level_component_search_and_after(settings):
    app = create_app(settings)
    c = TestClient(app)
    lx.RING.clear()
    _noise()
    errors = c.get(URL, params={"level": "ERROR"}).json()["records"]
    assert {x["level"] for x in errors} == {"ERROR"} and len([x for x in errors if x["component"].startswith("services.")]) == 2
    # a component is the name or a prefix of it (the parser is part of events_ingest)
    comp = c.get(URL, params={"component": "services.events_ingest", "level": "DEBUG"}).json()["records"]
    assert [x["component"] for x in comp] == ["services.events_ingest.parser", "services.events_ingest"]
    # the search is on what the screen shows: a hidden value is never found, its placeholder is
    assert c.get(URL, params={"q": SECRETS["ip"]}).json()["matched"] == 0
    assert c.get(URL, params={"q": SECRETS["token"]}).json()["matched"] == 0
    assert c.get(URL, params={"q": "Pa55word"}).json()["matched"] == 0
    assert c.get(URL, params={"q": "<credentials>"}).json()["matched"] == 1
    assert c.get(URL, params={"q": "RECONNECTING"}).json()["matched"] == 1  # case does not matter
    # live polling: only what came after the newest line the screen has
    last = c.get(URL).json()["last_seq"]
    logging.getLogger("smplwise.services.push").warning("push queue full")
    newer = c.get(URL, params={"after": last}).json()["records"]
    assert [x["message"] for x in newer if x["component"] == "services.push"] == ["push queue full"]
    assert all(x["seq"] > last for x in newer)
    assert len(c.get(URL, params={"limit": 2, "level": "DEBUG"}).json()["records"]) == 2
    for bad in ({"level": "LOUD"}, {"limit": 0}, {"limit": 201}, {"q": "x" * 201}, {"after": -1}):
        assert c.get(URL, params=bad).status_code == 422, bad


def test_only_a_system_administrator(settings):
    app = create_app(settings)
    c = TestClient(app)
    ids = seed_tree(c)
    bind(c, settings, "ron", "viewer", "floor", ids["floor2"])
    assert c.get(URL, headers=as_user("ron")).status_code == 403
    bind(c, settings, "sara", "site_admin", "site", ids["site"])
    assert c.get(URL, headers=as_user("sara")).status_code == 403
    # a holder of system.configure at the installation who is not a system administrator: the gate's second step, audited with our action
    c.get("/api/v1/me", headers=as_user("cfg"))
    with app.state.db.connection() as conn:
        now = now_iso()
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, sensitive_json, created_at, updated_at) VALUES ('cfg-only', 'x', ?, '[]', ?, ?)",
                     (json.dumps(["system.configure"]), now, now))
        bump_permission_revision(conn)
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', 'dev-cfg', 'cfg-only', 'installation', '*', 'allow', ?, 'test', ?)", (new_id(), permission_revision(conn), now))
    r = c.get(URL, headers=as_user("cfg"))
    assert r.status_code == 403 and r.json()["code"] == "not_system_admin"
    assert SECRETS["token"] not in r.text
    rows = _audit(app)
    assert rows and rows[-1]["decision"] == "denied" and rows[-1]["reason"] == "not_system_admin" and rows[-1]["actor_user_id"] == "dev-cfg"


def test_audited_once_per_look_never_per_poll_never_the_search(settings):
    app = create_app(settings)
    c = TestClient(app)
    lx.RING.clear()
    _noise()
    first = c.get(URL, params={"q": "secret words", "level": "WARNING"}).json()
    c.get(URL, params={"after": first["last_seq"]})
    c.get(URL, params={"after": first["last_seq"]})
    rows = [r for r in _audit(app) if r["action"] == "health.logs.view"]
    assert len(rows) == 1 and rows[0]["decision"] == "allowed"
    details = json.loads(rows[0]["details_json"])
    assert details == {"level": "WARNING", "component": False, "query": True, "records": first["matched"]}
    assert "secret words" not in rows[0]["details_json"]


def test_saved_searches_preference(settings):
    app = create_app(settings)
    c = TestClient(app)
    good = [{"name": "WisKey errors", "q": "wiskey", "level": "ERROR", "component": "services.intercom_sync"}, {"name": "Everything", "level": "INFO"}]
    r = c.put("/api/v1/me/prefs", json={"logs.searches": good})
    assert r.status_code == 200, r.text
    saved = r.json()["prefs"]["logs.searches"]
    assert saved == [{"name": "WisKey errors", "q": "wiskey", "level": "ERROR", "component": "services.intercom_sync"},
                     {"name": "Everything", "q": "", "level": "INFO", "component": ""}]
    for bad in ([{"name": "", "level": "INFO"}], [{"name": "x", "level": "LOUD"}], [{"name": "x" * 41, "level": "INFO"}],
                [{"name": "x", "level": "INFO", "q": "y" * 201}], [{"name": "x", "level": "INFO", "extra": 1}],
                [{"name": f"s{i}", "level": "INFO"} for i in range(13)], {"name": "x"}):
        assert c.put("/api/v1/me/prefs", json={"logs.searches": bad}).status_code == 422, bad
    assert c.put("/api/v1/me/prefs", json={"logs.searches": None}).json()["prefs"]["logs.searches"] == []


def test_the_redaction_cache_follows_the_ring():
    ring = lx.LogRing(capacity=3)
    log_live._reset()
    for i in range(5):
        ring.emit(logging.LogRecord("smplwise.x", logging.WARNING, __file__, 1, "line %s from 192.0.2.%s", (i, i), None))
    v = log_live.view(ring=ring, min_level="DEBUG")
    assert [x["message"] for x in v["records"]] == ["line 4 from <ip>", "line 3 from <ip>", "line 2 from <ip>"]
    assert [x["seq"] for x in v["records"]] == [5, 4, 3] and v["ring"]["dropped_since_start"] == 2
    assert len(log_live._CACHE) <= 3


@pytest.mark.parametrize(("name", "want"), [("smplwise.services.ha_sync", "services.ha_sync"), ("smplwise", "smplwise"), ("uvicorn.error", "uvicorn.error")])
def test_component_names(name, want):
    assert log_live.component_of(name) == want


# ---------------------------------------------------------------------------------------------------- review fixes (Fable 09.12)

def test_an_after_below_the_ring_is_audited_a_real_poll_is_not(settings):
    """Review finding 4: `after=0` (or any number below the ring's first held line) returns the newest lines of the whole ring, so it is
    a look like a first page and is audited; the screen's own poll (`after` = the newest line it has) is not."""
    app = create_app(settings)
    c = TestClient(app)
    lx.RING.clear()
    _noise()
    views = lambda: [r for r in _audit(app) if r["action"] == "health.logs.view"]  # noqa: E731
    first = c.get(URL).json()
    assert len(views()) == 1
    whole = c.get(URL, params={"after": 0, "level": "DEBUG"})
    assert whole.status_code == 200 and whole.json()["matched"] >= 4  # the four warning and error lines
    assert len(views()) == 2, "after=0 read the whole ring without an audit row"
    c.get(URL, params={"after": first["last_seq"]})
    assert len(views()) == 2, "the screen's poll must not be audited"
    # the ring moved past the screen's newest line: that `after` is below the first held line now, so it is a new look
    for i in range(lx.MAX_RECORDS):
        logging.getLogger("smplwise.services.push").warning("filler %s", i)
    held_from = lx.RING.snapshot_seq()[0]
    assert first["last_seq"] < held_from
    c.get(URL, params={"after": first["last_seq"]})
    assert len(views()) == 3
    c.get(URL, params={"after": held_from - 1})
    assert len(views()) == 4
    newest = c.get(URL, params={"after": held_from - 1}).json()["last_seq"]
    c.get(URL, params={"after": newest})
    assert len(views()) == 5  # the line above was a look too; this poll at the newest line is not


def test_one_new_line_costs_one_redaction_not_the_whole_ring(monkeypatch):
    """Review finding 5: the cache is evicted by sequence (lines the ring no longer holds), never by insertion order - with a full ring
    of warnings (redacted on every call, for the counts) one new line plus one poll redacts that one line only."""
    ring = lx.LogRing(capacity=2000)
    log_live._reset()
    for i in range(2000):
        ring.emit(logging.LogRecord("smplwise.services.x", logging.WARNING, __file__, 1, "warning %s from 192.0.2.7", (i,), None))
    first = log_live.view(ring=ring)
    assert first["ring"]["held"] == 2000 and first["totals"]["warnings"] == 2000
    calls = {"n": 0}
    real = lx.redact

    def spy(text):
        calls["n"] += 1
        return real(text)

    monkeypatch.setattr(lx, "redact", spy)
    ring.emit(logging.LogRecord("smplwise.services.x", logging.WARNING, __file__, 1, "warning new from 192.0.2.8", (), None))
    poll = log_live.view(ring=ring, after=first["last_seq"])
    assert [r["message"] for r in poll["records"]] == ["warning new from <ip>"] and poll["totals"]["warnings"] == 2000
    # one line = its component name and its message (2 calls); before the fix this was ~4000
    assert calls["n"] <= 2, calls["n"]
    calls["n"] = 0
    log_live.view(ring=ring, after=poll["last_seq"])
    assert calls["n"] == 0
    assert len(log_live._CACHE) <= 2000
    assert min(k[0] for k in log_live._CACHE) == ring.snapshot_seq()[0]


def test_after_exactly_the_first_held_line_is_audited(settings):
    """Coordinator decision 09.12 (closes the bypass left by finding 4): `after` = the first held line returns the newest lines of the
    ring - lines the last audited read already covered - so it writes a row, although it is not below the ring."""
    app = create_app(settings)
    c = TestClient(app)
    lx.RING.clear()
    _noise()
    views = lambda: [r for r in _audit(app) if r["action"] == "health.logs.view"]  # noqa: E731
    page = c.get(URL).json()
    assert len(views()) == 1 and page["last_seq"] > 1
    first = lx.RING.first_seq()
    r = c.get(URL, params={"after": first, "level": "DEBUG"})
    assert r.status_code == 200 and r.json()["records"] and min(x["seq"] for x in r.json()["records"]) <= page["last_seq"]
    assert len(views()) == 2, "after = the first held line re-read the ring without an audit row"


def test_a_user_reading_the_log_is_audited_at_least_every_five_minutes(settings, monkeypatch):
    """Coordinator decision 09.12: whatever `after` is, a user's reads write a row when his last row is 5 minutes old; the screen's
    poll inside the 5 minutes, with only newer lines, writes none."""
    clock = {"t": 10_000.0}
    monkeypatch.setattr(log_live, "_clock", lambda: clock["t"])
    app = create_app(settings)
    c = TestClient(app)
    lx.RING.clear()
    _noise()
    views = lambda: [r for r in _audit(app) if r["action"] == "health.logs.view"]  # noqa: E731
    last = c.get(URL).json()["last_seq"]
    assert len(views()) == 1
    clock["t"] += 10
    logging.getLogger("smplwise.services.push").warning("push queue full")
    last = c.get(URL, params={"after": last}).json()["last_seq"]
    assert len(views()) == 1  # a poll inside the 5 minutes
    clock["t"] += log_live.AUDIT_EVERY_S
    logging.getLogger("smplwise.services.push").warning("push queue full again")
    last = c.get(URL, params={"after": last}).json()["last_seq"]
    assert len(views()) == 2, "5 minutes of polling without an audit row"
    clock["t"] += 10
    c.get(URL, params={"after": last})
    assert len(views()) == 2
