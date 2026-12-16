"""SUPPORT-WINDOW-2670: a time-limited support window for the installer - the tests that try to break it.

What must hold: only a system administrator opens a window; the installer reaches the window's own routes and nothing else (every HTTP
route and every socket of the product is tried, so a new route is refused by default); nothing made inside the window outlives it; the
end is judged on every request, on an open socket and on a running picture, whatever happens to the clock; everything is in the audit
log under the installer's own name. Fakes only: no device, no site."""
from __future__ import annotations

import dataclasses
import json
import sqlite3
import threading
import time

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from test_local_auth_inventory import _concrete, http_routes
from test_local_identity import GOOD, GOOD2, Lx
from test_remote_access import ORIGIN, PUBLIC_ON_REMOTE
from smplwise.db import new_id, now_iso, permission_revision
from smplwise.services import ha_user_auth as hua
from smplwise.services import support_windows as sw

WHO = "Acme Installations"
API = "/arx/api/v1"


class Clock:
    """The wall clock and the monotonic clock of the product, moved apart on purpose."""

    def __init__(self, monkeypatch):
        self.wall = 0.0
        self.mono = 0.0
        real_wall, real_mono = time.time, time.monotonic
        monkeypatch.setattr(time, "time", lambda: real_wall() + self.wall)
        monkeypatch.setattr(sw, "_mono", lambda: real_mono() + self.mono)

    def passes(self, seconds: float) -> None:
        self.wall += seconds
        self.mono += seconds


class Sx(Lx):
    def __init__(self, settings, tmp_path, monkeypatch, **over):
        super().__init__(settings, tmp_path, monkeypatch, **over)
        self.clock = Clock(monkeypatch)
        self.enable()

    def open(self, expect: int = 201, **body):
        r = self.admin.post("/api/v1/support-windows", json={"name": WHO, "duration": "2h", **body})
        assert r.status_code == expect, r.text
        return r.json()

    @staticmethod
    def token_of(opened: dict) -> str:
        return opened["link"]["path"].split("t=", 1)[1].split("&", 1)[0]

    def installer(self, **body) -> tuple[dict, TestClient]:
        opened = self.open(**body)
        assert self.set_password(self.token_of(opened)).status_code == 200
        c = self.remote()
        r = self.sign_in(c, opened["window"]["username"])
        assert r.status_code == 200, r.text
        return opened, c

    def view(self) -> dict:
        r = self.admin.get("/api/v1/support-windows")
        assert r.status_code == 200, r.text
        return r.json()

    def end(self, window_id: str):
        return self.admin.post(f"/api/v1/support-windows/{window_id}/end")

    def uid(self) -> str:
        return self.rows("SELECT user_id FROM support_windows ORDER BY opened_at DESC")[0]["user_id"]


@pytest.fixture()
def sx(settings, tmp_path, monkeypatch):
    a = Sx(settings, tmp_path, monkeypatch)
    yield a
    hua.reset_for_tests()


def _refused(r) -> bool:
    return r.status_code in (401, 403)


# ---------------------------------------------------------------- 1. opening

def test_nothing_is_open_until_a_manager_opens(sx):
    v = sx.view()
    assert v["open"] is None and v["recent"] == [] and v["can_open"] is True and v["sign_in_enabled"] is True
    assert "support_window_open" not in sx.admin.get("/api/v1/me").json()


def test_only_a_system_administrator_opens_one(sx):
    body = {"name": WHO, "duration": "2h"}
    assert sx.remote().post(f"{API}/support-windows", json=body).status_code == 401
    for role in ("viewer", "operator", "site_admin"):
        _created, c = sx.ready(f"u-{role.replace('_', '-')}", role)
        for method, path in (("GET", "/support-windows"), ("POST", "/support-windows"), ("POST", "/support-windows/x/end"), ("POST", "/support-windows/x/link")):
            r = c.request(method, API + path, json=body if path == "/support-windows" and method == "POST" else None)
            assert r.status_code == 403, (role, method, path, r.status_code)
    assert sx.rows("SELECT * FROM support_windows") == []


def test_the_answer_holds_a_one_time_link_and_a_user_of_its_own(sx):
    opened = sx.open(duration="1d")
    w = opened["window"]
    assert w["name"] == WHO and w["duration"] == "1d" and w["live"] is False and w["diagnostics"] is False and w["opened_by"] == "joni"
    assert 86400 - 60 < w["remaining_s"] <= 86400
    assert opened["link"]["path"].startswith("/arx/#/welcome?t=")
    users = sx.rows("SELECT * FROM users WHERE id LIKE 'l\\_%' ESCAPE '\\'")
    assert len(users) == 1 and users[0]["display_name"] == WHO and users[0]["username"] == w["username"]
    assert sx.rows("SELECT * FROM bindings WHERE subject_id = ?", (users[0]["id"],)) == [], "no permission at all without the live picture"
    dump = json.dumps([sx.rows("SELECT * FROM support_windows"), sx.rows("SELECT * FROM audit_log")])
    assert sx.token_of(opened) not in dump


def test_one_window_at_a_time(sx):
    first = sx.open()
    assert sx.open(expect=409)["code"] == "support_window_open"
    assert sx.end(first["window"]["id"]).status_code == 200
    sx.open()


def test_a_wrong_request_opens_nothing(sx):
    for body in ({"duration": "3h"}, {"duration": "365d"}, {"name": ""}, {"name": "a\x00b"}, {"name": "x" * 61}, {"ends_at": "2099-01-01T00:00:00Z"},
                 {"role_id": "operator"}):
        r = sx.admin.post("/api/v1/support-windows", json={"name": WHO, "duration": "2h", **body})
        assert r.status_code == 422, (body, r.status_code)
        if "name" in body:  # the name the service refuses itself: the one field-error envelope (ADR-019), no legacy `details.field`
            d = r.json()["details"]
            assert d.get("fields") == ["name"] and "field" not in d, (body, d)
    assert sx.rows("SELECT * FROM support_windows") == []


def test_the_products_own_sign_in_is_never_turned_on_by_it(sx):
    sx.enable(False)
    v = sx.view()
    assert v["sign_in_enabled"] is False and v["can_open"] is False
    assert sx.open(expect=409)["code"] == "local_identity_off"
    assert sx.view()["sign_in_enabled"] is False


# ---------------------------------------------------------------- 2. inside the window

def test_the_installer_sees_the_technical_data_and_the_time_left(sx):
    _opened, c = sx.installer()
    me = c.get(f"{API}/me").json()
    assert me["user"]["display_name"] == WHO and me["support_window"]["live"] is False and me["support_window"]["diagnostics"] is False
    assert 0 < me["support_window"]["remaining_s"] <= 7200
    assert me["permissions_any"] == [] and me["bindings"] == []
    s = c.get(f"{API}/support-window/session").json()
    assert s["name"] == WHO and 0 < s["remaining_s"] <= 7200
    t = c.get(f"{API}/support-window/technical")
    assert t.status_code == 200, t.text
    d = t.json()
    assert {"version", "checks", "recorders", "cameras", "checked_at", "status"} <= set(d)
    assert any(k["id"] == "db" for k in d["checks"])


def test_the_technical_data_has_no_people_addresses_or_meta(sx):
    sx.admin.post("/api/v1/cameras", json={"channel": 5, "alias": "Gate"})
    _opened, c = sx.installer()
    d = c.get(f"{API}/support-window/technical").json()
    assert [x["name"] for x in d["cameras"]] == ["Gate"]
    assert set(d["cameras"][0]) <= {"id", "name", "channel", "recorder_id", "recorder_name", "status", "enabled", "last_seen_at"}
    for k in d["checks"]:
        assert set(k) == {"id", "label", "status", "level", "detail"}, k
    text = json.dumps(d, ensure_ascii=False)
    for secret in ("nvr-placeholder.test", "joni", "dana"):
        assert secret not in text, secret


def test_every_http_route_outside_the_scope_is_refused(sx):
    """Every route-method of the product, so a route added later is refused until somebody puts it on the list on purpose."""
    from smplwise.remote_channel import BLOCKED_ON_REMOTE

    _opened, c = sx.installer(live=True, diagnostics=True)
    # routes that never look at a product session: another credential decides (a notice screen's address, a phone's own token, the
    # platform's bearer token). The installer holds none of those and is answered like anybody without one
    other_credential = {("POST", "/api/v1/auth/session"): "remote_login_required"}
    leaks = []
    seen = set()
    tried = 0
    for method, full in http_routes(sx.app):
        rest = full[len("/api/v1"):] if full.startswith("/api/v1/") else None
        if (method, rest) in sw.ALLOWED_TEMPLATES:
            seen.add((method, rest))
            continue
        if rest is None or (method, full) in PUBLIC_ON_REMOTE:
            continue
        tried += 1
        r = c.request(method, "/arx" + _concrete(full))
        if r.status_code == 403 and r.json().get("code") == "support_window_scope":
            continue
        if r.status_code == 404 and any(full == p or full.startswith(p + "/") for p in BLOCKED_ON_REMOTE):
            continue  # the remote channel's own uniform answer for a local-only route
        code = r.json().get("code") if r.status_code in (401, 404) else None
        if code is not None and code == (other_credential.get((method, full)) or ("not_found" if full.startswith("/api/v1/notices/display/") else "device_token_invalid")):
            anonymous = TestClient(sx.app, base_url="https://testserver").request(method, "/arx" + _concrete(full))
            if (anonymous.status_code, anonymous.json().get("code")) == (r.status_code, code):
                continue
        leaks.append((method, full, r.status_code, r.text[:120]))
    assert tried > 1400
    assert seen == set(sw.ALLOWED_TEMPLATES), "every entry of the allow-list names a real route"
    assert leaks == [], "\n".join(map(str, leaks[:40]))


def test_every_socket_outside_the_scope_is_refused(sx):
    from fastapi.routing import APIWebSocketRoute
    from test_plan_routes_unique import _routers

    _opened, c = sx.installer(live=True)
    paths = sorted({"/api/v1" + r.path for router in _routers().values() for r in router.routes if isinstance(r, APIWebSocketRoute)})
    assert len(paths) >= 8, paths
    for full in paths:
        if full == "/api/v1/media/live/{camera_id}/ws":
            continue
        frames = []
        with pytest.raises(WebSocketDisconnect) as e:
            with c.websocket_connect("/arx" + _concrete(full), headers=ORIGIN) as ws:
                while True:
                    frames.append(ws.receive_text())
        assert all(json.loads(f).get("type") == "error" for f in frames), (full, frames[:1])
        assert e.value.code in (1000, 1006, 4401, 4403, 4404), (full, e.value.code)


def test_path_tricks_do_not_widen_the_scope(sx):
    _opened, c = sx.installer(live=True)
    for path in ("/me/prefs", "/me/../settings", "/me%2f..%2fsettings", "//settings", "/support-window/../settings", "/support-window/technical/../../settings",
                 "/ME", "/me/", "/support-windows", "/support-windows/", "/media/live/x", "/settings?x=/me", "/support-window/session/x",
                 "/auth/second-factor/users", "/auth/second-factor/disable", "/auth/sessions"):
        for method in ("GET", "POST", "PUT", "PATCH", "DELETE"):
            r = c.request(method, API + path, follow_redirects=False)
            assert r.status_code in (307, 403, 404, 405), (method, path, r.status_code, r.text[:80])


def test_the_installers_own_routes_answer_nobody_else(sx):
    """An administrator (local channel) and an ordinary product user (remote channel) are refused there, each refusal is written down,
    and none of them ends or reads the window from that side; without a session the answer is the remote channel's 401."""
    opened = sx.open(diagnostics=True)
    _created, maria = sx.ready("maria", "operator")
    own = (("GET", "/support-window/session"), ("GET", "/support-window/technical"), ("POST", "/support-window/technical/check"),
           ("POST", "/support-window/diagnostics"), ("POST", "/support-window/finish"))
    for client, base in ((sx.admin, "/api/v1"), (maria, API)):
        for method, path in own:
            r = client.request(method, base + path)
            assert r.status_code == 403 and r.json()["code"] == "support_window_only", (base, method, path, r.status_code, r.text[:120])
    for method, path in own:
        assert sx.remote().request(method, API + path).status_code == 401, (method, path)
    rows = sx.rows("SELECT actor_user_id, reason, request_id FROM audit_log WHERE action = 'support.window.refused' AND decision = 'denied'")
    assert len(rows) == 2 * len(own) and {r["reason"] for r in rows} == {"not_installer"} and all(r["request_id"] for r in rows)
    assert sx.view()["open"]["id"] == opened["window"]["id"], "still open"

def test_the_installer_cannot_extend_widen_or_make_anything_that_outlives_the_window(sx):
    opened, c = sx.installer()
    wid, uid = opened["window"]["id"], sx.uid()
    tries = [("POST", "/support-windows", {"name": "me", "duration": "1w"}), ("POST", f"/support-windows/{wid}/link", None),
             ("POST", f"/support-windows/{wid}/end", None),
             ("POST", "/identity/local-users", {"username": "second", "display_name": "Second", "role_id": "viewer"}),
             ("PUT", f"/identity/local-users/{uid}/role", {"role_id": "operator"}), ("POST", f"/identity/local-users/{uid}/link", {"purpose": "reset"}),
             ("POST", "/access/bindings", {"subject_kind": "user", "subject_id": uid, "role_id": "operator", "scope_type": "installation", "scope_id": "*"}),
             ("PUT", "/auth/local/password", {"current": GOOD, "new": GOOD2}), ("POST", "/auth/passkeys/register/options", {}),
             ("POST", "/auth/device-keys/challenge", {}), ("POST", "/auth/app/refresh-tokens", {}),
             ("POST", "/presence/devices", {"name": "x", "platform": "android", "install_id": "i"}),
             ("POST", "/push/subscriptions", {"endpoint": "https://push.test/x", "keys": {"p256dh": "x", "auth": "y"}}), ("GET", "/auth/tokens", None)]
    for method, path, body in tries:
        r = c.request(method, API + path, json=body)
        assert r.status_code == 403 and r.json()["code"] == "support_window_scope", (method, path, r.status_code, r.text[:120])
    assert len(sx.rows("SELECT * FROM users WHERE id LIKE 'l\\_%' ESCAPE '\\'")) == 1
    for table in ("auth_webauthn_credentials", "mobile_devices", "push_subscriptions"):
        assert sx.rows(f"SELECT * FROM {table} WHERE user_id = ?", (uid,)) == [], table


def test_the_session_never_lasts_longer_than_the_window(sx):
    opened, _c = sx.installer()
    ends = sw.epoch(opened["window"]["ends_at"])
    rows = sx.rows("SELECT expires_at, idle_expires_at FROM auth_local_sessions")
    assert rows and all(sw.epoch(r["expires_at"]) <= ends + 1 and sw.epoch(r["idle_expires_at"]) <= ends + 1 for r in rows)
    links = sx.rows("SELECT expires_at FROM auth_local_links")
    assert links and all(sw.epoch(r["expires_at"]) <= ends + 1 for r in links)


# ---------------------------------------------------------------- 3. the end

def test_after_the_end_time_every_door_is_shut_without_any_worker(sx):
    opened, c = sx.installer(live=True, diagnostics=True)
    assert c.get(f"{API}/support-window/technical").status_code == 200
    sx.clock.passes(7200 - 30)
    assert c.get(f"{API}/support-window/technical").status_code == 200, "still open"
    sx.clock.passes(31)
    for method, path in (("GET", "/me"), ("GET", "/support-window/session"), ("GET", "/support-window/technical"), ("POST", "/support-window/technical/check"),
                         ("POST", "/support-window/diagnostics"), ("GET", "/cameras"), ("GET", "/settings")):
        assert _refused(c.request(method, API + path)), (method, path)
    assert sx.sign_in(sx.remote(), opened["window"]["username"]).status_code == 401, "the right password, after the end"
    assert sx.view()["open"] is None


def test_a_link_not_used_in_time_is_dead(sx):
    opened = sx.open()
    sx.clock.passes(7201)
    r = sx.set_password(sx.token_of(opened))
    assert r.status_code == 401 and r.json()["code"] == "link_invalid"


def test_the_worker_closes_it_and_leaves_nothing_behind(sx):
    sx.installer(live=True)
    uid = sx.uid()
    assert sw.tick(sx.db, sx.settings) == 0
    sx.clock.passes(7201)
    assert sw.tick(sx.db, sx.settings) == 1
    row = sx.rows("SELECT * FROM support_windows")[0]
    assert row["ended_reason"] == "time" and row["ended_at"]
    user = sx.rows("SELECT * FROM users WHERE id = ?", (uid,))[0]
    assert user["active"] == 0 and user["deleted_at"] and user["display_name"] == WHO, "the name stays for the audit log"
    assert sx.rows("SELECT * FROM auth_local_sessions WHERE revoked_at IS NULL AND user_id = ?", (uid,)) == []
    assert sx.rows("SELECT * FROM auth_local_links WHERE used_at IS NULL AND invalidated_at IS NULL AND user_id = ?", (uid,)) == []
    assert sx.rows("SELECT * FROM bindings WHERE revoked_at IS NULL AND subject_id = ?", (uid,)) == []
    assert sw.tick(sx.db, sx.settings) == 0, "once"


def test_the_manager_ends_it_at_once(sx):
    opened, c = sx.installer()
    other = sx.remote()
    assert sx.sign_in(other, opened["window"]["username"]).status_code == 200
    r = sx.end(opened["window"]["id"])
    assert r.status_code == 200 and r.json()["ended_reason"] == "manager", r.text
    for client in (c, other):
        assert _refused(client.get(f"{API}/support-window/session")) and _refused(client.get(f"{API}/me"))
    assert sx.sign_in(sx.remote(), opened["window"]["username"]).status_code == 401
    assert sx.set_password(sx.token_of(opened)).status_code == 401
    assert sx.end(opened["window"]["id"]).status_code == 409, "already ended"
    assert sx.admin.post(f"/api/v1/support-windows/{opened['window']['id']}/link").status_code == 409


def test_the_live_picture_may_ask_whether_the_video_service_is_up_and_only_with_the_live_picture(sx):
    """Real-backend walk 15.12: the live player asks `GET /health/video` when its stream closes right after it opened (the shared
    video-service watch, every signed-in user; no address, no credential). With the live picture ticked that read belongs to it; without
    the live picture it stays outside the window - refused and written down like any other area."""
    _o, c = sx.installer(live=True)
    r = c.get("/arx/api/v1/health/video")
    assert r.status_code == 200, r.text
    assert set(r.json()) >= {"state", "configured"} and "url" not in r.text.lower()
    assert c.post("/arx/api/v1/support-window/finish").status_code == 200  # one window at a time: the next one opens after this
    _o2, c2 = sx.installer()
    r = c2.get("/arx/api/v1/health/video")
    assert r.status_code == 403 and r.json()["code"] == "support_window_scope", r.text
    rows = sx.rows("SELECT * FROM audit_log WHERE action = 'support.window.refused' AND reason = 'scope'")
    assert any(json.loads(x["details_json"]).get("area") == "health" for x in rows)


def test_the_installer_may_finish_early_and_only_that(sx):
    _opened, c = sx.installer()
    assert c.post(f"{API}/support-window/finish").status_code == 200
    assert _refused(c.get(f"{API}/me"))
    assert sx.rows("SELECT ended_reason FROM support_windows")[0]["ended_reason"] == "installer"


def test_signing_out_does_not_end_the_window(sx):
    opened, c = sx.installer()
    assert c.delete(f"{API}/auth/session").status_code in (200, 204)
    assert c.get(f"{API}/me").status_code == 401
    assert sx.sign_in(c, opened["window"]["username"]).status_code == 200


def test_turning_the_products_sign_in_off_ends_the_window(sx):
    _opened, c = sx.installer()
    sx.enable(False)
    assert _refused(c.get(f"{API}/me"))
    sx.enable(True)
    assert sx.view()["open"] is None and sx.rows("SELECT ended_reason FROM support_windows")[0]["ended_reason"] == "sign_in_off"


# ---------------------------------------------------------------- 4. the clock

def test_a_clock_set_back_does_not_extend_the_window(sx):
    opened, c = sx.installer(live=True)
    sx.clock.passes(3600)
    assert c.get(f"{API}/support-window/session").json()["remaining_s"] <= 3601
    sx.clock.wall -= 30 * 86400  # a month back; the counter keeps going
    assert c.get(f"{API}/support-window/session").json()["remaining_s"] <= 3601
    sx.clock.passes(3601)
    assert _refused(c.get(f"{API}/support-window/session")) and _refused(c.get(f"{API}/me"))
    assert sx.sign_in(sx.remote(), opened["window"]["username"]).status_code == 401
    assert sw.tick(sx.db, sx.settings) == 1


def test_a_clock_set_back_and_a_restart_do_not_extend_it_either(sx):
    _opened, c = sx.installer()
    sx.clock.passes(7000)
    sw.tick(sx.db, sx.settings)  # the worker notes the time it has seen
    sx.clock.wall -= 86400
    sw.reset_for_tests()  # what a restart leaves: only the database
    r = c.get(f"{API}/support-window/session")
    assert r.status_code == 200 and r.json()["remaining_s"] <= 201
    sx.clock.passes(201)
    assert _refused(c.get(f"{API}/support-window/session"))


def test_a_clock_set_forward_closes_it_for_good(sx):
    _opened, c = sx.installer()
    sx.clock.wall += 86400
    assert _refused(c.get(f"{API}/support-window/session"))
    assert sw.worker_due(), "the worker sees it within a second, from memory alone"
    sx.clock.wall -= 86400
    assert _refused(c.get(f"{API}/support-window/session")), "seen closed stays closed"
    assert sw.worker_due() and sw.tick(sx.db, sx.settings) == 1
    assert not sw.worker_due()


def test_the_database_itself_refuses_an_extension_or_a_reopening(sx):
    opened = sx.open()
    with sqlite3.connect(sx.settings.db_path) as raw:
        with pytest.raises(sqlite3.IntegrityError):
            raw.execute("UPDATE support_windows SET ends_at = '2099-01-01T00:00:00Z'")
    sx.end(opened["window"]["id"])
    with sqlite3.connect(sx.settings.db_path) as raw:
        with pytest.raises(sqlite3.IntegrityError):
            raw.execute("UPDATE support_windows SET ended_at = NULL")


def test_an_unreadable_table_refuses(sx, monkeypatch):
    _opened, c = sx.installer()
    quiet = TestClient(sx.app, headers=ORIGIN, raise_server_exceptions=False, cookies=c.cookies)

    def broken(*a, **k):
        raise sqlite3.OperationalError("disk I/O error")

    monkeypatch.setattr(sw, "_row_of_user", broken)
    assert quiet.get(f"{API}/support-window/technical").status_code >= 400
    assert quiet.get(f"{API}/settings").status_code >= 400


# ---------------------------------------------------------------- 5. an open socket, a running picture

class _Go2rtc:
    def __init__(self, *a, **k):
        pass

    def list_streams(self):
        return {}

    def ensure_stream(self, name, src, check=None):
        return "created"

    def info(self):
        return {"version": "1.9.15"}

    def ws_url(self, name):
        return f"ws://go2rtc.test/api/ws?src={name}"

    def ws_headers(self):
        return {}


@pytest.fixture()
def live(settings, tmp_path, monkeypatch):
    from smplwise.routers import media
    from smplwise.services import live_codec as lc

    a = Sx(dataclasses.replace(settings, nvr_host="nvr.local", nvr_user="u", nvr_password="p", go2rtc_url="http://go2rtc.test:1984"), tmp_path, monkeypatch)
    a.cam = a.admin.post("/api/v1/cameras", json={"channel": 5, "alias": "Gate"}).json()
    a.stopped = threading.Event()
    a.started = threading.Event()
    monkeypatch.setattr(media.g2, "Go2rtc", _Go2rtc)

    async def relay(websocket, upstream_url, headers, on_down, should_stop=None, on_text=None, **_kw):
        import asyncio

        a.started.set()
        for _ in range(400):  # the watch loop of the real relay, faster
            if should_stop():
                a.stopped.set()
                return "stopped"
            await asyncio.get_running_loop().run_in_executor(None, time.sleep, 0.02)  # (Lx makes asyncio.sleep return at once)
        return "client_closed"

    monkeypatch.setattr(media, "relay_ws", relay)
    media.REGISTRY.sessions.clear()
    lc.BUDGET.held.clear()
    yield a
    media.REGISTRY.sessions.clear()
    lc.BUDGET.held.clear()
    hua.reset_for_tests()


def _watch(live, c, during) -> int | None:
    try:
        with c.websocket_connect(f"{API}/media/live/{live.cam['id']}/ws", headers=ORIGIN) as ws:
            assert live.started.wait(5)
            during()
            while True:
                ws.receive_text()
    except WebSocketDisconnect as exc:
        return exc.code


def test_the_live_picture_only_when_the_manager_allowed_it(live):
    _opened, c = live.installer()
    with pytest.raises(WebSocketDisconnect) as e:
        with c.websocket_connect(f"{API}/media/live/{live.cam['id']}/ws", headers=ORIGIN) as ws:
            while True:
                ws.receive_text()
    assert e.value.code in (4401, 4403)
    assert not live.started.is_set()
    for path in (f"/cameras/{live.cam['id']}/snapshot.jpg", f"/media/live/{live.cam['id']}", "/cameras"):
        assert c.get(API + path).json()["code"] == "support_window_scope", path


def test_a_running_picture_ends_at_the_end_time_without_the_worker(live):
    _opened, c = live.installer(live=True)
    code = _watch(live, c, lambda: live.clock.passes(7201))
    assert live.stopped.is_set() and code in (4403, 1000), code
    stop = live.rows("SELECT * FROM audit_log WHERE action = 'video.live.stop'")
    assert len(stop) == 1 and json.loads(stop[0]["details_json"])["reason"] in ("access_lost", "stopped")


def test_a_running_picture_ends_when_the_manager_ends_the_window(live):
    opened, c = live.installer(live=True)
    code = _watch(live, c, lambda: live.end(opened["window"]["id"]))
    assert live.stopped.is_set() or code is not None
    assert code in (4401, 4403, 1000, 1006, 1008), code


def test_a_running_picture_ends_although_the_database_cannot_be_read(live, monkeypatch):
    _opened, c = live.installer(live=True)

    def during():
        def broken(*a, **k):
            raise sqlite3.OperationalError("disk I/O error")

        monkeypatch.setattr(sw, "_row_of_user", broken)
        live.clock.passes(7201)

    _watch(live, c, during)
    assert live.stopped.is_set()


# ---------------------------------------------------------------- 6. nobody else can use the pieces

def test_the_general_user_screen_cannot_change_the_installers_user(sx):
    sx.open()
    uid = sx.uid()
    listed = sx.admin.get("/api/v1/identity/local-users?include_deleted=true").json()["users"]
    assert uid not in [u["id"] for u in listed]
    assert uid not in sx.admin.get("/api/v1/identity/local-users/export").text
    tries = [("PATCH", "", {"display_name": "x"}), ("DELETE", "", None), ("PUT", "/role", {"role_id": "operator"}), ("POST", "/link", {"purpose": "first_login"}),
             ("PUT", "/password", {"password": GOOD2}), ("POST", "/unlock", None), ("PUT", "/ha-link", {"ha_user_id": "u-viewer"}),
             ("PUT", "/passkey-only", {"on": True}), ("GET", "", None), ("GET", "/passkeys", None)]
    for method, tail, body in tries:
        r = sx.admin.request(method, f"/api/v1/identity/local-users/{uid}{tail}", json=body)
        assert r.status_code == 409 and r.json()["code"] == "support_window_user", (method, tail, r.status_code, r.text[:160])
    r = sx.admin.post("/api/v1/access/bindings", json={"subject_kind": "user", "subject_id": uid, "role_id": "operator", "scope_type": "installation",
                                                       "scope_id": "*", "effect": "allow"})
    assert r.status_code == 409 and r.json()["code"] == "support_window_user", r.text
    assert sx.rows("SELECT * FROM bindings WHERE subject_id = ?", (uid,)) == []


def _bind_behind(sx, uid: str, role: str) -> None:
    with sx.db.connection() as conn:
        conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                     "VALUES (?, 'user', ?, ?, 'installation', '*', 'allow', ?, 'test', ?)", (new_id(), uid, role, permission_revision(conn), now_iso()))


def test_the_internal_role_is_no_role_for_anybody_else(sx):
    from smplwise.rbac import Principal, permissions_anywhere

    assert sw.ROLE_LIVE not in json.dumps(sx.admin.get("/api/v1/access/roles").json())
    sx.create("maria")
    maria = sx.rows("SELECT id FROM users WHERE username = 'maria'")[0]["id"]
    for uid in (maria, "u-viewer"):
        r = sx.admin.post("/api/v1/access/bindings", json={"subject_kind": "user", "subject_id": uid, "role_id": sw.ROLE_LIVE, "scope_type": "installation",
                                                           "scope_id": "*", "effect": "allow"})
        assert r.status_code == 422, r.text
    with sx.db.connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id IN (?, 'u-viewer')", (maria,))
    for uid in (maria, "u-viewer"):
        _bind_behind(sx, uid, sw.ROLE_LIVE)  # written behind the routes' back (a hand edit, an older archive)
        with sx.db.connection(mode="read") as conn:
            assert permissions_anywhere(conn, Principal(user_id=uid, username="", display_name="", source="")) == []


def test_a_role_written_for_the_installer_behind_the_routes_back_gives_nothing(sx):
    from smplwise.rbac import Principal, permissions_anywhere

    _opened, c = sx.installer()
    uid = sx.uid()
    for role in ("operator", "site_admin", "system_admin"):
        _bind_behind(sx, uid, role)
    with sx.db.connection(mode="read") as conn:
        assert permissions_anywhere(conn, Principal(user_id=uid, username="", display_name="", source="local")) == []
    r = c.get(f"{API}/cameras")
    assert r.status_code == 403 and r.json()["code"] == "support_window_scope"


# ---------------------------------------------------------------- 7. the record

def test_everything_is_in_the_audit_log_under_the_installers_name_and_the_manager_sees_a_summary(sx):
    opened, c = sx.installer(diagnostics=True)
    uid = sx.uid()
    assert c.get(f"{API}/support-window/technical").status_code == 200
    assert c.post(f"{API}/support-window/technical/check").status_code == 200
    f = c.post(f"{API}/support-window/diagnostics")
    assert f.status_code == 200 and "attachment" in f.headers["content-disposition"]
    for _ in range(5):
        assert c.get(f"{API}/settings").status_code == 403
    own = [r["action"] for r in sx.rows("SELECT action FROM audit_log WHERE actor_user_id = ? ORDER BY rowid", (uid,))]
    for action in ("auth.local.sign_in.succeeded", "support.technical.viewed", "support.technical.checked", "support.diagnostics.downloaded", "support.window.refused"):
        assert action in own, (action, own)
    assert own.count("support.window.refused") == 1, "the same refusal is written once in a while, not on every try"
    refused = sx.rows("SELECT * FROM audit_log WHERE action = 'support.window.refused' AND actor_user_id = ?", (uid,))[0]
    assert refused["decision"] == "denied" and refused["request_id"] and {"area": "settings", "method": "GET"}.items() <= json.loads(refused["details_json"]).items()
    for r in sx.rows("SELECT actor_username FROM audit_log WHERE actor_user_id = ?", (uid,)):
        assert r["actor_username"] == opened["window"]["username"]
    v = sx.view()["open"]
    assert v["summary"]["sign_ins"] == 1 and v["summary"]["first_sign_in_at"]
    assert sx.end(opened["window"]["id"]).status_code == 200
    past = sx.view()["recent"][0]
    assert past["name"] == WHO and past["ended_reason"] == "manager" and past["ended_by"] == "joni"
    s = past["summary"]
    assert s["sign_ins"] == 1 and s["checks"] == 1 and s["diagnostics"] == 1 and s["refused"] >= 1 and s["views"] >= 1
    opened_row = sx.rows("SELECT * FROM audit_log WHERE action = 'support.window.opened'")[0]
    assert opened_row["actor_username"] == "joni" and json.loads(opened_row["details_json"])["duration"] == "2h"
    assert [r["reason"] for r in sx.rows("SELECT reason FROM audit_log WHERE action = 'support.window.ended'")] == ["manager"]


def test_the_cameras_that_were_watched_are_in_the_summary(live):
    opened, c = live.installer(live=True)
    _watch(live, c, lambda: live.end(opened["window"]["id"]))
    s = live.view()["recent"][0]["summary"]
    assert [x["name"] for x in s["cameras"]] == ["Gate"]


def test_the_diagnostics_file_only_when_the_manager_allowed_it(sx, monkeypatch):
    _opened, c = sx.installer()
    r = c.post(f"{API}/support-window/diagnostics")
    assert r.status_code == 403 and r.json()["code"] == "support_window_scope"
    # the handler asks once more by itself: with the gate's list widened by mistake it still refuses, and writes the refusal down
    monkeypatch.setitem(sw.ALLOWED, ("POST", "/support-window/diagnostics"), None)
    before = len(sx.rows("SELECT * FROM audit_log WHERE action = 'support.window.refused' AND decision = 'denied'"))
    r = c.post(f"{API}/support-window/diagnostics")
    assert r.status_code == 403 and r.json()["code"] == "support_window_scope"
    assert len(sx.rows("SELECT * FROM audit_log WHERE action = 'support.window.refused' AND decision = 'denied'")) == before + 1


def test_check_again_cannot_flood_the_devices(sx):
    _opened, c = sx.installer()
    codes = [c.post(f"{API}/support-window/technical/check").status_code for _ in range(4)]
    assert codes[0] == 200 and 429 in codes


# ---------------------------------------------------------------- 8. a new link, the mark, the backup

def test_a_new_link_replaces_the_old_one_and_signs_the_old_sessions_out(sx):
    opened, c = sx.installer()
    wid = opened["window"]["id"]
    r = sx.admin.post(f"/api/v1/support-windows/{wid}/link")
    assert r.status_code == 200, r.text
    assert sx.set_password(sx.token_of(r.json()), GOOD2).status_code == 200
    assert _refused(c.get(f"{API}/me")), "a new password ends the sessions of the old one"
    c2 = sx.remote()
    assert sx.sign_in(c2, opened["window"]["username"]).status_code == 401
    assert sx.sign_in(c2, opened["window"]["username"], GOOD2).status_code == 200


def test_the_managers_see_that_a_window_is_open(sx):
    _created, maria = sx.ready("maria", "operator")
    opened = sx.open()
    me = sx.admin.get("/api/v1/me").json()
    assert me["support_window_open"]["name"] == WHO and 0 < me["support_window_open"]["remaining_s"] <= 7200
    assert "support_window_open" not in maria.get(f"{API}/me").json()
    sx.end(opened["window"]["id"])
    assert "support_window_open" not in sx.admin.get("/api/v1/me").json()


def test_a_support_window_never_travels_in_a_backup_and_a_restore_ends_the_open_one(sx):
    from smplwise.services import backup

    _opened, c = sx.installer(live=True)
    uid = sx.uid()
    sx.create("maria")
    with sx.db.connection(mode="read") as conn:
        data = backup.snapshot(conn, include_access=True, include_audit=False, include_events=False)
    text = json.dumps(data, default=str)
    assert "support_windows" not in text and uid not in text and "maria" in text
    with sx.db.connection() as conn:
        assert sw.after_restore(conn) == 1
    assert _refused(c.get(f"{API}/me"))
    assert sx.rows("SELECT ended_reason FROM support_windows")[0]["ended_reason"] == "restored"


# ---------------------------------------------------------------- 9. after the independent review (15.12)

def test_the_diagnostics_file_is_made_once_a_minute_and_outside_the_write_lock(sx, monkeypatch):
    from smplwise.services import log_export

    opened, c = sx.installer(diagnostics=True)
    uid = sx.uid()
    free: list[bool] = []
    real_build = log_export.build

    def build(*a, **k):  # is the database free for every other request while the file is made?
        raw = sqlite3.connect(sx.settings.db_path, timeout=0)
        try:
            raw.execute("BEGIN IMMEDIATE")
            raw.rollback()
            free.append(True)
        except sqlite3.OperationalError:
            free.append(False)
        finally:
            raw.close()
        return real_build(*a, **k)

    monkeypatch.setattr(log_export, "build", build)
    first = c.post(f"{API}/support-window/diagnostics")
    assert first.status_code == 200 and free == [True], (first.status_code, free)
    again = [c.post(f"{API}/support-window/diagnostics") for _ in range(3)]
    assert [r.status_code for r in again] == [429, 429, 429] and again[0].json()["code"] == "rate_limited"
    assert free == [True], "nothing is made for a refused try"
    denied = sx.rows("SELECT * FROM audit_log WHERE action = 'support.diagnostics.downloaded' AND decision = 'denied' AND actor_user_id = ?", (uid,))
    assert len(denied) == 1 and denied[0]["reason"] == "rate_limited" and denied[0]["request_id"], "one refusal row a minute, not one per try"
    sx.clock.passes(61)
    assert c.post(f"{API}/support-window/diagnostics").status_code == 200
    assert sx.end(opened["window"]["id"]).status_code == 200
    assert sx.view()["recent"][0]["summary"]["diagnostics"] == 2


def test_the_diagnostics_file_holds_only_the_allowed_checks_and_no_names_or_hosts(sx, monkeypatch):
    import logging

    from smplwise.services import health_report, support_technical

    sx.create("dana-levi", display_name="Dana Levi")
    _opened, c = sx.installer(diagnostics=True)
    log = logging.getLogger("smplwise.test.support_window")
    log.warning("user=someone.else display 'Noa Bar' from https://myhome.example.org/arx")
    log.warning("http://nvr-main.lan:8000 ConnectError")
    log.warning("the door opened for Dana Levi (dana-levi)")
    log.warning("host=gate-ctrl answered late; peer gate-ctrl.lan")
    log.warning("stream rtsp://viewer:se@qx7tail@cam-yard.lan:554/s1 failed")  # a password with an '@' in it: no tail of it is left
    real = health_report.build

    def build(*a, **k):
        rep = real(*a, **k)
        return {**rep, "checks": [*rep["checks"], {"id": "people_inside", "label": "People inside", "status": "warn", "level": "warning",
                                                     "detail": "Dana Levi is at home"}]}

    monkeypatch.setattr(health_report, "build", build)
    r = c.post(f"{API}/support-window/diagnostics")
    assert r.status_code == 200, r.text
    doc = r.json()
    text = json.dumps(doc, ensure_ascii=False)
    for private in ("someone.else", "Noa Bar", "myhome.example.org", "nvr-main.lan", "Dana Levi", "dana-levi", "gate-ctrl", "people_inside", "qx7tail",
                    "cam-yard"):
        assert private not in text, private
    ids = [ch["id"] for ch in doc["health"]["checks"]]
    assert ids and all(i in support_technical.CHECKS or i.startswith(support_technical.CHECK_PREFIXES) for i in ids), ids
    assert {"known_name", "user_value", "url_host", "host_value", "host_name"} <= set(doc["redaction"]["rules"])
    assert doc["redaction"]["total"] >= 7 and "ConnectError" in text, "the rest of the line stays readable"
    assert any("host names" in x for x in doc["excluded"]) and any("names of people" in x for x in doc["excluded"])


def test_a_refusal_is_written_down_also_when_the_area_table_is_full_and_the_end_counts_them_all(sx, monkeypatch):
    monkeypatch.setattr(sw, "REFUSAL_AREAS_MAX", 3)
    opened, c = sx.installer()
    uid = sx.uid()
    for path in ("/settings", "/cameras", "/events", "/health/video", "/me/prefs"):  # five areas, each tried twice
        for _ in range(2):
            r = c.get(API + path)
            assert r.status_code == 403 and r.json()["code"] == "support_window_scope", (path, r.status_code, r.text[:80])
    rows = sx.rows("SELECT details_json FROM audit_log WHERE action = 'support.window.refused' AND actor_user_id = ? ORDER BY rowid", (uid,))
    areas = [json.loads(r["details_json"])["area"] for r in rows]
    assert areas == ["settings", "cameras", "events", "many"], areas
    assert sx.end(opened["window"]["id"]).status_code == 200
    ended = json.loads(sx.rows("SELECT details_json FROM audit_log WHERE action = 'support.window.ended'")[0]["details_json"])
    assert ended["refusals_total"] == 10, ended


def test_a_close_that_failed_is_written_later_with_its_own_reason_and_the_real_time(sx, monkeypatch):
    from smplwise.services import local_identity as li

    opened, c = sx.installer()
    sx.clock.passes(600)

    def broken() -> None:
        raise RuntimeError("after the close, before the commit")

    monkeypatch.setattr(li, "close_sockets_from_thread", broken)
    with pytest.raises(RuntimeError):
        sx.end(opened["window"]["id"])
    monkeypatch.undo()
    assert sx.rows("SELECT ended_at FROM support_windows")[0]["ended_at"] is None, "nothing was written"
    assert _refused(c.get(f"{API}/support-window/session")), "closed in memory all the same"
    assert sw.tick(sx.db, sx.settings) == 1
    row = sx.rows("SELECT * FROM support_windows")[0]
    assert row["ended_reason"] == "manager" and row["ended_by_name"] == "joni", dict(row)
    assert abs(sw.epoch(row["ended_at"]) - time.time()) < 30 and sw.epoch(row["ended_at"]) < sw.epoch(row["ends_at"]) - 6000, dict(row)
    assert [r["reason"] for r in sx.rows("SELECT reason FROM audit_log WHERE action = 'support.window.ended'")] == ["manager"]


def test_a_clock_set_forward_writes_the_real_moment_not_the_planned_end(sx):
    _opened, c = sx.installer()
    sx.clock.passes(600)
    sx.clock.wall += 86400
    assert _refused(c.get(f"{API}/support-window/session"))
    assert sw.tick(sx.db, sx.settings) == 1
    row = sx.rows("SELECT * FROM support_windows")[0]
    real_now = time.time() - 86400
    assert abs(sw.epoch(row["ended_at"]) - real_now) < 30 and sw.epoch(row["ended_at"]) < sw.epoch(row["ends_at"]) - 6000, dict(row)


def test_a_second_judgement_on_every_way_in_http_and_sockets(sx, monkeypatch):
    _opened, c = sx.installer()
    monkeypatch.setattr(sw, "check", lambda *a, **k: None)  # the first judgement switched off on purpose
    r = c.get(f"{API}/settings")
    assert r.status_code == 403 and r.json()["code"] == "support_window_scope", r.text
    assert c.get(f"{API}/support-window/session").status_code == 200
    with c.websocket_connect(f"{API}/me/ws", headers=ORIGIN) as ws:  # this socket greets every caller it lets in with "hello"
        first = json.loads(ws.receive_text())
        assert first.get("type") == "error" and first.get("value") == "support_window_scope", first
        with pytest.raises(WebSocketDisconnect) as e:
            ws.receive_text()
    assert e.value.code == 4403


def test_at_start_up_a_window_not_seen_for_a_long_time_is_closed(sx):
    _opened, c = sx.installer()
    sw.reset_for_tests()  # a restart: only the database is left
    sx.clock.wall += sw.STALE_AT_START_S + 60  # the product was down longer than that
    assert sw.close_stale_at_start(sx.db) == 1
    row = sx.rows("SELECT * FROM support_windows")[0]
    assert row["ended_reason"] == "startup" and abs(sw.epoch(row["ended_at"]) - time.time()) < 30, dict(row)
    assert _refused(c.get(f"{API}/support-window/session"))
    assert [r["reason"] for r in sx.rows("SELECT reason FROM audit_log WHERE action = 'support.window.ended'")] == ["startup"]


def test_at_start_up_a_window_seen_a_short_while_ago_stays_open_and_the_closer_asks_first(sx, monkeypatch):
    import asyncio

    _opened, c = sx.installer()
    sw.reset_for_tests()
    sx.clock.wall += 300
    assert sw.close_stale_at_start(sx.db) == 0
    assert c.get(f"{API}/support-window/session").status_code == 200
    calls: list[str] = []
    monkeypatch.setattr(sw, "close_stale_at_start", lambda db: calls.append("start") or 0)
    monkeypatch.setattr(sw, "tick", lambda db, settings: calls.append("tick") or 0)

    async def run() -> None:
        with pytest.raises(asyncio.TimeoutError):
            await asyncio.wait_for(sw.worker_loop(sx.db, sx.settings), 0.5)

    asyncio.run(run())
    assert calls[:2] == ["start", "tick"], calls


# ---------------------------------------------------------------- 10. after the delta review (15.12)

def test_one_diagnostics_file_at_a_time_and_the_minute_counts_from_its_end(sx, monkeypatch):
    from smplwise.services import log_export

    _opened, c = sx.installer(diagnostics=True)
    inside, go = threading.Event(), threading.Event()
    real_build = log_export.build
    calls: list[int] = []

    def slow(*a, **k):  # the first build "takes" 90 s
        calls.append(1)
        if len(calls) == 1:
            sx.clock.passes(90)
            inside.set()
            assert go.wait(30)
        return real_build(*a, **k)

    monkeypatch.setattr(log_export, "build", slow)
    first: list[int] = []
    t = threading.Thread(target=lambda: first.append(c.post(f"{API}/support-window/diagnostics").status_code))
    t.start()
    assert inside.wait(30)
    beside = c.post(f"{API}/support-window/diagnostics")
    go.set()
    t.join(30)
    assert first == [200] and beside.status_code == 429 and beside.json()["code"] == "rate_limited", (first, beside.status_code)
    assert len(calls) == 1, "nothing was built beside the running one"
    assert c.post(f"{API}/support-window/diagnostics").status_code == 429, "the minute counts from the end of the build"
    sx.clock.passes(61)
    assert c.post(f"{API}/support-window/diagnostics").status_code == 200


def _many_people(sx, n: int) -> list[str]:
    names = [f"Person{i:04d} Family{i:04d}" for i in range(n)]
    with sx.db.connection() as conn:
        conn.executemany("INSERT INTO users (id, username, display_name, source, first_seen_at, last_seen_at) VALUES (?, ?, ?, 'ingress', ?, ?)",
                         [(f"bulk-{i}", f"user{i:04d}", name, now_iso(), now_iso()) for i, name in enumerate(names)])
    return names


def test_the_name_redaction_stays_fast_with_many_names(sx):
    import logging

    from smplwise.services import log_export, support_technical

    log = logging.getLogger("smplwise.test.support_window")
    filler = "the recorder answered late on channel 7 after the third try; the stream restarted and the picture came back " * 2
    for i in range(log_export.MAX_RECORDS):
        log.warning("%s line %d %s", filler, i, "Person0042 Family0042 opened the door" if i % 100 == 0 else "")
    report = {"status": "ok", "checks": []}
    with sx.db.connection(mode="read") as conn:
        t0 = time.perf_counter()
        support_technical.diagnostics(conn, report, None)
        without = time.perf_counter() - t0
    names = _many_people(sx, 1500)
    with sx.db.connection(mode="read") as conn:
        t0 = time.perf_counter()
        doc = support_technical.diagnostics(conn, report, None)
        with_names = time.perf_counter() - t0
    text = json.dumps(doc["records"], ensure_ascii=False)
    assert names[42] not in text and "<name>" in text
    assert with_names - without < 2.0 and with_names < 10.0, (round(without, 2), round(with_names, 2))


def test_the_name_redaction_leaves_code_in_a_traceback_alone(sx):
    import logging

    from smplwise.services import support_technical

    with sx.db.connection() as conn:
        conn.executemany("INSERT INTO users (id, username, display_name, source, first_seen_at, last_seen_at) VALUES (?, ?, ?, 'ingress', ?, ?)",
                         [("u-info", "info", "Info Desk", now_iso(), now_iso()), ("u-ops", "opsadmin", "Ops Admin", now_iso(), now_iso())])
    log = logging.getLogger("smplwise.test.support_window")
    log.warning('Traceback: File "x.py", line 3, in handler\n    log.info(request.app.title)\n    self.app.state.db\nopsadmin signed in; info asked')
    with sx.db.connection(mode="read") as conn:
        doc = support_technical.diagnostics(conn, {"status": "ok", "checks": []}, None)
    text = "\n".join(r["message"] for r in doc["records"])
    assert "log.info(request.app.title)" in text and "self.app.state.db" in text, text
    assert "opsadmin" not in text and "<name> signed in; <name> asked" in text, text


def test_every_name_source_of_the_diagnostics_file_exists_and_is_used(sx):
    from smplwise.services import support_technical

    tables = {t for t, _cols in support_technical._NAME_SOURCES}
    assert {"users", "ticket_contacts", "emergency_contacts", "ha_managed_users", "ticket_intake_known", "ticket_portal_tech_requests",
            "incident_checklist"} <= tables, tables
    with sx.db.connection(mode="read") as conn:
        for table, cols in support_technical._NAME_SOURCES:
            have = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
            assert have and set(cols) <= have, (table, cols, sorted(have))
    with sx.db.connection() as conn:
        conn.execute("INSERT INTO ha_managed_users (id, ha_user_id, username, display_name, role_id, state, created_by, created_at, updated_at) "
                     "VALUES ('m1', 'h1', 'yaelk', 'Yael Katz', 'viewer', 'active', 'joni', ?, ?)", (now_iso(), now_iso()))
    with sx.db.connection(mode="read") as conn:
        pattern = support_technical._known_names(conn)
        assert pattern.subn("<name>", "the door opened for Yael Katz")[0] == "the door opened for <name>"


def _earlier_0241(sx) -> None:
    """The table as a pilot build before the review fix made it: no `startup` among the end reasons."""
    from pathlib import Path

    import smplwise

    sql = (Path(smplwise.__file__).parent / "migrations" / "0241_support_windows.sql").read_text(encoding="utf-8")
    assert ", 'startup'))" in sql
    with sqlite3.connect(sx.settings.db_path) as raw:
        raw.execute("DROP TABLE support_windows")
        raw.executescript(sql.replace(", 'startup'))", "))"))


def test_a_database_with_the_earlier_end_reasons_still_closes_at_start_up(sx):
    _earlier_0241(sx)
    _opened, c = sx.installer()
    uid = sx.uid()
    sw.reset_for_tests()
    sx.clock.wall += sw.STALE_AT_START_S + 60
    assert sw.close_stale_at_start(sx.db) == 1
    row = sx.rows("SELECT * FROM support_windows")[0]
    assert row["ended_reason"] == "restored" and row["ended_at"], dict(row)
    assert sx.rows("SELECT deleted_at FROM users WHERE id = ?", (uid,))[0]["deleted_at"], "the user is closed with it"
    assert [r["reason"] for r in sx.rows("SELECT reason FROM audit_log WHERE action = 'support.window.ended'")] == ["restored"]
    assert _refused(c.get(f"{API}/support-window/session"))
    assert sw.tick(sx.db, sx.settings) == 0 and not sw.worker_due(), "nothing left for the closer to try again"


# ---------------------------------------------------------------- 11. the write lock (SUPPORT-WINDOW-READCONN-2670)

class _Held:
    """Another connection holds the write lock (BEGIN IMMEDIATE) until `release`."""

    def __init__(self, db):
        self.held, self.free = threading.Event(), threading.Event()

        def hold() -> None:
            with db.connection(label="test holder") as conn:
                conn.execute("INSERT OR REPLACE INTO settings(key, value) VALUES ('readconn_hold', '1')")
                self.held.set()
                self.free.wait(60)

        self.thread = threading.Thread(target=hold, daemon=True)
        self.thread.start()
        assert self.held.wait(30)

    def release(self) -> None:
        self.free.set()
        self.thread.join(30)


def _short_lock_wait(monkeypatch, seconds: float = 3.0) -> None:
    """A writer gives up after `seconds` instead of BUSY_TIMEOUT_S: a request that still waited for the lock fails within the test."""
    from smplwise import db as db_mod

    monkeypatch.setattr(db_mod, "BUSY_TIMEOUT_S", seconds)


def _not_installer_rows(sx) -> list[dict]:
    return sx.rows("SELECT actor_user_id, request_id, details_json FROM audit_log WHERE action = 'support.window.refused' AND reason = 'not_installer' "
                   "ORDER BY rowid")


def _timed(client, url: str):
    started = time.monotonic()
    r = client.get(url)
    return r, time.monotonic() - started


def test_the_installers_own_reads_answer_while_the_write_lock_is_held_and_the_refusal_row_follows(sx, monkeypatch):
    """Somebody else's GET of the installer's own routes is refused at once while another connection holds the write lock (it was 500
    `database_busy` after the lock wait: tests/test_get_routes_read_conn.py), and every refusal row is written once the lock is free."""
    _short_lock_wait(monkeypatch)
    sx.open()
    _created, maria = sx.ready("maria", "operator")
    assert maria.get(f"{API}/me").status_code == 200  # her first read's own writes (the user touch) before the lock is taken
    held = _Held(sx.db)
    try:
        for client, base in ((sx.admin, "/api/v1"), (maria, API)):
            for path in ("/support-window/session", "/support-window/technical"):
                r, took = _timed(client, base + path)
                assert r.status_code == 403 and r.json()["code"] == "support_window_only", (base, path, r.status_code, r.text[:160])
                assert took < 2.0, (base, path, took)
        assert sw.late_rows_waiting() == 4
        assert not _not_installer_rows(sx), "nothing is written while the lock is held"
    finally:
        held.release()
    assert sw.write_late_rows(sx.db) == 4 and sw.late_rows_waiting() == 0
    rows = _not_installer_rows(sx)
    assert len(rows) == 4 and all(r["request_id"] for r in rows), rows
    assert len({r["actor_user_id"] for r in rows}) == 2 and "dev-joni" in {r["actor_user_id"] for r in rows}, rows
    assert all(json.loads(r["details_json"] or "{}").get("refused_at") for r in rows), "a late row carries the moment of the refusal"
    assert sw.write_late_rows(sx.db) == 0, "each row once"


def test_without_a_held_lock_the_refusal_row_is_written_at_once(sx):
    sx.open()
    assert sx.admin.get("/api/v1/support-window/session").status_code == 403
    rows = _not_installer_rows(sx)
    assert len(rows) == 1 and "refused_at" not in json.loads(rows[0]["details_json"] or "{}"), rows
    assert sw.late_rows_waiting() == 0


def test_the_closer_writes_the_kept_refusal_rows(sx, monkeypatch):
    import asyncio

    _short_lock_wait(monkeypatch)
    sx.open()
    held = _Held(sx.db)
    try:
        assert sx.admin.get("/api/v1/support-window/session").status_code == 403
    finally:
        held.release()
    assert sw.late_rows_waiting() == 1 and not _not_installer_rows(sx)

    class Stop(Exception):
        pass

    real = sw.write_late_rows
    written: list[int] = []

    def late(db) -> int:
        written.append(real(db))
        raise Stop  # out of the endless loop once it has done its step

    monkeypatch.setattr(sw, "close_stale_at_start", lambda db: 0)
    monkeypatch.setattr(sw, "write_late_rows", late)
    with pytest.raises(Stop):
        asyncio.run(sw.worker_loop(sx.db, sx.settings))
    assert written == [1] and len(_not_installer_rows(sx)) == 1


def test_a_kept_row_stays_kept_while_the_lock_is_still_busy(sx, monkeypatch):
    _short_lock_wait(monkeypatch, 1.0)
    sx.open()
    held = _Held(sx.db)
    try:
        assert sx.admin.get("/api/v1/support-window/session").status_code == 403
        assert sw.write_late_rows(sx.db) == 0 and sw.late_rows_waiting() == 1, "the closer's try while the lock is held keeps it"
    finally:
        held.release()
    assert sw.write_late_rows(sx.db) == 1 and len(_not_installer_rows(sx)) == 1


def test_past_the_cap_a_refusal_waits_for_the_lock_itself_and_no_row_is_dropped(sx, monkeypatch):
    _short_lock_wait(monkeypatch, 1.0)
    monkeypatch.setattr(sw, "LATE_ROWS_MAX", 1)
    sx.open()
    held = _Held(sx.db)
    try:
        assert sx.admin.get("/api/v1/support-window/session").status_code == 403
        r = sx.admin.get("/api/v1/support-window/session")
        assert r.status_code == 500 and r.json()["code"] == "database_busy" and r.json()["retryable"] is True, r.text[:200]
    finally:
        held.release()
    assert sx.admin.get("/api/v1/support-window/session").status_code == 403
    assert sw.write_late_rows(sx.db) == 1 and len(_not_installer_rows(sx)) == 2, "the kept one and the one written at once"


def test_the_gates_refusal_row_is_kept_too_while_the_write_lock_is_held(sx, monkeypatch):
    """A support user outside the window's scope: refused at once under a held lock, and the row - given up before - follows."""
    _short_lock_wait(monkeypatch)
    _opened, c = sx.installer()
    uid = sx.uid()
    assert c.get(f"{API}/support-window/session").status_code == 200  # the first read's own writes (the user touch) before the lock
    held = _Held(sx.db)
    try:
        r, took = _timed(c, f"{API}/cameras")
        assert r.status_code == 403 and r.json()["code"] == "support_window_scope", (r.status_code, r.text[:160])
        assert took < 2.0, took
    finally:
        held.release()
    assert sw.write_late_rows(sx.db) == 1
    rows = sx.rows("SELECT details_json FROM audit_log WHERE action = 'support.window.refused' AND reason = 'scope' AND actor_user_id = ?", (uid,))
    assert len(rows) == 1 and json.loads(rows[0]["details_json"])["area"] == "cameras", rows


def test_a_technical_view_whose_row_could_not_be_written_starts_no_pause(sx, monkeypatch):
    """The installer's own view records one row on success and is not handed out without it (as every audited read); a view refused for
    the lock must not start the 10-minute pause, or the next view would be handed out with no row at all."""
    _short_lock_wait(monkeypatch, 1.0)
    _opened, c = sx.installer()
    uid = sx.uid()
    assert c.get(f"{API}/support-window/session").status_code == 200  # the first read's own writes (the user touch) before the lock
    held = _Held(sx.db)
    try:
        r = c.get(f"{API}/support-window/technical")
        assert r.status_code == 500 and r.json()["code"] == "database_busy", (r.status_code, r.text[:160])
    finally:
        held.release()
    assert c.get(f"{API}/support-window/technical").status_code == 200
    viewed = sx.rows("SELECT id FROM audit_log WHERE action = 'support.technical.viewed' AND actor_user_id = ?", (uid,))
    assert len(viewed) == 1, "the view that was handed out has its row"
