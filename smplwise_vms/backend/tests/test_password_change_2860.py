"""PASSWORD-CHANGE-2860 (owner 29.12): an administrator changes an Arx user's password when the user asks. The user is told that it
happened, and the administrator's routes are for other users: one's own password is changed by `PUT /auth/local/password`. Fakes only:
no Home Assistant, no device."""
from __future__ import annotations

import json

import pytest

from smplwise.auth import current_principal
from smplwise.rbac import Principal
from smplwise.routers import local_identity as router
from smplwise.services import ha_user_auth as hua

from test_local_identity import GOOD, GOOD2, Lx

URL = "/api/v1/identity/local-users"
ADMIN_PW = "seven green boats 91"
ACTION = "identity.local.password.set_by_admin"


@pytest.fixture()
def lx(settings, tmp_path, monkeypatch):
    a = Lx(settings, tmp_path, monkeypatch)
    yield a
    a.app.dependency_overrides.clear()
    hua.reset_for_tests()


def _told(lx: Lx, uid: str) -> list[dict]:
    return lx.rows("SELECT n.source, n.title, n.body, n.params_json FROM notifications n JOIN notification_recipients r ON r.notification_id = n.id WHERE r.user_id = ? ORDER BY n.rowid", (uid,))


def _cred(lx: Lx, uid: str) -> dict:
    return lx.rows("SELECT password_hash, set_by, must_change FROM auth_local_credentials WHERE user_id = ?", (uid,))[0]


def test_an_administrator_never_sets_their_own_password_here(lx, monkeypatch):
    lx.enable()
    created, _c = lx.ready("maria")
    uid = created["user"]["id"]
    before = _cred(lx, uid)
    me = Principal(user_id=uid, username="maria", display_name="Maria", source="local", factor_ok=True)
    lx.app.dependency_overrides[current_principal] = lambda: me
    monkeypatch.setattr(router, "_manage", lambda conn, principal: None)  # stands for a role that carries identity.local.manage
    r = lx.admin.put(f"{URL}/{uid}/password", json={"password": ADMIN_PW})
    assert r.status_code == 409 and r.json()["code"] == "self_target", r.text
    assert r.json()["user_message"] == router.SELF_PASSWORD_HE
    for temporary in (False, True):  # the reset link follows the same rule
        r = lx.admin.post(f"{URL}/{uid}/link", json={"purpose": "reset", "temporary": temporary})
        assert r.status_code == 409 and r.json()["code"] == "self_target", r.text
    lx.app.dependency_overrides.clear()
    assert _cred(lx, uid) == before
    assert lx.rows("SELECT COUNT(*) AS n FROM auth_local_links WHERE user_id = ? AND purpose = 'reset'", (uid,))[0]["n"] == 0
    assert [(a["decision"], a["reason"]) for a in lx.audit(ACTION)] == [("denied", "self_target")]
    assert [a["reason"] for a in lx.audit("auth.local.link.issued") if a["decision"] == "denied"] == ["self_target", "self_target"]
    assert _told(lx, uid) == []


def test_the_user_is_told_once_and_the_notice_holds_no_secret_and_nobodys_name(lx):
    lx.enable()
    created, _c = lx.ready("maria")
    uid = created["user"]["id"]
    assert lx.admin.put(f"{URL}/{uid}/password", json={"password": "short"}).status_code == 400
    assert _told(lx, uid) == []  # a refused one is not a change
    assert lx.admin.put(f"{URL}/{uid}/password", json={"password": ADMIN_PW}).status_code == 200
    told = _told(lx, uid)
    assert [n["source"] for n in told] == ["security.second_factor_changed"]
    assert "מנהל המערכת החליף את הסיסמה שלך" in told[0]["body"]
    text = json.dumps(told, ensure_ascii=False)
    assert ADMIN_PW not in text and "u-owner" not in text and "maria" not in text


def test_a_new_user_is_not_told_that_the_password_changed(lx):
    lx.enable()
    r = lx.admin.post(URL, json={"username": "newcomer", "display_name": "דנה", "role_id": "viewer", "password": ADMIN_PW})
    assert r.status_code == 201
    pending = lx.create("pending1")["user"]["id"]  # no password yet: the administrator gives the first one
    assert lx.admin.put(f"{URL}/{pending}/password", json={"password": ADMIN_PW}).status_code == 200
    assert _told(lx, r.json()["user"]["id"]) == [] and _told(lx, pending) == []


def test_ones_own_change_stays_as_it_was(lx):
    lx.enable()
    created, c = lx.ready("maria")
    r = c.put("/arx/api/v1/auth/local/password", json={"current_password": GOOD, "new_password": GOOD2})
    assert r.status_code == 200 and r.json() == {"other_sessions_ended": 0}
    assert _cred(lx, created["user"]["id"])["set_by"] == "self"
