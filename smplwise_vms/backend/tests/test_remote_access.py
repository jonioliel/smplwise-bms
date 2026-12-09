"""CR-008 SmplWise Arx remote access: the add-on options, the `/arx` channel middleware, the HA-token session
exchange and the remote branch of the identity resolution."""
from __future__ import annotations

import json

import pytest

from smplwise.config import DEFAULT_REMOTE_PATH, load_settings, normalize_remote_path
from support.waiting import soon


# ---------------------------------------------------------------- 1. add-on options

def test_remote_options_default_off(tmp_path, monkeypatch):
    monkeypatch.delenv("SW_REMOTE_ACCESS", raising=False)
    monkeypatch.delenv("SW_REMOTE_PATH", raising=False)
    opts = tmp_path / "options.json"
    opts.write_text(json.dumps({"bootstrap_admin_username": "joni"}), encoding="utf-8")
    s = load_settings(opts)
    assert s.remote_access is False
    assert s.remote_path == "/arx"


def test_remote_options_from_options_file(tmp_path, monkeypatch):
    monkeypatch.setenv("SW_REMOTE_ACCESS", "false")
    opts = tmp_path / "options.json"
    opts.write_text(json.dumps({"remote_access": True, "remote_path": "/Remote/"}), encoding="utf-8")
    s = load_settings(opts)
    assert s.remote_access is True
    assert s.remote_path == "/remote"


def test_remote_options_from_environment(tmp_path, monkeypatch):
    monkeypatch.setenv("SW_REMOTE_ACCESS", "1")
    monkeypatch.setenv("SW_REMOTE_PATH", "arx")
    s = load_settings(tmp_path / "missing.json")
    assert s.remote_access is True and s.remote_path == "/arx"


@pytest.mark.parametrize("raw", ["/", "/api", "/auth", "/a/b", "/../x", "/hikvision-intercom", "/x y", "/" + "a" * 40])
def test_remote_path_rejects_unsafe_values(raw):
    assert normalize_remote_path(raw) == DEFAULT_REMOTE_PATH


def test_addon_manifest_declares_the_options():
    from pathlib import Path

    text = (Path(__file__).resolve().parents[2] / "config.yaml").read_text(encoding="utf-8")
    assert "  remote_access: false" in text and "  remote_path: /arx" in text
    assert "  remote_access: bool" in text and "  remote_path: match(" in text


# ---------------------------------------------------------------- 2. the /arx channel middleware

import dataclasses  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402

from smplwise.main import create_app  # noqa: E402


def _www(tmp_path):
    www = tmp_path / "www"
    www.mkdir(exist_ok=True)
    (www / "index.html").write_text("<!doctype html><title>Arx</title><sw-app></sw-app>", encoding="utf-8")
    (www / "arx-sw.js").write_text("// placeholder: the PWA branch ships the real worker\n", encoding="utf-8")
    return www


def remote_client(settings, tmp_path, **over) -> TestClient:
    s = dataclasses.replace(settings, remote_access=True, www_dir=_www(tmp_path), **over)
    return TestClient(create_app(s))


def test_remote_off_is_404_everywhere_under_the_prefix(settings, tmp_path):
    c = TestClient(create_app(dataclasses.replace(settings, www_dir=_www(tmp_path))))
    for path in ("/arx", "/arx/", "/arx/api/v1/me", "/arx/arx-sw.js", "/arx/index.html"):
        r = c.get(path, follow_redirects=False)
        assert r.status_code == 404, path
    # the local (Ingress / developer) paths are unchanged
    assert c.get("/api/v1/me").status_code == 200
    assert c.get("/").status_code == 200


def test_prefix_without_slash_redirects_308(settings, tmp_path):
    c = remote_client(settings, tmp_path)
    r = c.get("/arx", follow_redirects=False)
    assert r.status_code == 308 and r.headers["location"] == "/arx/"
    r = c.get("/arx?x=1", follow_redirects=False)
    assert r.headers["location"] == "/arx/?x=1"
    assert c.get("/arxfoo", follow_redirects=False).status_code != 308


def test_prefix_is_stripped_for_static_files(settings, tmp_path):
    c = remote_client(settings, tmp_path)
    r = c.get("/arx/")
    assert r.status_code == 200 and "<sw-app>" in r.text
    assert c.get("/arx/arx-sw.js").status_code == 200


def test_remote_channel_never_uses_the_developer_identity(settings, tmp_path):
    """The test settings run in developer identity mode (SW_DEV_USER): the local API answers as `dev-joni`, the
    remote channel refuses all the same."""
    c = remote_client(settings, tmp_path)
    assert c.get("/api/v1/me").json()["user"]["id"] == "dev-joni"
    r = c.get("/arx/api/v1/me", headers={"X-SW-Dev-User": "joni"})
    assert r.status_code == 401 and r.json()["code"] == "remote_login_required"


def test_forged_ingress_headers_are_refused_on_the_remote_channel(settings, tmp_path):
    c = remote_client(settings, tmp_path, dev_user=None, trusted_proxies=("testclient",))
    forged = {"X-Remote-User-Id": "u-owner", "X-Remote-User-Name": "joni", "X-Remote-User-Display-Name": "Joni",
              "X-Ingress-Path": "/api/hassio_ingress/abc"}
    # the same headers from the trusted Ingress address are an identity on the local channel...
    assert c.get("/api/v1/me", headers=forged).json()["user"]["id"] == "u-owner"
    # ...and nothing on the remote one, even from that address
    r = c.get("/arx/api/v1/me", headers=forged)
    assert r.status_code == 401 and r.json()["code"] == "remote_login_required"


def test_remote_middleware_drops_identity_headers(settings):
    import asyncio

    from smplwise.remote_channel import RemoteChannel

    seen = {}

    async def inner(scope, receive, send):
        seen.update(scope)
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b""})

    mw = RemoteChannel(inner, dataclasses.replace(settings, remote_access=True))
    scope = {"type": "http", "path": "/arx/api/v1/me", "root_path": "", "query_string": b"",
             "headers": [(b"x-remote-user-id", b"x"), (b"X-Ingress-Path", b"/p"), (b"x-sw-dev-user", b"joni"),
                         (b"x-hass-source", b"core"), (b"X-Forwarded-Prefix", b"/api/hassio_ingress/abc"), (b"accept", b"*/*")]}
    sent = []

    async def send(m):
        sent.append(m)

    asyncio.run(mw(scope, None, send))
    assert seen["headers"] == [(b"accept", b"*/*")]
    assert seen["root_path"] == "/arx" and seen["path"] == "/arx/api/v1/me"
    assert seen["state"]["sw_channel"] == "remote"
    headers = dict(sent[0]["headers"])
    assert b"frame-ancestors 'self'" in headers[b"content-security-policy"]
    assert headers[b"x-frame-options"] == b"SAMEORIGIN"
    assert headers[b"cache-control"] == b"no-store"


def test_remote_responses_carry_security_headers(settings, tmp_path):
    c = remote_client(settings, tmp_path)
    for path in ("/arx/", "/arx/api/v1/me"):
        h = c.get(path).headers
        assert "frame-ancestors 'self'" in h["content-security-policy"]
        assert "script-src 'self'" in h["content-security-policy"]
        assert h["x-frame-options"] == "SAMEORIGIN"
        assert h["referrer-policy"] == "same-origin"
        assert "geolocation=()" in h["permissions-policy"]
        assert h["x-content-type-options"] == "nosniff"
    assert c.get("/arx/api/v1/me").headers["cache-control"] == "no-store"
    # the Ingress channel keeps its headers as they were
    assert "content-security-policy" not in c.get("/api/v1/me").headers


def test_remote_websocket_without_session_is_refused(settings, tmp_path):
    from starlette.websockets import WebSocketDisconnect

    c = remote_client(settings, tmp_path)
    with pytest.raises(WebSocketDisconnect):
        with c.websocket_connect("/arx/api/v1/me/ws", headers={"X-Remote-User-Id": "u-owner"}) as ws:
            ws.receive_text()


# ---------------------------------------------------------------- 3. HA-token sessions (a fake HA core)

import asyncio  # noqa: E402
import time  # noqa: E402

from fake_ha_core import FakeHaCore, FakeUser, make_jwt  # noqa: E402
from smplwise.db import Database, new_id, now_iso, permission_revision  # noqa: E402
from smplwise.services import ha_user_auth as hua  # noqa: E402

ORIGIN = {"Origin": "http://testserver"}


class Arx:
    """A remote-enabled app, a fake HA core behind it, and helpers to shape the directory, flags and bindings."""

    def __init__(self, settings, tmp_path, monkeypatch, **over):
        hua.reset_for_tests()
        self.core = FakeHaCore()
        monkeypatch.setattr(hua, "_dial", self.core.dial)
        self.settings = dataclasses.replace(settings, remote_access=True, www_dir=_www(tmp_path), ha_core_url="http://ha-core.test:8123", **over)
        self.app = create_app(self.settings)
        # an Arx page's own requests: same origin (the CSRF gate of remote_channel refuses anything else with the cookie)
        self.client = TestClient(self.app, headers=ORIGIN)
        self.db = Database(self.settings.db_path)
        self.owner = self.core.add_user(FakeUser("u-owner", "joni", "pw-owner", "יוני", is_owner=True, is_admin=True))
        self.viewer = self.core.add_user(FakeUser("u-viewer", "dana", "pw-viewer", "דנה"))
        self.mfa = self.core.add_user(FakeUser("u-mfa", "avi", "pw-avi", "אבי", mfa_code="123456"))
        with self.db.connection() as conn:
            for u in (self.owner, self.viewer, self.mfa):
                conn.execute("INSERT INTO ha_users(id, name, username, is_active, is_admin, synced_at) VALUES (?, ?, ?, 1, ?, ?)",
                             (u.id, u.name, u.username, int(u.is_admin), now_iso()))

    def flag(self, user_id: str, on: bool = True) -> None:
        with self.db.connection() as conn:
            if on:
                conn.execute("INSERT OR IGNORE INTO remote_access_users(user_id, granted_by, granted_at) VALUES (?, 'test', ?)", (user_id, now_iso()))
            else:
                conn.execute("DELETE FROM remote_access_users WHERE user_id = ?", (user_id,))

    def bind(self, user_id: str, role: str = "viewer") -> None:
        with self.db.connection() as conn:
            conn.execute("INSERT INTO bindings(id, subject_kind, subject_id, role_id, scope_type, scope_id, effect, permission_revision, assigned_by, created_at) "
                         "VALUES (?, 'user', ?, ?, 'installation', '*', 'allow', ?, 'test', ?)", (new_id(), user_id, role, permission_revision(conn), now_iso()))

    def setting(self, key: str, value: str) -> None:
        from smplwise.db import set_setting

        with self.db.connection() as conn:
            set_setting(conn, key, value)

    def token(self, user: FakeUser) -> str:
        return self.core.issue(user.id)["access_token"]

    def login(self, user: FakeUser, **headers):
        return self.client.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {self.token(user)}", **headers})

    def audit(self, action: str) -> list[dict]:
        with self.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute("SELECT * FROM audit_log WHERE action = ? ORDER BY at", (action,)).fetchall()]


@pytest.fixture()
def arx(settings, tmp_path, monkeypatch):
    a = Arx(settings, tmp_path, monkeypatch)
    yield a
    hua.reset_for_tests()


def test_exchange_sets_the_session_cookie_and_the_same_principal(arx):
    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    r = arx.login(arx.viewer, **{"CF-Connecting-IP": "203.0.113.7", "CF-IPCountry": "IL"})
    assert r.status_code == 200, r.text
    assert r.json()["user"] == {"id": "u-viewer", "username": "dana", "display_name": "דנה", "source": "remote"}
    cookie = r.headers["set-cookie"]
    assert cookie.startswith("arx_session=") and "HttpOnly" in cookie and "Path=/arx/" in cookie and "SameSite=strict" in cookie
    me = arx.client.get("/arx/api/v1/me").json()
    assert me["user"]["id"] == "u-viewer" and me["user"]["source"] == "remote" and me["channel"] == "remote"
    assert me["has_access"] is True and me["bindings"][0]["role_id"] == "viewer"
    assert me["remote"]["remote.session"] == "rolling_90d" and me["remote"]["remote.default_profile"] == "main"
    assert "remote.require_mfa_admin" not in me["remote"]
    # the add-on asked HA core directly (never the Supervisor proxy) and attributed the call to the caller
    assert arx.core.dials[-1]["url"] == "ws://ha-core.test:8123/api/websocket"
    assert arx.core.dials[-1]["headers"] == {"X-Forwarded-For": "203.0.113.7"}
    row = arx.audit("auth.remote_session.created")[-1]
    details = json.loads(row["details_json"])
    assert row["actor_user_id"] == "u-viewer" and details["client_ip"] == "203.0.113.7" and details["country"] == "IL"
    assert "Bearer" not in (row["details_json"] or "") and "eyJ" not in (row["details_json"] or "")


def test_secure_cookie_behind_https(arx):
    arx.flag("u-viewer")
    r = arx.login(arx.viewer, **{"X-Forwarded-Proto": "https"})
    c = r.headers["set-cookie"]
    assert c.startswith("__Secure-arx_session=") and "Secure" in c and "HttpOnly" in c and "Path=/arx/" in c


def test_policy_flag_refuses_users_without_the_flag_in_hebrew(arx):
    arx.bind("u-viewer", "viewer")
    r = arx.login(arx.viewer)
    assert r.status_code == 403 and r.json()["code"] == "remote_not_allowed"
    assert "הגישה מרחוק לא הופעלה" in r.json()["user_message"]
    assert "set-cookie" not in r.headers
    assert arx.audit("auth.remote_session.rejected")[-1]["reason"] == "remote_not_allowed"


def test_policy_any_role(arx):
    arx.setting("remote.policy", "any_role")
    assert arx.login(arx.viewer).status_code == 403  # no role at all
    arx.bind("u-viewer", "viewer")
    assert arx.login(arx.viewer).status_code == 200  # any role will do, no flag needed


def test_inactive_directory_user_is_refused(arx):
    arx.flag("u-viewer")
    with arx.db.connection() as conn:
        conn.execute("UPDATE ha_users SET is_active = 0 WHERE id = 'u-viewer'")
    r = arx.login(arx.viewer)
    assert r.status_code == 403 and r.json()["code"] == "remote_user_inactive"


def test_mfa_required_for_admins_only_when_the_setting_is_on(arx):
    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    assert arx.login(arx.owner).status_code == 200  # D8: MFA optional by default
    arx.setting("remote.require_mfa_admin", "true")
    r = arx.login(arx.owner)
    assert r.status_code == 403 and r.json()["code"] == "remote_mfa_required"
    arx.flag("u-mfa")
    arx.bind("u-mfa", "system_admin")
    assert arx.login(arx.mfa).status_code == 200  # an admin with MFA in HA
    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    assert arx.login(arx.viewer).status_code == 200  # a non-admin without MFA


def test_garbage_and_expired_tokens_never_reach_ha(arx):
    for token in ("not-a-token", "a.b.c", make_jwt(time.time() - 5)):
        r = arx.client.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {token}"})
        assert r.status_code == 401 and r.json()["code"] == "remote_token_invalid"
    assert arx.core.dials == []
    r = arx.client.post("/arx/api/v1/auth/session")
    assert r.status_code == 401 and r.json()["code"] == "remote_login_required"


def test_a_token_ha_refuses_is_remembered(arx):
    forged = make_jwt(time.time() + 600)
    for _ in range(2):
        r = arx.client.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {forged}"})
        assert r.status_code == 401
    assert len(arx.core.dials) == 1  # the negative cache answered the second attempt


def test_rate_limit_per_address(arx, monkeypatch):
    monkeypatch.setattr(hua, "IP_LIMITS", [(60.0, 3)])
    arx.flag("u-viewer")
    codes = [arx.login(arx.viewer, **{"CF-Connecting-IP": "198.51.100.1"}).status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]
    assert arx.login(arx.viewer, **{"CF-Connecting-IP": "198.51.100.2"}).status_code == 200  # another address
    assert arx.audit("auth.remote_session.rejected")[-1]["reason"] == "rate_limited_ip"


def test_rate_limit_per_user(arx, monkeypatch):
    monkeypatch.setattr(hua, "USER_LIMITS", [(60.0, 2)])
    arx.flag("u-viewer")
    codes = [arx.login(arx.viewer, **{"CF-Connecting-IP": f"198.51.100.{i}"}).status_code for i in range(3)]
    assert codes == [200, 200, 429]


def test_logout_ends_the_session(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    assert arx.client.get("/arx/api/v1/me").status_code == 200
    r = arx.client.delete("/arx/api/v1/auth/session")
    assert r.status_code == 204 and "arx_session=" in r.headers.get("set-cookie", "")
    assert arx.client.get("/arx/api/v1/me").status_code == 401
    assert arx.audit("auth.remote_session.logout")[-1]["actor_user_id"] == "u-viewer"
    assert hua.STORE.count() == 0


def test_every_exchange_rotates_the_session_id(arx):
    arx.flag("u-viewer")
    a = arx.login(arx.viewer).cookies.get("arx_session")
    b = arx.login(arx.viewer).cookies.get("arx_session")
    assert a and b and a != b


def test_session_ends_with_its_access_token(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    for s in list(hua.STORE._sessions.values()):
        s.token_exp = time.time() - 1
    assert arx.client.get("/arx/api/v1/me").status_code == 401


def test_revalidation_drops_a_revoked_session_within_a_pass(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    arx.core.revoke_user("u-viewer")  # the "…/arx/" refresh token deleted in the HA profile
    for s in hua.STORE._sessions.values():
        s.last_validated -= hua.REVALIDATE_EVERY_S + 1
    dropped = asyncio.run(hua.revalidate_once(arx.db, arx.settings))
    assert dropped == 1
    assert arx.client.get("/arx/api/v1/me").status_code == 401
    assert arx.audit("auth.remote_session.revoked")[-1]["reason"] == "token_revoked"


def test_revalidation_applies_the_policy(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    arx.flag("u-viewer", False)
    for s in hua.STORE._sessions.values():
        s.last_validated -= hua.REVALIDATE_EVERY_S + 1
    assert asyncio.run(hua.revalidate_once(arx.db, arx.settings)) == 1
    assert arx.audit("auth.remote_session.revoked")[-1]["reason"] == "remote_not_allowed"


def test_idle_sessions_are_not_revalidated(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    dials = len(arx.core.dials)
    for s in hua.STORE._sessions.values():
        s.last_validated -= hua.REVALIDATE_EVERY_S + 1
        s.last_used -= hua.ACTIVE_WINDOW_S + 1
    asyncio.run(hua.revalidate_once(arx.db, arx.settings))
    assert len(arx.core.dials) == dials


def test_bearer_requests_map_to_the_same_principal(arx):
    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    token = arx.token(arx.viewer)
    fresh = TestClient(arx.app)  # no cookie
    r = fresh.get("/arx/api/v1/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200 and r.json()["user"]["id"] == "u-viewer" and r.json()["user"]["source"] == "remote"
    assert fresh.get("/arx/api/v1/me", headers={"Authorization": f"Bearer {make_jwt(time.time() + 60)}"}).status_code == 401
    # the local channel never takes a bearer token as an identity
    local = TestClient(create_app(dataclasses.replace(arx.settings, dev_user=None)))
    assert local.get("/api/v1/me", headers={"Authorization": f"Bearer {token}"}).json()["code"] == "untrusted_origin"


def test_remote_sign_in_never_bootstraps_the_admin(arx):
    """bootstrap_admin_username = joni (the test settings) and HA's joni signs in remotely: no system_admin grant."""
    arx.flag("u-owner")
    assert arx.login(arx.owner).status_code == 200
    me = arx.client.get("/arx/api/v1/me").json()
    assert me["bootstrap_state"] == "pending" and me["bindings"] == []
    assert arx.audit("rbac.bootstrap_admin") == []


def test_websocket_checks_origin_and_session(arx):
    from starlette.websockets import WebSocketDisconnect

    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    assert arx.login(arx.viewer).status_code == 200
    with pytest.raises(WebSocketDisconnect):
        with arx.client.websocket_connect("/arx/api/v1/me/ws", headers={"Origin": "https://evil.example"}) as ws:
            ws.receive_text()
    bare = TestClient(arx.app)
    bare.cookies.update(arx.client.cookies)
    with pytest.raises(WebSocketDisconnect):
        with bare.websocket_connect("/arx/api/v1/me/ws") as ws:  # the cookie without any Origin
            ws.receive_text()
    with arx.client.websocket_connect("/arx/api/v1/me/ws", headers=ORIGIN) as ws:
        hello = json.loads(ws.receive_text())
        assert hello["type"] == "hello"


def test_revoked_session_closes_its_websocket(arx):
    from starlette.websockets import WebSocketDisconnect

    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    assert arx.login(arx.viewer).status_code == 200
    with arx.client.websocket_connect("/arx/api/v1/me/ws", headers=ORIGIN) as ws:
        assert json.loads(ws.receive_text())["type"] == "hello"
        assert arx.client.delete("/arx/api/v1/auth/session").status_code == 204
        with pytest.raises(WebSocketDisconnect) as exc:
            for _ in range(5):
                ws.receive_text()
        assert exc.value.code == 4401


def test_remote_access_flag_endpoint(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    # the local (developer identity) admin toggles the flag: system.configure, audited, sessions end at once
    admin = TestClient(arx.app)
    arx.bind("dev-joni", "system_admin")
    users = {u["id"]: u for u in admin.get("/api/v1/identity/users").json()["users"]}
    assert users["u-viewer"]["remote_access"] is True and users["u-owner"]["remote_access"] is False
    r = admin.put("/api/v1/access/users/u-viewer/remote-access", json={"enabled": False})
    assert r.status_code == 200 and r.json()["sessions_ended"] == 1
    assert arx.client.get("/arx/api/v1/me").status_code == 401
    assert json.loads(arx.audit("remote.access_flag")[-1]["details_json"]) == {"before": True, "after": False, "sessions_ended": 1}
    assert admin.put("/api/v1/access/users/nobody/remote-access", json={"enabled": True}).status_code == 404
    arx.bind("dev-dana", "viewer")
    assert admin.put("/api/v1/access/users/u-owner/remote-access", json={"enabled": True}, headers={"X-SW-Dev-User": "dana"}).status_code == 403


def test_remote_settings_are_validated(arx):
    admin = TestClient(arx.app)
    arx.bind("dev-joni", "system_admin")
    s = admin.get("/api/v1/settings").json()["settings"]
    assert s["remote.policy"] == "flag" and s["remote.session"] == "rolling_90d" and s["remote.idle_lock_minutes"] == 720
    assert s["remote.default_profile"] == "main" and s["remote.mse_fallback"] == "true" and s["remote.require_mfa_admin"] == "false"
    ok = admin.patch("/api/v1/settings", json={"remote.policy": "any_role", "remote.session": "rolling_90d_idle_lock", "remote.idle_lock_minutes": 30})
    assert ok.status_code == 200
    for bad in ({"remote.policy": "all"}, {"remote.idle_lock_minutes": 2}, {"remote.session": "forever"}, {"remote.default_profile": "hd"}):
        assert admin.patch("/api/v1/settings", json=bad).status_code == 422


def test_remote_config_is_public_on_the_remote_channel_only(arx):
    r = arx.client.get("/arx/api/v1/auth/remote-config")
    assert r.status_code == 200 and r.json() == {"path": "/arx/", "session": "rolling_90d", "idle_lock_minutes": 720}
    assert TestClient(arx.app).get("/api/v1/auth/remote-config").status_code == 404
    assert TestClient(arx.app).post("/api/v1/auth/session", headers={"Authorization": "Bearer x.y.z"}).status_code == 404


# every route of the app, reached on the remote channel without a session, is refused (CR-008 §3e.2)
# config; an idempotent sign-out; the CSP report sink (CR-008 P2: counters only, rate-limited, bounded)
PUBLIC_ON_REMOTE = {("GET", "/api/v1/auth/remote-config"), ("GET", "/api/v1/auth/app-download"), ("GET", "/api/v1/auth/app-download/file"), ("DELETE", "/api/v1/auth/session"), ("POST", "/api/v1/csp-report"),
                    # LOGOS295B / WHITELABEL097 (2.16.0): the sign-in card shows the company name and logo before a session exists, so the brand
                    # public read and the stamped (immutable, no private data) logo images are public by design (tests/test_brand_logos_295.py, test_white_label_097.py)
                    ("GET", "/api/v1/brand/public"), ("GET", "/api/v1/brand/company-logo/{variant}/{filename}"), ("GET", "/api/v1/brand/white-label/logo/{variant}/{filename}"),
                    # USR2: the Arx-only sign-in, its second step and the first-login / reset link page are public by nature (403 while
                    # security.local_identity is off; tests/test_local_identity.py covers their guards)
                    ("POST", "/api/v1/auth/local/sign-in"), ("POST", "/api/v1/auth/local/sign-in/second-factor"), ("POST", "/api/v1/auth/local/set-password"),
                    # USR2 phase 2: the self-service reset by a WhatsApp code (tests/test_local_reset.py covers the guards)
                    ("POST", "/api/v1/auth/local/reset/request"), ("POST", "/api/v1/auth/local/reset/confirm"),
                    # USR2 phase 4: the passkey answer to the pending second step and the passkey-first sign-in (tests/test_local_passkeys.py)
                    ("POST", "/api/v1/auth/local/sign-in/passkey/options"), ("POST", "/api/v1/auth/local/sign-in/passkey"),
                    ("POST", "/api/v1/auth/local/passkey/options"), ("POST", "/api/v1/auth/local/passkey"),
                    # APPREFRESH-295: the phone app's refresh / sign-out / access-token check are public by nature (404 while
                    # security.app_refresh is off, guard first; tests/test_app_refresh_295.py covers the guard and the tokens)
                    ("POST", "/api/v1/auth/app/refresh"), ("POST", "/api/v1/auth/app/sign-out"), ("GET", "/api/v1/auth/app/whoami"),
                    # APPREFRESH2-295: the device-key proof nonce (the same guard; tests/test_app_refresh_devicekey_295.py)
                    ("POST", "/api/v1/auth/app/refresh-challenge"),
                    # SESSIONEXCH2-295: the WebView session exchange (bearer access token + device-key proof) and the WebView's redeem of its
                    # one-time code - 404 while security.app_session_exchange or security.app_refresh is off (tests/test_app_session_295.py)
                    ("POST", "/api/v1/auth/app/session"), ("GET", "/api/v1/auth/app/session/redeem"),
                    # MFA-DEVICEKEY-2490: the phone key's sign-in challenge (before the sign-in; tests/test_mfa_devicekey_2490.py)
                    ("POST", "/api/v1/auth/device-keys/sign-in/challenge")}
BLOCKED_ON_REMOTE = {("POST", "/api/v1/ha/bridge/ping"), ("POST", "/api/v1/ha/bridge/directory"),  # 404: the bridge's signed calls
                     # CR-NOTICE106: the TV boards' tokenised display routes and page need no session; on the remote channel they answer the uniform
                     # 404 unless notices.boards.remote is on (tests/test_notices_106.py covers both). /api/v1/b/{slug} is the page router as this test mounts it
                     ("GET", "/api/v1/notices/display/{slug}"), ("GET", "/api/v1/notices/display/{slug}/logo/company"), ("GET", "/api/v1/b/{slug}"),
                     # NOTICESLIDES-295: the slide pictures and the building photo are read with the board token, like the logo
                     ("GET", "/api/v1/notices/display/{slug}/slide/{slide_id}"), ("GET", "/api/v1/notices/display/{slug}/photo"),
                     # LOBBY-STYLES-2300: the night building photo of the luxury lobby styles, read with the board token like the day photo
                     ("GET", "/api/v1/notices/display/{slug}/photo-night"),
                     # NOTICERSS-295: a news source's logo on the board, read with the board token like the other display pictures
                     ("GET", "/api/v1/notices/display/{slug}/news-logo/{source_id}"),
                     # BUSTIMES-295: the board's bus-times feed is read with the board token like the other display routes (uniform 404 on remote)
                     ("GET", "/api/v1/notices/display/{slug}/transit"),
                     # CALCONNECT-2330: the outgoing iCal feed document has no signed-in person (a subscriber cannot sign in); until the contract
                     # 15.11 feed review it is local-only - remote_channel.BLOCKED_ON_REMOTE answers the uniform 404 on the tunnel
                     ("GET", "/api/v1/calendar/feed/{name}"),
                     # CR-022 section 10: the NVR connection, its test and the restart are local-only
                     ("GET", "/api/v1/nvr/vendors"), ("GET", "/api/v1/nvr/connection"), ("PUT", "/api/v1/nvr/connection"), ("DELETE", "/api/v1/nvr/connection"),
                     ("POST", "/api/v1/nvr/connection/test"), ("POST", "/api/v1/system/restart"),
                     # CR-016 section 18: the music server connection (address, write-only token, SSRF-shaped test) is local-only
                     ("GET", "/api/v1/multimedia/admin/ma-connection"), ("PUT", "/api/v1/multimedia/admin/ma-connection"),
                     ("POST", "/api/v1/multimedia/admin/ma-connection/test"),
                     # CR-020 phase D: the bulk encoding change and its preview are local-only
                     ("POST", "/api/v1/nvr/encoding-batches"), ("POST", "/api/v1/nvr/encoding-batches/preview"),
                     # NVRMASK-295: the privacy-mask preview / write is local-only
                     ("POST", "/api/v1/nvr/privacy-masks/preview"), ("POST", "/api/v1/nvr/privacy-masks/apply"),
                     ("POST", "/api/v1/nvr/privacy-masks/copy/plan"),
                     # CR-028: the cast administration (relay origin and its self-check, per-screen switches, the test cast) is local-only
                     ("GET", "/api/v1/multimedia/cast/config"), ("PUT", "/api/v1/multimedia/cast/config"), ("POST", "/api/v1/multimedia/cast/origin/check"),
                     ("GET", "/api/v1/multimedia/cast/screens"), ("PUT", "/api/v1/multimedia/cast/screens/{key}"), ("POST", "/api/v1/multimedia/cast/test"),
                     # CR-038 S5a: the WhatsApp test send is local-only
                     ("POST", "/api/v1/messaging/whatsapp/test"),
                     # CR-038 S4: the tickets handler page's address probe fetches an administrator-typed URL - local sessions only
                     ("POST", "/api/v1/tickets/address/probe"),
                     # CR-038 security review 2026-10-14: the module key rotation revokes every live link - local sessions only
                     ("POST", "/api/v1/tickets/key/rotate"),
                     # TKSECRETS2: the in-app secrets store is local-only (remote_channel.BLOCKED_ON_REMOTE; the list here had missed it on the base)
                     ("GET", "/api/v1/system/secrets"), ("PUT", "/api/v1/system/secrets/{name}"), ("DELETE", "/api/v1/system/secrets/{name}"),
                     ("POST", "/api/v1/system/secrets/{name}/test"),
                     # HEALTH-GO2RTC-FOLLOWUP-2431: the video service list and choice (the address every live / playback path uses) - local sessions only
                     ("GET", "/api/v1/system/video-services"), ("PUT", "/api/v1/system/video-services/selection"),
                     ("DELETE", "/api/v1/system/video-services/selection"),
                     # WEBRTC-REACH-2590: the WebRTC reach check sits under the same local-only prefix (its own remote 404 is in test_webrtc_reach_2590.py)
                     ("GET", "/api/v1/system/video-services/webrtc-reach"),
                     # USR2 P3: the service identity (which Home Assistant user acts for Arx-only users) - local sessions only
                     ("GET", "/api/v1/identity/service-identity"), ("PUT", "/api/v1/identity/service-identity"),
                     # SVCIDENT3: the runnable switch is local-only too (prefix-blocked in remote_channel; the remote 404 is asserted in test_service_identity_runnable.py)
                     ("PUT", "/api/v1/identity/service-identity/runnable"),
                     # CR-WISKEY-HMAC-ROTATION-295: the bridge key administration is local-only
                     ("GET", "/api/v1/system/bridge-key"), ("PUT", "/api/v1/system/bridge-key/settings"),
                     ("POST", "/api/v1/system/bridge-key/rotations"), ("POST", "/api/v1/system/bridge-key/rotations/{rotation_id}/resume"),
                     # WXH-LEFTOVERS-2405: the owner contacts and the Settings banner of a bridge-key notice (the same local-only prefix)
                     ("PUT", "/api/v1/system/bridge-key/owner-contacts"), ("GET", "/api/v1/system/bridge-key/notice"),
                     # WXH4-EMERGENCY-REVOKE-2407: the emergency revoke and its one-time reveal are local-only by design (the same prefix)
                     ("POST", "/api/v1/system/bridge-key/revoke"), ("POST", "/api/v1/system/bridge-key/revoke/reveal"),
                     # WISKEY-R8-2520: the manual service grant v3 status (one signed READ to WisKey) - the same local-only prefix
                     ("GET", "/api/v1/system/bridge-key/service-grant"),
                     # WISKEY-PAIRING-2382: the Arx <-> WisKey pairing block (its repair answer carries a new pairing code) is local-only
                     ("GET", "/api/v1/system/wiskey-pairing"), ("POST", "/api/v1/system/wiskey-pairing/probe"),
                     ("POST", "/api/v1/system/wiskey-pairing/repair")}
# SVCIDENT-AMEND273 (owner decision 5, 2026-10-18): the extended mode's OFF-only kill switch is deliberately NOT local-only - it sits outside
# the blocked `/identity/service-identity` prefix, so on the remote channel it needs a session (401 without one, like every other route)
# and then a system administrator (tests/test_service_identity_remote_kill.py). It is listed here so a later block of it fails a test.
REMOTE_KILL_SWITCH = ("POST", "/api/v1/identity/extended-mode/off")


def test_the_extended_mode_kill_switch_is_reachable_on_the_remote_channel():
    from smplwise import remote_channel

    from test_plan_routes_unique import _routers

    routes = {(m, "/api/v1" + r.path) for router in _routers().values() for r in router.routes if hasattr(r, "path") for m in getattr(r, "methods", set())}
    assert REMOTE_KILL_SWITCH in routes
    assert REMOTE_KILL_SWITCH not in BLOCKED_ON_REMOTE and REMOTE_KILL_SWITCH not in PUBLIC_ON_REMOTE
    path = REMOTE_KILL_SWITCH[1]
    assert not any(path == b or path.startswith(b + "/") for b in remote_channel.BLOCKED_ON_REMOTE)
    assert ("PUT", "/api/v1/identity/service-identity/runnable") in BLOCKED_ON_REMOTE  # the full allowlist editor stays local-only


def test_every_route_needs_a_remote_session(arx):
    from fastapi.routing import APIRoute, APIWebSocketRoute
    from starlette.websockets import WebSocketDisconnect

    from test_plan_routes_unique import _routers

    fresh = TestClient(arx.app)
    leaks = []
    checked = 0
    # a router that gathers sub-routers (routers/wiskey_installer.py) lists them as FastAPI's `_IncludedRouter` wrappers, which have no
    # path; their routes are walked through the sub-routers' own modules, which `_routers()` finds as well
    routes = [r for router in _routers().values() for r in router.routes if isinstance(r, (APIRoute, APIWebSocketRoute))]
    for route in routes:
        full = "/api/v1" + route.path
        path = "/".join("x" if seg.startswith("{") else seg for seg in full.split("/"))
        if isinstance(route, APIRoute):
            for method in sorted(route.methods - {"HEAD"}):
                if (method, full) in PUBLIC_ON_REMOTE:
                    continue
                checked += 1
                r = fresh.request(method, "/arx" + path, headers={"X-Remote-User-Id": "u-owner", "X-SW-Dev-User": "joni"})
                blocked = (method, full) in BLOCKED_ON_REMOTE or full.startswith("/api/v1/recorders")  # CR-024: recorders are local-only
                if r.status_code != (404 if blocked else 401):
                    leaks.append((method, full, r.status_code))
        elif isinstance(route, APIWebSocketRoute):
            checked += 1
            try:
                with fresh.websocket_connect("/arx" + path, headers=ORIGIN) as ws:
                    ws.receive_text()
                leaks.append(("WS", route.path, "accepted"))
            except WebSocketDisconnect:
                pass
    assert checked > 200
    assert leaks == [], leaks


# ---------------------------------------------------------------- security review round 1 (B1, M2, M3, M4, V1)

def _rotate_signing_key(client, **headers):
    return client.post("/arx/api/v1/evidence/signing/rotate", content=b"x", headers={"Content-Type": "text/plain", **headers})


@pytest.fixture()
def arx_admin(arx):
    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    assert arx.login(arx.owner).status_code == 200
    return arx


def test_csrf_foreign_origin_with_the_cookie_is_refused(arx_admin):
    arx = arx_admin
    r = _rotate_signing_key(arx.client, Origin="https://evil.example.com")
    assert r.status_code == 403 and r.json()["code"] == "csrf_refused"
    r = _rotate_signing_key(arx.client, **{"Sec-Fetch-Site": "same-site", "Origin": "http://testserver"})
    assert r.status_code == 403, "Sec-Fetch-Site wins over a matching Origin"
    row = arx.audit("auth.remote_csrf_refused")[0]
    assert row["actor_user_id"] == "u-owner" and json.loads(row["details_json"])["origin"] == "https://evil.example.com"
    assert arx.audit("evidence.signing.rotate") == [] or all(a["decision"] != "allowed" for a in arx.audit("evidence.signing.rotate"))


def test_csrf_cookie_without_origin_or_fetch_metadata_is_refused(arx_admin):
    arx = arx_admin
    bare = TestClient(arx.app)  # no Origin, no Sec-Fetch-Site
    bare.cookies.update(arx.client.cookies)
    assert _rotate_signing_key(bare).status_code == 403
    assert bare.delete("/arx/api/v1/auth/session").status_code == 403
    assert bare.get("/arx/api/v1/me").status_code == 200, "safe methods need no proof of origin"


def test_csrf_same_origin_passes(arx_admin):
    arx = arx_admin
    assert _rotate_signing_key(arx.client).status_code not in (401, 403)  # Origin http://testserver (the fixture's default)
    fresh = TestClient(arx.app)
    fresh.cookies.update(arx.client.cookies)
    assert _rotate_signing_key(fresh, **{"Sec-Fetch-Site": "same-origin"}).status_code not in (401, 403)
    assert _rotate_signing_key(fresh, Origin="https://testserver", **{"X-Forwarded-Proto": "https"}).status_code not in (401, 403)
    assert _rotate_signing_key(fresh, Origin="http://testserver.evil.com").status_code == 403


def test_csrf_bearer_only_requests_are_exempt(arx):
    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    token = arx.token(arx.owner)
    r = _rotate_signing_key(TestClient(arx.app), Authorization=f"Bearer {token}", Origin="https://elsewhere.example")
    assert r.status_code not in (401, 403), r.text


def test_bearer_validation_runs_without_the_write_lock(arx, monkeypatch):
    """SW_DB_IO_GUARD finding (2026-09-29): a write-mode remote request validated its bearer token against Home
    Assistant (a WebSocket round trip) while holding the request's write lock."""
    import sqlite3

    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    token = arx.token(arx.owner)
    real_validate = hua.validate_token
    free: list[bool] = []

    async def validate(settings, tok, ip):
        probe = sqlite3.connect(arx.app.state.db.path, timeout=0, isolation_level=None)
        try:
            probe.execute("BEGIN IMMEDIATE")
            probe.execute("ROLLBACK")
            free.append(True)
        except sqlite3.OperationalError:
            free.append(False)
        finally:
            probe.close()
        return await real_validate(settings, tok, ip)

    monkeypatch.setattr(hua, "validate_token", validate)
    r = _rotate_signing_key(TestClient(arx.app), Authorization=f"Bearer {token}")
    assert r.status_code not in (401, 403, 500), r.text
    assert free == [True]


class _LockWatch:
    """Records, for one remote request at a time, every write-lock turn given up (auth.unlocked), every HA validation
    and every refusal / sign-in audit - each with whether the request's write gate was held at that moment - plus the
    I/O guard's findings (tests/db_io_guard.py). Since 2026-09-30 a remote request is authenticated before its write
    transaction opens (auth.resolve_remote_first), so it never has a turn to give up: `turns` stays empty."""

    def __init__(self, arx, monkeypatch) -> None:
        import db_io_guard
        from smplwise import auth as auth_mod
        from smplwise import db as db_mod

        self.arx, self.turns, self.ha, self.audits = arx, [], [], []
        monkeypatch.setattr(db_mod, "BUSY_TIMEOUT_S", 1.0)  # a write under the lock would fail fast, not hang 10 s
        gate = arx.app.state.db.gate
        real_unlocked, real_validate, real_audit = auth_mod.unlocked, hua.validate_token, hua._audit

        def unlocked(conn):
            self.turns.append("unlocked")
            return real_unlocked(conn)

        async def validate(settings, tok, ip):
            self.ha.append(gate.state()["held"])
            return await real_validate(settings, tok, ip)

        def audit(db, **kw):
            self.audits.append((kw.get("action"), gate.state()["held"]))
            return real_audit(db, **kw)

        monkeypatch.setattr(auth_mod, "unlocked", unlocked)
        monkeypatch.setattr(hua, "validate_token", validate)
        monkeypatch.setattr(hua, "_audit", audit)
        self._guard = db_io_guard
        db_io_guard.FINDINGS.items.clear()
        mp = pytest.MonkeyPatch()
        db_io_guard.install(mp.setattr)
        self._mp = mp

    def reset(self) -> None:
        self.turns.clear()
        self.ha.clear()
        self.audits.clear()

    def assert_nothing_under_the_lock(self) -> None:
        assert True not in self.ha, "Home Assistant was asked while the request held the write gate"
        assert all(not held for _, held in self.audits), f"an audit row was written under the gate: {self.audits}"
        found = self._guard.FINDINGS.report()
        assert found == [], found

    def close(self) -> None:
        self._mp.undo()
        self._guard.FINDINGS.items.clear()


@pytest.fixture()
def watch(arx, monkeypatch):
    w = _LockWatch(arx, monkeypatch)
    yield w
    w.close()


def _bearer_session_of(token: str):
    sid = hua.STORE._by_token.get(hua.token_hash(token))
    return hua.STORE._sessions.get(sid) if sid else None


def test_only_an_unvalidated_bearer_gives_up_the_write_lock(arx, watch):
    """A cookie session or a cached bearer answers from memory - no turn in the write queue; anything that asks HA or
    writes a row does so before the request's write transaction opens (2026-09-30: nothing is held, so no turn is given
    up either - `turns` stays empty). Revoked chains and expired sessions on both paths included."""
    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    token = arx.token(arx.owner)
    bearer = TestClient(arx.app)
    assert _rotate_signing_key(bearer, Authorization=f"Bearer {token}").status_code not in (401, 403, 500)
    assert watch.turns == [] and watch.ha == [False]  # first sight: validated against HA before the write transaction
    watch.reset()
    assert _rotate_signing_key(bearer, Authorization=f"Bearer {token}").status_code not in (401, 403, 500)
    assert watch.turns == [] and watch.ha == []  # cached: no turn, no HA
    assert arx.login(arx.owner).status_code == 200
    watch.reset()
    r = _rotate_signing_key(arx.client, **ORIGIN)
    assert r.status_code not in (401, 403, 500), r.text
    assert watch.turns == []  # the cookie session answers from memory

    # a stale cookie session is re-checked against HA before the request - without the lock
    cookie_sessions = [s for s in hua.STORE._sessions.values() if s.via == "cookie"]
    for s in cookie_sessions:
        s.last_validated -= 10 * 3600
        s.recheck_after = 0.0
    watch.reset()
    r = _rotate_signing_key(arx.client, **ORIGIN)
    assert r.status_code not in (403, 500), r.text
    assert watch.turns == [] and watch.ha == [False]

    # an expired cookie session: dropped from memory, refused at once - nothing to ask, nothing written, no turn
    for s in [s for s in hua.STORE._sessions.values() if s.via == "cookie"]:
        s.token_exp = time.time() - 1
    watch.reset()
    assert _rotate_signing_key(arx.client, **ORIGIN).status_code == 401
    assert watch.turns == [] and watch.ha == []

    # a revoked cookie chain: the revoke dropped the session - refused from memory, no turn
    assert arx.login(arx.owner).status_code == 200
    s = next(x for x in hua.STORE._sessions.values() if x.via == "cookie")
    hua.STORE.revoke_sign_ins({s.iss_hash}, [s])
    watch.reset()
    assert _rotate_signing_key(arx.client, **ORIGIN).status_code == 401
    assert watch.turns == [] and watch.ha == []

    # an expired bearer session: dropped; the token itself is still valid at HA - validated again without the lock
    b = _bearer_session_of(token)
    assert b is not None
    b.token_exp = time.time() - 1
    watch.reset()
    assert _rotate_signing_key(bearer, Authorization=f"Bearer {token}").status_code not in (401, 403, 500)
    assert watch.turns == [] and watch.ha == [False]

    # a revoked bearer chain: the session is dropped; the next request asks HA and is refused - and its refusal row is
    # written (before any write transaction of the request), not lost
    b = _bearer_session_of(token)
    hua.STORE.revoke_sign_ins({b.iss_hash}, [b])
    watch.reset()
    r = _rotate_signing_key(bearer, Authorization=f"Bearer {token}")
    assert r.status_code == 401 and r.json()["code"] == "remote_session_revoked", r.text
    assert watch.turns == []
    assert ("auth.remote_session.rejected", False) in watch.audits
    assert any(row["reason"] == "remote_session_revoked" for row in arx.audit("auth.remote_session.rejected"))
    watch.assert_nothing_under_the_lock()


def _jump_clock_after_the_first_lookup(monkeypatch, seconds: float) -> None:
    """The clock crosses a threshold right after the request's first look at the session store - the gap in which the
    old two-step check (peek, then resolve) could decide "from memory" and then ask HA under the lock."""
    real_get, real_time = hua.STORE.get, time.time
    state = {"jumped": False}

    def get(sid):
        out = real_get(sid)
        state["jumped"] = True
        return out

    monkeypatch.setattr(hua.STORE, "get", get)
    monkeypatch.setattr(hua.time, "time", lambda: real_time() + (seconds if state["jumped"] else 0.0))


def test_a_cookie_session_turning_stale_mid_request_asks_ha_without_the_lock(arx, watch, monkeypatch):
    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    assert arx.login(arx.owner).status_code == 200
    s = next(x for x in hua.STORE._sessions.values() if x.via == "cookie")
    s.last_validated = time.time() - hua.STALE_AFTER_S + 0.5  # fresh at the first look, stale right after it
    s.recheck_after = 0.0
    _jump_clock_after_the_first_lookup(monkeypatch, 5.0)
    watch.reset()
    r = _rotate_signing_key(arx.client, **ORIGIN)
    assert r.status_code not in (403, 500), r.text
    assert watch.ha in ([], [False])  # asked (without the lock) or answered from memory - never under the lock
    watch.assert_nothing_under_the_lock()


def test_a_bearer_session_crossing_the_cache_window_mid_request_asks_ha_without_the_lock(arx, watch, monkeypatch):
    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    token = arx.token(arx.owner)
    bearer = TestClient(arx.app)
    assert _rotate_signing_key(bearer, Authorization=f"Bearer {token}").status_code not in (401, 403, 500)
    b = _bearer_session_of(token)
    b.last_validated = time.time() - hua.BEARER_CACHE_S + 0.5
    _jump_clock_after_the_first_lookup(monkeypatch, 5.0)
    watch.reset()
    assert _rotate_signing_key(bearer, Authorization=f"Bearer {token}").status_code not in (401, 403, 500)
    assert watch.ha == [False] and watch.turns == []
    watch.assert_nothing_under_the_lock()


def test_a_bearer_session_revoked_mid_request_is_refused_without_the_lock(arx, watch, monkeypatch):
    arx.flag("u-owner")
    arx.bind("u-owner", "system_admin")
    token = arx.token(arx.owner)
    bearer = TestClient(arx.app)
    assert _rotate_signing_key(bearer, Authorization=f"Bearer {token}").status_code not in (401, 403, 500)
    real_get_bearer = hua.STORE.get_bearer

    def revoked_meanwhile(key):
        b = _bearer_session_of(token)
        if b is not None:  # the administrator's revoke lands between the request's lookups
            hua.STORE.revoke_sign_ins({b.iss_hash}, [b])
        return real_get_bearer(key)

    monkeypatch.setattr(hua.STORE, "get_bearer", revoked_meanwhile)
    watch.reset()
    r = _rotate_signing_key(bearer, Authorization=f"Bearer {token}")
    assert r.status_code == 401 and r.json()["code"] == "remote_session_revoked", r.text
    assert watch.turns == [] and watch.ha == [False]
    assert ("auth.remote_session.rejected", False) in watch.audits
    assert any(row["reason"] == "remote_session_revoked" for row in arx.audit("auth.remote_session.rejected"))
    watch.assert_nothing_under_the_lock()


def test_rotation_ends_the_previous_session(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    old = arx.client.cookies.get("arx_session")
    assert arx.login(arx.viewer).status_code == 200  # the browser re-exchanges with its cookie
    new = arx.client.cookies.get("arx_session")
    assert old != new and hua.STORE.count() == 1
    stale = TestClient(arx.app)
    stale.cookies.set("arx_session", old)
    assert stale.get("/arx/api/v1/me").status_code == 401
    assert arx.client.get("/arx/api/v1/me").status_code == 200


def test_rotation_keeps_open_websockets(arx):
    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    assert arx.login(arx.viewer).status_code == 200
    with arx.client.websocket_connect("/arx/api/v1/me/ws", headers=ORIGIN) as ws:
        assert json.loads(ws.receive_text())["type"] == "hello"
        assert arx.login(arx.viewer).status_code == 200
        asyncio.run(hua._close_sockets())
        assert list(hua.STORE._sockets.values())[0], "the socket moved to the new session"


def test_logout_ends_every_session_of_the_chain(arx):
    arx.flag("u-viewer")
    assert arx.login(arx.viewer).status_code == 200
    other = TestClient(arx.app, headers=ORIGIN)  # another browser of the same user
    assert other.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {arx.token(arx.viewer)}"}).status_code == 200
    assert arx.login(arx.viewer).status_code == 200
    assert hua.STORE.count() == 2
    assert arx.client.delete("/arx/api/v1/auth/session").status_code == 204
    assert hua.STORE.count() == 1 and other.get("/arx/api/v1/me").status_code == 200  # the other browser stays


def test_flag_off_forgets_cached_bearer_principals(arx):
    arx.flag("u-viewer")
    token = arx.token(arx.viewer)
    api = TestClient(arx.app)
    assert api.get("/arx/api/v1/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200
    admin = TestClient(arx.app)
    arx.bind("dev-joni", "system_admin")
    assert admin.put("/api/v1/access/users/u-viewer/remote-access", json={"enabled": False}).status_code == 200
    r = api.get("/arx/api/v1/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403 and r.json()["code"] == "remote_not_allowed"
    row = arx.audit("auth.remote_session.rejected")[-1]
    assert row["reason"] == "remote_not_allowed" and json.loads(row["details_json"])["via"] == "bearer"


def test_bearer_path_limits_per_user(arx, monkeypatch):
    monkeypatch.setattr(hua, "USER_LIMITS", [(60.0, 2)])
    arx.flag("u-viewer")
    api = TestClient(arx.app)
    codes = [api.get("/arx/api/v1/me", headers={"Authorization": f"Bearer {arx.token(arx.viewer)}", "CF-Connecting-IP": f"198.51.100.{i}"}).status_code for i in range(3)]
    assert codes == [200, 200, 429]
    assert arx.audit("auth.remote_session.rejected")[-1]["reason"] == "rate_limited_user"


def test_websocket_accepts_a_bearer_without_cookie(arx):
    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    with TestClient(arx.app).websocket_connect("/arx/api/v1/me/ws", headers={"Authorization": f"Bearer {arx.token(arx.viewer)}"}) as ws:
        assert json.loads(ws.receive_text())["type"] == "hello"


def test_remote_user_controls_a_light(settings, tmp_path, monkeypatch):
    """Security review M4: device control is the owner's main remote use - the remote principal acts through the bridge
    exactly like an Ingress one (signed with the HA user id), and the audit says channel=remote."""
    from smplwise.services import ha_bridge, ha_client, ha_sync

    states = [{"entity_id": "light.lobby", "state": "off", "attributes": {"friendly_name": "Lobby light", "supported_features": 44},
               "last_changed": "2026-09-15T10:00:00+00:00", "last_updated": "2026-09-15T10:00:00+00:00"}]
    monkeypatch.setattr(ha_client, "get_states", lambda _s: states)
    arx = Arx(settings, tmp_path, monkeypatch, ha_url="http://ha.local:8123", ha_token="t")
    try:
        ha_sync.STATE.connected = True
        ha_sync.snapshot(arx.app.state.db, arx.settings)
        admin = TestClient(arx.app)
        secret = admin.get("/api/v1/ha/bridge/pairing").json()["pairing_code"]
        admin.post("/api/v1/ha/bridge/ping", json=ha_bridge.sign(secret, {"version": "0.2.5"}))
        calls = []

        def fake_execute(_settings, payload, timeout=15.0):
            calls.append(ha_bridge.verify(secret, payload) or payload)
            return {"ok": True, "context_id": "ctx"}

        monkeypatch.setattr(ha_client, "call_bridge_execute", fake_execute)
        arx.flag("u-viewer")
        arx.bind("u-viewer", "operator")
        assert arx.login(arx.viewer).status_code == 200
        body = {"allowed_action_id": "light.turn_on", "arguments": {"brightness_pct": 40}, "expected_state_version": None, "confirmation_grant": None,
                "client_request_id": "arx-1", "expires_at": soon()}
        r = arx.client.post("/arx/api/v1/ha/entities/light.lobby/actions", json=body)
        assert r.status_code == 202, r.text
        assert calls[-1]["user_id"] == "u-viewer" and calls[-1]["data"]["entity_id"] == "light.lobby"
        rows = [a for a in arx.audit("ha.action") if a["actor_user_id"] == "u-viewer"]
        assert rows and all(json.loads(a["details_json"])["channel"] == "remote" for a in rows)
        # a viewer without control is still refused, remote or not
        arx.flag("u-mfa")
        arx.bind("u-mfa", "viewer")
        assert arx.login(arx.mfa).status_code == 200
        assert arx.client.post("/arx/api/v1/ha/entities/light.lobby/actions", json={**body, "client_request_id": "arx-2"}).status_code == 403
    finally:
        hua.reset_for_tests()


def test_fake_login_flow_mirrors_ha_schemas():
    """V1: the fake refuses what HA core's login_flow / token views refuse (schemas read from HA core dev on
    2026-09-29), so the Playwright run against it proves the Arx client's requests are accepted."""
    core = FakeHaCore()
    base = {"client_id": "http://t/arx/", "handler": ["homeassistant", None], "redirect_uri": "http://t/arx/?auth_callback=1"}
    ch = "A" * 43
    assert core.start_flow({**base, "code_challenge": ch, "code_challenge_method": "S256"})[0] == 200
    assert core.start_flow({**base, "state": "x"})[0] == 400  # extra keys are refused
    assert core.start_flow({**base, "code_challenge": ch})[0] == 400  # a challenge without S256
    assert core.start_flow({**base, "code_challenge": ch, "code_challenge_method": "plain"})[0] == 400
    assert core.start_flow({**base, "code_challenge": "short", "code_challenge_method": "S256"})[0] == 400
    assert core.start_flow({**base, "handler": ["homeassistant"]})[0] == 400  # exactly two items
    assert core.start_flow({k: v for k, v in base.items() if k != "redirect_uri"})[0] == 400


def _code_for(core: FakeHaCore, base: dict, user: FakeUser, **pkce) -> str:
    status, form = core.start_flow({**base, **pkce})
    assert status == 200, form
    status, done = core.step_flow(form["flow_id"], {"client_id": base["client_id"], "username": user.username, "password": user.password})
    assert status == 200 and done["type"] == "create_entry", done
    return done["result"]


def test_older_ha_without_pkce_sign_in_and_exchange(arx):
    """CR-008 hotfix: an HA release without PKCE (<= 2026.9.x) refuses the PKCE keys with its exact 400; the Arx client
    retries once without them and exchanges the code WITHOUT a code_verifier; the token it gets opens an Arx session."""
    arx.flag("u-viewer")
    arx.bind("u-viewer", "viewer")
    core = arx.core
    core.pkce = False
    client_id = "http://testserver/arx/"
    base = {"client_id": client_id, "handler": ["homeassistant", None], "redirect_uri": f"{client_id}?auth_callback=1"}
    # the owner's HA 2026.9 answer, verbatim (probatio's undeclared-key message, wrapped by http/data_validator.py)
    assert core.start_flow({**base, "code_challenge": "A" * 43, "code_challenge_method": "S256"}) == (
        400, {"message": "Message format incorrect: not a valid option at 'code_challenge'"})
    code = _code_for(core, base, arx.viewer)
    status, tokens = core.token({"grant_type": "authorization_code", "code": code, "client_id": client_id})
    assert status == 200 and tokens["refresh_token"]
    assert core.code_grant_keys[-1] == ["client_id", "code", "grant_type"]  # no code_verifier
    r = arx.client.post("/arx/api/v1/auth/session", headers={"Authorization": f"Bearer {tokens['access_token']}"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["id"] == "u-viewer"
    # the refresh grant is the same with and without PKCE
    status, fresh = core.token({"grant_type": "refresh_token", "refresh_token": tokens["refresh_token"], "client_id": client_id})
    assert status == 200 and fresh["access_token"]


def test_ha_with_pkce_refuses_a_verifier_without_a_challenge():
    """HA with PKCE (core#181957) refuses a code_verifier for a flow started without a challenge (the downgrade
    defense), which is why the client omits it after the fallback; an HA without PKCE ignores it."""
    client_id = "http://t/arx/"
    base = {"client_id": client_id, "handler": ["homeassistant", None], "redirect_uri": f"{client_id}?auth_callback=1"}
    for pkce, expected in ((True, 400), (False, 200)):
        core = FakeHaCore(pkce=pkce)
        user = core.add_user(FakeUser("u-1", "dana", "pw", "דנה"))
        code = _code_for(core, base, user)
        status, body = core.token({"grant_type": "authorization_code", "code": code, "client_id": client_id, "code_verifier": "v" * 43})
        assert status == expected, body
    # and with PKCE, a challenge still needs its matching verifier
    core = FakeHaCore()
    user = core.add_user(FakeUser("u-1", "dana", "pw", "דנה"))
    code = _code_for(core, base, user, code_challenge="A" * 43, code_challenge_method="S256")
    assert core.token({"grant_type": "authorization_code", "code": code, "client_id": client_id})[1]["error_description"] == "Code verifier required"


def test_the_built_ui_contains_no_secrets():
    from pathlib import Path

    import re

    jwt = re.compile(r"eyJ[A-Za-z0-9_-]{16,}\.eyJ[A-Za-z0-9_-]{16,}\.")
    www = Path(__file__).resolve().parents[2] / "www"
    files = [f for f in www.rglob("*") if f.suffix in (".js", ".html", ".css", ".json")]
    assert files
    for f in files:
        text = f.read_text(encoding="utf-8", errors="replace")
        assert not jwt.search(text), f"a JWT-shaped token in {f.name}"
        assert "sk-" + "proj-" not in text and "Bearer ey" not in text, f.name


def test_csrf_refusal_is_machine_readable_with_a_stable_code_and_reason(arx_admin):
    """Contract v2: the apps send an Origin header; when it is missing or wrong the body says exactly what is wanted."""
    arx = arx_admin
    r = _rotate_signing_key(arx.client, Origin="")  # no usable Origin (the test client sends one by default), no Sec-Fetch-Site
    assert r.status_code == 403
    body = r.json()
    assert body["code"] == "csrf_refused" and body["retryable"] is False
    assert body["details"]["reason"] == "missing_origin" and body["details"]["required"]["header"] == "Origin"
    assert _rotate_signing_key(arx.client, Origin="https://evil.example.com").json()["details"]["reason"] == "origin_mismatch"
    assert _rotate_signing_key(arx.client, Origin="null").json()["details"]["reason"] == "origin_mismatch"
    assert _rotate_signing_key(arx.client, **{"Sec-Fetch-Site": "cross-site"}).json()["details"]["reason"] == "cross_site"
    assert _rotate_signing_key(arx.client, Origin="http://testserver").status_code != 403  # the documented form passes the rule
