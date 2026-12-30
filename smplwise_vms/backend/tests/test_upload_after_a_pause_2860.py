"""ARX-SYSTEM-ADMIN-2860: whoever is signed in from outside may send a file also after a pause. The size of a request is decided before anybody is
authenticated (body_limit.py), by the sessions this process knows; a session is known until it runs out or is ended, not for a quarter of a minute."""
from __future__ import annotations

import time
from types import SimpleNamespace

import pytest
from test_arx_system_admin_2860 import ARX, arx_admin, lx  # noqa: F401 - `lx` is a fixture

from smplwise.services import app_session
from smplwise.services import local_identity as li

FILE = {"file": ("plan.png", b"\x00" * (100 * 1024), "image/png")}


def upload(c) -> int:
    return c.post(f"{ARX}/floors/f1/plan-assets", files=FILE).status_code


def test_an_upload_after_a_pause(lx, monkeypatch):  # noqa: F811
    _, c, _ = arx_admin(lx)
    assert c.get(f"{ARX}/me").status_code == 200
    monkeypatch.setattr(li, "CACHE_TTL_S", -1.0)  # every entry of the cache is too old
    assert upload(c) == 404  # it reached the route, which does not know the floor
    lx.ready("noa")
    assert upload(c) == 404


def test_right_after_the_authenticator_app_was_connected(lx):  # noqa: F811
    assert upload(arx_admin(lx)[1]) == 404


def test_a_session_that_ended_sends_nothing_large(lx):  # noqa: F811
    uid, c, _ = arx_admin(lx)
    assert upload(c) == 404
    with lx.db.connection() as conn:
        li.revoke_user_sessions(conn, uid, "admin")
    assert c.get(f"{ARX}/me").status_code == 401
    assert upload(c) == 413


@pytest.mark.parametrize("cache", [li._Cache, app_session._Cache])
def test_known_until_it_ends(cache, monkeypatch):
    store, key = cache(), "k1"
    now = time.time()

    def session(sid: str, until: float = 3600.0):
        return SimpleNamespace(sid_hash=sid, chain_id=sid, user_id="u", loaded_at=now - 100, expires_at=now + until, idle_expires_at=now + 7200)

    end = store.drop_chains if cache is li._Cache else store.drop
    store.put(session(key))
    assert store.get(key) is None and store.known(key), "too old for the cache, and still known"
    store.drop_user("u")
    assert store.known(key), "a change of the user is not the end of the session"
    store.put(session("k2"))
    assert store.known("k2") and store.get("k2") is None, "known while the user is held"
    end({key})
    assert not store.known(key) and store.known("k2")
    store.put(session(key))
    assert not store.known(key), "a request that read before the end does not bring it back"
    store.put(session("k3", until=-1))
    assert not store.known("k3")
    store.clear()
    assert not store.known("k2") and not store._known
