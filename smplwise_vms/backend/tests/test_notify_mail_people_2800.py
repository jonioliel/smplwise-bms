"""MAIL-BY-PERSON-2800: a recipient address of the outgoing mail that is a person's own gets only the notifications that are open to that person; an
address that is nobody's stays as it was, and a setting turns the rule off. Every mail goes to a fake SMTP server on 127.0.0.1."""
from __future__ import annotations

import email
import email.policy
import json
import re
import time

import pytest
from conftest import as_user, bind
from fake_smtp import FakeSMTP
from notify_world import API, World, fake_push  # noqa: F401 - fixture
from test_local_identity import lx  # noqa: F401 - fixture
from test_camera_deny_rest_2790 import CAM_NAME, MORE, all_of, paper, told, w  # noqa: F401 - fixtures
from test_page_access_sweep_2770 import own  # noqa: F401 - a fixture of theirs

from smplwise import startup_steps
from smplwise.db import Database
from smplwise.services import local_privacy, notify, notify_channels, notify_email, notify_mail_people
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
    notify_email.reset_state()  # five mails so far, and no more than six go out in a minute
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


# ---------------------------------------------------------------- a critical notification that no address may get

UNSENT = ("", "skipped", "no_mail_address")


def _rows(world, nid: str) -> list[tuple[str, str, str | None]]:
    return sorted((r["target_ref"], r["status"], r["reason"]) for r in world.deliveries(nid) if r["channel"] == "email")


def _warning(world, lang: str = "he") -> dict | None:
    r = world.c.get(f"{API}/health/report")
    assert r.status_code == 200, r.text
    return next((c for c in r.json()["checks"] if c["id"] == "critical_mail"), None)


def test_a_critical_notification_no_address_may_get_is_in_the_log_and_an_orange_warning(mail):
    _save(mail, OPS3)  # the camera is closed to the only address
    plain = _camera(mail, "c1")
    _send(mail)
    assert _rows(mail, plain) == [("o***@example.test", "skipped", "no_reach")] and _warning(mail) is None, "only a critical one is told"
    nid = _camera(mail, "c2", severity="critical")
    _send(mail)
    assert _got(mail) == [], "never to a person who may not see it"
    assert _rows(mail, nid) == [UNSENT, ("o***@example.test", "skipped", "no_reach")]
    check = _warning(mail)
    assert check is not None and (check["status"], check["level"], check["meta"]["unsent"]) == ("warn", "warning", 1)
    assert "לובי" not in json.dumps(check, ensure_ascii=False) and "example.test" not in json.dumps(check), "a count, without the place and the address"
    summary = mail.c.get(f"{API}/health/summary").json()
    assert "critical_mail" not in json.dumps(summary), "the report only, never the banner"
    _camera(mail, "c3", severity="critical")
    _send(mail)
    assert _warning(mail)["meta"]["unsent"] == 2


def test_the_warning_goes_when_an_address_would_get_it_or_after_a_week(mail):
    _save(mail, OPS3)
    nid = _camera(mail, severity="critical")
    _send(mail)
    assert _warning(mail) is not None
    _save(mail, OPS3, NOBODY)
    assert _warning(mail) is None
    _save(mail, OPS3)
    assert _warning(mail) is not None
    _save(mail, OPS3, by_person=False)
    assert _warning(mail) is None
    _save(mail, OPS3, by_person=True)
    with mail.db.connection() as conn:
        conn.execute("UPDATE notification_deliveries SET created_at = '2020-01-01T00:00:00Z' WHERE notification_id = ?", (nid,))
    assert _warning(mail) is None


def test_a_critical_notification_that_is_closed_while_it_waits_is_told_too(mail):
    _save(mail, OPS2)
    mail.smtp.drop = True
    nid = _camera(mail, severity="critical")
    _send(mail)
    assert [r[1] for r in _rows(mail, nid)] == ["retry"] and _warning(mail) is None
    mail.smtp.drop = False
    with mail.db.connection() as conn:
        conn.execute("UPDATE bindings SET revoked_at = '2026-10-01T00:00:00Z' WHERE subject_id = 'dev-ops2'")
    _later(mail)
    assert _got(mail) == [] and _rows(mail, nid) == [UNSENT, ("o***@example.test", "skipped", "no_reach")]
    assert _warning(mail)["meta"]["unsent"] == 1


def test_a_critical_notification_without_an_administrator_is_told_and_a_personal_one_is_not(mail):
    _policy(mail, "camera.offline", rule="users", user_ids=["dev-ops2"])
    _save(mail, OPS2, NOBODY)
    nid = _camera(mail, severity="critical")
    _send(mail)
    assert _got(mail) == [] and _rows(mail, nid) == [UNSENT]
    assert _warning(mail)["meta"]["unsent"] == 1
    _policy(mail, "security.new_signin", rule="scope")
    own = mail.emit("security.new_signin", "session", "dev-joni", severity="critical", initiator_user_id="dev-joni", dedupe_key="s1").id
    _send(mail)
    assert UNSENT not in _rows(mail, own) and _warning(mail)["meta"]["unsent"] == 1, "somebody's own sign-in is never mailed, and that is not a fault"


# ---------------------------------------------------------------- after the upgrade

def _upgraded(world, *recipients: str) -> list[dict]:
    """The start after an upgrade of a site that mails to these addresses: what the administrators are told."""
    if recipients:
        _save(world, *recipients)
    with world.db.connection() as conn:
        raw = json.loads(conn.execute("SELECT email_json FROM notify_settings WHERE id = 1").fetchone()[0] or "{}")
        raw.pop("by_person", None)
        conn.execute("UPDATE notify_settings SET email_json = ? WHERE id = 1", (json.dumps(raw),))
        conn.execute("DELETE FROM settings WHERE key = ?", (notify_mail_people.TOLD,))
    return _started(world)


def _started(world) -> list[dict]:
    with world.db.connection() as conn:
        conn.execute("DELETE FROM notifications WHERE source = 'notify.mail_people'")
    startup_steps.tell_mail_people(world.app, world.settings, [])
    with world.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE source = 'notify.mail_people'").fetchall()]


def _told(row: dict) -> tuple[int, int]:
    """How many addresses it says: that get less, and that are nobody's; each is said only when there are any. It stays in the notification centre long
    after the details of a person were deleted, so it never says which."""
    assert "@" not in json.dumps(row, ensure_ascii=False), "neither in the text nor in its data"
    text = row["body"]
    assert len(text) <= 180 and text.endswith(("הגדרות › התראות › דואר יוצא.", "Settings › Notifications › Outgoing mail.")), "it is not cut"
    said = re.findall(r"(יקבלו פחות|לאף משתמש|less|no user)[^\d]*(\d+)", text)
    assert len(said) == len(re.findall(r"\d+", text)) == len(set(said)) and all(int(n) for _what, n in said), text
    return (sum(int(n) for what, n in said if what in ("יקבלו פחות", "less")), sum(int(n) for what, n in said if what in ("לאף משתמש", "no user")))


def test_after_the_upgrade_the_administrators_are_told_once_how_many_addresses_get_less(mail):
    (row,) = _upgraded(mail, ADMIN, OPS2, OPS3, NOBODY)
    assert mail.recipients(row["id"]) == {"joni"} and row["severity"] == "info" and row["link"] == "#/system/notifications?section=mail"
    assert _told(row) == (2, 1), "not the one of the administrator; the one that is nobody's is counted by itself"
    _send(mail)
    assert _got(mail) == [], "in the notification centre only"
    assert _started(mail) == [], "once"
    seen = mail.c.get(f"{API}/notifications/settings").json()["email"]["people"]
    assert {p["address"] for p in seen} == {ADMIN, OPS2, OPS3}, "which they are is in the settings"
    assert mail.c.put(f"{API}/me/prefs", json={"ui.lang": "en"}).status_code == 200
    for recipients, said in (((OPS2,), (1, 0)), ((NOBODY,), (0, 1)), ((OPS2, NOBODY), (1, 1))):
        (row,) = _upgraded(mail, *recipients)
        (shown,) = [n for n in mail.inbox() if n["source"] == "notify.mail_people"]
        assert _told(row) == _told(shown) == said, recipients
        assert "דואר יוצא" in row["body"] and "Outgoing mail" in shown["body"] and not re.search("[א-ת]", shown["title"] + shown["body"]), recipients


@pytest.mark.parametrize("recipients", [(NOBODY,), (ADMIN, NOBODY)])
def test_an_address_that_is_nobodys_is_told_also_where_none_gets_less(mail, recipients):
    """It gets every notification, so an administrator looks once whether it is still right."""
    (row,) = _upgraded(mail, *recipients)
    assert _told(row) == (0, 1) and "פחות" not in row["title"] + row["body"]
    assert _started(mail) == [], "once"


@pytest.mark.parametrize("recipients", [(), (ADMIN,)])
def test_a_site_where_nothing_changes_is_not_told(mail, recipients):
    assert _upgraded(mail, *recipients) == []
    _save(mail, OPS3)  # an address that is written later: the settings say it beside the address
    assert _started(mail) == []


def test_a_blocked_person_and_an_administrator_who_is_left_out_of_a_source_get_less(mail):
    with mail.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = 'dev-ops2'")
    (row,) = _upgraded(mail, ADMIN, OPS2)
    assert _told(row) == (1, 0)
    _policy(mail, "camera.offline", rule="users", user_ids=["dev-vera"])
    (row,) = _upgraded(mail, ADMIN)
    assert _told(row) == (1, 0), "now the administrator, who is not among the people of a mailed source"


def test_many_addresses_are_only_counted(mail):
    addresses = [f"{'x' * 40}{i}@example.test" for i in range(40)]
    with mail.db.connection() as conn:
        for i, a in enumerate(addresses[:20]):
            conn.execute("INSERT INTO users(id, username, source, email, active, first_seen_at, last_seen_at) VALUES (?, ?, 'dev', ?, 1, '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z')", (f"dev-x{i}", f"x{i}", a))
        conn.execute("DELETE FROM settings WHERE key = ?", (notify_mail_people.TOLD,))
        assert notify_mail_people.tell_after_upgrade(conn, addresses) == 40
        (row,) = [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE source = 'notify.mail_people'").fetchall()]
    assert _told(row) == (20, 20)


# ---------------------------------------------------------------- an address that is a person's no more

def _recipients(world) -> list[str]:
    return world.c.get(f"{API}/notify/email").json()["recipients"]


def _erase(world, name: str) -> dict:
    """What the janitor does with a removed person after the days of the setting."""
    with world.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0, source = 'local' WHERE id = ?", (f"dev-{name}",))
        return local_privacy.purge_user(conn, f"dev-{name}")


def _no_address(world) -> list[dict]:
    with world.db.connection(mode="read") as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM notifications WHERE dedupe_key = ? ORDER BY rowid", (notify_mail_people.EMPTY,))]


@pytest.mark.parametrize("by_person", [True, False])
def test_the_address_leaves_the_list_with_the_details_of_its_person(mail, by_person):
    _save(mail, ADMIN, OPS2, OPS3, by_person=by_person)
    assert _erase(mail, "ops3")["notify_settings.recipient"] == 1, "counted in the audit row of the deletion, without the address"
    assert _recipients(mail) == [ADMIN, OPS2]
    _camera(mail)
    _fault(mail)
    _send(mail)
    assert OPS3 not in _got(mail)
    assert _no_address(mail) == [], "there are others"


def test_a_mail_that_waited_does_not_go_to_an_address_that_left(mail):
    _save(mail, ADMIN, NOBODY)
    mail.smtp.rcpt_reply = "451 4.3.0 try again later"
    _camera(mail)
    _send(mail)
    mail.smtp.rcpt_reply = None
    mail.smtp.messages.clear()
    _save(mail, ADMIN)
    _later(mail)
    assert _got(mail) == [ADMIN]


def test_an_address_that_somebody_else_has_stays(mail):
    _own(mail, vera=OPS3)
    _save(mail, ADMIN, OPS3)
    assert "notify_settings.recipient" not in _erase(mail, "ops3")
    assert _recipients(mail) == [ADMIN, OPS3]


def test_the_administrators_are_told_when_no_address_is_left(mail):
    _save(mail, OPS3)
    with mail.db.connection() as conn:
        conn.execute("UPDATE users SET display_name = 'Lee Someone' WHERE id = 'dev-ops3'")
    _erase(mail, "ops3")
    assert _recipients(mail) == [] and mail.c.get(f"{API}/notify/email").json()["configured"] is False
    [row] = _no_address(mail)
    assert row["state"] == "open" and "לא נשארה כתובת" in row["body"]
    assert not [x for x in ("ops3", "Lee", "Someone") if x in json.dumps(row, ensure_ascii=False)], "nothing about whose address it was"
    _save(mail, ADMIN)
    assert [r["state"] for r in _no_address(mail)] == ["resolved"]


@pytest.mark.parametrize("new,by_person,left", [("new@example.test", True, True), (None, True, True), ("LEE@example.test", True, False), ("new@example.test", False, False)])
def test_an_address_that_is_changed_on_its_person_leaves_the_list(lx, new, by_person, left):  # noqa: F811
    """The new one is not put in its place: who gets the mail of the installation is decided in the settings of the mail."""
    lx.enable()
    uid = lx.ready("lee")[0]["user"]["id"]
    path = f"/api/v1/identity/local-users/{uid}"
    assert lx.admin.patch(path, json={"email": "lee@example.test"}).status_code == 200
    raw = {"host": "mail.example.test", "port": 25, "security": "none", "from": "arx@example.test", "recipients": ["Lee@example.test", NOBODY], "by_person": by_person}
    with lx.db.connection() as conn:
        conn.execute("UPDATE notify_settings SET email_json = ? WHERE id = 1", (json.dumps(raw),))
    assert lx.admin.patch(path, json={"email": new}).status_code == 200
    now = json.loads(lx.rows("SELECT email_json FROM notify_settings WHERE id = 1")[0]["email_json"])
    assert now == {**raw, "recipients": [NOBODY] if left else raw["recipients"]}
    said = json.loads(lx.rows("SELECT details_json FROM audit_log WHERE action = 'identity.local.user.updated' ORDER BY rowid DESC LIMIT 1")[0]["details_json"])
    assert said["fields"] == (["email", "mail_recipient"] if left else ["email"])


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
