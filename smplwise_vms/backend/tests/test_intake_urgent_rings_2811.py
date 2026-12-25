"""INTAKE-URGENT-RINGS-2811: an urgent free-text request that waits for approval reaches its recipients in the quiet hours too, on the phone, by
mail and by WhatsApp; an ordinary one is held as before. FAKES ONLY: the push service, the SMTP server and the WhatsApp transport of the other tests."""
from __future__ import annotations

import datetime as dt
import sqlite3
from contextlib import closing

import conftest
import httpx
import pytest
from conftest import as_user, bind
from fake_ha_whatsapp import FakeHaWhatsapp, PairedAccount
from fake_smtp import FakeSMTP
from test_push import Browser, FakePushService
from tickets_world import API, MAINT, build

from smplwise.db import now_iso
from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr
from smplwise.services import notify, notify_channels, notify_email
from smplwise.services import notify_whatsapp as wa
from smplwise.services import push as push_svc
from smplwise.services.tickets import intake
from smplwise.services.tickets.keyring import KEYS
from smplwise.services.timeutil import iso_utc

ENTRY = "01JFAKEENTRYA"
KEY = f"entry:{ENTRY}"
SENDER = "972501112233"
FIRE = "יש אש במטבח"
PLAIN = "המזגן לא מקרר"
WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
CHANNELS = ("email", "webpush", "whatsapp")


class Night:
    """An installation in its quiet hours. joni = system administrator, reached on all three channels; mona = the department's manager."""

    def __init__(self, settings, monkeypatch, smtp: FakeSMTP) -> None:
        self.w = build(settings)
        self.c = self.w.c
        self.db = self.c.app.state.db
        self.push = FakePushService()
        monkeypatch.setattr(push_svc, "TRANSPORT", httpx.MockTransport(self.push.handler))
        self.notifier = push_svc.PushNotifier()
        self.notifier.db = self.db
        self.ok(self.c.put(f"{API}/notify/settings", json={"quiet": {"enabled": True, "from": "00:00", "to": "23:59", "days": WEEK}}))
        self.ok(self.c.put(f"{API}/notify/email", json={"host": "127.0.0.1", "port": smtp.port, "security": "none", "user": "", "from": "arx@example.test", "recipients": ["owner@example.test"]}))
        self.whatsapp(monkeypatch)
        for user in ("joni", "mona"):
            self.ok(self.c.post(f"{API}/push/subscriptions", json=Browser(user).body(), headers=as_user(user)), 201)
        self.intake()
        self.ok(self.c.post(f"{API}/tickets/intake/known", json={"display_name": "דנה כהן", "phone": "0501112233", "org": ""}), 201)
        self.policy({"rule": "managers"})
        self.managers_too(False)  # INTAKE-URGENT-MANAGERS-2820 has tests of its own; these count the rings of `ticket.intake_new`

    def managers_too(self, on: bool) -> None:
        self.ok(self.c.put(f"{API}/notify/policies/ticket.intake_urgent", json={"enabled": on}))

    @staticmethod
    def ok(r, code: int = 200):
        assert r.status_code == code, r.text
        return r.json()

    def whatsapp(self, monkeypatch) -> None:
        fake = FakeHaWhatsapp([PairedAccount(ENTRY, "15555550191", connected=True)])
        monkeypatch.setattr(wa, "TRANSPORT", fake)
        now = now_iso()
        with self.db.connection() as conn:
            for r in fake.mirror_rows():
                conn.execute("INSERT INTO ha_entities(entity_id, unique_id, platform, config_entry_id, domain, device_class, state, available, disabled, name, first_seen_at, updated_at) "
                             "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)",
                             (r.entity_id, r.unique_id, r.platform, r.config_entry_id, r.domain, r.device_class, r.state, int(r.available), int(r.disabled), now, now))
            mr.store_doc(conn, ma.MappingDoc(1, (ma.Account(KEY, "discovered", label="משרד"),), {wa.USE_KEY: KEY}))
            conn.execute("INSERT INTO ticket_contacts(id, kind, user_id, display_name, phone_e164, preferred_channel, lang, created_by, created_at, updated_at) "
                         "VALUES ('c-joni', 'person', 'dev-joni', 'יוני', '972505550191', 'whatsapp', 'he', 'test', ?, ?)", (now, now))
        self.ok(self.c.put(f"{API}/me/notify-whatsapp", json={"opted_in": True, "confirm": self.c.get(f"{API}/me/notify-whatsapp").json()["confirm"]}))
        self.ok(self.c.put(f"{API}/notify/whatsapp", json={"enabled": True}))

    def tickets_settings(self, **body) -> None:
        rev = self.c.get(f"{API}/tickets/settings").json()["revision"]
        self.ok(self.c.put(f"{API}/tickets/settings", json={"revision": rev, **body}))

    def intake(self, **more) -> None:
        self.tickets_settings(intake={"enabled": True, "whatsapp": True, "default_department": MAINT, **more})

    def policy(self, recipients: dict, source: str = "ticket.intake_new") -> None:
        self.ok(self.c.put(f"{API}/notify/policies/{source}", json={"recipients": recipients, "channels": {"inbox": True, **dict.fromkeys(CHANNELS, True)}}))

    def joni_manages(self) -> None:
        """joni is told of a new ticket of the department too, beside mona."""
        self.ok(self.c.put(f"{API}/tickets/admin/departments/{MAINT}/members/user/dev-joni", json={"role": "manager", "notify_new": True}))

    # -- what happens
    def message(self, text: str) -> str:
        with self.db.connection() as conn:
            did = intake.accept(conn, key=KEYS.current(create=False)[1], digits=SENDER, content=text, account_key=None, now=dt.datetime.now(dt.timezone.utc))[1]
        self.send()
        assert did
        return did

    def approve(self, did: str, user: str = "joni", **edit) -> str:
        url = f"{API}/tickets/intake/drafts/{did}"
        rev = self.c.get(url).json()["revision"]
        if edit:
            self.ok(self.c.put(url, json={"revision": rev, "values": edit}))
            rev += 1
        tid = self.ok(self.c.post(f"{url}/approve", json={"revision": rev}, headers=as_user(user)))["ticket_id"]
        self.send()
        return tid

    def send(self) -> None:
        notify_channels.process_outbox(self.notifier)
        assert wa.worker_for(self.db).drain(20) and notify_email.worker_for(self.db).drain(20)

    # -- what is seen
    def rows(self, sql: str, *args) -> list[dict]:
        with self.db.connection(mode="read") as conn:
            return [dict(r) for r in conn.execute(sql, args)]

    def waiting(self, did: str) -> dict:
        return self.rows("SELECT * FROM notifications WHERE dedupe_key = ? ORDER BY rowid DESC", f"ticket-intake:{did}")[0]

    def new_ticket(self, tid: str) -> dict:
        return self.rows("SELECT * FROM notifications WHERE dedupe_key = ?", f"ticket:{tid}:unassigned")[0]

    def log(self, nid: str, mode: str = "new") -> dict[tuple[str, str], tuple[str, str | None]]:
        """(channel, person) -> (status, reason) of one notification."""
        out = {}
        for r in self.rows("SELECT * FROM notification_deliveries WHERE notification_id = ? AND mode = ? ORDER BY rowid", nid, mode):
            out[(r["channel"], (r["user_id"] or "-").removeprefix("dev-"))] = (r["status"], r["reason"])
        return out

    def told(self, nid: str) -> set[str]:
        return {r["user_id"].removeprefix("dev-") for r in self.rows("SELECT user_id FROM notification_recipients WHERE notification_id = ?", nid)}

    def ringing(self) -> int:
        return len(self.push.calls)


@pytest.fixture(scope="module")
def world(tmp_path_factory):
    """One installation for the file: every test starts from its database as it was built."""
    home = tmp_path_factory.mktemp("night")
    with pytest.MonkeyPatch.context() as mp, FakeSMTP(home, "none") as smtp:
        mp.setattr(mr, "ws_connected", lambda: True)
        mp.setattr(push_svc, "BACKOFF_S", (0.0, 0.0, 0.0))
        for name, value in (("TIMEOUT_S", 2.0), ("ALLOW_LOOPBACK_HOST", True), ("DIGEST_DELAY_S", 0.0)):
            mp.setattr(notify_email, name, value)
        made = Night(conftest.settings.__wrapped__(home), mp, smtp)
        with closing(sqlite3.connect(home / "built.db")) as copy, closing(sqlite3.connect(made.w.settings.db_path)) as live:
            live.backup(copy)
        yield made, home / "built.db"


@pytest.fixture()
def night(world):
    made, built = world
    for reset in (wa.reset_state, notify_email.reset_state, push_svc.reset_limits):
        reset()
    with closing(sqlite3.connect(built)) as copy, closing(sqlite3.connect(made.w.settings.db_path)) as live:
        copy.backup(live)
    made.push.calls.clear()
    return made


def statuses(log) -> dict[str, tuple[str, str | None]]:
    return {channel: said for (channel, _who), said in log.items()}


# ---------------------------------------------------------------- the quiet hours, three channels

def test_an_urgent_request_that_waits_is_sent_in_the_quiet_hours_on_every_channel(night):
    row = night.waiting(night.message(FIRE))
    assert row["severity"] == "critical" and row["title"].startswith("פנייה דחופה")
    assert statuses(night.log(row["id"])) == dict.fromkeys(CHANNELS, ("sent", None))


def test_an_ordinary_request_that_waits_is_held_as_before(night):
    row = night.waiting(night.message(PLAIN))
    assert row["severity"] == "info"
    assert statuses(night.log(row["id"])) == dict.fromkeys(CHANNELS, ("skipped", "quiet_hours"))


def test_the_same_people_hear_of_an_urgent_request_as_of_an_ordinary_one(night):
    plain, urgent = night.message(PLAIN), None
    night.approve(plain)
    urgent = night.message(FIRE)
    assert night.told(night.waiting(urgent)["id"]) == night.told(night.waiting(plain)["id"]) == {"joni"}


def test_the_reminder_of_a_waiting_urgent_request_reaches_only_its_own_recipients(night):
    bind(night.c, night.w.settings, "adam", "system_admin", "installation", "*")
    night.policy({"rule": "users", "user_ids": ["dev-joni"]})
    row = night.waiting(night.message(FIRE))
    with night.db.connection() as conn:
        assert notify.escalation_tick(conn, notify.now_utc() + dt.timedelta(hours=1)) == 1
    night.send()
    assert night.told(row["id"]) == {"joni"}
    assert {who for _channel, who in night.log(row["id"], "escalate")} <= {"joni", "-"}


# ---------------------------------------------------------------- the switches that exist

@pytest.mark.parametrize("where", ["installation", "department", "priority"])
def test_where_urgent_is_not_critical_the_waiting_request_is_held_as_before(night, where):
    if where == "installation":
        night.tickets_settings(urgent_is_critical=False)
    else:
        with night.db.connection() as conn:
            if where == "department":
                conn.execute("UPDATE ticket_departments SET urgent_is_critical = 0 WHERE id = ?", (MAINT,))
            else:
                conn.execute("UPDATE ticket_priorities SET notify_severity = 'alert' WHERE department_id = ? AND key = 'urgent'", (MAINT,))
    row = night.waiting(night.message(FIRE))
    assert row["severity"] == "info" and row["title"].startswith("פנייה דחופה")
    assert statuses(night.log(row["id"])) == dict.fromkeys(CHANNELS, ("skipped", "quiet_hours"))


def test_a_department_that_kept_urgent_critical_rings_while_the_installation_did_not(night):
    night.tickets_settings(urgent_is_critical=False)
    with night.db.connection() as conn:
        conn.execute("UPDATE ticket_departments SET urgent_is_critical = 1 WHERE id = ?", (MAINT,))
    assert night.waiting(night.message(FIRE))["severity"] == "critical"


# ---------------------------------------------------------------- approval

def test_whoever_was_just_rung_is_not_rung_again_by_the_approval(night):
    night.joni_manages()
    night.policy({"rule": "ticket_managers"}, "ticket.new_unassigned")
    did = night.message(FIRE)
    before = night.ringing()
    row = night.new_ticket(night.approve(did))
    log = night.log(row["id"])
    assert row["severity"] == "critical" and night.told(row["id"]) == {"joni", "mona"}
    assert log[("webpush", "joni")] == log[("whatsapp", "joni")] == ("skipped", "deduped")
    assert log[("webpush", "mona")] == ("sent", None), "the manager was not told while it waited"
    assert night.ringing() == before + 1


def test_an_approval_long_after_the_ring_rings_again(night):
    night.joni_manages()
    did = night.message(FIRE)
    with night.db.connection() as conn:
        conn.execute("UPDATE notification_deliveries SET sent_at = ?", (iso_utc(notify.now_utc() - dt.timedelta(hours=2)),))
    assert night.log(night.new_ticket(night.approve(did))["id"])[("webpush", "joni")] == ("sent", None)


def test_a_ring_that_did_not_arrive_does_not_silence_the_approval(night):
    night.joni_manages()
    did = night.message(FIRE)
    with night.db.connection() as conn:
        conn.execute("UPDATE notification_deliveries SET status = 'failed', sent_at = NULL")
    assert night.log(night.new_ticket(night.approve(did))["id"])[("webpush", "joni")] == ("sent", None)


def test_what_was_sent_before_the_request_became_urgent_is_no_ring(night):
    night.joni_manages()
    did = night.message("שלום")
    night.message(FIRE)
    with night.db.connection() as conn:
        conn.execute("UPDATE notification_deliveries SET status = 'sent', sent_at = created_at WHERE mode = 'new'")  # it was daytime
        conn.execute("UPDATE notification_deliveries SET status = 'failed', sent_at = NULL WHERE mode = 'renotify'")
    assert night.log(night.new_ticket(night.approve(did))["id"])[("webpush", "joni")] == ("sent", None)


def test_an_ordinary_request_approved_as_urgent_rings_as_before(night):
    night.joni_manages()
    row = night.new_ticket(night.approve(night.message(PLAIN), priority_key="urgent"))
    assert row["severity"] == "critical"
    assert night.log(row["id"])[("webpush", "joni")] == ("sent", None)


def test_a_request_that_returns_to_unassigned_later_rings_as_before(night):
    night.joni_manages()
    tid = night.approve(night.message(FIRE))
    with night.db.connection() as conn:
        conn.execute("UPDATE ticket_intake_drafts SET decided_at = ?", (iso_utc(notify.now_utc() - dt.timedelta(minutes=10)),))
        notify.emit_full(conn, notify.Signal("ticket.new_unassigned", "ticket", tid, severity="critical", dedupe_key="again", origin={"ticket_id": tid, "audience": "notify_new"},
                                             params={"title": "x", "body": "y"}))
    night.send()
    nid = night.rows("SELECT id FROM notifications WHERE dedupe_key = 'again'")[0]["id"]
    assert night.log(nid)[("webpush", "joni")] == ("sent", None)


# ---------------------------------------------------------------- a second message

def test_a_second_message_that_makes_the_waiting_request_urgent_rings_once(night):
    did = night.message("שלום")
    assert night.ringing() == 0
    assert night.message(FIRE) == did
    row = night.waiting(did)
    assert row["severity"] == "critical" and row["title"].startswith("פנייה דחופה")
    assert statuses(night.log(row["id"], "renotify")) == dict.fromkeys(CHANNELS, ("sent", None))
    rung = night.ringing()
    assert night.message("אש גדולה") == did and night.ringing() == rung == 1
