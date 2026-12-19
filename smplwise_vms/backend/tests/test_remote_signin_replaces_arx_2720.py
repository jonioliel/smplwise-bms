"""REMOTE-SIGNIN-TESTS-2720: a sign-in through the platform's own login (HA token -> `POST auth/session`) made over a live Arx cookie
(`l.`, a regular user's or a support-window installer's) replaces that cookie, so the next request is answered as the platform user -
and the Arx session the cookie stood for does not stay valid on the server. Review REVIEW_REMOTE_SIGNIN_2700, gaps 2 and note 3.
Fakes only: no device, no site."""
from __future__ import annotations

import json
import time

import pytest
from starlette.websockets import WebSocketDisconnect

from smplwise.services import ha_user_auth as hua
from test_presence import APP_UA, WEB_UA
from test_remote_access import ORIGIN
from test_support_window_2670 import Sx
from test_xsecfollow_297 import _local_device, _local_ended

COOKIE = "arx_session"  # plain http in tests (the secure name is used behind https)
ME = "/arx/api/v1/me"


class Rx(Sx):
    def platform_user(self) -> None:
        self.flag("u-viewer")
        self.bind("u-viewer", "viewer")

    def arx_cookie(self, client) -> str:
        v = client.cookies.get(COOKIE)
        assert v and v.startswith("l."), "the client holds a live Arx session cookie"
        return v

    def stale(self, value: str):
        """A request that carries only the old cookie value (as a holder of a copy of it would send it)."""
        c = self.remote()
        c.cookies.set(COOKIE, value, path="/arx/")
        return c.get(ME)


@pytest.fixture()
def rx(settings, tmp_path, monkeypatch):
    a = Rx(settings, tmp_path, monkeypatch)
    a.platform_user()
    yield a
    hua.reset_for_tests()


def _switch(rx: Rx, c) -> str:
    old = rx.arx_cookie(c)
    assert c.get(ME).json()["user"]["id"] != "u-viewer"
    r = c.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {rx.token(rx.viewer)}"})
    assert r.status_code == 200, r.text
    assert COOKIE in r.headers["set-cookie"] and "Path=/arx/" in r.headers["set-cookie"]
    return old


def _is_platform_user(c) -> None:
    me = c.get(ME)
    assert me.status_code == 200, me.text
    assert me.json()["user"]["id"] == "u-viewer" and me.json()["user"]["source"] == "remote"
    assert not me.json().get("support_window_open")
    assert not c.cookies.get(COOKIE, "").startswith("l.")


def test_a_platform_sign_in_over_a_regular_arx_cookie_replaces_it(rx):
    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    _switch(rx, c)
    _is_platform_user(c)


def test_a_platform_sign_in_over_an_installers_cookie_replaces_it(rx):
    _opened, c = rx.installer()
    me = c.get(ME).json()
    assert me.get("support_window") or me["user"]["id"].startswith("l_"), me  # the installer's own answer
    _switch(rx, c)
    _is_platform_user(c)  # not the support page's identity: every route of the platform user answers again
    assert c.get("/arx/api/v1/areas").status_code != 403


def test_the_replaced_arx_session_is_not_valid_on_the_server_any_more(rx):
    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    old = _switch(rx, c)
    assert rx.stale(old).status_code == 401


def test_the_replaced_installer_session_is_not_valid_on_the_server_any_more(rx):
    _opened, c = rx.installer()
    old = _switch(rx, c)
    assert rx.stale(old).status_code == 401


def _live_local_rows(rx: Rx) -> int:
    return rx.rows("SELECT COUNT(*) AS n FROM auth_local_sessions WHERE revoked_at IS NULL")[0]["n"]


def test_a_cookie_rotated_a_moment_ago_is_replaced_too(rx):
    """Security review of 2.72, F1: the old value still resolves through the 60-second rotation grace; the platform sign-in that carried it
    must end the whole chain (the new value as well), not return because the row it found was already revoked by the rotation."""
    from smplwise.services import local_identity as li

    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    old = rx.arx_cookie(c)
    with rx.db.connection() as conn:
        conn.execute("UPDATE auth_local_sessions SET created_at = ? WHERE revoked_at IS NULL", (li.iso(time.time() - 2 * 86400),))
    li.CACHE.clear()
    assert c.get(ME).status_code == 200
    new = rx.arx_cookie(c)
    assert new != old, "the request rotated the cookie"
    assert rx.stale(old).status_code == 200, "inside the grace the old value still opens the new row"
    x = rx.remote()
    x.cookies.set(COOKIE, old, path="/arx/")  # the sign-in left the browser with the value from before the rotation
    r = x.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {rx.token(rx.viewer)}"})
    assert r.status_code == 200, r.text
    assert _live_local_rows(rx) == 0
    assert rx.stale(old).status_code == 401 and rx.stale(new).status_code == 401


def test_a_value_rotated_long_ago_ends_nothing(rx):
    from smplwise.services import local_identity as li

    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    old = rx.arx_cookie(c)
    with rx.db.connection() as conn:
        conn.execute("UPDATE auth_local_sessions SET created_at = ? WHERE revoked_at IS NULL", (li.iso(time.time() - 2 * 86400),))
    li.CACHE.clear()
    assert c.get(ME).status_code == 200 and rx.arx_cookie(c) != old
    with rx.db.connection() as conn:  # the rotation is older than the grace
        conn.execute("UPDATE auth_local_sessions SET revoked_at = ? WHERE revoked_reason = 'rotated'", (li.iso(time.time() - 3600),))
    x = rx.remote()
    x.cookies.set(COOKIE, old, path="/arx/")
    assert x.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {rx.token(rx.viewer)}"}).status_code == 200
    assert _live_local_rows(rx) == 1, "a days-old rotated value cannot end a current session"


def test_the_audit_row_names_the_address_and_the_user_who_replaced_it(rx):
    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    r = c.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {rx.token(rx.viewer)}", "CF-Connecting-IP": "203.0.113.7"})
    assert r.status_code == 200, r.text
    rows = [x for x in rx.audit("auth.local.session.revoked") if x["reason"] == "replaced"]
    assert len(rows) == 1
    d = json.loads(rows[0]["details_json"])
    assert d["by"] == "u-viewer" and d["ip"] and "203.0.113.7" not in rows[0]["details_json"], d


# ---------------------------------------------------------------- AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 (security review of 2.72, F3)
# A replacement ends what a sign-out (`DELETE auth/session`) of the replaced session ends: its sockets close in the same request (not on the
# background pass), and a replacement made inside the phone app ends the replaced user's device token and push registration.

def _replace(rx: Rx, c, **headers):
    r = c.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {rx.token(rx.viewer)}", **headers})
    assert r.status_code == 200, r.text
    return r


def test_the_replaced_sessions_sockets_close_at_once_as_on_a_sign_out(rx):
    from smplwise.services import local_identity as li

    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    with c.websocket_connect("/arx/api/v1/me/ws", headers=ORIGIN) as ws:
        assert json.loads(ws.receive_text())["type"] == "hello"
        _replace(rx, c)
        assert li.take_sockets_to_close() == [], "the socket was left for the background pass"
        with pytest.raises(WebSocketDisconnect) as exc:
            for _ in range(5):
                ws.receive_text()
        assert exc.value.code == 4401


def test_a_replacement_inside_the_phone_app_ends_the_replaced_users_device_token(rx):
    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    dev = _local_device(rx, c)
    _replace(rx, c, **APP_UA)
    _local_ended(rx, dev)
    rows = rx.audit("presence.device.credentials_ended")
    assert [r["reason"] for r in rows] == ["replaced"], rows


def test_a_replacement_in_a_desktop_browser_leaves_the_phone_alone(rx):
    """As a sign-out in a desktop browser does (services/presence.end_on_sign_out)."""
    rx.enable()
    _created, c = rx.ready("maria", "viewer")
    dev = _local_device(rx, c)
    with rx.db.connection() as conn:  # the session lives in a desktop browser (the phone registered through its own request)
        conn.execute("UPDATE auth_local_sessions SET user_agent = ? WHERE revoked_at IS NULL", (WEB_UA["User-Agent"],))
    old = rx.arx_cookie(c)
    _replace(rx, c, **WEB_UA)
    assert rx.stale(old).status_code == 401  # the session itself still ends
    assert rx.admin.get("/api/v1/presence/config", headers={"Authorization": f"Bearer {dev['device_token']}"}).status_code == 200
    assert rx.audit("presence.device.credentials_ended") == []
