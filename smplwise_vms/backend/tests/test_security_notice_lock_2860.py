"""PASSWORD-CHANGE-2860: the notices that another person changed a password or reset the sign-in methods. They arrive in quiet hours too, and the
two notices about a changed password and changed sign-in methods are locked: their policy is the catalogue's, whatever was stored or is sent.
Fakes only: no Home Assistant, no device, no network."""
# ruff: noqa: F811 - the fixtures are imported by name and used as test parameters
from __future__ import annotations

import datetime as dt
import json

import pytest

from smplwise.services import notify, notify_policy, notify_sources, push

from test_local_identity import _remote_admin
from test_local_passkeys import _with_passkey, px  # noqa: F401 - fixture
from test_mobile_push import relay  # noqa: F401 - fixture
from test_password_change_notice_2860 import MANAGERS, _mail_on, _mails, browser, change, deliver, lx, phone, smtp  # noqa: F401 - fixtures
from test_push import fake_push  # noqa: F401 - fixture

pytestmark = pytest.mark.usefixtures("daytime_clock")

API = "/api/v1/notify/policies"
MINE = "security.second_factor_changed"
LOCKED = [MANAGERS, MINE]


@pytest.fixture()
def night(daytime_clock, monkeypatch):
    """Two in the morning in winter time: inside the quiet hours every installation starts with (22:00 to 07:00)."""
    at = dt.datetime(2026, 12, 29, 0, 0, tzinfo=dt.timezone.utc)
    monkeypatch.setattr(notify, "now_utc", lambda: at)


def _how(lx, source: str) -> set:
    return {(d["channel"], d["status"], d["reason"]) for d in lx.rows(
        "SELECT d.channel, d.status, d.reason FROM notification_deliveries d JOIN notifications n ON n.id = d.notification_id WHERE n.source = ? AND d.user_id IS NOT NULL", (source,))}


# ---------------------------------------------------------------- quiet hours

def test_a_password_somebody_else_changed_is_told_at_night(lx, fake_push, relay, night):
    lx.enable()
    created, c = lx.ready("boss", "site_admin")
    uid = created["user"]["id"]
    b = browser(c, "boss-laptop")
    phone(lx, uid)
    remote = _remote_admin(lx)
    manager = browser(remote, "owner-laptop")
    phone(lx, "dev-joni", token="relay-token-2", device="dev_p2", install="install-2")
    change(lx, lx.admin, uid)
    deliver(lx)
    assert len(fake_push.to(b)) == 1 and len(fake_push.to(manager)) == 1
    assert sorted(k["relay_token"] for k in relay.calls) == ["relay-token-1", "relay-token-2"]  # the user's phone and the manager's


@pytest.mark.parametrize("path, on_phones", [("/api/v1/auth/second-factor/users/{uid}", 0),  # its policy sends to browsers and not to the phone app; unchanged here
                                             ("/api/v1/identity/local-users/{uid}/passkeys/{pk}", 1)])
def test_sign_in_methods_somebody_else_reset_or_removed_are_told_at_night(px, fake_push, relay, night, path, on_phones):
    px.configure()
    uid, c, _auth = _with_passkey(px)
    b = browser(c, "maria-laptop")
    phone(px, uid)
    manager = browser(_remote_admin(px), "owner-laptop")
    pk = px.rows("SELECT id FROM auth_webauthn_credentials WHERE user_id = ?", (uid,))[0]["id"]
    r = px.admin.request("DELETE", path.format(uid=uid, pk=pk), json={"confirm": "maria"})
    assert r.status_code == 200, r.text
    deliver(px)
    assert len(fake_push.to(b)) == 1 and len(relay.calls) == on_phones and len(fake_push.to(manager)) == 1
    assert px.rows("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?", (uid,)) == [{"n": 0}]  # and stay signed out


@pytest.mark.parametrize("what", ["removed:totp", "removed:passkey", "recovery_batch", "recovery_sign_in"])
def test_what_people_do_themselves_keeps_to_the_quiet_hours(lx, fake_push, night, what):
    lx.enable()
    created, c = lx.ready("maria")
    b = browser(c, "maria-laptop")
    with lx.db.connection() as conn:
        notify_sources.second_factor_changed(conn, created["user"]["id"], what)
    deliver(lx)
    assert fake_push.to(b) == [] and ("webpush", "skipped", "quiet_hours") in _how(lx, MINE)


def test_every_other_source_keeps_to_the_quiet_hours():
    through = {s.key for s in notify_policy.SOURCES if notify_policy.passes_quiet({"source": s.key, "origin": {}})}
    assert through == {MANAGERS, "security.second_factor_reset", "security.second_factor_reset_by_admin"}
    assert notify_policy.passes_quiet({"source": MINE, "origin": {"by_other": True}}) and not notify_policy.passes_quiet({"source": "security.lockout", "origin": {"by_other": True}})


# ---------------------------------------------------------------- locked

@pytest.mark.parametrize("source", LOCKED)
@pytest.mark.parametrize("body", [{"enabled": False}, {"recipients": {"rule": "users", "user_ids": ["dev-joni"]}}, {"channels": {"inbox": True, "webpush": False}}, {"severity": "info"}, {}])
def test_a_locked_notice_is_not_edited(lx, source, body):
    before = lx.admin.get(f"{API}/{source}").json()
    assert before["locked"] is True and before["enabled"] is True
    r = lx.admin.put(f"{API}/{source}", json=body)
    assert r.status_code == 409 and r.json()["code"] == "policy_locked", r.text
    assert lx.admin.get(f"{API}/{source}").json() == before


def test_nothing_else_is_locked(lx):
    listed = lx.admin.get(API).json()["policies"]
    assert {p["source"] for p in listed if p["locked"]} == set(LOCKED) == set(notify_policy.LOCKED_SOURCES)
    r = lx.admin.put(f"{API}/security.lockout", json={"enabled": False})
    assert r.status_code == 200 and r.json()["enabled"] is False


def _stored_off(lx, **more) -> None:
    with lx.db.connection() as conn:
        notify_policy.ensure_defaults(conn)
        for source in LOCKED:
            conn.execute("UPDATE notify_policies SET enabled = 0, severity = 'info', recipients_json = ?, channels_json = ? WHERE source = ?",
                         (json.dumps({"rule": "users", "user_ids": ["dev-dana"]}), json.dumps(more), source))


def test_a_stored_off_switch_and_stored_recipients_do_not_count(lx, fake_push):
    lx.enable()
    created, c = lx.ready("boss", "site_admin")
    uid = created["user"]["id"]
    b = browser(c, "boss-laptop")
    remote = _remote_admin(lx)
    manager = browser(remote, "owner-laptop")
    _stored_off(lx)
    change(lx, lx.admin, uid)
    deliver(lx)
    assert len(fake_push.to(b)) == 1 and len(fake_push.to(manager)) == 1
    got = lx.rows("SELECT r.user_id FROM notification_recipients r JOIN notifications n ON n.id = r.notification_id WHERE n.source = ?", (MINE,))
    assert got == [{"user_id": uid}]  # nobody else reads the user's own notice


@pytest.fixture()
def one_push_left(monkeypatch):
    """Everybody has one push left, in the browser and on the phone, and no more for a long time."""
    monkeypatch.setattr(push, "RATE_BURST", 1)
    monkeypatch.setattr(push, "RATE_PER_MIN", 0.0001)
    push.reset_limits()
    yield
    push.reset_limits()


@pytest.mark.parametrize("used_up", [True, False])
def test_the_push_allowance_neither_stops_nor_counts_the_locked_notices(lx, fake_push, relay, one_push_left, used_up):
    lx.enable()
    created, c = lx.ready("boss", "site_admin")
    uid = created["user"]["id"]
    b = browser(c, "boss-laptop")
    phone(lx, uid)
    manager = browser(_remote_admin(lx), "owner-laptop")
    phone(lx, "dev-joni", token="relay-token-2", device="dev_p2", install="install-2")
    owner = lx.rows("SELECT user_id FROM push_subscriptions WHERE user_id <> ?", (uid,))[0]["user_id"]
    lanes = [(uid, "alert"), (uid, "app"), (owner, "alert"), ("dev-joni", "app")]
    if used_up:
        assert [push.take_token(*x) for x in lanes] == [True] * 4
    change(lx, lx.admin, uid)
    deliver(lx)
    assert len(fake_push.to(b)) == 1 and len(fake_push.to(manager)) == 1
    assert sorted(k["relay_token"] for k in relay.calls) == ["relay-token-1", "relay-token-2"]
    assert [push.take_token(*x) for x in lanes] == [not used_up] * 4  # what was left for the other notices is still there


def test_the_push_allowance_still_limits_every_other_notice(px, fake_push, one_push_left):
    px.configure()
    uid, _c, _auth = _with_passkey(px)
    manager = browser(_remote_admin(px), "owner-laptop")
    assert push.take_token(px.rows("SELECT user_id FROM push_subscriptions WHERE user_id <> ?", (uid,))[0]["user_id"]) is True
    assert px.admin.request("DELETE", f"/api/v1/auth/second-factor/users/{uid}", json={"confirm": "maria"}).status_code == 200
    deliver(px)
    assert fake_push.to(manager) == []


def test_a_channel_the_site_added_stays(lx, smtp):
    """The lock takes nothing away: a site that also sends these two by mail goes on doing so, also when the notice itself was stored as off."""
    lx.enable()
    _mail_on(lx, smtp)
    uid = lx.ready("boss", "site_admin")[0]["user"]["id"]
    _stored_off(lx, email=True)
    channels = lx.admin.get(f"{API}/{MANAGERS}").json()["channels"]
    assert channels["email"] is True and channels["webpush"] is True
    change(lx, lx.admin, uid)
    assert any("office@example.test" in to[0] for to, _text in _mails(lx, smtp))
