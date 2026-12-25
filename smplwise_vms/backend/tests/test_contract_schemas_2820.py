"""CONTRACT-SCHEMAS-CATCH-UP-2820: four schemas of contracts/schemas say what the server answers.

Real answers of the real routes and sockets are held against the schema, and the fields of the schema against the response models, so that a
field one answer leaves out is compared as well. The live messages have no model: their types are also read out of the code that sends them.
Fakes only: no recorder, no Home Assistant, no media relay."""
from __future__ import annotations

import datetime as dt
import re
from pathlib import Path

import pytest
from conftest import as_user, png_bytes, seed_tree
from fastapi.testclient import TestClient
from test_contract_examples_2820 import CONTRACTS, problems, read

from smplwise.main import create_app
from smplwise.routers import playback as playback_routes
from smplwise.services import events_ingest, ha_sync, intercom_sync, user_events
from smplwise.services import playback as pb
from smplwise.services.rbac_admin import BindingBody
from smplwise.wire import access_bindings, anchors
from smplwise.wire import playback as playback_wire

API = "/api/v1"
PACKAGE = Path(__file__).resolve().parents[1] / "smplwise"


def schema(name):
    return read(CONTRACTS / "schemas" / f"{name}.schema.json")


def fits(name, *docs):
    s = schema(name)
    for doc in docs:
        assert problems(doc, s, s) == [], doc


@pytest.fixture()
def c(settings):
    return TestClient(create_app(settings))


def ok(r, status=200):
    assert r.status_code == status, r.text
    return r.json()


def camera(c, n=1):
    return ok(c.post(f"{API}/cameras", json={"channel": n, "alias": f"camera {n}"}), 201)["id"]


# ---------------------------------------------------------------- the fields

def test_the_schemas_have_the_fields_of_the_response_models():
    for part, model in ((schema("map-anchor"), anchors.Anchor), (schema("map-anchor")["properties"]["position"], anchors.AnchorPosition),
                        (schema("playback-session"), playback_wire.PlaybackSession),
                        (schema("playback-session")["properties"]["capabilities"], playback_wire.PlaybackCapabilities),
                        (schema("rbac-binding"), access_bindings.BindingCreated)):
        assert set(part["properties"]) == set(model.model_fields), model.__name__
        # `revision` comes with a new binding and not in the list
        needed = {k for k, f in model.model_fields.items() if f.is_required()} - ({"revision"} if model is access_bindings.BindingCreated else set())
        assert set(part["required"]) == needed, model.__name__


def test_the_schema_has_the_scopes_the_server_takes():
    pattern = BindingBody.model_json_schema()["properties"]["scope_type"]["pattern"]
    assert set(schema("rbac-binding")["properties"]["scope_type"]["enum"]) == set(pattern.strip("^$()").split("|"))


# ---------------------------------------------------------------- the answers

def test_the_answers_of_the_map_anchors(c):
    floor = seed_tree(c)["floor2"]
    asset = c.post(f"{API}/floors/{floor}/plan-assets", files={"file": ("plan.png", png_bytes(), "image/png")}).json()
    version = c.post(f"{API}/floors/{floor}/plan-versions", json={"asset_id": asset["id"]}).json()
    ok(c.post(f"{API}/plan-versions/{version['id']}/publish"))
    path = f"{API}/floors/{floor}/anchors"
    short = ok(c.post(path, json={"resource_type": "camera", "resource_id": camera(c), "x": 0.3, "y": 0.4}), 201)
    full = ok(c.post(path, json={"resource_type": "camera", "resource_id": camera(c, 2), "x": 0.6, "y": 0.4, "rotation_degrees": 90, "field_of_view_degrees": 100, "label": "Lobby", "label_pos": "top",
                                 "coverage_radius": 0.2, "coverage_polygon": [[0.6, 0.4], [0.7, 0.3], [0.7, 0.5]], "level_id": "l1", "mount_height_m": 3.2, "tilt_deg": -15}), 201)
    changed = ok(c.patch(f"{API}/map-anchors/{full['id']}", json={"revision": full["revision"], "x": 0.5, "field_of_view_degrees": None}))
    listed = ok(c.get(path))["anchors"]
    assert len(listed) == 2
    fits("map-anchor", short, full, changed, *listed)


def test_the_answers_of_the_bindings(c):
    floor = seed_tree(c)["floor2"]
    for name in ("dana", "omer"):
        c.get(f"{API}/me", headers=as_user(name))  # the user row
    body = {"subject_kind": "user", "subject_id": "dev-dana", "role_id": "editor", "scope_type": "floor", "scope_id": floor}
    made = ok(c.post(f"{API}/access/bindings", json=body), 201)
    until = ok(c.post(f"{API}/access/bindings", json={**body, "subject_id": "dev-omer", "role_id": "viewer", "scope_type": "camera", "scope_id": camera(c), "effect": "deny", "expires_at": "2099-01-01T00:00:00Z"}), 201)
    listed = ok(c.get(f"{API}/access/bindings"))["bindings"]
    assert "revision" in made and len(listed) >= 3
    fits("rbac-binding", made, until, *listed)


@pytest.mark.parametrize("scope", ["entity", "case"])
def test_the_gap_in_the_scopes_is_still_there(c, scope):
    """The schema tells it. The day the server takes one of them, the schema and its description change."""
    r = c.post(f"{API}/access/bindings", json={"subject_kind": "user", "subject_id": "dev-joni", "role_id": "viewer", "scope_type": scope, "scope_id": "x"})
    assert r.status_code == 422 and scope in schema("rbac-binding")["description"]


def test_the_answers_of_a_playback_session(c, monkeypatch):
    monkeypatch.setattr(playback_routes, "ensure_nvr", lambda *a, **k: None)
    monkeypatch.setattr(playback_routes, "ensure_capability", lambda *a, **k: None)
    monkeypatch.setattr(playback_routes, "_segment_for", lambda _s, _c, _cam, start, _tz: (start, start + dt.timedelta(hours=1)))
    monkeypatch.setattr(pb, "_create_stream", lambda _s, session, _start: setattr(session, "stream", "fake"))
    monkeypatch.setattr(pb, "_delete_stream", lambda _s, name: None)
    cam = camera(c)
    with c.app.state.db.connection() as conn:
        conn.execute("UPDATE cameras SET main_track = 101 WHERE id = ?", (cam,))
    path = f"{API}/playback/sessions"
    try:
        made = ok(c.post(path, json={"camera_id": cam, "start_at": "2026-09-17T08:00:00Z"}), 201)
        one = f"{path}/{made['id']}"
        # 23:30 UTC is the hour that the clock change of that night repeats
        moved = ok(c.post(f"{one}/seek", json={"start_at": "2026-10-24T23:30:00Z"}))
        assert "clock_change_note" in moved and "moved_to_next_segment" in made
        fits("playback-session", made, moved, ok(c.get(one)), *ok(c.get(path))["sessions"])
        for state in schema("playback-session")["properties"]["state"]["enum"]:
            pb.REGISTRY.sessions[made["id"]].state = state
            fits("playback-session", ok(c.get(one)))
    finally:
        pb.REGISTRY.sessions.clear()


def test_every_state_of_a_session_is_in_the_schema():
    code = "".join((PACKAGE / p).read_text(encoding="utf-8") for p in ("services/playback.py", "routers/playback.py"))
    states = set(re.findall(r'session\.state = "(\w+)"', code)) | pb.TERMINAL_STATES | {"creating"}
    assert states == set(schema("playback-session")["properties"]["state"]["enum"])


# ---------------------------------------------------------------- the live messages

def test_the_messages_of_the_sockets(c):
    floor = seed_tree(c)["floor2"]
    c.get(f"{API}/me", headers=as_user("wall"))
    ok(c.post(f"{API}/wall/profiles", json={"user_id": "dev-wall", "title": "Lobby", "floor_id": floor}), 201)
    seen = {}

    def hear(path, send=None, **kw):
        with c.websocket_connect(f"{API}{path}", **kw) as ws:
            if send:
                send()
            seen[path] = ws.receive_json()

    hear("/events/ws", lambda: events_ingest.publish({"id": "e1", "camera_id": None, "occurred_at": "2026-09-17T08:00:00Z"}))
    hear("/ha/ws", lambda: ha_sync.publish({"type": "schedules_changed"}))
    hear("/intercom/ws", lambda: intercom_sync.publish({"type": "intercom_refresh", "sequence": 7}))
    hear("/me/ws")
    hear("/wall/ws", headers=as_user("wall"))
    assert {p: m["type"] for p, m in seen.items()} == {"/events/ws": "event_added", "/ha/ws": "schedules_changed", "/intercom/ws": "intercom_refresh", "/me/ws": "hello", "/wall/ws": "hello"}
    fits("event-envelope", *seen.values())
    assert {p for p, m in seen.items() if "received_at" not in m} == {"/me/ws", "/wall/ws"}
    assert {p for p, m in seen.items() if "subscription_id" not in m} == {"/wall/ws"}


SENT = [r'publish[(,]\s*\{"type": "(\w+)"', r'frames\.append\(\{"type": "(\w+)"', r'_frames\([^\n]*?\[\{"type": "(\w+)"', r'user_events\.publish\(\w+, "(\w+)"',
        r'"_type"(?:\] = |, )"(\w+)"', r'"version": 1, "type": "(\w+)"']
SOCKETS = ("routers/me.py", "routers/wall.py", "routers/access_control_ws.py")


def test_every_type_that_the_code_sends_is_in_the_schema():
    sent = set()
    for path in PACKAGE.rglob("*.py"):
        code = path.read_text(encoding="utf-8")
        for pattern in SENT:
            sent |= set(re.findall(pattern, code))
        if path.relative_to(PACKAGE).as_posix() in SOCKETS:
            for one, other in re.findall(r'(?:send|envelope)\("(\w+)"(?: if [^,]+ else "(\w+)")?', code):
                sent |= {one, other} - {""}
    assert sent == set(schema("event-envelope")["properties"]["type"]["enum"])


def test_the_gap_in_the_live_messages_is_told():
    s = schema("event-envelope")
    for name in ("camera_health_changed", "session_state_changed", "job_progress", "plan_published"):
        assert name in s["description"] and name not in s["properties"]["type"]["enum"]
