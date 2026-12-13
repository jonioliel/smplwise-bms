"""VIEWING-REPORT-2640: the camera viewing report (routers/viewing_report.py, services/viewing_report.py, services/viewing_report_doc.py).

1. Sessions from the audit rows: live (the stop row's length; open / unclosed starts), playback (start / seek / stop paired by id; estimated
   and unclosed ends; a stop whose start is older than the lookback), synchronised groups (one session per member that played), exports
   and refusals; one person's overlapping sessions on one camera count once; a session crossing an edge of the period counts inside only.
2. The period: local days of the installation's zone (23- and 25-hour days at the clock changes, three zones), the refusals (format,
   order, future, too long, partial), the retention edge (rows older than `audit.retention_days` are never read).
3. Authorization: `audit.read` at the installation (the audited 403 for anyone else, on all three routes); a camera denied to the reader
   is left out of totals, lists and choices, and a filter naming it is the audited 403 of that camera; a removed camera's rows stay.
4. The report's own audit rows (ids and counts, never a name); the CSV (BOM, quoting, the formula guard, the three views); the PDF (the
   renderer seam, the refusals' mapping); a year of rows within a bound."""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
import time
from typing import Any

import pytest
from conftest import as_user, bind, png_bytes, seed_tree
from fastapi.testclient import TestClient

from smplwise.db import Database, new_id, now_iso, permission_revision
from smplwise.main import create_app
from smplwise.routers import viewing_report as router_mod
from smplwise.services import viewing_report as vr
from smplwise.services import viewing_report_doc as doc
from smplwise.services import viewing_report_pdf
from smplwise.services.timeutil import zone

UTC = dt.timezone.utc
NOW = dt.datetime(2026, 12, 10, 12, 0, tzinfo=UTC)  # 14:00 in Asia/Jerusalem (UTC+2 in December)
URL = "/api/v1/reports/viewing"


def ts(text: str) -> int:
    return int(dt.datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp())


def iso(at: dt.datetime) -> str:
    return at.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def put(app, at: str, action: str, rid: str, *, rtype: str = "camera", user: str = "dev-joni", uname: str = "joni", details: dict | None = None,
        decision: str = "allowed", reason: str | None = None) -> None:
    with app.state.db.connection() as conn:
        conn.execute("INSERT INTO audit_log(at, actor_user_id, actor_username, action, resource_type, resource_id, decision, reason, details_json) "
                     "VALUES (?,?,?,?,?,?,?,?,?)", (at, user, uname, action, rtype, rid, decision, reason, json.dumps(details or {})))


def live(app, start: str, seconds: int, cam: str, *, sid: str | None = None, stop: bool = True, **kw: Any) -> str:
    sid = sid or new_id()
    put(app, start, "video.live.start", cam, details={"session": sid, "stream": "s"}, **kw)
    if stop:
        put(app, iso(dt.datetime.fromisoformat(start.replace("Z", "+00:00")) + dt.timedelta(seconds=seconds)), "video.live.stop", cam,
            details={"session": sid, "seconds": seconds, "bytes_down": 1, "reason": "ended"}, **kw)
    return sid


def _binding(settings, user: str, role: str, scope_type: str, scope_id: str, effect: str = "allow") -> None:
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', ?, ?, ?, ?, ?, ?, 'test', ?)", (new_id(), f"dev-{user}", role, scope_type, scope_id, effect, permission_revision(conn), now_iso()))


def _publish(c: TestClient, floor_id: str) -> None:
    asset = c.post(f"/api/v1/floors/{floor_id}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    v = c.post(f"/api/v1/floors/{floor_id}/plan-versions", json={"asset_id": asset["id"]}).json()
    assert c.post(f"/api/v1/plan-versions/{v['id']}/publish").status_code == 200


def _anchor(c: TestClient, floor_id: str, kind: str, rid: str) -> None:
    assert c.post(f"/api/v1/floors/{floor_id}/anchors", json={"resource_type": kind, "resource_id": rid, "x": 0.4, "y": 0.4}).status_code == 201


@pytest.fixture()
def world(settings, monkeypatch):
    """Site A: floor 2 (lobby, gate), floor 3 (roof). cam_free on no map. A home-platform camera `camera.porch` on floor 2. Users joni (the
    bootstrap system administrator), dana, eli. The routes' clock pinned to NOW; nothing running."""
    from smplwise.services import ha_sync

    monkeypatch.setattr(router_mod, "now_ts", lambda: NOW.timestamp())
    monkeypatch.setattr(router_mod, "_running", lambda: vr.Running())
    app = create_app(settings)
    c = TestClient(app)
    ids = seed_tree(c)
    cams = {k: c.post("/api/v1/cameras", json={"channel": n, "alias": k}).json()["id"] for n, k in enumerate(("lobby", "gate", "roof", "cam_free"), 1)}
    for f in (ids["floor2"], ids["floor3"]):
        _publish(c, f)
    with app.state.db.connection() as conn:
        ha_sync.upsert_state(conn, {"entity_id": "camera.porch", "state": "idle", "last_changed": "2026-12-01T09:00:00+00:00",
                                    "attributes": {"friendly_name": "מצלמת מרפסת"}})
    _anchor(c, ids["floor2"], "camera", cams["lobby"])
    _anchor(c, ids["floor2"], "camera", cams["gate"])
    _anchor(c, ids["floor3"], "camera", cams["roof"])
    _anchor(c, ids["floor2"], "ha_entity", "camera.porch")
    for u in ("dana", "eli"):
        c.get("/api/v1/me", headers=as_user(u))
    return {"app": app, "c": c, "settings": settings, "cams": cams, **ids}


def get(w, **params: Any) -> dict[str, Any]:
    r = w["c"].get(URL, params={"from": "2026-12-10", "to": "2026-12-10", **params})
    assert r.status_code == 200, r.text
    return r.json()


# ---------------------------------------------------------------- 1. sessions and totals

def test_live_sessions_union_per_person_and_sum_per_camera(world):
    w, app, cams = world, world["app"], world["cams"]
    # joni watches the lobby 10:00-10:10 and, in a second tab, 10:05-10:20 (union = 20 minutes); dana 10:00-10:30 (30 minutes)
    live(app, "2026-12-10T08:00:00Z", 600, cams["lobby"])
    live(app, "2026-12-10T08:05:00Z", 900, cams["lobby"])
    live(app, "2026-12-10T08:00:00Z", 1800, cams["lobby"], user="dev-dana", uname="dana")
    live(app, "2026-12-10T09:00:00Z", 60, cams["gate"])
    m = get(w)
    assert m["totals"]["sessions"] == 4 and m["totals"]["live_sessions"] == 4
    assert m["totals"]["live_seconds"] == 1200 + 1800 + 60 == m["totals"]["watch_seconds"]
    users = {u["user_id"]: u for u in m["by_user"]}
    assert users["dev-joni"]["live_seconds"] == 1260 and users["dev-joni"]["cameras"] == 2 and users["dev-joni"]["sessions"] == 3
    assert users["dev-dana"]["live_seconds"] == 1800 and users["dev-dana"]["cameras"] == 1
    by_cam = {x["camera"]: x for x in m["by_camera"]}
    assert by_cam[cams["lobby"]]["live_seconds"] == 3000 and by_cam[cams["lobby"]]["users"] == 2
    assert by_cam[cams["lobby"]]["name"] == "lobby" and "קומה 2" in by_cam[cams["lobby"]]["place"]
    assert [x["camera"] for x in m["by_camera"]] == [cams["lobby"], cams["gate"]], "most watched first"
    assert m["lines"][0]["start"] == "2026-12-10T09:00:00Z", "newest line first"
    assert {x["state"] for x in m["lines"]} == {"closed"} and m["lines_total"] == 4 and not m["truncated"]


def test_open_and_unclosed_live_sessions(world, monkeypatch):
    w, app, cams = world, world["app"], world["cams"]
    running = live(app, "2026-12-10T11:50:00Z", 0, cams["lobby"], stop=False)
    live(app, "2026-12-10T07:00:00Z", 0, cams["gate"], stop=False)  # the process ended under it: no stop row, not running
    early = "older-sid"  # running since before the period (its start row is older than the period)
    monkeypatch.setattr(router_mod, "_running", lambda: vr.Running(live={
        running: (cams["lobby"], "dev-joni", "joni", ts("2026-12-10T11:50:00Z")),
        early: (cams["roof"], "dev-dana", "dana", ts("2026-12-09T21:00:00Z"))}))
    m = get(w)
    states = {x["camera"]: x for x in m["lines"]}
    assert states[cams["lobby"]]["state"] == "open" and states[cams["lobby"]]["seconds"] == 600
    assert states[cams["gate"]]["state"] == "unclosed" and states[cams["gate"]]["seconds"] is None and states[cams["gate"]]["end"] is None
    assert states[cams["roof"]]["state"] == "open" and states[cams["roof"]]["inside_seconds"] == ts("2026-12-10T12:00:00Z") - ts("2026-12-09T22:00:00Z")
    assert m["totals"]["open"] == 2 and m["totals"]["unclosed"] == 1
    assert m["totals"]["live_seconds"] == 600 + (ts("2026-12-10T12:00:00Z") - ts("2026-12-09T22:00:00Z")), "an unclosed session has no length"


def test_playback_pairs_estimates_and_lookback(world, monkeypatch):
    w, app, cams = world, world["app"], world["cams"]
    lobby, gate, roof = cams["lobby"], cams["gate"], cams["roof"]
    put(app, "2026-12-10T06:00:00Z", "video.playback.start", lobby, details={"session": "p1", "start_at": "2026-12-09T20:00:00Z"})
    put(app, "2026-12-10T06:02:00Z", "video.playback.seek", lobby, details={"session": "p1", "generation": 1, "start_at": "2026-12-09T21:00:00Z"})
    put(app, "2026-12-10T06:05:00Z", "video.playback.stop", lobby, details={"session": "p1", "generation": 1, "bytes_down": 9})
    # p2: start and a seek, never stopped, no longer held (the idle lease expired) - its end is the last row seen
    put(app, "2026-12-10T07:00:00Z", "video.playback.start", gate, details={"session": "p2", "start_at": "2026-12-09T20:00:00Z"})
    put(app, "2026-12-10T07:04:00Z", "video.playback.seek", gate, details={"session": "p2", "generation": 1, "start_at": "2026-12-09T20:30:00Z"})
    # p3: a start only, not held - unclosed; p4: a start only, still held - open until now
    put(app, "2026-12-10T08:00:00Z", "video.playback.start", roof, details={"session": "p3", "start_at": "2026-12-09T20:00:00Z"})
    put(app, "2026-12-10T11:00:00Z", "video.playback.start", roof, details={"session": "p4", "start_at": "2026-12-09T20:00:00Z"})
    # p5: a stop inside the period whose start row is older than the day of lookback: counted from the period's start
    put(app, "2026-12-10T00:00:00Z", "video.playback.stop", lobby, user="dev-eli", uname="eli", details={"session": "p5", "generation": 0})
    monkeypatch.setattr(router_mod, "_running", lambda: vr.Running(playback=frozenset({"p4"})))
    m = get(w)
    pb = {x["camera"] + x["start"]: x for x in m["lines"] if x["kind"] == "playback"}
    p1 = pb[lobby + "2026-12-10T06:00:00Z"]
    assert p1["state"] == "closed" and p1["seconds"] == 300 and p1["seeks"] == 1 and p1["media_from"] == "2026-12-09T20:00:00Z"
    p2 = pb[gate + "2026-12-10T07:00:00Z"]
    assert p2["state"] == "estimated" and p2["seconds"] == 240
    assert pb[roof + "2026-12-10T08:00:00Z"]["state"] == "unclosed"
    assert pb[roof + "2026-12-10T11:00:00Z"]["state"] == "open" and pb[roof + "2026-12-10T11:00:00Z"]["seconds"] == 3600
    p5 = [x for x in m["lines"] if x["user_id"] == "dev-eli"][0]
    assert p5["start_before"] is True and p5["inside_seconds"] == 2 * 3600, "counted from 00:00 local (22:00 UTC)"
    t = m["totals"]
    assert t["playback_sessions"] == 5 and t["estimated"] == 1 and t["unclosed"] == 1 and t["open"] == 1
    assert t["playback_seconds"] == 300 + 240 + 3600 + 7200


def test_synchronised_group_is_one_session_per_member_that_played(world):
    w, app, cams = world, world["app"], world["cams"]
    put(app, "2026-12-10T09:00:00Z", "video.playback.group", "*", rtype="installation",
        details={"group": "g1", "cameras": [cams["lobby"], cams["gate"], cams["roof"]], "sessions": ["a", "b"], "missing": {cams["roof"]: "gap"},
                 "start_at": "2026-12-09T08:00:00Z"})
    put(app, "2026-12-10T09:01:00Z", "video.playback.group.seek", "*", rtype="installation", details={"group": "g1", "generation": 1})
    put(app, "2026-12-10T09:10:00Z", "video.playback.group.stop", "*", rtype="installation", details={"group": "g1"})
    m = get(w)
    lines = [x for x in m["lines"] if x["kind"] == "playback"]
    assert sorted(x["camera"] for x in lines) == sorted([cams["lobby"], cams["gate"]]), "the missing member did not play"
    assert all(x["group"] and x["seconds"] == 600 and x["seeks"] == 1 for x in lines)
    assert m["totals"]["playback_seconds"] == 1200
    one = get(w, camera=cams["gate"])
    assert [x["camera"] for x in one["lines"]] == [cams["gate"]], "a camera filter keeps only that member"


def test_exports_refusals_and_kinds_filter(world):
    w, app, cams = world, world["app"], world["cams"]
    put(app, "2026-12-10T09:00:00Z", "video.export.create", cams["lobby"], details={"job": "j1", "from": "2026-12-09T08:00:00Z", "to": "2026-12-09T08:05:00Z"})
    put(app, "2026-12-10T09:05:00Z", "video.export.download", cams["lobby"], details={"job": "j1", "bytes": 10})
    put(app, "2026-12-10T09:06:00Z", "video.export.delete", cams["lobby"], details={"job": "j1"})
    put(app, "2026-12-10T09:07:00Z", "video.live", cams["gate"], user="dev-dana", uname="dana", decision="denied", reason="no_binding")
    live(app, "2026-12-10T09:30:00Z", 60, cams["gate"])
    m = get(w)
    t = m["totals"]
    assert (t["exports"], t["downloads"], t["deletions"], t["refused"], t["sessions"]) == (1, 1, 1, 1, 1)
    ex = [x for x in m["lines"] if x["kind"] == "export"]
    assert [x["action"] for x in ex] == ["delete", "download", "create"] and ex[2]["media_to"] == "2026-12-09T08:05:00Z"
    ref = [x for x in m["lines"] if x["kind"] == "refused"][0]
    assert ref["action"] == "video.live" and ref["reason"] == "no_binding" and ref["user_id"] == "dev-dana"
    only = get(w, kinds="export,refused")
    assert {x["kind"] for x in only["lines"]} == {"export", "refused"} and only["totals"]["sessions"] == 0
    assert only["filters"]["kinds"] == ["export", "refused"]
    dana = get(w, user="dev-dana")
    assert [x["kind"] for x in dana["lines"]] == ["refused"]
    assert w["c"].get(URL, params={"kinds": "live,secret"}).status_code == 422


def test_a_session_across_the_period_edge_counts_inside_only(world):
    w, app, cams = world, world["app"], world["cams"]
    live(app, "2026-12-09T21:30:00Z", 3600, cams["lobby"])  # 23:30 - 00:30 local, across the start of 10.12
    live(app, "2026-12-08T10:00:00Z", 60, cams["lobby"])  # long before: not in the period
    live(app, "2026-12-09T21:30:00Z", 1800, cams["gate"])  # 23:30 - 00:00 local: ends at the first instant of 10.12, so 9.12 only
    m = get(w)
    assert len(m["lines"]) == 1 and m["lines"][0]["seconds"] == 3600 and m["lines"][0]["inside_seconds"] == 1800
    assert m["totals"]["live_seconds"] == 1800 and m["totals"]["cameras"] == 1, "a session ending at the period's first instant is not in it"
    prev = get(w, **{"from": "2026-12-09", "to": "2026-12-09"})
    assert prev["totals"]["live_seconds"] == 1800 + 1800, "the other half belongs to the day before"


def test_home_platform_camera_and_area_filter(world):
    w, app, cams = world, world["app"], world["cams"]
    live(app, "2026-12-10T08:00:00Z", 120, "camera.porch", rtype="ha_entity")
    live(app, "2026-12-10T08:00:00Z", 60, cams["roof"])
    live(app, "2026-12-10T08:00:00Z", 30, cams["cam_free"])
    m = get(w)
    porch = [x for x in m["by_camera"] if x["camera"] == "camera.porch"][0]
    assert porch["camera_kind"] == "ha_entity" and porch["name"] == "מצלמת מרפסת" and "קומה 2" in porch["place"]
    f2 = get(w, area=f"floor:{w['floor2']}")
    assert {x["camera"] for x in f2["lines"]} == {"camera.porch"}
    site = get(w, area=f"site:{w['site']}")
    assert {x["camera"] for x in site["lines"]} == {"camera.porch", cams["roof"]}, "a camera on no map is in no place"
    assert {a["id"] for a in m["options"]["areas"]} == {f"site:{w['site']}", f"building:{w['building']}", f"floor:{w['floor2']}", f"floor:{w['floor3']}"}
    assert w["c"].get(URL, params={"area": "room:1"}).status_code == 422
    assert w["c"].get(URL, params={"area": "floor:nope"}).status_code == 422


# ---------------------------------------------------------------- 2. the period, the zone and the retention

@pytest.mark.parametrize("zone_name, day, hours", [
    ("Asia/Jerusalem", "2026-03-27", 23), ("Asia/Jerusalem", "2026-10-25", 25), ("Asia/Jerusalem", "2026-06-10", 24),
    ("America/New_York", "2026-03-08", 23), ("America/New_York", "2026-11-01", 25), ("Europe/London", "2026-03-29", 23),
    ("Europe/London", "2026-10-25", 25), ("UTC", "2026-03-29", 24),
])
def test_a_local_day_is_23_24_or_25_hours(zone_name, day, hours):
    p = vr.period(day, day, zone_name, NOW.timestamp(), 3650)
    assert p.hi - p.start == hours * 3600
    local_start = dt.datetime.fromtimestamp(p.start, UTC).astimezone(zone(zone_name))
    assert (local_start.hour, local_start.minute, local_start.date().isoformat()) == (0, 0, day)


def test_dst_end_night_is_counted_once_in_its_own_zone(world):
    """On 1.11.2026 New York repeats 01:00-02:00. A session 05:30-06:30 UTC (01:30 EDT - 01:30 EST) is wholly inside the local day 1.11;
    a session at 03:30 UTC (23:30 EDT on 31.10) belongs to 31.10."""
    w, app, cams = world, world["app"], world["cams"]
    assert w["c"].patch("/api/v1/settings", json={"time.zone": "America/New_York"}).status_code == 200
    live(app, "2026-11-01T05:30:00Z", 3600, cams["lobby"])
    live(app, "2026-11-01T03:30:00Z", 600, cams["gate"])
    nov1 = get(w, **{"from": "2026-11-01", "to": "2026-11-01"})
    assert nov1["period"]["zone"] == "America/New_York" and nov1["period"]["from_utc"] == "2026-11-01T04:00:00Z" and nov1["period"]["to_utc"] == "2026-11-02T05:00:00Z"
    assert [x["camera"] for x in nov1["lines"]] == [cams["lobby"]] and nov1["totals"]["live_seconds"] == 3600
    oct31 = get(w, **{"from": "2026-10-31", "to": "2026-10-31"})
    assert [x["camera"] for x in oct31["lines"]] == [cams["gate"]]


def test_period_refusals(world):
    c = world["c"]
    cases = [({"from": "2026-12-11", "to": "2026-12-11"}, "to", "future"), ({"from": "2026-12-10", "to": "2026-12-01"}, "from", "order"),
             ({"from": "2025-01-01", "to": "2026-12-10"}, "from", "too_long"), ({"from": "2026-12-01"}, "to", "partial"),
             ({"from": "2026-13-01", "to": "2026-12-10"}, "from", "format"), ({"from": "10.12.2026", "to": "2026-12-10"}, "from", "format")]
    for params, field, reason in cases:
        r = c.get(URL, params=params)
        assert r.status_code == 422, (params, r.text)
        assert r.json()["details"]["fields"] == [field] and r.json()["details"]["reason"] == reason, params
    r = c.get(URL, params={"from": "2026-12-11", "to": "2026-12-11"}, headers={"Accept-Language": "en"})
    assert r.status_code == 422
    default = c.get(URL).json()["period"]
    assert (default["from"], default["to"], default["days"]) == ("2026-12-04", "2026-12-10", 7)
    year = c.get(URL, params={"from": "2025-12-11", "to": "2026-12-10"})
    assert year.status_code == 200 and year.json()["period"]["days"] == 365


def test_rows_older_than_the_retention_are_never_read(world):
    w, app, cams = world, world["app"], world["cams"]
    assert w["c"].patch("/api/v1/settings", json={"audit.retention_days": 30}).status_code == 200
    live(app, "2026-11-01T10:00:00Z", 60, cams["lobby"])  # still in the table (the janitor has not pruned it), older than 30 days
    live(app, "2026-11-20T10:00:00Z", 120, cams["lobby"])
    m = get(w, **{"from": "2026-10-01", "to": "2026-12-10"})
    assert m["period"]["clamped"] is True and m["period"]["earliest"] == "2026-11-10" and m["period"]["retention_days"] == 30
    assert m["totals"]["live_seconds"] == 120 and len(m["lines"]) == 1


# ---------------------------------------------------------------- 3. authorization

def _denied_rows(app, action: str) -> list[dict[str, Any]]:
    with app.state.db.connection() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM audit_log WHERE action = ? AND decision = 'denied'", (action,)).fetchall()]


@pytest.mark.parametrize("role, scope", [("viewer", "installation"), ("operator", "installation"), ("editor", "installation"), ("site_admin", "site"),
                                         ("security_manager", "installation")])
def test_only_audit_readers_get_the_report(world, role, scope):
    w, c = world, world["c"]
    bind(c, w["settings"], "dana", role, scope, "*" if scope == "installation" else w["site"])
    live(w["app"], "2026-12-10T08:00:00Z", 60, w["cams"]["lobby"])
    for path in (URL, URL + ".csv", URL + ".pdf"):
        r = c.get(path, params={"from": "2026-12-10", "to": "2026-12-10"}, headers=as_user("dana"))
        assert r.status_code == 403, (role, path, r.text)
    rows = [r for r in _denied_rows(w["app"], "audit.read") if r["actor_user_id"] == "dev-dana"]
    assert len(rows) == 3 and {r["resource_type"] for r in rows} == {"installation"}


def test_a_denied_camera_is_left_out_everywhere(world):
    w, app, c, cams = world, world["app"], world["c"], world["cams"]
    _binding(w["settings"], "eli", "system_admin", "installation", "*")
    _binding(w["settings"], "eli", "system_admin", "camera", cams["roof"], effect="deny")
    live(app, "2026-12-10T08:00:00Z", 60, cams["roof"], user="dev-dana", uname="dana")
    live(app, "2026-12-10T08:00:00Z", 120, cams["lobby"], user="dev-dana", uname="dana")
    put(app, "2026-12-10T09:00:00Z", "video.export.create", cams["roof"], details={"job": "j9"})
    put(app, "2026-12-10T09:00:00Z", "video.playback.group", "*", rtype="installation", details={"group": "g9", "cameras": [cams["roof"], cams["lobby"]], "missing": {}})
    h = as_user("eli")
    r = c.get(URL, params={"from": "2026-12-10", "to": "2026-12-10"}, headers=h)
    assert r.status_code == 200, r.text
    m = r.json()
    body = json.dumps(m, ensure_ascii=False)
    assert cams["roof"] not in body and "roof" not in body, "the denied camera appears nowhere: lines, totals, choices"
    assert m["totals"]["live_seconds"] == 120 and m["totals"]["exports"] == 0
    assert {x["camera"] for x in m["lines"]} == {cams["lobby"]}
    assert f"floor:{w['floor3']}" not in {a["id"] for a in m["options"]["areas"]}, "a place holding only denied cameras is no choice"
    r = c.get(URL, params={"camera": cams["roof"]}, headers=h)
    assert r.status_code == 403
    assert [x for x in _denied_rows(app, "audit.read") if x["resource_id"] == cams["roof"] and x["actor_user_id"] == "dev-eli"]
    csv_text = c.get(URL + ".csv", params={"from": "2026-12-10", "to": "2026-12-10"}, headers=h).content.decode("utf-8-sig")
    assert "roof" not in csv_text and cams["roof"] not in csv_text
    # the full administrator sees it
    assert cams["roof"] in json.dumps(get(w))


def test_a_floor_deny_hides_its_cameras_and_a_removed_camera_stays(world):
    w, app, c, cams = world, world["app"], world["c"], world["cams"]
    _binding(w["settings"], "eli", "system_admin", "installation", "*")
    _binding(w["settings"], "eli", "system_admin", "floor", w["floor2"], effect="deny")
    live(app, "2026-12-10T08:00:00Z", 60, cams["gate"])
    live(app, "2026-12-10T08:00:00Z", 70, "gone-camera-id")
    m = c.get(URL, params={"from": "2026-12-10", "to": "2026-12-10"}, headers=as_user("eli")).json()
    assert {x["camera"] for x in m["lines"]} == {"gone-camera-id"}
    assert m["lines"][0]["removed"] is True and m["lines"][0]["camera_name"] == ""


# ---------------------------------------------------------------- 4. the report's own audit rows, the CSV, the PDF

def test_every_answer_is_audited_with_ids_only(world, monkeypatch):
    app, c, cams = world["app"], world["c"], world["cams"]
    live(app, "2026-12-10T08:00:00Z", 60, cams["lobby"], user="dev-dana", uname="dana")
    monkeypatch.setattr(viewing_report_pdf, "_RENDERER", lambda model: b"%PDF-1.7 test")
    params = {"from": "2026-12-10", "to": "2026-12-10", "user": "dev-dana", "camera": cams["lobby"]}
    assert c.get(URL, params=params).status_code == 200
    assert c.get(URL + ".csv", params={**params, "view": "users"}).status_code == 200
    assert c.get(URL + ".pdf", params={**params, "lang": "en"}).status_code == 200
    with app.state.db.connection() as conn:
        rows = [dict(r) for r in conn.execute("SELECT * FROM audit_log WHERE action LIKE 'reports.viewing.%' ORDER BY id").fetchall()]
    assert [r["action"] for r in rows] == ["reports.viewing.read", "reports.viewing.csv", "reports.viewing.pdf"]
    for r in rows:
        d = json.loads(r["details_json"])
        assert r["decision"] == "allowed" and r["resource_type"] == "viewing_report" and r["actor_user_id"] == "dev-joni"
        assert (d["from"], d["to"], d["zone"], d["user"], d["camera"]) == ("2026-12-10", "2026-12-10", "Asia/Jerusalem", "dev-dana", cams["lobby"])
        assert "dana" not in json.dumps({k: v for k, v in d.items() if k != "user"}) and "lobby" not in r["details_json"], "ids only, never names"
    assert json.loads(rows[0]["details_json"])["lines"] == 1 and json.loads(rows[1]["details_json"])["view"] == "users"


def test_csv_lines_are_quoted_guarded_and_local(world):
    app, c, cams = world["app"], world["c"], world["cams"]
    with app.state.db.connection() as conn:
        conn.execute("UPDATE users SET display_name = '=HYPERLINK(\"x\")' WHERE id = 'dev-dana'")
    live(app, "2026-12-10T08:00:00Z", 3725, cams["lobby"], user="dev-dana", uname="dana")
    put(app, "2026-12-10T09:00:00Z", "video.export.create", cams["gate"], details={"job": "j1", "from": "2026-12-09T08:00:00Z", "to": "2026-12-09T08:05:00Z"})
    r = c.get(URL + ".csv", params={"from": "2026-12-10", "to": "2026-12-10", "lang": "en"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert r.headers["cache-control"] == "private, no-store" and 'filename="viewing-report-2026-12-10-2026-12-10.csv"' in r.headers["content-disposition"]
    assert r.content.startswith("﻿".encode("utf-8")) and b"\r\n" in r.content
    rows = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
    head, body = rows[0], rows[1:]
    assert head[0] == "Kind" and head[1] == "Start (Asia/Jerusalem)"
    assert len(body) == 2 and body[0][0] == "Live" and body[0][1] == "10.12.2026 10:00:00" and body[0][3] == "3725" and body[0][4] == "1:02:05"
    assert body[0][7] == "'=HYPERLINK(\"x\")", "the formula guard"
    assert body[1][0] == "Export" and body[1][13] == "File created" and body[1][14] == "09.12.2026 10:00:00"
    he = c.get(URL + ".csv", params={"from": "2026-12-10", "to": "2026-12-10"}).content.decode("utf-8-sig")
    assert he.startswith('"סוג"')
    for view, first in (("users", "Name"), ("cameras", "Name")):
        rv = c.get(URL + ".csv", params={"from": "2026-12-10", "to": "2026-12-10", "lang": "en", "view": view})
        table = list(csv.reader(io.StringIO(rv.content.decode("utf-8-sig"))))
        assert table[0][0] == first and len(table) == 3, view  # dana (a view) and joni (an export); the lobby and the gate
        assert f"-{view}.csv" in rv.headers["content-disposition"]


def test_pdf_model_headers_and_refusals(world, monkeypatch):
    app, c, cams = world["app"], world["c"], world["cams"]
    live(app, "2026-12-10T08:00:00Z", 60, cams["lobby"])
    seen: list[dict[str, Any]] = []

    def fake(model):
        seen.append(model)
        return b"%PDF-1.7 fake"

    monkeypatch.setattr(viewing_report_pdf, "_RENDERER", fake)
    r = c.get(URL + ".pdf", params={"from": "2026-12-10", "to": "2026-12-10", "camera": cams["lobby"]})
    assert r.status_code == 200 and r.headers["content-type"] == "application/pdf" and r.content.startswith(b"%PDF")
    model = seen[0]
    assert r.headers["x-report-digest"] == model["digest"] == doc.digest(model)
    assert model["lang"] == "he" and model["filter_names"]["camera"] == "lobby" and model["totals"]["live_seconds"] == 60
    html_text = doc.html_of(model)
    assert 'dir="rtl"' in html_text and "דוח צפייה במצלמות" in html_text and "0:01:00" in html_text and "<script" not in html_text
    assert any("lobby" in text for text, _ in doc.plain_lines(model))
    for code, status in (("pdf_unavailable", 503), ("pdf_timeout", 503), ("pdf_page_limit", 422), ("pdf_too_large", 422)):
        def boom(model, code=code):
            raise viewing_report_pdf.PdfError(code)

        monkeypatch.setattr(viewing_report_pdf, "_RENDERER", boom)
        rr = c.get(URL + ".pdf", params={"from": "2026-12-10", "to": "2026-12-10"})
        assert rr.status_code == status and rr.json()["code"] == code


def test_pdf_html_escapes_names():
    model = {"lang": "en", "period": {"from": "2026-12-10", "to": "2026-12-10", "zone": "UTC", "clamped": False, "earliest": "2026-01-01", "retention_days": 365,
                                      "generated_at": "2026-12-10T12:00:00Z"},
             "filters": {"user": None, "camera": None, "area": None, "kinds": list(vr.KINDS)}, "filter_names": {},
             "totals": {k: 0 for k in ("sessions", "watch_seconds", "users", "cameras", "exports", "downloads", "refused")},
             "by_user": [{"name": "<b>x</b>", "sessions": 1, "live_seconds": 1, "playback_seconds": 0, "watch_seconds": 1, "cameras": 1, "exports": 0, "downloads": 0,
                          "refused": 0, "last_at": "2026-12-10T10:00:00Z"}],
             "by_camera": [], "lines": [], "lines_total": 0, "digest": "0" * 64}
    out = doc.html_of(model)
    assert "<b>x</b>" not in out and "&lt;b&gt;x&lt;/b&gt;" in out and 'dir="ltr"' in out


def test_fallback_pdf_lines_isolate_names_and_word_refusals():
    """The fpdf2 fallback's lines: names and places are bidi-isolated (an English report with Hebrew names keeps its order), an export or a
    refusal is one instant (no " - …", no empty field), and a refusal says what was asked in words (its codes are the CSV's columns)."""
    from smplwise.services import viewing_report_engine as engine

    base = {"camera": "c1", "camera_kind": "camera", "camera_name": "לובי", "place": "", "removed": False, "user": "דנה כהן", "user_id": "u1",
            "remote": False, "inside_seconds": 0, "end": None, "seconds": None, "state": "event"}
    model = {"lang": "en", "period": {"from": "2026-12-10", "to": "2026-12-10", "zone": "UTC", "clamped": False, "earliest": "2026-01-01",
                                      "retention_days": 365},
             "filters": {"user": None, "camera": None, "area": None, "kinds": list(vr.KINDS)}, "filter_names": {},
             "totals": {k: 0 for k in ("sessions", "watch_seconds", "users", "cameras", "exports", "downloads", "refused")},
             "by_user": [{"name": "דנה כהן", "sessions": 1, "live_seconds": 60, "playback_seconds": 0, "cameras": 1, "exports": 1, "downloads": 0, "refused": 1}],
             "by_camera": [{"camera": "c1", "name": "לובי", "place": "בניין א (צפון)", "removed": False, "sessions": 1, "live_seconds": 60,
                            "playback_seconds": 0, "users": 1, "exports": 1, "downloads": 0}],
             "lines": [{**base, "kind": "refused", "start": "2026-12-10T10:00:00Z", "action": "video.playback", "reason": "no_binding"},
                       {**base, "kind": "export", "start": "2026-12-10T09:00:00Z", "action": "create"}],
             "lines_total": 2}
    lines = [text for text, _ in doc.plain_lines(model)]
    assert any(text.startswith("\u2068דנה כהן\u2069: Views 1") for text in lines)
    assert any(text.startswith("\u2068לובי (בניין א (צפון))\u2069: Views 1") for text in lines)
    refused = next(text for text in lines if " · Refused · " in text)
    assert refused == "10.12.2026 10:00:00 · Refused · \u2068דנה כהן\u2069 · \u2068לובי\u2069 · Recording"
    assert "no_binding" not in "".join(lines) and "video.playback" not in "".join(lines)
    export = next(text for text in lines if " · Export · " in text)
    assert export == "10.12.2026 09:00:00 · Export · \u2068דנה כהן\u2069 · \u2068לובי\u2069 · File created"
    assert engine._plain(refused) == "10.12.2026 10:00:00 · Refused · דנה כהן · לובי · Recording"
    assert engine.visual_ltr("Views 1 · Live") == "Views 1 · Live", "a line without Hebrew is drawn as it is"
    pytest.importorskip("fpdf")  # the add-on image has fpdf2; a PC venv may not
    for lang in ("he", "en"):
        data = engine.render_fpdf2({**model, "lang": lang, "digest": "0" * 64})
        assert data.startswith(b"%PDF") and len(data) < engine.MAX_PDF_BYTES
    assert engine.visual_ltr("\u2068לובי (צפון)\u2069 · 2") == "(ןופצ) יבול · 2", "a Hebrew run reversed in place, its brackets mirrored"


def test_a_year_of_rows_is_read_within_a_bound(world):
    """A year of a busy site: 40 live sessions, 6 playback sessions and 1 export a day on 12 cameras by 8 people (~37,000 views, ~75,000
    rows), plus other audit traffic. The year's report and one old week stay well within the bound (a loose default; SW_PERF=1 tightens)."""
    from conftest import sw_load_factor, sw_perf_enabled

    w, app = world, world["app"]
    cams = [w["cams"]["lobby"], w["cams"]["gate"], w["cams"]["roof"]] + [f"old-{i}" for i in range(9)]
    users = [f"dev-u{i}" for i in range(8)]
    rows = []
    start = NOW - dt.timedelta(days=364)
    for day in range(365):
        base = start + dt.timedelta(days=day)
        for i in range(40):
            s = base + dt.timedelta(minutes=17 * i)
            sid = f"l{day}-{i}"
            cam, user = cams[(day + i) % 12], users[i % 8]
            rows.append((iso(s), user, user, "video.live.start", "camera", cam, "allowed", None, json.dumps({"session": sid})))
            rows.append((iso(s + dt.timedelta(seconds=300)), user, user, "video.live.stop", "camera", cam, "allowed", None, json.dumps({"session": sid, "seconds": 300})))
        for i in range(6):
            s = base + dt.timedelta(hours=2 * i, minutes=5)
            sid = f"p{day}-{i}"
            cam, user = cams[i], users[(day + i) % 8]
            rows.append((iso(s), user, user, "video.playback.start", "camera", cam, "allowed", None, json.dumps({"session": sid, "start_at": iso(s)})))
            rows.append((iso(s + dt.timedelta(seconds=200)), user, user, "video.playback.stop", "camera", cam, "allowed", None, json.dumps({"session": sid})))
        rows.append((iso(base + dt.timedelta(hours=3)), users[0], "u0", "video.export.create", "camera", cams[1], "allowed", None, json.dumps({"job": f"j{day}"})))
        for i in range(60):  # other audit traffic of the day
            rows.append((iso(base + dt.timedelta(minutes=23 * i)), users[1], "u1", "ha.state.read", "installation", "*", "allowed", None, "{}"))
    with app.state.db.connection() as conn:
        conn.executemany("INSERT INTO audit_log(at, actor_user_id, actor_username, action, resource_type, resource_id, decision, reason, details_json) "
                         "VALUES (?,?,?,?,?,?,?,?,?)", rows)
    get(w)  # the test process's first request pays a fixed warm-up (~7 s measured here for a one-day report) that is not the report's cost
    t0 = time.perf_counter()
    m = get(w, **{"from": "2025-12-11", "to": "2026-12-10"})
    year_s = time.perf_counter() - t0
    assert m["totals"]["live_sessions"] >= 364 * 40 and m["totals"]["playback_sessions"] >= 364 * 6 and len(m["lines"]) == vr.LIST_LIMIT and m["truncated"]
    t0 = time.perf_counter()
    week = get(w, **{"from": "2026-01-05", "to": "2026-01-11"})
    week_s = time.perf_counter() - t0
    assert week["totals"]["live_sessions"] == 7 * 40
    factor = sw_load_factor()
    limit_year, limit_week = (4.0, 2.0) if sw_perf_enabled() else (20.0 * factor, 10.0 * factor)
    assert year_s < limit_year and week_s < limit_week, (year_s, week_s, factor)


# ---------------------------------------------------------------- the pure parts

def test_union_and_inside():
    p = vr.period("2026-12-10", "2026-12-10", "UTC", NOW.timestamp(), 365)
    u = vr._Union()
    for a, b in ((0, 10), (5, 20), (30, 40), (35, 36), (40, 50)):
        u.add(a, b)
    assert u.value() == 20 + 20
    s = vr.Session("live", p.start - 100, p.start + 50, "closed", "u", "u", "camera", "c")
    assert s.inside(p) == 50
    s = vr.Session("live", p.now - 10, p.now + 100, "open", "u", "u", "camera", "c")
    assert s.inside(p) == 10, "never past now"
    assert vr.Session("export", p.start, None, "event", "u", "u", "camera", "c").inside(p) == 0


def test_duration_text_and_rtype():
    assert [doc.dur(x) for x in (None, 0, 59, 3600, 3725, 90061)] == ["", "0:00:00", "0:00:59", "1:00:00", "1:02:05", "25:01:01"]
    assert vr.rtype_of("camera.front_door") == "ha_entity" and vr.rtype_of("a1b2c3") == "camera" and vr.rtype_of("camera.") == "camera"
