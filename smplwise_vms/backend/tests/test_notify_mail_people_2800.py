"""MAIL-BY-PERSON-2800: a recipient address of the outgoing mail that is a person's own gets only the notifications that are open to that person; an
address that is nobody's stays as it was, and a setting turns the rule off. Every mail goes to a fake SMTP server on 127.0.0.1."""
from __future__ import annotations

import email
import email.policy
import json
import time

import pytest
from conftest import as_user, bind
from fake_smtp import FakeSMTP
from notify_world import API, World, fake_push  # noqa: F401 - fixture
from test_camera_deny_rest_2790 import CAM_NAME, MORE, all_of, paper, told, w  # noqa: F401 - fixtures

from smplwise.db import Database
from smplwise.services import notify, notify_channels, notify_email, notify_mail_people
from smplwise.services import notify_settings as ns
from smplwise.services import push as push_svc

pytestmark = pytest.mark.usefixtures("daytime_clock")

ADMIN, OPS2, OPS3, NOBODY = "joni@example.test", "ops2@example.test", "ops3@example.test", "desk@example.test"
MAIL = {"inbox": True, "webpush": False, "email": True, "ha_mobile": False, "whatsapp": False}


@pytest.fixture()
def smtp(tmp_path):
    with FakeSMTP(tmp_path, "none") as s:
        yield s


@pytest.fixture()
def mail(settings, monkeypatch, smtp):
    """The people of notify_world with an address each, and one address that is nobody's. Camera faults are mailed."""
    notify_email.reset_state()
    push_svc.reset_limits()
    for name, value in (("TIMEOUT_S", 2.0), ("ALLOW_LOOPBACK_HOST", True), ("DIGEST_DELAY_S", 0.0), ("RETRY_DELAYS_S", (3600.0, 3600.0, 3600.0))):
        monkeypatch.setattr(notify_email, name, value)
    world = World(settings)
    world.set_settings(quiet={"enabled": False})
    world.smtp, world.sender = smtp, push_svc.PushNotifier()
    world.sender.db = world.db
    _own(world, joni=ADMIN, ops2=OPS2.upper(), ops3=OPS3)
    _policy(world, "camera.offline")
    yield world
    notify_email.reset_state()


def _own(world, **addresses: str) -> None:
    with world.db.connection() as conn:
        for name, address in addresses.items():
            assert conn.execute("UPDATE users SET email = ? WHERE id = ?", (address, f"dev-{name}")).rowcount == 1


def _policy(world, source: str, **rule) -> None:
    with world.db.connection() as conn:
        conn.execute("UPDATE notify_policies SET enabled = 1, channels_json = ?, recipients_json = ? WHERE source = ?", (json.dumps(MAIL), json.dumps(rule or {"rule": "scope"}), source))


def _save(world, *recipients: str, **more) -> dict:
    r = world.c.put(f"{API}/notify/email", json={"host": "127.0.0.1", "port": world.smtp.port, "security": "none", "user": "", "from": "arx@example.test", "recipients": list(recipients), **more})
    assert r.status_code == 200, r.text
    return r.json()


def _camera(world, key: str = "c1", **kw) -> str:
    return world.emit("camera.offline", "camera", world.cam, dedupe_key=key, place="לובי", params={"name": "לובי"}, **kw).id


def _fault(world, key: str = "b1", **kw) -> str:
    return world.emit("backup.failed", "system", "backup", dedupe_key=key, **kw).id


def _send(world) -> None:
    notify_channels.process_outbox(world.sender)
    assert notify_email.worker_for(world.db).drain(20)


def _later(world) -> None:
    worker = notify_email.worker_for(world.db)
    worker.make_due()
    assert worker.drain(20)


def _got(world) -> list[str]:
    """Who was mailed since the last call."""
    out = sorted(m["to"][0].lower() for m in world.smtp.messages)
    world.smtp.messages.clear()
    return out


def _log(world, nid: str) -> dict[str, tuple[str, str | None]]:
    return {r["target_ref"]: (r["status"], r["reason"]) for r in world.deliveries(nid) if r["channel"] == "email"}


def _text(m: dict) -> str:
    return email.message_from_bytes(m["data"], policy=email.policy.default).get_body(preferencelist=("plain",)).get_content()


# ---------------------------------------------------------------- what an address gets

def test_an_address_gets_what_is_open_to_its_person_and_nobodys_address_gets_all(mail):
    _save(mail, ADMIN, OPS2, OPS3, NOBODY)
    nid = _camera(mail)  # on floor 2: open to the administrator and to ops2
    assert mail.recipients(nid) >= {"joni", "ops2"} and "ops3" not in mail.recipients(nid)
    _send(mail)
    assert _got(mail) == sorted([ADMIN, OPS2, NOBODY])
    assert sorted((r["status"], r["reason"] or "") for r in mail.deliveries(nid) if r["channel"] == "email") == [("sent", "")] * 3 + [("skipped", "no_reach")]
    fault = _fault(mail)  # a fault of the system is open to whoever may set the system up
    _send(mail)
    assert _got(mail) == sorted([ADMIN, NOBODY])
    assert [r["reason"] for r in mail.deliveries(fault) if r["status"] == "skipped" and r["channel"] == "email"] == ["no_reach", "no_reach"]


def test_the_setting_turns_it_off_and_on_and_is_on_from_the_start(mail):
    assert _save(mail, ADMIN, OPS3)["by_person"] is True
    _camera(mail, "c1")
    _send(mail)
    assert _got(mail) == [ADMIN]
    assert _save(mail, ADMIN, OPS3, by_person=False)["by_person"] is False
    _camera(mail, "c2")
    _send(mail)
    assert _got(mail) == sorted([ADMIN, OPS3])
    assert _save(mail, ADMIN, OPS3)["by_person"] is False, "a save that does not name it leaves it"
    with mail.db.connection(mode="read") as conn:
        rows = [json.loads(r[0]) for r in conn.execute("SELECT details_json FROM audit_log WHERE action = 'notify.email.update' ORDER BY rowid")]
    assert ["by_person" in d["changed"] for d in rows] == [False, True, False]
    assert _save(mail, ADMIN, OPS3, by_person=True)["by_person"] is True
    _camera(mail, "c3")
    _send(mail)
    assert _got(mail) == [ADMIN]
    r = mail.c.put(f"{API}/notify/email", json={"host": "127.0.0.1", "port": 25, "security": "none", "from": "arx@example.test", "recipients": [ADMIN], "by_person": "yes"})
    assert (r.status_code, r.json()["code"]) == (422, "email_invalid")


def test_a_person_who_is_not_among_the_recipients_of_the_notification_does_not_get_it(mail):
    """The source is for one user alone: whoever may see the camera but does not have the notification in their centre is not mailed either."""
    _policy(mail, "camera.offline", rule="users", user_ids=["dev-joni"])
    _save(mail, ADMIN, OPS2)
    _camera(mail)
    _send(mail)
    assert _got(mail) == [ADMIN]


def test_a_blocked_person_gets_nothing_and_a_shared_address_what_is_open_to_all_of_it(mail):
    _save(mail, ADMIN, OPS2, NOBODY)
    with mail.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-ops2'")
    _camera(mail, "c1")
    _send(mail)
    assert _got(mail) == sorted([ADMIN, NOBODY])
    _own(mail, ops2=ADMIN)  # a blocked person beside an active one does not count
    _camera(mail, "c2")
    _send(mail)
    assert _got(mail) == sorted([ADMIN, OPS2, NOBODY]), "nobody's address any more"
    _own(mail, ops3=ADMIN)  # the administrator and ops3 share the address: the camera is closed to ops3
    _camera(mail, "c3")
    _send(mail)
    assert _got(mail) == sorted([OPS2, NOBODY])


def test_the_rule_of_the_installations_addresses_stays_above_it(mail):
    """No administrator among the recipients, or a personal subject: no mail, although the row is open to the person whose address this is."""
    _policy(mail, "camera.offline", rule="users", user_ids=["dev-ops2"])
    _save(mail, OPS2)
    nid = _camera(mail)
    _send(mail)
    assert _got(mail) == [] and [r["reason"] for r in mail.deliveries(nid) if r["channel"] == "email"] == ["no_reach"]


# ---------------------------------------------------------------- what is sent later

def test_a_repeated_mail_asks_again(mail):
    _save(mail, ADMIN, OPS2)
    mail.smtp.drop = True
    nid = _camera(mail)
    _send(mail)
    assert [r["status"] for r in mail.deliveries(nid) if r["channel"] == "email"] == ["retry", "retry"]
    mail.smtp.drop = False
    with mail.db.connection() as conn:
        conn.execute("UPDATE bindings SET revoked_at = '2026-10-01T00:00:00Z' WHERE subject_id = 'dev-ops2'")
    _later(mail)
    assert _got(mail) == [ADMIN]


def test_a_held_mail_and_a_repeated_digest_ask_again(mail, monkeypatch):
    bind(mail.c, mail.settings, "ops2", "system_admin", "installation", "*")
    monkeypatch.setattr(notify_email, "MAX_MAILS_PER_MIN", 1)
    _save(mail, OPS2)
    first = _fault(mail, "b0")
    _send(mail)
    fault, camera = _fault(mail, "b1", place="חדר שרתים"), _camera(mail, "c1")
    _send(mail)
    assert _got(mail) == [OPS2] and [_log(mail, n)["o***@example.test"][0] for n in (first, fault, camera)] == ["sent", "retry", "retry"]
    monkeypatch.setattr(notify_email, "_mono", lambda: time.monotonic() + 120)  # the minute is over; the server does not answer the digest
    mail.smtp.drop = True
    _later(mail)
    with mail.db.connection() as conn:  # the person is an operator of the floor again: the fault of the system is closed
        conn.execute("UPDATE bindings SET revoked_at = '2026-10-01T00:00:00Z' WHERE subject_id = 'dev-ops2' AND role_id = 'system_admin'")
    mail.smtp.drop = False
    _later(mail)
    digest = _text(mail.smtp.messages[-1])
    assert "לובי" in digest and "חדר שרתים" not in digest and _got(mail) == [OPS2]
    assert _log(mail, fault)["o***@example.test"] == ("skipped", "no_reach") and _log(mail, camera)["o***@example.test"] == ("sent", "folded")


def test_an_end_notice_and_an_escalation_follow_the_same_rule(mail):
    _save(mail, ADMIN, OPS3, NOBODY)
    with mail.db.connection() as conn:
        conn.execute("UPDATE notify_policies SET resolve_notice = 1 WHERE source = 'camera.offline'")
    _camera(mail)
    _send(mail)
    _got(mail)
    with mail.db.connection() as conn:
        notify.emit(conn, notify.Signal("camera.offline", "camera", mail.cam, dedupe_key="c1", resolve=True))
    _send(mail)
    assert OPS3 not in _got(mail)
    nid = _camera(mail, "c9")
    with mail.db.connection(mode="read") as conn:
        n = notify._row_note(conn.execute("SELECT * FROM notifications WHERE id = ?", (nid,)).fetchone())
        d = notify_channels.Dispatch(nid, "escalate", n, {}, ns.load(conn), "Asia/Jerusalem", notify.now_utc(), False, ["dev-joni"])
        d._conn = conn
        rows = {t.data["address"] if t.data else None: t.status for t in notify_email.EmailChannel().plan(d, conn)}
    assert rows == {ADMIN: "queued", NOBODY: "queued", None: "skipped"}


# ---------------------------------------------------------------- what it says

def test_a_mail_about_several_cameras_leaves_out_the_closed_one(told):  # noqa: F811
    """The message of one recorder about three cameras: `single` holds everything but one of them, `free` holds them all."""
    db = Database(told["settings"].db_path)
    with db.connection() as conn:
        for name in ("free", "single"):
            conn.execute("UPDATE users SET email = ? WHERE id = ?", (f"{name}@example.test", f"dev-{name}"))
        conn.execute("UPDATE notify_settings SET email_json = ? WHERE id = 1", (json.dumps({"host": "mail.example.test", "port": 25, "security": "none", "from": "arx@example.test",
                                                                                          "recipients": ["free@example.test", "single@example.test", NOBODY]}),))
        n = notify._row_note(conn.execute("SELECT * FROM notifications WHERE id = ?", (told["lowest"],)).fetchone())
        d = notify_channels.Dispatch(n["id"], "new", n, {}, ns.load(conn), "Asia/Jerusalem", notify.now_utc(), False, ["dev-free", "dev-single"])
        d._conn = conn
        notify_email.reset_state()
        targets = [t for t in notify_email.EmailChannel().plan(d, conn) if t.status == "queued"]
    assert {t.data["address"] for t in targets} == {"free@example.test", "single@example.test", NOBODY}
    said = {a: d.scratch["email_rendered"][key].text for a, key in d.scratch["email_texts"].items()}
    assert CAM_NAME in said["free@example.test"] and said["free@example.test"] == said[NOBODY]
    assert CAM_NAME not in said["single@example.test"] and MORE["he"] in said["single@example.test"]


# ---------------------------------------------------------------- the settings

def test_the_settings_say_whose_the_addresses_are(mail):
    _own(mail, vera=OPS3)
    with mail.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-ops2'")
        names = {r["id"]: r["display_name"] or r["username"] for r in conn.execute("SELECT id, display_name, username FROM users")}
    saved = _save(mail, ADMIN, OPS2, OPS3, NOBODY)
    people = {p["address"]: (p["names"], p["active"]) for p in saved["people"]}
    assert people == {ADMIN: ([names["dev-joni"]], True), OPS2: ([names["dev-ops2"]], False), OPS3: ([names["dev-ops3"], names["dev-vera"]], True)}
    for path in ("/notify/email", "/notify/settings"):
        view = mail.c.get(API + path).json()
        assert (view.get("email") or view)["people"] == saved["people"], path
        assert mail.c.get(API + path, headers=as_user("ops3")).status_code == 403, path
    assert mail.c.put(f"{API}/notify/email", json={**mail.c.get(f"{API}/notify/email").json(), "people": []}).status_code == 200, "what is only read is ignored"


def test_whose_an_address_is_does_not_depend_on_case_or_spaces(mail):
    with mail.db.connection() as conn:
        conn.execute("UPDATE users SET email = '  Ops3@Example.Test ' WHERE id = 'dev-ops3'")
        got = notify_mail_people.of(conn, [OPS3, NOBODY, "", None])  # type: ignore[list-item]
    assert {a: [u["id"] for u in us] for a, us in got.items()} == {OPS3: ["dev-ops3"]}
