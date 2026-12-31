"""PASSWORD-CHANGE-2860 (owner 29.12): an administrator changes an Arx user's password when the user asks. The user is told that it
happened, and the administrator's routes are for other users: one's own password is changed by `PUT /auth/local/password`. Fakes only:
no Home Assistant, no device."""
from __future__ import annotations

import json

import pytest

from smplwise.auth import current_principal
from smplwise.db import set_setting
from smplwise.rbac import Principal
from smplwise.routers import local_identity as router
from smplwise.services import ha_user_auth as hua
from smplwise.services import step_up

from test_local_identity import GOOD, GOOD2, Lx, _remote_admin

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


def _audits(lx: Lx, action: str) -> list[dict]:
    rows = lx.rows("SELECT decision, reason, resource_id, details_json FROM audit_log WHERE action = ? ORDER BY rowid", (action,))
    return [{**r, "details": json.loads(r["details_json"] or "{}")} for r in rows]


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


# ---------------------------------------------------------------- owner 29.12, answer 7b: another administrator, from outside too

def test_another_administrators_password_is_changed_from_outside_and_they_are_told(lx):
    lx.enable()
    boss = lx.ready("boss", "site_admin")[0]["user"]["id"]
    remote = _remote_admin(lx)
    r = remote.put(f"/arx{URL}/{boss}/password", json={"password": ADMIN_PW})
    assert r.status_code == 200, r.text
    assert r.json()["must_change_password"] is True and r.json()["sessions_ended"] == 1
    assert _cred(lx, boss)["set_by"] == "admin"
    assert [n["source"] for n in _told(lx, boss)] == ["security.second_factor_changed"]
    row = _audits(lx, ACTION)[-1]
    assert (row["decision"], row["resource_id"]) == ("allowed", boss)
    assert row["details"]["channel"] == "remote" and row["details"]["admin_target"] is True and "ip" in row["details"]
    assert ADMIN_PW not in json.dumps(row, ensure_ascii=False, default=str)


def test_the_row_of_a_change_in_the_building_names_no_address(lx):
    lx.enable()
    uid = lx.ready("maria")[0]["user"]["id"]
    assert lx.admin.put(f"{URL}/{uid}/password", json={"password": ADMIN_PW}).status_code == 200
    details = _audits(lx, ACTION)[-1]["details"]
    assert details["channel"] == "local" and "ip" not in details


def test_from_outside_only_the_change_of_a_password_was_opened(lx):
    """Everything else about an administrative target stays as it was: a first password, both links, giving such a role, the switch, the deletion."""
    lx.enable()
    boss = lx.ready("boss", "site_admin")[0]["user"]["id"]
    new = lx.create("newboss", "site_admin")["user"]["id"]  # never signed in: a first password is not a change
    before = lx.rows("SELECT active, deleted_at FROM users WHERE id = ?", (boss,))
    links = lx.rows("SELECT COUNT(*) AS n FROM auth_local_links")
    remote = _remote_admin(lx)
    base = f"/arx{URL}"
    assert remote.put(f"{base}/{new}/password", json={"password": ADMIN_PW}).status_code == 404
    assert lx.audit(ACTION)[-1]["reason"] == "admin_target_remote"
    assert remote.post(f"{base}/{boss}/link", json={"purpose": "reset"}).status_code == 404
    assert remote.post(f"{base}/{boss}/link", json={"purpose": "reset", "temporary": True}).status_code == 404
    assert remote.put(f"{base}/{boss}/role", json={"role_id": "site_admin"}).status_code == 404
    assert remote.patch(f"{base}/{boss}", json={"active": False}).status_code == 404
    assert remote.delete(f"{base}/{boss}").status_code == 404
    assert lx.rows("SELECT active, deleted_at FROM users WHERE id = ?", (boss,)) == before
    assert lx.rows("SELECT COUNT(*) AS n FROM auth_local_links") == links
    assert lx.rows("SELECT COUNT(*) AS n FROM auth_local_credentials WHERE user_id = ? AND password_hash IS NOT NULL", (new,))[0]["n"] == 0


def test_the_extra_confirmation_of_the_installation_still_applies(lx, monkeypatch):
    """`security.step_up` is the installation's own choice: while it is on, this change asks for it like every other change of a user."""
    monkeypatch.setattr(step_up, "methods_of", lambda conn, user_id: ["totp"])  # the administrator has an authenticator app
    lx.enable()
    boss = lx.ready("boss", "site_admin")[0]["user"]["id"]
    before = _cred(lx, boss)
    remote = _remote_admin(lx)
    with lx.db.connection() as conn:
        set_setting(conn, "security.step_up", "on")
    r = remote.put(f"/arx{URL}/{boss}/password", json={"password": ADMIN_PW})
    assert r.status_code == 403 and r.json()["code"].startswith("step_up"), r.text
    assert _cred(lx, boss) == before and _told(lx, boss) == []


def test_an_administrator_changes_a_few_passwords_a_minute(lx):
    """The same limits as one's own change, each administrator on their own count; a refused change writes nothing."""
    lx.enable()
    uid = lx.ready("maria")[0]["user"]["id"]
    remote = _remote_admin(lx)
    for i in range(5):
        assert lx.admin.put(f"{URL}/{uid}/password", json={"password": f"{ADMIN_PW} {i}"}).status_code == 200
    before, told, audits = _cred(lx, uid), len(_told(lx, uid)), len(_audits(lx, ACTION))
    r = lx.admin.put(f"{URL}/{uid}/password", json={"password": "another long one 77"})
    assert r.status_code == 429 and r.json()["code"] == "rate_limited" and r.json()["retryable"] is True, r.text
    assert _cred(lx, uid) == before and len(_told(lx, uid)) == told
    rows = _audits(lx, ACTION)
    assert len(rows) == audits + 1 and (rows[-1]["decision"], rows[-1]["reason"]) == ("denied", "rate_limited")
    assert remote.put(f"/arx{URL}/{uid}/password", json={"password": "another long one 77"}).status_code == 200  # another administrator
    assert router.PW_LIMITS == [(60.0, 5), (3600.0, 30)]
