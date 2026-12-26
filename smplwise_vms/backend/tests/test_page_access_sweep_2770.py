"""PAGE-ACCESS-2770-SWEEP: nothing of a closed recorder - or of a camera outside the assigned views - leaves the server.

The rule itself (services/page_access.py) and everything that asks `authorize(..., ("camera", id))` / `camera_scope` are proved in
test_page_access_2770. This file proves the rest: whatever names a recorder, answers a row without a camera, reads "the whole
installation", keeps a socket open, sends a message, or serves the cameras without a recorder.

1. Two sweeps over EVERY read route of the application, asked by people who hold every permission there is:
   a) somebody whose recorder list closes one recorder, somebody limited to one saved view, and (CAMERA-DENY-REPORTS-2780) somebody with a
      deny on the camera never read a name, an id or a row of it;
   b) somebody whose choice closes nothing reads exactly what somebody without a choice reads.
   And one over every write route whose path names a recorder or a camera.
2. The places one by one, with what must stay open next to what is closed.
3. The line of the cameras without a recorder: Home Assistant cameras, door stations - the door and the ring are not video.
4. Sockets: the page gate when they open, and seconds after the choice changes."""
from __future__ import annotations

import io
import json
import re
import time
import zipfile
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from test_page_access_2770 import FULL, RECORDINGS, SHUT, WALL, _choose, _first_recorder
from test_page_routes_2770 import app_routes
from test_rbac_camera_scope import _binding, _event, _settings, _world
from test_tickets_map_element import s4  # noqa: F401

from smplwise import rbac
from smplwise.db import Database, bump_permission_revision, now_iso
from smplwise.rbac import Principal
from smplwise.services import exports as ex
from smplwise.services import go2rtc as g2
from smplwise.services import page_access as pa
from smplwise.services import revocation
from smplwise.services.access import row_scope

API = "/api/v1"
CLOSED = "nvr-2"
REC_NAME, CAM_NAME = "CLOSEDREC", "CLOSEDCAM"  # the names that must not leave, unlike anything else in an answer
OTHER_SHUT = {"live": False}


def _p(user: str) -> Principal:
    return Principal(f"dev-{user}", user, user, "dev")


def _row(conn: Any, table: str, **v: Any) -> None:
    conn.execute(f"INSERT INTO {table}({', '.join(v)}) VALUES ({', '.join('?' * len(v))})", list(v.values()))


def _read(w: dict[str, Any]):
    return Database(w["settings"].db_path).connection(mode="read")


def _seed(w: dict[str, Any]) -> dict[str, Any]:
    """The camera cam3 belongs to a second recorder; both leave a trace in every table that keeps one. Five people hold EVERY permission
    over the installation: `free` (no choice), `full` (a choice that closes nothing), `shut` (the second recorder closed), `view` (one
    saved view with cam2 alone), `norec` (every page but the recordings)."""
    s, cams, now = w["settings"], w["cams"], now_iso()
    shut = cams["cam3"]
    w["main"] = main = _first_recorder(s, cams["cam2"])
    for eid in ("erec-main", "erec-shut"):
        _event(w["app"], eid, None)
    with Database(s.db_path).connection() as conn:
        _row(conn, "recorders", id=CLOSED, name=REC_NAME, created_at=now)
        conn.execute("UPDATE cameras SET alias = ?, recorder_id = ? WHERE id = ?", (CAM_NAME, CLOSED, shut))
        for eid, rid in (("erec-main", main), ("erec-shut", CLOSED)):
            conn.execute("UPDATE events SET recorder_id = ?, type = 'storage', raw_type = 'diskfull' WHERE id = ?", (rid, eid))
            _row(conn, "rule_alerts", id=f"a-{eid}", rule_id="r1", event_id=eid, fired_at=now, occurred_at=now, reasons_json="[]")
        _row(conn, "recorder_connections", recorder_id=CLOSED, vendor="hikvision", host="closed-host.test", http_port=80, username="u", source="ui", updated_at=now, enabled=1, state="ok")
        _row(conn, "rules", id="rshut", name="כלל", trigger_json='{"types": ["motion"]}', scope_json=json.dumps({"camera_ids": [shut]}), window_json="{}", actions_json="[]", created_at=now, updated_at=now)
        for u in ("shut", "free"):
            _row(conn, "export_jobs", id=f"x-{u}", owner_user_id=f"dev-{u}", camera_id=shut, camera_name=CAM_NAME, requested_from=now, requested_to=now, state="done", payload_json="{}",
                 created_at=now, updated_at=now)
        _row(conn, "saved_views", id="vshared", name="משותפת", cameras_json=json.dumps([cams["cam2"], shut]), shared=1, owner_user_id="dev-joni", created_at=now, updated_at=now)
        _row(conn, "saved_views", id="vown", name="אישית", cameras_json=json.dumps([cams["cam2"]]), shared=0, owner_user_id="dev-joni", created_at=now, updated_at=now)
        _row(conn, "nvr_changes", id="ch1", kind="osd", permission="nvr.configure", target=CAM_NAME, path="/x", status="applied", created_at=now, recorder_id=CLOSED, camera_id=shut)
        for ch, kind, cam in (("ch-main", "time", None), ("ch-cam2", "osd", cams["cam2"])):
            _row(conn, "nvr_changes", id=ch, kind=kind, permission="nvr.configure", target="יעד", path="/x", status="applied", created_at=now, recorder_id=main, camera_id=cam)
        _row(conn, "recording_proof_days", camera_id=shut, day=now[:10], recorder_id=CLOSED, expect="continuous", gap_state="gap", retention_state="ok", target_days=30, gap_min=10, checked_at=now)
        _row(conn, "zone_count_map", id="zshut", recorder_id=CLOSED, camera_key=CAM_NAME, area_id=w["floor3"], created_at=now)
        for nid, kind, sid, title, origin in (("n-cam", "camera", shut, CAM_NAME, {"camera_id": shut}), ("n-rec", "system", CLOSED, REC_NAME, {"recorder_id": CLOSED}),
                                              ("n-main", "system", main, "ראשי", {"recorder_id": main})):
            _row(conn, "notifications", id=nid, source="recorder.fault" if kind == "system" else "rules", category="system", severity="alert", subject_kind=kind, subject_id=sid, title=title,
                 dedupe_key=nid, first_at=now, last_at=now, origin_json=json.dumps(origin), created_at=now)
            _row(conn, "notification_deliveries", id=f"d-{nid}", notification_id=nid, user_id="dev-joni", channel="webpush", status="failed", created_at=now)
        _row(conn, "incidents", id="ishut", status="open", source="event", source_ref="e3", title=CAM_NAME, floor_id=w["floor3"], opened_at=now, opened_by="system", last_trigger_at=now,
             facts_json=json.dumps({"camera_id": shut, "cameras": [{"id": shut, "name": CAM_NAME}]}))
        _row(conn, "incidents", id="irec", status="open", source="event", source_ref="erec-shut", title=REC_NAME, opened_at=now, opened_by="system", last_trigger_at=now, facts_json="{}")
        _row(conn, "camera_links", camera_id=cams["cam2"], linked_camera_id=shut, kind="next", created_at=now)
        perms = sorted({p for role in rbac.ROLES.values() for p in role})
        _row(conn, "custom_roles", id="allp", name_he="הכול", permissions_json=json.dumps(perms), created_at=now, updated_at=now)
        bump_permission_revision(conn)
    for u in ("free", "full", "shut", "view", "norec"):
        w["c"].get(f"{API}/me", headers=as_user(u))
        _binding(s, u, "allp", "installation", "*")
    _choose(s, "user", "dev-full")
    _choose(s, "user", "dev-shut", each={main: FULL, CLOSED: SHUT, "other": {"live": True}})
    _choose(s, "user", "dev-view", views=["vown"])
    _choose(s, "user", "dev-norec", mode="except", closed=RECORDINGS)
    return w


@pytest.fixture(scope="module")
def world(tmp_path_factory) -> dict[str, Any]:
    w = _seed(_world(_settings(tmp_path_factory.mktemp("sweep"))))
    _apart(w, "floor", w["floor3"])
    return w


@pytest.fixture()
def own(tmp_path) -> dict[str, Any]:
    """The same world for a test that writes."""
    return _seed(_world(_settings(tmp_path)))


# ---------------------------------------------------------------- 1. the sweeps

def _values(w: dict[str, Any]) -> dict[str, list[str]]:
    """What stands for each path parameter: the closed thing first, then an open one."""
    cams = w["cams"]
    return {"camera_id": [cams["cam3"], cams["cam2"]], "recorder_id": [CLOSED, w["main"]], "rid": [CLOSED], "floor_id": [w["floor3"], w["floor2"]], "site_id": [w["site"]],
            "building_id": [w["building"]], "case_id": [w["case"], w["snap_case"]], "version_id": [w["versions"][w["floor3"]]], "event_id": ["e3", "erec-shut"],
            "incident_id": ["ishut", "irec"], "rule_id": ["rshut"], "job_id": ["x-shut"], "view_id": ["vshared"], "notification_id": ["n-cam", "n-rec"], "change_id": ["ch1"],
            "item_id": [w["snaps"]["cam3"]]}


def _urls(w: dict[str, Any], method: str) -> list[tuple[str, str]]:
    values, out = _values(w), []
    for m, path in app_routes(w["app"]):
        names = re.findall(r"{(\w+)(?::\w+)?}", path)
        if m != method or any(n not in values for n in names):
            continue
        for i in range(max([len(values[n]) for n in names] or [1])):
            url = path
            for n in names:
                url = re.sub(r"{%s(?::\w+)?}" % n, values[n][min(i, len(values[n]) - 1)], url)
            out.append((path, url))
    return out


@pytest.fixture(scope="module")
def reads(world) -> dict[str, dict[str, tuple[int, str]]]:
    """url -> person -> (status, text) for every read route that can be asked with what the world holds."""
    w, out = world, {}
    c = TestClient(w["app"], raise_server_exceptions=False)  # one answer that fails its own schema in this bare world must not end the sweep
    for _path, url in _urls(w, "GET"):
        out[url] = {}
        for u in ("free", "full", "shut", "view", "apart"):
            r = c.get(API + url, headers=as_user(u))
            out[url][u] = (r.status_code, r.text)
    return out


# A closed source may still be named here, each for its reason (docs/changes/PAGE-ACCESS-2770-SWEEP.md, "What stays"):
STAYS = {
    "/exports": "the person's own job, made while the camera was open; its file is refused",
    "/exports/x-shut": "the same job",
}


def test_no_read_answer_names_a_closed_source(world, reads):
    cam = world["cams"]["cam3"]
    leaks, named = [], set()
    of_the_camera = (CAM_NAME, cam, '"e3"', '"a3"')
    for url, got in reads.items():
        for u in ("shut", "view", "apart"):
            status, text = got[u]
            # a refusal may repeat the id the request itself used; a name, never. A deny on a camera leaves its recorder open
            marks = (CAM_NAME,) if status >= 400 else of_the_camera
            if u != "apart":
                marks += (REC_NAME,) if status >= 400 else (REC_NAME, f'"{CLOSED}"', "erec-shut", "closed-host")
            hits = [m for m in marks if m in text]
            if hits and (u == "apart" or url not in STAYS):
                leaks.append((u, status, url, hits))
        if got["free"][0] < 400 and any(m in got["free"][1] for m in (REC_NAME, CAM_NAME, cam, f'"{CLOSED}"', "erec-shut")):
            named.add(url)
    assert not leaks, "\n".join(map(str, leaks))
    # the sweep is worth something: these answers name the closed source to a person who may see it
    for must in ("/cameras", "/events", "/events/windows", "/recorders", "/nvr/recorders", "/nvr/cameras", "/nvr/changes", "/rules/alerts", "/views", "/occupancy/mappings", "/recording-proof",
                 "/recording-proof/month", "/reports/viewing", "/equipment-register", "/storage/recordings-by-camera", "/devices/camera-card/sources", "/setup/state", "/rules",
                 f"/floors/{world['floor3']}/map", f"/plan-versions/{world['versions'][world['floor3']]}/diff"):
        assert must in named, must
    assert len(reads) > 600 and len(named) > 45, (len(reads), len(named))


# what is read a second later differs by itself: clocks, counters, "answered from the cache", who is asking
VOLATILE = [(re.compile(p), r) for p, r in (
    (r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)", "T"), (r'"correlation_id": ?"\w+"', ""), (r"\d+\.\d{2,}", "F"), (r"dev-(?:free|full)", "U"), (r'"(?:free|full)"', "U"),
    (r"\d+(?:\.\d+)? [GMT]B", "SIZE"), (r":\s?\d{8,}\b", ":N"), (r'"is_self": ?\w+', ""), (r'"me": ?(?:true|false),?', ""), (r'"cached": ?\w+,?', ""), (r'"generated_local": ?"[^"]*"', ""), (r'"server_time_ms": ?\d+', ""), (r'"uid": ?"b\d+"', ""))]
COUNTERS = ("/health", "/system/performance", "/storage/local")  # the machine and the process now: connections, requests, free disk


def _still(text: str) -> str:
    for rx, to in VOLATILE:
        text = rx.sub(to, text)
    return re.sub(r",\s*}", "}", text)


def test_a_choice_that_closes_nothing_changes_no_answer(reads):
    differ = []
    for url, got in reads.items():
        (sa, a), (sb, b) = got["free"], got["full"]
        # the action log of the second reading holds one line more: the first person's export of it
        if url in ("/me", "/exports", "/views", "/audit/export.csv") or url.endswith(".pdf") or url.startswith(COUNTERS):
            assert sa == sb, url
        elif sa != sb or _still(a) != _still(b):
            differ.append((url, sa, sb))
    assert not differ, differ


def test_every_write_that_names_a_closed_recorder_or_camera_is_refused(own):
    """The path alone decides: no body, no confirmation, no device - and nothing reaches the route."""
    w, c, wrong, n = own, own["c"], [], 0
    for method in ("POST", "PUT", "PATCH", "DELETE"):
        for path, url in _urls(w, method):
            if not re.search(r"{(recorder_id|camera_id)", path) or not (f"/{CLOSED}" in url or f"/{w['cams']['cam3']}" in url):
                continue
            n += 1
            r = c.request(method, API + url, headers=as_user("shut"), **({"json": {}} if method != "DELETE" else {}))
            if r.status_code != 403 or r.json()["code"] not in ("recorder_closed", "forbidden"):
                wrong.append((method, url, r.status_code, r.text[:120]))
    assert not wrong, "\n".join(map(str, wrong))
    assert n > 40, n
    with _read(w) as conn:
        assert conn.execute("SELECT name FROM recorders WHERE id = ?", (CLOSED,)).fetchone()[0] == REC_NAME


# ---------------------------------------------------------------- 2. one by one

def _json(w: dict[str, Any], url: str, user: str) -> Any:
    r = w["c"].get(API + url, headers=as_user(user))
    assert r.status_code == 200, (url, user, r.text[:300])
    return r.json()


def test_rows_without_a_camera_follow_their_recorder(world):
    """The event list, its facets and counts, the windows, the rule alerts, the shift summary's own reader."""
    w = world
    want = {"free": {"e2", "e3", "efar", "esys", "erec-main", "erec-shut"}, "shut": {"e2", "efar", "esys", "erec-main"}, "view": {"e2", "esys"}}
    for u, ids in want.items():
        assert {e["id"] for e in _json(w, "/events", u)["events"]} == ids, u
        assert sum(t["count"] for t in _json(w, "/events/facets", u)["types"]) == len(ids), u
        assert _json(w, "/events/summary", u)["today"]["total"] <= len(ids), u
    assert {a["id"] for a in _json(w, "/rules/alerts", "shut")["alerts"]} == {"a-sys", "a2", "a-erec-main"}
    assert {a["id"] for a in _json(w, "/rules/alerts", "view")["alerts"]} == {"a-sys", "a2"}, "saved views reach no recorder's own rows"
    assert _json(w, f"/events?recorder_id={w['main']}", "shut")["events"]
    assert w["c"].get(f"{API}/events?recorder_id={CLOSED}", headers=as_user("shut")).status_code == 403
    with _read(w) as conn:
        for u, closed_rec, own_rec in (("free", True, True), ("full", True, True), ("shut", False, True), ("view", False, False)):
            sc = row_scope(conn, _p(u), "events.read")
            assert (sc.allows_row(None, CLOSED), sc.allows_row(None, w["main"]), sc.allows_row(None, None)) == (closed_rec, own_rec, True), u
            assert sc.everything is (u in ("free", "full")), u


def test_one_persons_answer_is_never_another_persons(world):
    """The event centre keeps the last windows in memory: the key carries the reader's recorders."""
    w = world
    for a, b in (("free", "shut"), ("shut", "free"), ("free", "view")):
        first, second = _json(w, "/events?limit=77", a), _json(w, "/events?limit=77", b)
        assert ("erec-shut" in {e["id"] for e in first["events"]}) is (a == "free") and ("erec-shut" in {e["id"] for e in second["events"]}) is (b == "free")
    a, b = _json(w, "/storage/recordings-by-camera", "free"), _json(w, "/storage/recordings-by-camera", "shut")
    assert len(a["cameras"]) == len(b["cameras"]) + 1 and CAM_NAME not in json.dumps(b), "the day's report is kept once for everybody"


def test_a_page_of_a_recorder_says_no_and_its_neighbour_yes(world):
    w, c = world, world["c"]
    for url in (f"/recorders/{CLOSED}", f"/recorders/{CLOSED}/connection", f"/recorders/{CLOSED}/health", f"/storage?recorder_id={CLOSED}", f"/nvr/cameras?recorder_id={CLOSED}",
                f"/nvr/changes?recorder_id={CLOSED}"):
        r = c.get(API + url, headers=as_user("shut"))
        assert r.status_code == 403 and r.json()["code"] == "recorder_closed", url
        assert c.get(API + url, headers=as_user("free")).status_code != 403, url
        assert c.get(API + url.replace(CLOSED, w["main"]), headers=as_user("shut")).status_code != 403, url
        if not url.startswith("/nvr/ch") and not url.startswith("/nvr/cam"):
            assert c.get(API + url.replace(CLOSED, w["main"]), headers=as_user("view")).status_code == 403, f"a person limited to views administers no recorder: {url}"
    changes = {u: {x["id"] for x in _json(w, "/nvr/changes", u)["changes"]} for u in ("free", "shut", "view")}
    assert changes == {"free": {"ch1", "ch-main", "ch-cam2"}, "shut": {"ch-main", "ch-cam2"}, "view": {"ch-cam2"}}
    assert {x["camera_id"] for x in _json(w, "/nvr/cameras", "view")["cameras"]} == {w["cams"]["cam2"]}
    assert {r["id"] for r in _json(w, "/recorders", "shut")["recorders"]} == {w["main"]} and {r["id"] for r in _json(w, "/recorders", "free")["recorders"]} >= {w["main"], CLOSED}
    with _read(w) as conn:
        assert conn.execute("SELECT 1 FROM audit_log WHERE decision = 'denied' AND reason = 'recorder_closed' AND actor_user_id = 'dev-shut' LIMIT 1").fetchone()


def test_the_first_recorder_closed_closes_what_belongs_to_it_without_naming_it(own):
    """Routes that mean the first recorder when none is named: refused, never answered from another recorder in silence."""
    w, c = own, own["c"]
    _choose(w["settings"], "user", "dev-shut", each={w["main"]: SHUT, CLOSED: FULL, "other": {"live": True}})
    for url in ("/storage", "/nvr/connection", "/nvr/system", "/nvr/notify"):
        r = c.get(API + url, headers=as_user("shut"))
        assert r.status_code == 403 and r.json()["code"] == "recorder_closed", (url, r.status_code, r.text[:200])
    health = json.dumps(_json(w, "/health", "shut")["capabilities"])
    assert w["main"] not in health
    r = c.post(f"{API}/cameras", json={"channel": 9, "alias": "חדשה"}, headers=as_user("shut"))
    assert r.status_code == 403 and r.json()["code"] == "recorder_closed"


def test_settings_lists_keep_what_the_person_was_not_shown(own):
    """A save replaces a list whole; the part a limited manager did not see stays."""
    w, c, shut, open_ = own, own["c"], own["cams"]["cam3"], own["cams"]["cam2"]
    from smplwise.services import recorder_health as rh
    from smplwise.services import recording_proof as rp

    assert c.put(f"{API}/recording-proof/settings", json={rp.EXCLUDED_KEY: [shut]}).status_code == 200
    got = _json(w, "/recording-proof/settings", "shut")
    assert shut not in json.dumps(got)
    r = c.put(f"{API}/recording-proof/settings", json={rp.EXCLUDED_KEY: [open_]}, headers=as_user("shut"))
    assert r.status_code == 200 and shut not in r.text, r.text
    with _read(w) as conn:
        assert set(rp.load(conn)[rp.EXCLUDED_KEY]) == {shut, open_}
    assert c.put(f"{API}/recorder-health/settings", json={rh.CONTINUOUS_KEY: [CLOSED]}).status_code == 200
    r = c.put(f"{API}/recorder-health/settings", json={rh.CONTINUOUS_KEY: [w["main"]]}, headers=as_user("shut"))
    assert r.status_code == 200 and f'"{CLOSED}"' not in r.text, r.text
    with _read(w) as conn:
        assert set(rh.thresholds(conn)[rh.CONTINUOUS_KEY]) == {CLOSED, w["main"]}


def test_readers_of_the_whole_installation(own, monkeypatch):
    """Cases, incidents, reports, exports: what the person holds over the installation stops at his recorders."""
    from smplwise.services import incidents as inc

    w, c, shut = own, own["c"], own["cams"]["cam3"]
    items = json.dumps(_json(w, f"/cases/{w['case']}", "shut"))
    assert shut not in items and CAM_NAME not in items and w["cams"]["cam2"] in items
    r = c.post(f"{API}/cases/{w['case']}/items", json={"kind": "event", "event_id": "erec-shut"}, headers=as_user("shut"))
    assert r.status_code == 403, r.text
    assert c.post(f"{API}/cases/{w['case']}/items", json={"kind": "event", "event_id": "erec-main"}, headers=as_user("shut")).status_code == 201
    assert c.put(f"{API}/incidents/settings", json={"settings": {inc.ENABLED: True}}).status_code == 200
    listed = {u: {i["id"] for i in _json(w, "/incidents", u)["incidents"]} for u in ("free", "shut")}
    assert listed == {"free": {"ishut", "irec"}, "shut": set()}, listed
    for iid in ("ishut", "irec"):
        assert c.get(f"{API}/incidents/{iid}", headers=as_user("shut")).status_code in (403, 404)
        assert c.post(f"{API}/incidents/{iid}/ack", headers=as_user("shut")).status_code in (403, 404)
    for iid, u in (("x-free", "shut"), ("x-shut", "shut")):
        assert c.get(f"{API}/exports/{iid}/download", headers=as_user(u)).status_code == 403
    now = now_iso()
    for url in ("/exports", "/exports/estimate"):
        assert c.post(f"{API}{url}", json={"camera_id": shut, "from_at": now, "to_at": now}, headers=as_user("shut")).status_code == 403, url
    assert c.post(f"{API}/playback/sessions", json={"camera_id": shut, "start_at": now}, headers=as_user("shut")).status_code == 403
    assert c.post(f"{API}/playback/groups", json={"camera_ids": [w["cams"]["cam2"], shut], "start_at": now}, headers=as_user("shut")).status_code == 403
    assert c.get(f"{API}/reports/handover.pdf", headers=as_user("shut")).json()["code"] == "recorder_closed", "the hand-over document is one paper about everything"
    w["app"].state.settings = replace(w["app"].state.settings, go2rtc_url="http://go2rtc.test:1984")
    r = c.post(f"{API}/media/streams/sync?force=true", headers=as_user("shut"))
    assert r.status_code == 403 and r.json()["code"] == "recorder_closed", "writing every stream again cuts everybody who watches the closed recorder"
    with _read(w) as conn:
        channel = {x["id"]: x["channel"] for x in conn.execute("SELECT id, channel FROM cameras").fetchall()}
    names = {"shut": f"smplwise_{CLOSED}_ch{channel[shut]}_sub", "open": f"smplwise_{w['main']}_ch{channel[w['cams']['cam2']]}_sub", "foreign": "door_station"}

    class Go2rtc:
        def __init__(self, _settings: Any) -> None: ...

        def list_streams(self) -> dict[str, Any]:
            return {n: g2.StreamInfo(name=n, sources=["rtsp://cam.test/1"], online=True) for n in names.values()}

        def info(self) -> dict[str, Any]:
            return {"version": "1"}

    monkeypatch.setattr(g2, "Go2rtc", Go2rtc)
    got = {u: _json(w, "/media/streams", u) for u in ("free", "shut")}
    assert {u: {s["name"] for s in a["streams"]} for u, a in got.items()} == {"free": {names["shut"], names["open"]}, "shut": {names["open"]}}
    assert {a["foreign_streams"] for a in got.values()} == {1}, "a closed recorder's stream is not counted as somebody else's"


def _apart(w: dict[str, Any], scope: str = "camera", scope_id: str | None = None) -> None:
    """`apart`: every permission over the installation, and a deny on the camera cam3 (or on a place of it)."""
    w["c"].get(f"{API}/me", headers=as_user("apart"))
    _binding(w["settings"], "apart", "allp", "installation", "*")
    _binding(w["settings"], "apart", "allp", scope, scope_id or w["cams"]["cam3"], effect="deny")
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("UPDATE cameras SET source_ref = ? WHERE id = ?", (CAM_NAME, w["cams"]["cam3"]))  # the camera of the zone mapping `zshut`


def test_an_incident_follows_the_readers_cameras(own):
    """An incident is read at its floor, and at the camera it started at: a deny on that camera and a recorder choice that closes it count
    the same. What a person opens himself never disappears into an incident that is not his to read."""
    from smplwise.services import incidents as inc
    from smplwise.services.notify_visibility import Reach

    w, c, cam = own, own["c"], own["cams"]["cam3"]
    _apart(w)
    assert c.put(f"{API}/incidents/settings", json={"settings": {inc.ENABLED: True}}).status_code == 200
    with Database(w["settings"].db_path).connection() as conn:
        anchor = conn.execute("SELECT id FROM map_anchors WHERE resource_id = ? AND effective_to IS NULL", (cam,)).fetchone()[0]
        _row(conn, "incidents", id="iplain", status="open", source="event", source_ref="gone", title=CAM_NAME, opened_at=now_iso(), opened_by="system", last_trigger_at="2026-01-01T00:00:00Z",
             facts_json=json.dumps({"cameras": [], "detector": {"kind": "camera", "id": cam, "name": CAM_NAME}}))  # a camera on no floor, its event deleted
        rows = {i: {"subject_kind": "incident", "subject_id": i, "source": "incident.opened", "origin_json": json.dumps({"incident_id": i})} for i in ("ishut", "irec")}
        told = {u: {i for i, r in rows.items() if Reach(conn, _p(u)).can_see(r)} for u in ("free", "apart", "shut")}
    assert told == {"free": {"ishut", "irec"}, "apart": {"irec"}, "shut": set()}
    listed = {u: {i["id"] for i in _json(w, "/incidents", u)["incidents"]} for u in ("free", "apart", "shut")}
    assert listed == {"free": {"ishut", "irec", "iplain"}, "apart": {"irec"}, "shut": set()}, listed
    assert {u: set(_json(w, "/incidents/summary", u)["open_ids"]) for u in listed} == listed
    for u in ("apart", "shut"):
        for iid in ("ishut", "iplain"):
            assert c.get(f"{API}/incidents/{iid}", headers=as_user(u)).status_code == 403, (u, iid)
        for body in ({"anchor_id": anchor}, {"event_id": "e3"}):
            r = c.post(f"{API}/incidents", json=body, headers=as_user(u))
            assert r.status_code == 403 and CAM_NAME not in r.text, (u, body, r.text)
        mine = {}
        for turn, merged in (("first", False), ("again", True)):
            r = c.post(f"{API}/incidents", json={"floor_id": w["floor3"], "title": u}, headers=as_user(u))
            assert r.status_code == 201 and r.json()["merged"] is merged and CAM_NAME not in r.text, (u, turn, r.text)
            mine[turn] = r.json()["incident"]["id"]
        assert mine["first"] == mine["again"] != "ishut"
        for body in ({"event_id": "e3"}, {"anchor_id": anchor}):  # somebody else adds what the camera saw to that incident
            r = c.post(f"{API}/incidents", json=body, headers=as_user("free"))
            assert r.json()["merged"] is True and r.json()["incident"]["id"] == mine["first"], r.text
        whole, his = _json(w, f"/incidents/{mine['first']}", "free"), c.get(f"{API}/incidents/{mine['first']}", headers=as_user(u))
        assert his.status_code == 200 and not {m for m in (CAM_NAME, cam, '"e3"') if m in his.text}, u
        added = {k: [(x["text"], x["ref_id"]) for x in d["steps"] if x["kind"] == "event_added"] for k, d in (("whole", whole), ("his", his.json()))}
        assert len(added["whole"]) == 3 and sum(CAM_NAME in x[0] for x in added["whole"]) == 2, added
        assert added["his"] == [added["whole"][0], (None, None), (None, None)], "the step stays, the camera is not named"
        with Database(w["settings"].db_path).connection() as conn:
            conn.execute("UPDATE incidents SET last_trigger_at = '2026-01-01T00:00:00Z' WHERE id = ?", (mine["first"],))


def test_a_plan_comparison_names_the_readers_cameras(own):
    w, url = own, f"/plan-versions/{own['versions'][own['floor3']]}/diff"
    _apart(w)
    got = {u: _json(w, url, u)["anchors"] for u in ("free", "full", "apart", "shut")}
    assert got["free"] == got["full"] and CAM_NAME in json.dumps(got["free"], ensure_ascii=False)
    for u in ("apart", "shut"):
        assert CAM_NAME not in json.dumps(got[u], ensure_ascii=False) and w["cams"]["cam3"] not in json.dumps(got[u]), u
        assert {k: got[u][k] for k in ("total", "carried", "needs_alignment")} == {k: got["free"][k] for k in ("total", "carried", "needs_alignment")}, "publishing moves every item"


def test_acknowledging_a_row_of_a_closed_recorder(own):
    c = own["c"]
    assert c.post(f"{API}/rules/alerts/a-erec-shut/ack", headers=as_user("shut")).json()["code"] == "recorder_closed"
    assert c.post(f"{API}/events/erec-shut/ack", headers=as_user("shut")).status_code == 403
    assert c.post(f"{API}/rules/alerts/a-erec-main/ack", headers=as_user("shut")).status_code == 200
    assert c.post(f"{API}/events/erec-main/ack", headers=as_user("shut")).status_code == 200


def test_without_recordings_there_is_no_recording_link_and_no_clip(world):
    w, c, cam = world, world["c"], world["cams"]["cam2"]
    h, at = as_user("norec"), "2026-12-20T10:00:00Z"
    assert c.get(f"{API}/media/live/{cam}", headers=h).status_code == 200 and _json(w, "/events", "norec")["events"]
    for url in (f"/cameras/{cam}/recordings?date=2026-12-20", f"/cameras/{cam}/frame?at={at}", "/exports", "/playback/sessions", f"/frigate/{w['main']}/cameras/{cam}/clip.mp4?start=1&end=2"):
        assert c.get(API + url, headers=h).status_code == 403, url
    assert c.post(f"{API}/playback/sessions", json={"camera_id": cam, "start_at": at}, headers=h).status_code == 403


def _case_files(w: dict[str, Any]) -> tuple[str, bytes]:
    """The case with two pictures gets a preserved clip of an open camera, an imported clip and an imported picture; returns its id and the footage."""
    s, now, data, case = w["settings"], now_iso(), b"\x00\x00\x00\x18ftypisom" + b"FOOTAGE" * 40, w["snap_case"]
    job = ex.job_dir(s, "jcase")
    job.mkdir(parents=True)
    (job / "clip.mp4").write_bytes(data)
    folder = s.data_dir / "imported" / ("a" * 64)
    for rel, raw in (("clips/x.mp4", data), ("snapshots/x.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 32)):
        (folder / rel).parent.mkdir(parents=True)
        (folder / rel).write_bytes(raw)
    with Database(s.db_path).connection() as conn:
        _row(conn, "export_jobs", id="jcase", owner_user_id="dev-joni", owner_username="joni", camera_id=w["cams"]["cam2"], camera_name="c", requested_from=now, requested_to=now, state="done",
             payload_json=json.dumps({"files": [], "output": "clip.mp4", "output_name": "clip.mp4", "sha256": "0" * 64}), created_at=now, updated_at=now)
        for iid, kind, more in (("own-clip", "clip", {"camera_id": w["cams"]["cam2"], "export_job_id": "jcase"}), ("bookmark", "clip", {"camera_id": w["cams"]["cam2"]}),
                                ("imp-clip", "clip", {"file_path": f"imported/{'a' * 64}/clips/x.mp4"}), ("imp-pic", "snapshot", {"file_path": f"imported/{'a' * 64}/snapshots/x.jpg"})):
            if iid.startswith("imp"):
                more |= {"file_sha256": "0" * 64, "origin_json": json.dumps({"bundle_sha256": "a" * 64})}
            _row(conn, "case_items", id=iid, case_id=case, kind=kind, from_at=now, to_at=now, added_by="dev-joni", created_at=now, **more)
    return case, data


def test_without_recordings_the_file_of_a_case_holds_pictures_and_no_footage(own):
    """Contract decision 4: without recordings there is no clip of a case either - in a ZIP made by the person or by somebody else, or
    as the file of one item. The pictures of the case stay."""
    w, c = own, own["c"]
    case, data = _case_files(w)
    made, held = {}, {}
    for u in ("free", "norec"):
        r = c.post(f"{API}/cases/{case}/bundle", headers=as_user(u))
        assert r.status_code == 201, r.text
        made[u] = r.json()
        got = c.get(f"{API}/cases/{case}/bundles/{made[u]['name']}", headers=as_user(u))
        assert got.status_code == 200, (u, got.text)
        z = zipfile.ZipFile(io.BytesIO(got.content))
        held[u] = {n for n in z.namelist() if z.read(n) == data}
        assert sum(n.startswith("snapshots/") for n in z.namelist()) == 3, u
        items = {i["item_id"] for i in json.loads(z.read("manifest.json"))["items"]}
        assert "bookmark" in items and ({"own-clip", "imp-clip"} <= items) is (u == "free"), "a time range without a copy is not footage"
        time.sleep(1.1)  # the name of a ZIP is its second
    assert len(held["free"]) == 2 and not held["norec"], held
    assert (made["free"]["hidden_items"], made["norec"]["hidden_items"]) == (0, 2), "what is left out is counted"
    r = c.get(f"{API}/cases/{case}/bundles/{made['free']['name']}", headers=as_user("norec"))
    assert r.status_code == 403, "a ready ZIP that holds footage"
    for iid, want in (("imp-clip", {"free": 200, "norec": 403}), ("imp-pic", {"free": 200, "norec": 200}), (w["snaps"]["cam2"], {"free": 200, "norec": 200})):
        assert {u: c.get(f"{API}/cases/{case}/items/{iid}/file", headers=as_user(u)).status_code for u in want} == want, iid
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("DELETE FROM case_items WHERE id IN ('own-clip', 'imp-clip')")
    r = c.get(f"{API}/cases/{case}/bundles/{made['free']['name']}", headers=as_user("norec"))
    assert r.status_code == 403, "the ZIP keeps what it was made with, whatever the case holds today"
    assert c.get(f"{API}/cases/{case}/bundles/{made['free']['name']}", headers=as_user("full")).status_code == 200


def test_the_dry_run_of_a_rule_replays_only_what_the_person_may_read(own):
    w, c, now = own, own["c"], now_iso()
    with Database(w["settings"].db_path).connection() as conn:
        conn.execute("UPDATE events SET occurred_at = ?", (now,))
    body = {"rule": {"name": "x", "trigger": {"types": []}, "scope": {}, "window": {}, "cooldown_s": 0, "actions": []}, "hours": 24}
    got = {}
    for u in ("free", "full", "shut", "view"):
        r = c.post(f"{API}/rules/dry-run", json=body, headers=as_user(u))
        assert r.status_code == 200, r.text
        d = r.json()
        got[u] = {x["event_id"] for x in d["would_fire"]}
        assert d["evaluated"] == len(got[u]) + len(d["suppressed"]) + d["not_matched"], u
        assert d["evaluated"] == len(_json(w, "/events", u)["events"]), (u, "the counts follow the event list")
    assert {"e3", "erec-shut", "erec-main", "e2"} <= got["free"] == got["full"]
    assert got["shut"] == got["free"] - {"e3", "erec-shut"}
    assert "e2" in got["view"] and not {"e3", "erec-shut"} & got["view"]


def test_the_health_report_names_no_closed_source(own, monkeypatch):
    """The report writes names into its sentences: a failed stream sync, a warranty that ends."""
    from smplwise.services import autosync

    w, c, shut = own, own["c"], own["cams"]["cam3"]
    monkeypatch.setitem(autosync.STREAM_FAILURES, CLOSED, {"code": "timeout", "streams": 2, "of": 6, "at": now_iso()})
    monkeypatch.setitem(autosync.STREAM_FAILURES, w["main"], {"code": "timeout", "streams": 1, "of": 6, "at": now_iso()})
    ends = time.strftime("%Y-%m-%d", time.localtime(time.time() + 5 * 86400))
    assert c.put(f"{API}/equipment-register/camera/{shut}", json={"warranty_until": ends}).status_code == 200
    for url in ("/health/report", "/health/summary", "/health", "/readiness"):
        free, mine = c.get(API + url, headers=as_user("free")).text, c.get(API + url, headers=as_user("shut")).text
        assert not any(x in mine for x in (REC_NAME, CAM_NAME, shut, f'"{CLOSED}"', f"stream_sync_{CLOSED}")), url
        if url == "/health/report":
            assert REC_NAME in free and '"stream_sync' in mine, "the open recorder's own line stays"
    assert CAM_NAME in c.get(f"{API}/health/report", headers=as_user("free")).text


# ---- messages

def test_who_is_told_about_a_closed_source(own):
    """One rule (`notify_visibility.Reach.can_see`) stands behind the inbox, push, e-mail, WhatsApp and the wall."""
    from smplwise.services.notify_visibility import Reach

    w = own
    want = {"free": {"n-cam", "n-rec", "n-main"}, "full": {"n-cam", "n-rec", "n-main"}, "shut": {"n-main"}, "view": set()}
    with _read(w) as conn:
        rows = {r["id"]: r for r in conn.execute("SELECT * FROM notifications WHERE id LIKE 'n-%'").fetchall()}
        for u, ids in want.items():
            reach = Reach(conn, _p(u))
            assert {i for i, r in rows.items() if reach.can_see(r)} == ids, u
    log = {u: {d["notification_id"] for d in _json(w, "/notify/deliveries", u)["deliveries"]} for u in ("free", "shut")}
    assert log["free"] == {"n-cam", "n-rec", "n-main"} and log["shut"] == {"n-main"}, "the manager's delivery log carries the titles"


# ---- who works out his rights by himself

def test_the_implied_right_to_automate_doors_follows_the_pages(own):
    from smplwise.services import door_automation as da

    w, s = own, own["settings"]
    with _read(w) as conn:
        assert da._implied(conn, _p("free")) == da._implied(conn, _p("full")) == "installation"
    _choose(s, "user", "dev-full", mode="only", open=[WALL])
    with _read(w) as conn:
        assert da._implied(conn, _p("full")) is None and not da.may_automate(conn, _p("full")) and da._implied(conn, _p("free")) == "installation"


def test_routes_that_find_their_caller_by_themselves_pass_the_page_gate(own):
    """routers/presence.py resolves its caller without auth.shared_steps."""
    w, c = own, own["c"]
    _choose(w["settings"], "user", "dev-full", mode="only", open=[WALL])
    for url in ("/presence/people", "/presence/settings", "/presence/devices"):
        r = c.get(API + url, headers=as_user("full"))
        assert r.status_code == 403 and r.json()["code"] == "page_closed", (url, r.status_code, r.text[:200])
        assert c.get(API + url, headers=as_user("free")).status_code != 403 or c.get(API + url, headers=as_user("free")).json()["code"] != "page_closed"


def test_a_role_on_one_floor_does_not_open_the_recorder_its_installation_role_closes(own):
    """Two roles: the installation-wide one is narrowed, a second one without a choice stands on one floor. The recorder belongs to the installation."""
    from smplwise.services.page_sources import Sources

    w, s = own, own["settings"]
    w["c"].get(f"{API}/me", headers=as_user("two"))
    _binding(s, "two", "allp", "installation", "*")
    _binding(s, "two", "operator", "floor", w["floor2"])
    _choose(s, "role", "allp", each={w["main"]: FULL, CLOSED: SHUT})
    with _read(w) as conn:
        src = Sources(conn, _p("two"))
        assert src.limited and not src.recorder(CLOSED, "system.configure", "events.read") and src.recorder(w["main"], "system.configure")
        assert src.closed_recorders("events.read") == {CLOSED} and not row_scope(conn, _p("two"), "events.read").allows_row(None, CLOSED)


# ---------------------------------------------------------------- 3. the cameras without a recorder

from test_camera_card import CARD, cam_app  # noqa: E402,F401 - fixtures
from test_devices import dev_app  # noqa: E402,F401
from test_ha_camera_live import ENTITY, _no_real_dns, enable, live  # noqa: E402,F401
from test_intercom import camera_feed, fake_go2rtc, feed  # noqa: E402,F401
from test_intercom_media import LIVE, MEDIA, fake_provider, mode, scripted_relay  # noqa: E402,F401


def _limit_other(c: TestClient, settings: Any, user: str, role: str, *, open_: bool) -> dict[str, str]:
    bind(c, settings, user, role, "installation", "*")
    with Database(settings.db_path).connection(mode="read") as conn:
        each: dict[str, Any] = {r["id"]: FULL for r in conn.execute("SELECT id FROM recorders").fetchall()}
    _choose(settings, "user", f"dev-{user}", each={**each, "other": {"live": True} if open_ else OTHER_SHUT})
    return as_user(user)


def _ws_code(c: TestClient, url: str, h: dict[str, str]) -> int:
    """The code the socket closes with; a refused one may say why in one `error` frame first (routers/media._refuse_socket) and nothing else."""
    with pytest.raises(WebSocketDisconnect) as e:
        with c.websocket_connect(url, headers=h) as ws:
            for _ in range(2):
                frame = json.loads(ws.receive_text())
                assert frame["type"] == "error" and frame["value"] in ("page_closed", "recorder_closed"), frame
    return e.value.code


def test_a_home_assistant_camera_is_the_line_of_the_cameras_without_a_recorder(live, monkeypatch):  # noqa: F811
    from smplwise.routers import media

    c, s = live.c, live.s
    assert enable(live).status_code == 200
    monkeypatch.setattr(media, "relay_ws", scripted_relay(['{"type":"mse","value":"video/mp4"}'], {}))
    yes, no = _limit_other(c, s, "olga", "operator", open_=True), _limit_other(c, s, "noah", "operator", open_=False)
    get = lambda h: c.get(f"{CARD}/resolve", params={"kind": "ha", "entity_id": ENTITY}, headers=h)  # noqa: E731
    assert get(yes).json()["state"] == "ha_live"
    r = get(no)
    assert r.status_code == 403 or (r.json()["state"] != "ha_live" and "live_path" not in r.json()), r.text
    assert c.get(f"{CARD}/still", params={"entity_id": ENTITY}, headers=no).status_code == 403
    assert _ws_code(c, f"/api/v1/media/live-ha/{ENTITY}/ws", no) == 4403
    with c.websocket_connect(f"/api/v1/media/live-ha/{ENTITY}/ws", headers=yes) as ws:
        assert json.loads(ws.receive_text())["type"] == "mse"


def test_a_station_keeps_its_door_and_its_ring_and_loses_its_picture(feed, fake_go2rtc, fake_provider, monkeypatch):  # noqa: F811
    from smplwise.routers import media

    c, s = camera_feed(feed)
    mode(c, "video_talk")
    monkeypatch.setattr(media, "relay_ws", scripted_relay(['{"type":"mse","value":"video/mp4"}'], {}))
    yes, no = _limit_other(c, s, "olga", "operator", open_=True), _limit_other(c, s, "noah", "operator", open_=False)
    a, b = c.get(MEDIA.format("entry-a"), headers=yes).json(), c.get(MEDIA.format("entry-a"), headers=no).json()
    assert a["video"]["allowed"] is True and not (b["video"] or {}).get("allowed") and not (b["video"] or {}).get("paths")
    assert b["talk"] == a["talk"] and b["listen"] == a["listen"], "the talk and the sound are not video"
    assert _ws_code(c, LIVE.format("entry-a", "sub"), no) == 4403
    with c.websocket_connect(LIVE.format("entry-a", "sub"), headers=yes) as ws:
        assert json.loads(ws.receive_text())["type"] == "mse"
    for still in ("access-control/stations/entry-a/thumbnail.jpg", "intercom/stations/entry-a/camera-snapshot.jpg"):
        assert c.get(f"/api/v1/{still}", headers=no).status_code == 403 and c.get(f"/api/v1/{still}", headers=yes).status_code != 403, still
    va, vb = (c.get("/api/v1/intercom/overview", headers=h).json() for h in (yes, no))
    assert va["door_access"] == vb["door_access"] and va["overview"]["stations"] == vb["overview"]["stations"], "who may open which door does not depend on the video line"
    assert set(vb["camera_access"].values()) == {"unavailable"} and "ready" in va["camera_access"].values()


# ---------------------------------------------------------------- 4. sockets

@pytest.mark.parametrize("url", ("/events/ws", "/ha/ws", "/intercom/ws", "/wall/ws"))
def test_a_socket_of_a_closed_page_does_not_open(world, url):
    from smplwise.services import page_routes

    w = world
    rule = page_routes.rule_for(API + url, "", "GET")
    assert rule is not None and not rule.common, f"{url} belongs to pages"
    closed = sorted(rule.pages)
    _choose(w["settings"], "user", "dev-norec", mode="except", closed=closed)
    try:
        assert _ws_code(w["c"], API + url, as_user("norec")) == 4403
    finally:
        _choose(w["settings"], "user", "dev-norec", mode="except", closed=RECORDINGS)


def test_a_service_request_gives_no_closed_camera_of_an_open_floor(s4):  # noqa: F811
    """The whole floor is open to him, one camera on it is not: it cannot be attached (which answered its name and its place), and a
    request that somebody else attached it to says "a camera" and not which one or where."""
    now = now_iso()
    with s4.db.connection() as conn:
        for rid in ("nvr-1", CLOSED):
            conn.execute("INSERT OR IGNORE INTO recorders(id, name, created_at) VALUES (?, ?, ?)", (rid, rid, now))
        for ch, (cid, rid) in enumerate((("cam-lobby-1", "nvr-1"), ("cam-other-2", CLOSED)), 31):
            _row(conn, "cameras", id=cid, recorder_id=rid, channel=ch, name_source=cid, created_at=now, updated_at=now)
        doc = json.loads(conn.execute("SELECT doc_json FROM plan_geometry WHERE id = 'geo-1'").fetchone()[0])
        for o in doc["objects"]:
            if o["id"] == "obj-boiler-1":
                o["anchor_ref"] = {"resource_type": "camera", "resource_id": "cam-other-2"}
        conn.execute("UPDATE plan_geometry SET doc_json = ? WHERE id = 'geo-1'", (json.dumps(doc, ensure_ascii=False),))
        perms = sorted({p for role in rbac.ROLES.values() for p in role})
        _row(conn, "custom_roles", id="allp", name_he="הכול", permissions_json=json.dumps(perms), created_at=now, updated_at=now)
        bump_permission_revision(conn)
    for u in ("free", "shut"):
        s4.c.get(f"{API}/me", headers=s4.h(u))
        _binding(s4.w.settings, u, "allp", "installation", "*")
    _choose(s4.w.settings, "user", "dev-shut", each={"nvr-1": FULL, CLOSED: SHUT, "other": {"live": True}})
    t, _token = s4.sent(title="המצלמה לא מסתובבת")
    url, f2 = f"{API}/tickets/{t['id']}/map-element", s4.map["f2"]
    bodies = [{"resource": {"type": "camera", "id": "cam-other-2"}}, {"element": {"floor_id": f2, "kind": "anchor", "id": "a-other-cam-55"}},
              {"element": {"floor_id": f2, "kind": "object", "id": "obj-boiler-1"}}]
    for body in bodies:
        r = s4.c.put(url, json=body, headers=s4.h("shut"))
        assert r.status_code == 422 and r.json()["code"] == "element_not_found", (body, r.text)
    assert s4.c.put(url, json={"resource": {"type": "camera", "id": "cam-lobby-1"}}, headers=s4.h("shut")).json()["element"]["name"] == "מצלמת לובי"
    for i, body in enumerate(bodies):
        mine = s4.c.put(url, json=body, headers=s4.h("free")).json()["element"]
        assert mine["x_px"] and mine["name"] == ("דוד מים" if i == 2 else "מצלמה-סודית-אחרת")
        got = s4.c.get(url, headers=s4.h("shut")).json()["element"]
        assert got["name"] == ("דוד מים" if i == 2 else "מצלמה"), "an object keeps its own name, the closed camera has none"
        assert not {"x_px", "y_px", "resource_id", "element_id"} & set(got), got
        assert s4.c.get(f"{url}/vendor.svg", headers=s4.h("shut")).status_code == 404
        assert s4.c.get(f"{url}/vendor.svg", headers=s4.h("free")).status_code == 200


def _changed(settings: Any, user: str, **choice: Any) -> None:
    """A saved choice, as routers/page_access.py saves it: the row, the revision, the person's access generation."""
    _choose(settings, "user", f"dev-{user}", **choice)
    revocation.changed([f"dev-{user}"])


def _until_closed(ws: Any, within: float) -> int:
    t0 = time.monotonic()
    while time.monotonic() - t0 < within:
        try:
            ws.receive_text()
        except WebSocketDisconnect as e:
            return e.code
    raise AssertionError(f"still open after {within} s")


def test_an_open_event_socket_narrows_and_then_closes(own):
    """The recorder is closed while the socket is open: its next row is not pushed. The page is closed: the socket ends within seconds."""
    from smplwise.services import events_ingest

    w, s = own, own["settings"]
    with w["c"].websocket_connect(f"{API}/events/ws", headers=as_user("full")) as ws:
        def push(eid: str) -> None:
            with _read(w) as conn:
                events_ingest.publish({**events_ingest.row_to_event(conn.execute("SELECT * FROM events WHERE id = ?", (eid,)).fetchone())})

        push("erec-shut")
        assert json.loads(ws.receive_text())["payload"]["id"] == "erec-shut"
        _changed(s, "full", each={w["main"]: FULL, CLOSED: SHUT})
        push("erec-shut")
        push("e3")
        push("erec-main")
        assert json.loads(ws.receive_text())["payload"]["id"] == "erec-main", "the two rows of the closed recorder were skipped"
        t0 = time.monotonic()
        _changed(s, "full", mode="only", open=[WALL])
        assert _until_closed(ws, 12) == 4403 and time.monotonic() - t0 < 10


def test_a_live_view_ends_when_its_recorder_is_closed(own):
    """The relay asks its lease (services/leases.py) every second or so: the lease says no as soon as the choice moved."""
    from smplwise.services import leases

    w, s, cam = own, own["settings"], own["cams"]["cam3"]
    lease = leases.CameraLease(w["app"].state.db, _p("full"), cam, "video.live")
    assert lease.allowed_now() is True and not lease.should_stop()
    _changed(s, "full", each={w["main"]: FULL, CLOSED: SHUT})
    assert lease.should_stop() is True and lease.allowed_now() is False


def test_every_socket_route_asks_the_page_gate():
    """A new WebSocket route must build a `SocketGate`, or be named here with its reason."""
    here = Path(pa.__file__).resolve().parent.parent
    bare = [p.name for p in sorted((here / "routers").rglob("*.py")) if ".websocket(" in (text := p.read_text(encoding="utf-8")) and "SocketGate(" not in text]
    assert bare == []
