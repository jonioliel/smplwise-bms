"""PASSWORD-CHANGE-2860: a sign-in is decided by the password that is stored when it completes, for every way a password changes. Fakes only:
no Home Assistant, no device."""
from __future__ import annotations

import pytest

from smplwise.services import ha_user_auth as hua
from smplwise.services import local_identity as li
from smplwise.services import local_passwords as lp

from test_local_identity import GOOD, GOOD2, Lx, _code

URL = "/api/v1/identity/local-users"
ARX = "/arx/api/v1"
NEW = "seven green boats 91"


@pytest.fixture()
def lx(settings, tmp_path, monkeypatch):
    a = Lx(settings, tmp_path, monkeypatch)
    yield a
    a.app.dependency_overrides.clear()
    hua.reset_for_tests()


def by_admin(lx: Lx, uid: str, _own, _token) -> None:
    assert lx.admin.put(f"{URL}/{uid}/password", json={"password": NEW, "must_change": False}).status_code == 200


def by_the_user(lx: Lx, _uid: str, own, _token) -> None:
    assert own.put(f"{ARX}/auth/local/password", json={"current_password": GOOD, "new_password": NEW}).status_code == 200


def by_link(lx: Lx, _uid: str, _own, token) -> None:
    assert lx.set_password(token, NEW).status_code == 200


def switched_off(lx: Lx, uid: str, _own, _token) -> None:
    assert lx.admin.patch(f"{URL}/{uid}", json={"active": False}).status_code == 200


def during(monkeypatch, name: str, module, act) -> list[int]:
    """`act` happens once, right after the named step of the next call."""
    real, done = getattr(module, name), []

    def step(*args, **kw):
        out = real(*args, **kw)
        if out and not done:
            done.append(1)
            act()
        return out

    monkeypatch.setattr(module, name, step)
    return done


def live(lx: Lx, uid: str) -> int:
    return lx.rows("SELECT COUNT(*) AS n FROM auth_local_sessions WHERE user_id = ? AND revoked_at IS NULL", (uid,))[0]["n"]


def reset_token(lx: Lx, uid: str) -> str:
    r = lx.admin.post(f"{URL}/{uid}/link", json={"purpose": "reset"})
    assert r.status_code in (200, 201), r.text
    return (r.json().get("link") or r.json())["path"].split("t=", 1)[1]


@pytest.mark.parametrize("change", [by_admin, by_the_user, by_link, switched_off])
def test_a_sign_in_completes_only_with_the_password_that_is_stored_now(lx, monkeypatch, change):
    lx.enable()
    created, own = lx.ready("maria")
    uid = created["user"]["id"]
    token = reset_token(lx, uid) if change is by_link else ""
    kept = 1 if change is by_the_user else 0  # the browser the user changed it from stays signed in
    c = lx.remote()
    real, state = lp.verify, {"n": 0}

    def verify(pw, phc):
        ok = real(pw, phc)
        state["n"] += 1
        if state["n"] == 1:
            change(lx, uid, own, token)
        return ok

    monkeypatch.setattr(lp, "verify", verify)
    r = lx.sign_in(c, "maria", GOOD)
    assert state["n"] >= 1
    assert r.status_code == 401 and "set-cookie" not in {k.lower() for k in r.headers if "arx_session" in r.headers[k]}, r.text
    assert c.get(f"{ARX}/me").status_code == 401 and live(lx, uid) == kept
    assert r.json()["code"] == lx.sign_in(lx.remote(), "maria", "not the password 1").json()["code"]  # answered like any refused one
    if change is not switched_off:
        assert lx.sign_in(lx.remote(), "maria", NEW).status_code == 200


def test_renewing_the_stored_form_never_replaces_a_newer_password(lx, monkeypatch):
    lx.enable()
    uid = lx.ready("maria")[0]["user"]["id"]
    done = during(monkeypatch, "verify", lp, lambda: by_admin(lx, uid, None, ""))
    monkeypatch.setattr(lp, "needs_rehash", lambda *a: len(done) == 1)
    assert lx.sign_in(lx.remote(), "maria", GOOD).status_code == 401
    done.append(2)
    assert lx.sign_in(lx.remote(), "maria", GOOD).status_code == 401
    assert lx.sign_in(lx.remote(), "maria", NEW).status_code == 200


def test_renewing_the_stored_form_still_works_and_keeps_the_second_step(lx, monkeypatch):
    lx.enable()
    created, c = lx.ready("maria")
    uid = created["user"]["id"]
    before = lx.rows("SELECT password_hash FROM auth_local_credentials WHERE user_id = ?", (uid,))
    secret = _enrol(c)
    monkeypatch.setattr(lp, "needs_rehash", lambda *a: True)
    c2 = lx.remote()
    assert lx.sign_in(c2, "maria", GOOD).status_code == 202
    assert lx.rows("SELECT password_hash FROM auth_local_credentials WHERE user_id = ?", (uid,)) != before
    _next_step(lx, uid)
    assert c2.post(f"{ARX}/auth/local/sign-in/second-factor", json={"code": _code(secret)}).status_code == 200


def _enrol(c) -> str:
    secret = c.post(f"{ARX}/auth/second-factor/enroll").json()["secret"]
    assert c.post(f"{ARX}/auth/second-factor/confirm", json={"code": _code(secret)}).status_code == 200
    return secret


def _next_step(lx: Lx, uid: str) -> None:
    """The code of this half minute was used to enrol: let it count again."""
    with lx.db.connection() as conn:
        conn.execute("UPDATE auth_totp SET last_step = 0 WHERE user_id = ?", (uid,))


@pytest.mark.parametrize("change", [by_admin, by_link])
def test_the_second_step_belongs_to_the_password_it_followed(lx, monkeypatch, change):
    lx.enable()
    created, own = lx.ready("maria")
    uid = created["user"]["id"]
    token = reset_token(lx, uid) if change is by_link else ""
    secret = _enrol(own)
    _next_step(lx, uid)
    c = lx.remote()
    assert lx.sign_in(c, "maria", GOOD).status_code == 202
    during(monkeypatch, "take_pending", li, lambda: change(lx, uid, own, token))
    r = c.post(f"{ARX}/auth/local/sign-in/second-factor", json={"code": _code(secret)})
    assert r.status_code == 401 and r.json()["code"] == "second_factor_expired", r.text
    assert live(lx, uid) == 0


def test_the_passkey_step_belongs_to_the_password_it_followed(lx, monkeypatch):
    lx.enable()
    created, own = lx.ready("maria")
    uid = created["user"]["id"]
    _enrol(own)
    c = lx.remote()
    assert lx.sign_in(c, "maria", GOOD).status_code == 202
    during(monkeypatch, "take_pending", li, lambda: by_admin(lx, uid, own, ""))
    r = c.post(f"{ARX}/auth/local/sign-in/passkey", json={"credential": {}})
    assert r.status_code == 401 and r.json()["code"] == "second_factor_expired", r.text


def test_ones_own_change_ends_an_open_second_step(lx):
    lx.enable()
    created, own = lx.ready("maria")
    uid = created["user"]["id"]
    secret = _enrol(own)
    c = lx.remote()
    assert lx.sign_in(c, "maria", GOOD).status_code == 202
    _next_step(lx, uid)
    r = own.put(f"{ARX}/auth/local/password", json={"current_password": GOOD, "new_password": GOOD2, "code": _code(secret)})
    assert r.status_code == 200, r.text
    _next_step(lx, uid)
    r = c.post(f"{ARX}/auth/local/sign-in/second-factor", json={"code": _code(secret)})
    assert r.status_code == 401 and r.json()["code"] == "second_factor_expired", r.text
