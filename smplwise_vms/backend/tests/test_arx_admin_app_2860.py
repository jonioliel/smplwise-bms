"""ARX-SYSTEM-ADMIN-2860: an Arx system administrator in the phone app. The app's session, and a session made from the saved sign-in, close to
nothing but connecting a method as soon as the second factor is gone - like the browser's."""
from __future__ import annotations

import time

from fastapi.testclient import TestClient
from test_app_refresh_295 import rx  # noqa: F401 - the shared fixture
from test_app_refresh_devicekey_295 import prefresh, proof
from test_app_session_295 import exchange, redeem, signed_in, sproof, webview
from test_arx_system_admin_2860 import ARX, USERS, _enrol
from test_local_identity import GOOD, ORIGIN

from smplwise.services import app_refresh as svc
from smplwise.services import local_passwords as lp

PATHS = ("/sites", "/settings", "/cameras", "/identity/local-users", "/audit")


def test_the_app_stops_when_the_second_factor_is_gone(rx, monkeypatch):  # noqa: F811
    monkeypatch.setattr(svc, "_now", time.time)
    rx.clock = time.time
    lp._profile_override = lp.Profile(7, 10, 8, 1)
    assert rx.c.patch("/api/v1/settings", json={"security.local_identity": "on"}).status_code == 200
    r = rx.c.post(USERS, json={"username": "maria", "display_name": "Maria", "role_id": "system_admin", "scope_type": "installation", "scope_id": "*"})
    assert r.status_code == 201, r.text
    c = TestClient(rx.app, headers=ORIGIN)
    assert c.post(f"{ARX}/auth/local/set-password", json={"token": r.json()["link"]["path"].split("t=", 1)[1], "password": GOOD}).status_code == 200
    assert c.post(f"{ARX}/auth/local/sign-in", json={"username": "maria", "password": GOOD}).status_code == 200
    mine = _enrol(c)
    rx._clients["maria"] = c
    dev, out, key, app = signed_in(rx, "maria")
    assert {p: app.get(ARX + p).status_code for p in PATHS} == dict.fromkeys(PATHS, 200)
    assert c.post(f"{ARX}/auth/second-factor/disable", json={"code": mine["recovery_codes"][0]}).status_code == 200
    assert {p: app.get(ARX + p).status_code for p in PATHS} == dict.fromkeys(PATHS, 403)
    # the saved sign-in: a new pair of tokens, and a new session of the app from it
    r = prefresh(rx, out["refresh_token"], dev["device_id"], proof(rx, key, dev["device_id"], out["refresh_token"]))
    assert r.status_code == 200, r.text
    access = r.json()["access_token"]
    r = exchange(rx, access, dev["device_id"], sproof(rx, key, dev["device_id"], access))
    assert r.status_code == 200, r.text
    again = webview(rx)
    assert redeem(rx, r.json()["code"], again).status_code == 303
    assert {p: again.get(ARX + p).status_code for p in PATHS} == dict.fromkeys(PATHS, 403)
