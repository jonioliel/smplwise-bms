"""ARX-SYSTEM-ADMIN-2860: the password of a system administrator, from outside. It is changed when an authenticator app is connected (the second step is
then asked) and only from inside when none is; a passkey alone is not enough. The answer says why and what to do."""
from __future__ import annotations

import pytest
from test_arx_system_admin_2860 import ARX, USERS, _role, arx_admin, lx  # noqa: F401 - `lx` is a fixture
from test_local_identity import GOOD, GOOD2, _remote_admin
from test_local_passkeys import Px, px  # noqa: F401 - `px` is a fixture
from webauthn_fake import FakeAuthenticator

from smplwise.services import local_passwords as lp

BODY = {"password": GOOD2, "must_change": False}
CODE = "admin_without_method_inside_only"


def callers(w):
    return {"arx": arx_admin(w)[1], "home": _remote_admin(w)}


def appointed(w, name: str = "rina") -> str:
    """Appointed, and has not connected a method yet."""
    uid = w.ready(name)[0]["user"]["id"]
    assert _role(w, uid).status_code == 200
    return uid


def stored(w, uid: str) -> list:
    return w.rows("SELECT password_hash, set_at, set_by FROM auth_local_credentials WHERE user_id = ?", (uid,))


@pytest.mark.parametrize("who", ["arx", "home"])
def test_without_a_method_it_is_changed_from_inside_only(lx, who):  # noqa: F811
    c = callers(lx)[who]
    uid = appointed(lx)
    before = stored(lx, uid)
    r = c.put(f"{ARX}/identity/local-users/{uid}/password", json=BODY)
    assert r.status_code == 403 and r.json()["code"] == CODE, r.text
    assert "מתוך הרשת של הבניין" in r.json()["user_message"] and "אפליקציית אימות" in r.json()["user_message"]
    assert stored(lx, uid) == before and lx.sign_in(lx.remote(), "rina", GOOD).status_code == 200
    [row] = [a for a in lx.audit("identity.local.password.set_by_admin") if a["decision"] == "denied"]
    assert row["reason"] == CODE and row["resource_id"] == uid
    assert lx.admin.put(f"{USERS}/{uid}/password", json=BODY).status_code == 200


def test_a_first_password_is_the_same(lx):  # noqa: F811
    c = callers(lx)["arx"]
    uid = lx.create("rina")["user"]["id"]
    assert _role(lx, uid).status_code == 200
    r = c.put(f"{ARX}/identity/local-users/{uid}/password", json=BODY)
    assert r.status_code == 403 and r.json()["code"] == CODE, r.text
    assert lx.admin.put(f"{USERS}/{uid}/password", json=BODY).status_code == 200


def test_the_answer_in_english():
    from smplwise.i18n import t

    said = t(f"rbac.{CODE}").render("en")
    assert "authenticator app" in said and "from the building" in said


def test_after_the_method_is_removed_it_is_closed_again(lx):  # noqa: F811
    c = callers(lx)["arx"]
    uid = arx_admin(lx, "rina")[0]
    assert c.put(f"{ARX}/identity/local-users/{uid}/password", json=BODY).status_code == 200
    with lx.db.connection() as conn:
        conn.execute("DELETE FROM auth_totp WHERE user_id = ?", (uid,))
    r = c.put(f"{ARX}/identity/local-users/{uid}/password", json={**BODY, "password": GOOD})
    assert r.status_code == 403 and r.json()["code"] == CODE, r.text


@pytest.mark.parametrize("who", ["arx", "home"])
def test_a_passkey_alone_is_not_enough(px: Px, who):  # noqa: F811
    px.configure()
    c = callers(px)[who]
    uid = appointed(px)
    his = px.remote()
    assert px.sign_in(his, "rina", GOOD).status_code == 200
    assert px.register(his, FakeAuthenticator()).status_code == 201
    assert px.sign_in(px.remote(), "rina", GOOD).status_code == 202
    before = stored(px, uid)
    for address in ("https://arx.example.com", "https://other.example.com"):  # whether the passkey counts or not
        assert px.admin.patch("/api/v1/settings", json={"security.local_public_url": address}).status_code == 200
        r = c.put(f"{ARX}/identity/local-users/{uid}/password", json=BODY)
        assert r.status_code == 403 and r.json()["code"] == CODE, r.text
    assert stored(px, uid) == before and px.sign_in(px.remote(), "rina", GOOD2).status_code == 401
    assert px.admin.put(f"{USERS}/{uid}/password", json=BODY).status_code == 200


def test_a_method_that_is_removed_while_the_password_is_prepared(lx, monkeypatch):  # noqa: F811
    c = callers(lx)["arx"]
    uid = arx_admin(lx, "rina")[0]
    before = stored(lx, uid)
    real = lp.hash_password
    from smplwise.routers import local_identity as routes
    from smplwise.services import local_identity as li
    from smplwise.services import second_factor as sf

    gone: list[str] = []
    monkeypatch.setattr(lp, "hash_password", lambda *a, **k: (gone.append(uid), real(*a, **k))[1])
    has = sf.is_enrolled
    monkeypatch.setattr(sf, "is_enrolled", lambda conn, u: u not in gone and has(conn, u))
    assert routes.li is li
    r = c.put(f"{ARX}/identity/local-users/{uid}/password", json=BODY)
    assert gone == [uid]
    assert r.status_code == 403 and r.json()["code"] == CODE, r.text
    assert stored(lx, uid) == before


def test_another_manager_without_a_method_is_as_before(lx):  # noqa: F811
    uid = lx.ready("north", "site_admin")[0]["user"]["id"]
    for i, c in enumerate(callers(lx).values()):
        assert c.put(f"{ARX}/identity/local-users/{uid}/password", json={**BODY, "password": f"{GOOD2} {i}"}).status_code == 200
