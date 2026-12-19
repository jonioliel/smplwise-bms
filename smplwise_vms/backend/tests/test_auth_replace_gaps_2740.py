"""AUTH-REPLACE-GAPS-2740 (security review of 2.73, L-1 and L-2): a sign-in that replaces a live session in the browser ends what a
sign-out of that session ends - whatever kind of session the cookie named (a platform session, an Arx user's `l.` session, the phone
app's `a.` web session) and whatever the route of the new sign-in (the platform's own login, an Arx user's password, second step or
passkey, the phone app's redeem) - and only once the new sign-in succeeded: a refused one, or a password step that still owes the second
factor, ends nothing. An open second step that another sign-in replaces is dropped on the server and its cookie cleared.

AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 covered a platform sign-in over `l.` and `a.` (test_remote_signin_replaces_arx_2720.py,
test_app_session_295.py -k 2730). Fakes only: no device, no site."""
from __future__ import annotations

import json

import pytest
from fake_ha_core import FakeUser
from starlette.websockets import WebSocketDisconnect
from test_app_refresh_295 import family_row, rx  # noqa: F401 - rx is the shared fixture of the phone app tests
from test_app_session_295 import _device_token_status, _platform_sign_in, _stale, exchange, me, redeem, sproof, started, webview
from test_local_identity import _code, _cookie
from test_local_passkeys import PL, PL_OPTS, SF, SF_OPTS, Px, _with_passkey
from test_presence import APP_UA
from test_remote_access import ORIGIN
from test_xsecfollow_297 import _local_device, _local_ended

from smplwise.db import now_iso
from smplwise.services import ha_user_auth as hua
from smplwise.services import local_identity as li

COOKIE = "arx_session"  # plain http in tests (the secure names are used behind https)
PENDING = "arx_pending"
ARX = "/arx/api/v1"
ME = f"{ARX}/me"
SESSION = f"{ARX}/auth/session"
SECOND = f"{ARX}/auth/local/sign-in/second-factor"


class Gx(Px):
    """Arx users (password, code, passkey) and two platform users, dana (`u-viewer`) and vera (`u-vera`), on one remote channel."""

    def __init__(self, settings, tmp_path, monkeypatch):
        super().__init__(settings, tmp_path, monkeypatch)
        self.vera = self.core.add_user(FakeUser("u-vera", "vera", "pw-vera", "ורה"))
        with self.db.connection() as conn:
            conn.execute("INSERT INTO ha_users(id, name, username, is_active, is_admin, synced_at) VALUES ('u-vera', 'ורה', 'vera', 1, 0, ?)",
                         (now_iso(),))
        for uid in ("u-viewer", "u-vera"):
            self.flag(uid)
            self.bind(uid, "viewer")
        self.configure()  # the Arx users' sign-in on, a public address for passkeys

    def platform(self, c, user: FakeUser | None = None, **headers):
        return c.post(SESSION, headers={"Authorization": f"Bearer {self.token(user or self.viewer)}", **headers})

    def platform_client(self, user: FakeUser | None = None, **headers):
        c = self.remote(**headers)
        r = self.platform(c, user, **headers)
        assert r.status_code == 200, r.text
        return c

    @staticmethod
    def value(c) -> str:
        v = c.cookies.get(COOKIE)
        assert v, "the client holds a session cookie"
        return v

    def stale(self, value: str) -> int:
        """What a request that carries only this cookie value (a copy of it) is answered."""
        x = self.remote()
        x.cookies.set(COOKIE, value, path="/arx/")
        return x.get(ME).status_code

    def enrolled(self, username: str) -> tuple[str, str]:
        """An Arx user with an authenticator code: (user id, secret). Its next sign-in owes the code (202 + the pending cookie)."""
        created, c = self.ready(username)
        secret = c.post(f"{ARX}/auth/second-factor/enroll").json()["secret"]
        assert c.post(f"{ARX}/auth/second-factor/confirm", json={"code": _code(secret)}).status_code == 200
        return created["user"]["id"], secret

    def code(self, secret: str) -> str:
        with self.db.connection() as conn:  # the replay guard refuses a step already used (the enrolment's)
            conn.execute("UPDATE auth_totp SET last_step = 0")
        return _code(secret)

    def password_only(self, username: str) -> str:
        created = self.create(username)
        assert self.set_password(self.link_token(created)).status_code == 200
        return created["user"]["id"]

    def step(self, pid: str, secret: str) -> int:
        """The second step answered from another browser that holds only a copy of the pending cookie."""
        x = self.remote()
        x.cookies.set(PENDING, pid, path="/arx/")
        return x.post(SECOND, json={"code": self.code(secret)}).status_code


@pytest.fixture()
def gx(settings, tmp_path, monkeypatch):
    a = Gx(settings, tmp_path, monkeypatch)
    yield a
    hua.reset_for_tests()


def _closed_at_once(ws) -> None:
    with pytest.raises(WebSocketDisconnect) as exc:
        for _ in range(5):
            ws.receive_text()
    assert exc.value.code == 4401


def _pending_cleared(r) -> bool:
    return any(h.startswith(f"{PENDING}=;") and "Max-Age=0" in h for h in _cookie(r).split("\n"))


# ---------------------------------------------------------------- 1. the platform's login over another platform user's session

def test_a_platform_sign_in_over_another_platform_users_session_ends_it(gx):
    c = gx.platform_client()
    old = gx.value(c)
    assert gx.platform(c, gx.vera, **{"CF-Connecting-IP": "203.0.113.7"}).status_code == 200
    assert c.get(ME).json()["user"]["id"] == "u-vera"
    assert gx.stale(old) == 401, "a copy of dana's old value still opens dana's session"
    assert hua.STORE.sessions_of(user_id="u-viewer") == []
    rows = [r for r in gx.audit("auth.remote_session.revoked") if r["reason"] == "replaced"]
    assert len(rows) == 1 and rows[0]["resource_id"] == "u-viewer", rows
    d = json.loads(rows[0]["details_json"])
    assert d["by"] == "u-vera" and d["ip"] and d["id"] and "203.0.113.7" not in rows[0]["details_json"], d


def test_its_sockets_close_at_once(gx):
    c = gx.platform_client()
    old = gx.value(c)
    with c.websocket_connect(f"{ARX}/me/ws", headers=ORIGIN) as ws:
        assert json.loads(ws.receive_text())["type"] == "hello"
        assert gx.platform(c, gx.vera).status_code == 200
        assert hua.STORE.peek(old) is None, "dana's session ended"  # else the loop below would wait for the socket's own messages
        assert hua.STORE.take_sockets_to_close() == [], "the socket was left for the background pass"
        _closed_at_once(ws)


def test_inside_the_phone_app_it_ends_the_replaced_users_device_token(gx):
    c = gx.platform_client(**APP_UA)
    dev = _local_device(gx, c)
    assert gx.platform(c, gx.vera, **APP_UA).status_code == 200
    _local_ended(gx, dev)
    assert [r["reason"] for r in gx.audit("presence.device.credentials_ended")] == ["replaced"]


def test_a_refused_platform_sign_in_over_another_users_session_ends_nothing(gx):
    c = gx.platform_client()
    old = gx.value(c)
    assert c.post(SESSION, headers={"Authorization": "Bearer not-a-token"}).status_code == 401
    assert gx.stale(old) == 200 and c.get(ME).json()["user"]["id"] == "u-viewer"


# ---------------------------------------------------------------- 2. an Arx user's sign-in over a live session

def test_a_password_sign_in_over_a_platform_session_ends_it_and_its_sockets(gx):
    uid = gx.password_only("maria")
    c = gx.platform_client()
    old = gx.value(c)
    with c.websocket_connect(f"{ARX}/me/ws", headers=ORIGIN) as ws:
        assert json.loads(ws.receive_text())["type"] == "hello"
        r = gx.sign_in(c, "maria")
        assert r.status_code == 200, r.text
        assert hua.STORE.peek(old) is None, "the platform session ended"
        _closed_at_once(ws)
    assert c.get(ME).json()["user"]["id"] == uid
    assert gx.stale(old) == 401
    d = json.loads([r for r in gx.audit("auth.remote_session.revoked") if r["reason"] == "replaced"][0]["details_json"])
    assert d["by"] == uid, d


def test_a_password_sign_in_over_another_arx_users_session_ends_it(gx):
    _created, c = gx.ready("maria")
    old = gx.value(c)
    boris = gx.password_only("boris")
    r = gx.sign_in(c, "boris")
    assert r.status_code == 200, r.text
    assert c.get(ME).json()["user"]["id"] == boris
    assert gx.stale(old) == 401, "a copy of maria's old value still opens maria's session"
    rows = [x for x in gx.audit("auth.local.session.revoked") if x["reason"] == "replaced"]
    assert len(rows) == 1 and json.loads(rows[0]["details_json"])["by"] == boris, rows


def test_the_same_arx_users_new_sign_in_ends_the_old_session_and_keeps_the_phone(gx):
    """The identity in the browser did not change: the old session's value opens nothing any more, but the phone stays signed in as the
    user (as for the same user's web session, AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730 question 1)."""
    _created, c = gx.ready("maria")
    dev = _local_device(gx, c)
    old = gx.value(c)
    r = gx.sign_in(c, "maria", **APP_UA)
    assert r.status_code == 200, r.text
    assert gx.value(c) != old
    assert gx.stale(old) == 401
    assert gx.admin.get("/api/v1/presence/config", headers={"Authorization": f"Bearer {dev['device_token']}"}).status_code == 200
    assert gx.audit("presence.device.credentials_ended") == []


def test_the_code_step_over_a_platform_session_ends_it_only_when_the_code_is_right(gx):
    _uid, secret = gx.enrolled("maria")
    c = gx.platform_client()
    old = gx.value(c)
    r = gx.sign_in(c, "maria")
    assert r.status_code == 202, r.text
    assert gx.stale(old) == 200, "the password step alone ends nothing: the sign-in is not finished"
    assert c.post(SECOND, json={"code": "000000"}).status_code == 401
    assert gx.stale(old) == 200, "a wrong code ends nothing"
    r = c.post(SECOND, json={"code": gx.code(secret)})
    assert r.status_code == 200, r.text
    assert gx.stale(old) == 401


def test_a_passkey_as_the_second_step_over_a_platform_session_ends_it(gx):
    uid, _c, auth = _with_passkey(gx)
    c = gx.platform_client()
    old = gx.value(c)
    assert gx.sign_in(c, "maria").status_code == 202
    r = c.post(SF, json={"credential": auth.get(c.post(SF_OPTS).json())})
    assert r.status_code == 200, r.text
    assert c.get(ME).json()["user"]["id"] == uid
    assert gx.stale(old) == 401


def test_a_passkey_first_sign_in_over_a_platform_session_ends_it(gx):
    assert gx.admin.patch("/api/v1/settings", json={"security.local_passkey_first": "on"}).status_code == 200
    uid, mc, auth = _with_passkey(gx)
    assert mc.put(f"{ARX}/auth/passkeys/first", json={"on": True}).status_code == 200
    c = gx.platform_client()
    old = gx.value(c)
    r = c.post(PL, json={"credential": auth.get(c.post(PL_OPTS).json())})
    assert r.status_code == 200, r.text
    assert c.get(ME).json()["user"]["id"] == uid
    assert gx.stale(old) == 401


def test_a_refused_arx_sign_in_ends_nothing(gx):
    gx.password_only("maria")
    c = gx.platform_client()
    old = gx.value(c)
    assert gx.sign_in(c, "maria", "wrong horse battery 1").status_code == 401
    assert gx.stale(old) == 200 and c.get(ME).json()["user"]["id"] == "u-viewer"


# ---------------------------------------------------------------- 3. the phone app's redeem over a session of another kind

def test_a_redeem_over_the_same_users_platform_session_ends_it_and_keeps_the_saved_sign_in(rx):  # noqa: F811 - the imported fixture
    dev, out, key = started(rx)
    wv = webview(rx)
    _platform_sign_in(rx, wv, "dana")  # the WebView signed in through the platform's own login first
    old = wv.cookies.get(COOKIE)
    code = exchange(rx, out["access_token"], dev["device_id"], sproof(rx, key, dev["device_id"], out["access_token"])).json()["code"]
    r = redeem(rx, code, wv)
    assert r.headers["location"] == "/arx/", r.headers
    assert wv.cookies.get(COOKIE).startswith("a.") and me(wv).json()["user"]["id"] == "u-viewer"
    assert _stale(rx, old).status_code == 401, "the platform session the redeem replaced still answers"
    assert family_row(rx, out["family_id"])["revoked_at"] is None and _device_token_status(rx, dev) == 200  # the phone is still dana's


def test_a_refused_redeem_ends_nothing(rx):  # noqa: F811
    dev, out, key = started(rx)
    wv = webview(rx)
    _platform_sign_in(rx, wv, "dana")
    old = wv.cookies.get(COOKIE)
    code = exchange(rx, out["access_token"], dev["device_id"], sproof(rx, key, dev["device_id"], out["access_token"])).json()["code"]
    rx.clock.advance(61)  # the code lapsed
    assert redeem(rx, code, wv).headers["location"].endswith("?app_session=failed")
    assert _stale(rx, old).status_code == 200


# ---------------------------------------------------------------- 4. an open second step (finding L-1)

def test_a_platform_sign_in_drops_an_open_second_step_and_clears_its_cookie(gx):
    _uid, secret = gx.enrolled("maria")
    c = gx.remote()
    assert gx.sign_in(c, "maria").status_code == 202
    pid = c.cookies.get(PENDING)
    assert pid
    r = gx.platform(c)
    assert r.status_code == 200, r.text
    assert _pending_cleared(r), _cookie(r)
    assert c.post(SECOND, json={"code": gx.code(secret)}).status_code == 401, "the browser can still finish maria's sign-in"
    assert gx.step(pid, secret) == 401, "a copy of the pending cookie can still finish maria's sign-in"
    assert c.get(ME).json()["user"]["id"] == "u-viewer"


def test_a_refused_platform_sign_in_leaves_the_open_second_step(gx):
    _uid, secret = gx.enrolled("maria")
    c = gx.remote()
    assert gx.sign_in(c, "maria").status_code == 202
    r = c.post(SESSION, headers={"Authorization": "Bearer not-a-token"})
    assert r.status_code == 401 and not _pending_cleared(r)
    assert c.post(SECOND, json={"code": gx.code(secret)}).status_code == 200


def test_another_arx_users_sign_in_drops_an_open_second_step(gx):
    _uid, secret = gx.enrolled("maria")
    c = gx.remote()
    assert gx.sign_in(c, "maria").status_code == 202
    pid = c.cookies.get(PENDING)
    gx.password_only("boris")
    assert gx.sign_in(c, "boris").status_code == 200
    assert gx.step(pid, secret) == 401


def test_another_arx_users_own_second_step_drops_the_first_one(gx):
    _m, msecret = gx.enrolled("maria")
    _b, bsecret = gx.enrolled("boris")
    c = gx.remote()
    assert gx.sign_in(c, "maria").status_code == 202
    first = c.cookies.get(PENDING)
    assert gx.sign_in(c, "boris").status_code == 202
    assert c.cookies.get(PENDING) != first
    assert gx.step(first, msecret) == 401, "maria's step is still open beside boris's"
    assert c.post(SECOND, json={"code": gx.code(bsecret)}).status_code == 200


def test_the_pending_cookie_reaches_every_sign_in_route(gx):
    """It is scoped to the sign-in routes' common prefix, so the platform's login, the passkey-first sign-in and the phone app's redeem can
    drop the step it names (before: only the password routes received it)."""
    gx.enrolled("maria")
    r = gx.sign_in(gx.remote(), "maria")
    assert r.status_code == 202
    assert f"Path={ARX}/auth/;" in _cookie(r), _cookie(r)
    assert f"Max-Age={int(li.PENDING_TTL_S)}" in _cookie(r)

