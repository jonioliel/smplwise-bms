"""PASSWORD-CHANGE-2860: the notice about a password an administrator changed REACHES somebody. The change signs every device of the user
out, so the notice goes to the devices that were registered when it was made, and to the user's own mail address; when the user is an
administrator, the managers hear of it too. Every test looks at what arrived at the (fake) push service, relay or mail server, never only at
a row. Fakes only: no Home Assistant, no device, no network."""
# ruff: noqa: F811 - the fixtures are imported by name and used as test parameters
from __future__ import annotations

import json

import pytest

from smplwise.db import now_iso
from smplwise.services import ha_user_auth as hua
from smplwise.services import notify_channels, notify_email
from smplwise.services import push as push_svc

from fake_smtp import FakeSMTP
from test_local_identity import Lx, _remote_admin
from test_mobile_push import relay  # noqa: F401 - fixture
from test_push import Browser, fake_push  # noqa: F401 - fixture

pytestmark = pytest.mark.usefixtures("daytime_clock")

URL = "/api/v1/identity/local-users"
ARX = "/arx/api/v1"
ADMIN_PW = "seven green boats 91"
MANAGERS = "security.password_changed_by_admin"


@pytest.fixture()
def lx(settings, tmp_path, monkeypatch):
    a = Lx(settings, tmp_path, monkeypatch)
    yield a
    a.app.dependency_overrides.clear()
    hua.reset_for_tests()


@pytest.fixture()
def smtp(tmp_path, monkeypatch):
    notify_email.reset_state()
    monkeypatch.setattr(notify_email, "RETRY_DELAYS_S", (3600.0, 3600.0, 3600.0))
    monkeypatch.setattr(notify_email, "TIMEOUT_S", 2.0)
    monkeypatch.setattr(notify_email, "ALLOW_LOOPBACK_HOST", True)
    with FakeSMTP(tmp_path, "none") as s:
        yield s
    notify_email.reset_state()


def browser(client, name: str) -> Browser:
    b = Browser(name)
    r = client.post(f"{ARX}/push/subscriptions", json=b.body())
    assert r.status_code == 201, r.text
    return b


def phone(lx: Lx, user_id: str, token: str = "relay-token-1", device: str = "dev_p1", install: str = "install-1") -> None:
    now = now_iso()
    with lx.db.connection() as conn:
        conn.execute("INSERT INTO mobile_devices(id, user_id, name, platform, install_id, token_hash, token_rotated_at, created_at, last_seen_at, push_relay_token, push_platform) "
                     "VALUES (?,?,'phone','android',?,?,?,?,?,?,'android')", (device, user_id, install, "h-" + device, now, now, now, token))


def change(lx: Lx, client, uid: str, base: str = URL) -> None:
    r = client.put(f"{base}/{uid}/password", json={"password": ADMIN_PW})
    assert r.status_code == 200, r.text


def deliver(lx: Lx) -> push_svc.PushNotifier:
    """What the notifier thread does once the change is committed."""
    n = push_svc.PushNotifier()
    n.db = lx.db
    notify_channels.process_outbox(n)
    return n


def test_the_notice_reaches_the_browser_and_the_phone_that_the_change_signed_out(lx, fake_push, relay):
    lx.enable()
    created, c = lx.ready("maria")
    uid = created["user"]["id"]
    b = browser(c, "maria-laptop")
    phone(lx, uid)
    change(lx, lx.admin, uid)
    assert lx.rows("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?", (uid,)) == [{"n": 0}]  # both are signed out by now ...
    assert lx.rows("SELECT push_relay_token FROM mobile_devices WHERE id = 'dev_p1'") == [{"push_relay_token": None}]
    deliver(lx)
    got = fake_push.to(b)
    assert len(got) == 1  # ... and both are told
    message = b.decrypt(got[0].content)
    assert message["title"] == "שינוי בדרכי האימות של החשבון" and not message.get("actions")  # nothing to do from a signed-out device
    assert [k["relay_token"] for k in relay.calls] == ["relay-token-1"]
    assert ADMIN_PW not in json.dumps([message, relay.calls], ensure_ascii=False)
    # the devices stay signed out, nothing of theirs is kept, and no text waits for a phone that may not read it
    assert lx.rows("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = ?", (uid,)) == [{"n": 0}]
    assert lx.rows("SELECT push_relay_token FROM mobile_devices WHERE id = 'dev_p1'") == [{"push_relay_token": None}]
    assert lx.rows("SELECT COUNT(*) AS n FROM mobile_push_messages") == [{"n": 0}]
    assert lx.rows("SELECT COUNT(*) AS n FROM notify_outbox") == [{"n": 0}]
    assert {(d["channel"], d["status"]) for d in lx.rows("SELECT channel, status FROM notification_deliveries WHERE user_id = ?", (uid,))} == {("webpush", "sent"), ("app", "sent")}


def test_a_push_service_that_is_busy_is_tried_again(lx, fake_push, relay):
    lx.enable()
    created, c = lx.ready("maria")
    uid = created["user"]["id"]
    b = browser(c, "maria-laptop")
    phone(lx, uid)
    fake_push.script[b.endpoint] = [429, 201]
    relay.script["relay-token-1"] = [429, 200]
    change(lx, lx.admin, uid)
    n = deliver(lx)
    while n.retries:
        n.run_due()
    assert len(fake_push.to(b)) == 2 and len(relay.calls) == 2
    assert {d["status"] for d in lx.rows("SELECT status FROM notification_deliveries WHERE user_id = ?", (uid,))} == {"sent"}


def test_a_device_that_somebody_else_uses_by_now_is_not_told(lx, fake_push, relay):
    lx.enable()
    created, c = lx.ready("maria")
    uid = created["user"]["id"]
    b = browser(c, "shared-laptop")
    phone(lx, uid)
    other, c2 = lx.ready("yossi")
    change(lx, lx.admin, uid)
    assert c2.post(f"{ARX}/push/subscriptions", json=b.body()).status_code == 201  # the next person on the same browser and phone
    phone(lx, other["user"]["id"], device="dev_p2", install="install-2")
    deliver(lx)
    assert fake_push.to(b) == [] and relay.calls == []


def test_the_managers_hear_of_a_change_of_an_administrators_password(lx, fake_push):
    lx.enable()
    boss = lx.ready("boss", "site_admin")[0]["user"]["id"]
    maria = lx.ready("maria")[0]["user"]["id"]
    remote = _remote_admin(lx)
    manager = browser(remote, "owner-laptop")
    change(lx, lx.admin, maria)
    deliver(lx)
    assert fake_push.to(manager) == []  # an ordinary user's change is the user's own notice only
    change(lx, remote, boss, base=f"/arx{URL}")
    deliver(lx)
    got = fake_push.to(manager)
    assert len(got) == 1 and manager.decrypt(got[0].content)["title"] == "נקבעה סיסמה חדשה למנהל"
    rows = lx.rows("SELECT n.* FROM notifications n WHERE n.source = ?", (MANAGERS,))
    assert len(rows) == 1 and "מרחוק" in rows[0]["body"]
    text = json.dumps(rows, ensure_ascii=False)
    assert "boss" not in text and boss not in text and ADMIN_PW not in text


def test_a_first_password_of_an_administrator_is_told_as_well(lx, fake_push):
    """ARX-SYSTEM-ADMIN-2860: to the user and to the managers, from inside and from outside; an ordinary user's first password tells nobody."""
    lx.enable()
    boss = lx.create("newboss", "site_admin")["user"]["id"]
    change(lx, lx.admin, lx.create("newbie")["user"]["id"])
    assert lx.rows("SELECT id FROM notifications WHERE source IN (?, 'security.second_factor_changed')", (MANAGERS,)) == []
    change(lx, lx.admin, boss)
    [own] = lx.rows("SELECT n.body, r.user_id FROM notifications n JOIN notification_recipients r ON r.notification_id = n.id WHERE n.source = 'security.second_factor_changed'")
    assert own["user_id"] == boss and "מנהל המערכת קבע סיסמה לחשבון שלך" in own["body"]
    [managers] = lx.rows("SELECT body FROM notifications WHERE source = ?", (MANAGERS,))
    assert "סיסמה חדשה" in managers["body"] and "newboss" not in managers["body"]


def _mail_on(lx: Lx, smtp, port: int | None = None) -> None:
    r = lx.admin.put("/api/v1/notify/email", json={"host": "127.0.0.1", "port": port or smtp.port, "security": "none", "user": "", "from": "arx@example.test", "recipients": ["office@example.test"]})
    assert r.status_code == 200, r.text


def _mails(lx: Lx, smtp) -> list[tuple[list[str], str]]:
    import email
    import email.policy

    deliver(lx)
    assert notify_email.worker_for(lx.db).drain(20)
    out = []
    for m in smtp.messages:
        msg = email.message_from_bytes(m["data"], policy=email.policy.default)
        out.append(([str(msg["To"])], msg.get_body(preferencelist=("plain",)).get_content()))
    return out


def test_the_user_gets_the_notice_by_mail_at_their_own_address_only(lx, smtp):
    lx.enable()
    _mail_on(lx, smtp)
    uid = lx.ready("maria", email="maria@example.test")[0]["user"]["id"]
    plain = lx.ready("yossi")[0]["user"]["id"]  # no address: no mail
    change(lx, lx.admin, uid)
    change(lx, lx.admin, plain)
    mails = _mails(lx, smtp)
    assert len(mails) == 1 and "maria@example.test" in mails[0][0][0]
    assert "מנהל המערכת החליף את הסיסמה שלך" in mails[0][1] and ADMIN_PW not in mails[0][1]
    row = lx.rows("SELECT status, target_ref FROM notification_deliveries WHERE channel = 'email' AND user_id = ?", (uid,))
    assert [r["status"] for r in row] == ["sent"] and "maria@example.test" not in row[0]["target_ref"]


def test_the_mail_is_tried_again_and_stops_when_the_address_is_gone(lx, smtp):
    lx.enable()
    _mail_on(lx, smtp)
    uid = lx.ready("maria", email="maria@example.test")[0]["user"]["id"]
    _mail_on(lx, smtp, port=1)  # nobody listens there
    change(lx, lx.admin, uid)
    assert _mails(lx, smtp) == []
    status = "SELECT status FROM notification_deliveries WHERE channel = 'email' AND user_id = ?"
    assert lx.rows(status, (uid,)) == [{"status": "retry"}]
    _mail_on(lx, smtp)
    worker = notify_email.worker_for(lx.db)
    worker.make_due()
    assert worker.drain(20) and len(smtp.messages) == 1 and lx.rows(status, (uid,)) == [{"status": "sent"}]
    _mail_on(lx, smtp, port=1)
    change(lx, lx.admin, uid)
    _mails(lx, smtp)
    assert lx.admin.patch(f"{URL}/{uid}", json={"email": ""}).status_code == 200
    _mail_on(lx, smtp)
    worker.make_due()
    assert worker.drain(20) and len(smtp.messages) == 1
    assert sorted(r["status"] for r in lx.rows(status, (uid,))) == ["sent", "skipped"]
