"""FIX-SA3-2571 - third deep review 2.57 (DEEP-REVIEW-2571-SECURITY-ADMIN), the server side of SA3-01 .. SA3-04.

- SA3-01: the phone-key list carries the key's 16-hex fingerprint prefix (`fp`), so the Android app can adopt a registration whose
  answer was lost (it compares the prefix with the key it is waiting to confirm) instead of starting over and losing a key.
- SA3-02 (owner decision): a phone-key proof for a NAMED action is bound to exactly that action - one request, never the session's
  window, never another action. A challenge without an action still gives the window (the phone says so).
- SA3-03: the `register` challenge already asks for what the registration needs (a confirmation, or a sign-in within 5 minutes for
  a first factor) - before the phone creates a key - and spends nothing.
- SA3-04: the remote refusal of a valid device token writes its audit row in a short side transaction, once per (device, reason) per
  hour: a phone retrying its batch neither writes a row per try nor waits for the write lock (the 403 never turns into a 5xx).
The phone is simulated with generated P-256 keys (tests/test_mfa_devicekey_2490.py), no real key, no secret."""
from __future__ import annotations

import base64
import hashlib
import json
import sqlite3
import time

from smplwise.routers import presence as presence_router
from smplwise.services import step_up
from test_mfa_devicekey_2490 import CHALLENGE, KEYS, Phone, prove, register, step_up_challenge, title, verify
from test_second_factor import arx, fresh_login  # noqa: F401 - `arx` is the fixture
from test_xsecfix_297 import ARX, USERS, _app_client, _device, bearer, rx  # noqa: F401 - `rx` is the fixture


# ---------------------------------------------------------------- SA3-02: the proof opens exactly the signed action

def test_a_phone_key_proof_opens_exactly_the_signed_action_once(arx):
    assert fresh_login(arx, arx.owner).status_code == 200
    phone = Phone()
    assert register(arx, phone).status_code == 200
    assert title(arx, "A").status_code == 403
    v = prove(arx, phone, "system.configure")
    assert v.json()["minutes"] == 0  # one request, not a window
    assert json.loads(arx.audit("auth.step_up.ok")[-1]["details_json"])["bound"] is True
    assert title(arx, "B").status_code == 200
    assert title(arx, "C").status_code == 403  # the next change asks again (before: the 5-minute window let it through)


def test_a_proof_for_another_action_does_not_open_this_one(arx):
    assert fresh_login(arx, arx.owner).status_code == 200
    phone = Phone()
    assert register(arx, phone).status_code == 200
    prove(arx, phone, "calendar.configure")  # the phone said "change settings" for the calendars
    assert title(arx, "A").status_code == 403  # a system setting is another action


def test_a_proof_without_an_action_is_the_window_and_says_so(arx):
    assert fresh_login(arx, arx.owner).status_code == 200
    phone = Phone()
    assert register(arx, phone).status_code == 200
    c = step_up_challenge(arx, phone, action=None)
    assert "|-|" in c["payload"]  # the signed payload names no action: the phone shows "for sensitive actions for a few minutes"
    v = verify(arx, phone, c, action=None)
    assert v.status_code == 200 and v.json()["minutes"] == 5
    assert title(arx, "B").status_code == 200 and title(arx, "C").status_code == 200


def test_a_proof_for_adding_a_key_adds_one_key(arx):
    assert fresh_login(arx, arx.viewer).status_code == 200
    first = Phone()
    assert register(arx, first).status_code == 200
    prove(arx, first, "auth.device_key.register")
    assert register(arx, Phone()).status_code == 200
    assert register(arx, Phone()).status_code == 403  # before: a second key in the same window


# ---------------------------------------------------------------- SA3-03: the rule before the phone acts

def test_the_register_challenge_asks_for_a_recent_sign_in_before_the_phone_acts(arx, monkeypatch):
    assert fresh_login(arx, arx.viewer).status_code == 200  # no factor yet: a first factor needs a sign-in within 5 minutes
    real = step_up._wall
    monkeypatch.setattr(step_up, "_wall", lambda: real() + 400)
    r = arx.client.post(CHALLENGE, json={"purpose": "register"})
    assert r.status_code == 403 and r.json()["code"] == "reauth_required", r.text  # before: a challenge, then the refusal at the end


def test_the_register_challenge_asks_for_the_confirmation_first_and_spends_nothing(arx):
    assert fresh_login(arx, arx.viewer).status_code == 200
    first = Phone()
    assert register(arx, first).status_code == 200
    r = arx.client.post(CHALLENGE, json={"purpose": "register"})
    assert r.status_code == 403 and r.json()["code"] == "step_up_required" and r.json()["details"]["action"] == "auth.device_key.register"
    prove(arx, first, "auth.device_key.register")
    assert register(arx, Phone()).status_code == 200  # the challenge looked at the proof; the registration used it


# ---------------------------------------------------------------- SA3-01: the fingerprint prefix in the list

def test_the_list_names_each_key_by_its_fingerprint_prefix(arx):
    assert fresh_login(arx, arx.viewer).status_code == 200
    phone = Phone()
    assert register(arx, phone).status_code == 200
    rows = arx.client.get(KEYS).json()["keys"]
    spki = base64.urlsafe_b64decode(phone.public_key() + "=" * (-len(phone.public_key()) % 4))
    assert rows[0]["fp"] == hashlib.sha256(spki).hexdigest()[:16]
    assert phone.public_key() not in json.dumps(rows) and hashlib.sha256(spki).hexdigest() not in json.dumps(rows)


# ---------------------------------------------------------------- SA3-04: the device token's remote refusal

def _remote_denied(rx) -> list:
    with rx.db.connection(mode="read") as conn:
        return [r for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'remote.access' AND decision = 'denied'")
                if json.loads(r[0] or "{}").get("channel") == "device_token"]


def test_a_retrying_phone_is_audited_once_and_never_waits_for_the_write_lock(rx):
    presence_router._reset_remote_refusals()
    dev = _device(rx, _app_client(rx, "dana"))
    with rx.db.connection() as conn:
        conn.execute("DELETE FROM remote_access_users WHERE user_id = ?", (USERS["dana"],))
    for _ in range(3):
        r = rx.c.get(f"{ARX}/presence/config", headers=bearer(dev["device_token"]))
        assert r.status_code == 403 and r.json()["code"] == "remote_not_allowed"
    assert len(_remote_denied(rx)) == 1  # before: one durable row per try
    presence_router._reset_remote_refusals()
    hold = sqlite3.connect(str(rx.db.path), timeout=0, isolation_level=None)
    try:
        hold.execute("BEGIN IMMEDIATE")  # another writer holds the write lock
        t0 = time.monotonic()
        r = rx.c.get(f"{ARX}/presence/config", headers=bearer(dev["device_token"]))
        took = time.monotonic() - t0
    finally:
        hold.rollback()
        hold.close()
    assert r.status_code == 403 and r.json()["code"] == "remote_not_allowed", r.text  # before: a 5xx after the full lock wait
    assert took < 5.0
    assert len(_remote_denied(rx)) == 1  # the busy try wrote nothing; the next one will
    r = rx.c.get(f"{ARX}/presence/config", headers=bearer(dev["device_token"]))
    assert r.status_code == 403 and len(_remote_denied(rx)) == 2
