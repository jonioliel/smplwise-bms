"""SHIFT-RING-WHATSAPP-2820: every ring of a shift is one WhatsApp message to each person it is for. What they got about the same alert before, by a ring or by a
reminder, does not stand for it, and the same ring run again is not a second message. The WhatsApp account is a fake, and nothing leaves the machine."""
from __future__ import annotations

import json

import pytest
from conftest import bind
from notify_world import fake_push  # noqa: F401 - the fixture of `w`
from test_shift_alerts_2820 import DOOR, Alerts, w  # noqa: F401
from test_shift_review_2820 import phones  # noqa: F401

from smplwise.services import notify

GOT = "status IN ('sent', 'queued', 'retry')"


class Ring:
    def __init__(self, w: Alerts, phones) -> None:  # noqa: F811
        self.w, self.phones = w, phones

    def manager(self, user: str) -> None:
        """Beside joni: whoever manages the alerts gets the last step and its reminder."""
        role = self.w.ok("POST", "/access/roles", status=201, json={"name": "מנהל התראות", "permissions": ["map.read"], "sensitive": ["notify.manage"]})["id"]
        bind(self.w.c, self.w.settings, user, role, "installation", "*")

    def whatsapp_of_the_source(self) -> None:
        """A reminder goes by the channels of the source. WhatsApp is off there until somebody turns it on; a ring does not ask."""
        self.w.run("UPDATE notify_policies SET channels_json = ? WHERE source = ?", json.dumps({"inbox": True, "webpush": True, "app": True, "whatsapp": True}), DOOR)

    def got(self, nid: str, user: str) -> int:
        return len(self.w.rows(f"SELECT 1 FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = 'whatsapp' AND {GOT}", nid, self.w.ids[user]))

    def passes(self, nid: str, by: str, to: str) -> list[tuple]:
        """`by` takes the alert and passes it on; what WhatsApp did with the message to `to` about that. A message from before that still waits does not count."""
        assert self.w.take(nid, by)["outcome"] == "taken"
        row = self.w.rows("SELECT MAX(rowid) AS n FROM notification_deliveries")[0]["n"]
        self.w.ok("POST", f"/shift/alerts/{nid}/pass", by, json={"to_user_id": self.w.ids[to]})
        self.phones.tick()
        return [(r["status"], r["reason"]) for r in self.w.rows("SELECT status, reason FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = 'whatsapp' "
                                                                "AND rowid > ? ORDER BY rowid", nid, self.w.ids[to], row)]

    def rings(self, nid: str) -> list[dict]:
        return [p for r in self.w.rows("SELECT payload_json FROM notify_outbox WHERE notification_id = ? AND kind = 'dispatch' ORDER BY id", nid) if (p := json.loads(r["payload_json"])).get("shift") == "step"]


@pytest.fixture()
def r(w, phones):  # noqa: F811
    return Ring(w, phones)


@pytest.mark.parametrize("source", ["off", "on"], ids=lambda v: f"whatsapp_{v}")
@pytest.mark.parametrize("minutes", [0, 6, 11, 17])
def test_a_worker_who_is_given_the_alert_by_another_gets_a_message(r, minutes, source):
    """All of the shift got it; one took it and passed it on: at once, after the backup was called, after the managers, after their reminder."""
    if source == "on":
        r.whatsapp_of_the_source()
    r.phones.connect("shay", "noa", "tamar", "joni")
    r.w.crew("shay", "noa")
    nid = r.w.emit()
    r.phones.tick()
    assert (r.got(nid, "shay"), r.got(nid, "noa")) == (1, 1)
    for _ in range(minutes):
        r.phones.tick(1)
    assert r.passes(nid, "shay", "noa") == [("sent", None)]


@pytest.mark.parametrize("source", ["off", "on"], ids=lambda v: f"whatsapp_{v}")
@pytest.mark.parametrize("backup", [None, "tamar"], ids=["no_backup", "backup"])
def test_a_worker_who_manages_the_alerts_and_is_given_the_alert_by_another_gets_a_message(r, backup, source):
    """Both of the shift manage the alerts too, as in a small site: they were rung once, and reminded as managers."""
    if source == "on":
        r.whatsapp_of_the_source()
    r.manager("noa")
    r.phones.connect("joni", "noa", *([backup] if backup else []))
    r.w.crew("joni", "noa", backup=backup)
    nid = r.w.emit()
    for _ in range(18):
        r.phones.tick(1)
    assert r.got(nid, "noa") == (2 if source == "on" else 1), "the ring of the shift, and the reminder"
    assert r.passes(nid, "joni", "noa") == [("sent", None)]


def test_a_ring_that_runs_again_is_not_a_second_message(r):
    """The outbox is at least once. The backup is told by the second ring, and has one row."""
    r.phones.connect("shay", "tamar")
    r.w.crew("shay")
    nid = r.w.emit()
    first = r.rings(nid)[-1]
    r.phones.tick()
    seen: list[dict] = []
    real = notify._enqueue
    with pytest.MonkeyPatch.context() as m:
        m.setattr(notify, "_enqueue", lambda conn, kind, n, p: (seen.append(p), real(conn, kind, n, p))[1])
        r.phones.tick(6)
    second = [p for p in seen if p.get("shift") == "step"][-1]
    assert (r.got(nid, "shay"), r.got(nid, "tamar")) == (1, 1)
    for item in (first, second):
        with r.w.db.connection() as conn:
            real(conn, "dispatch", nid, item)
        r.phones.tick()
    assert (r.got(nid, "shay"), r.got(nid, "tamar")) == (1, 1)


def test_a_ring_that_waited_while_the_alert_was_taken_does_not_stand_for_the_one_that_passes_it_on(r):
    """Both wait in the outbox. The first is about an alert that nobody has, so it is dropped; the second says that it is yours now."""
    r.phones.connect("noa")
    r.w.subscribe("shay")
    r.w.crew("shay", "noa")
    nid = r.w.emit()
    assert r.w.take(nid, "shay")["outcome"] == "taken"
    r.w.ok("POST", f"/shift/alerts/{nid}/pass", "shay", json={"to_user_id": r.w.ids["noa"]})
    assert len(r.rings(nid)) == 2
    r.phones.tick()
    assert r.got(nid, "noa") == 1


@pytest.mark.parametrize("told", [False, True], ids=["before_the_first_message", "after_the_ring"])
def test_an_alert_passed_back_and_forth_at_once_is_heard_by_the_last_who_has_it(r, told):
    """Three times before anything was sent. Whoever has it in the end gets a message about that; one message for two is enough."""
    r.w.subscribe("shay")
    r.phones.connect("noa")
    r.w.crew("shay", "noa")
    nid = r.w.emit()
    if told:
        r.phones.tick()
    row = r.w.rows("SELECT COALESCE(MAX(rowid), 0) AS n FROM notification_deliveries")[0]["n"]
    assert r.w.take(nid, "shay")["outcome"] == "taken"
    for by, to in (("shay", "noa"), ("noa", "shay"), ("shay", "noa")):
        r.w.ok("POST", f"/shift/alerts/{nid}/pass", by, json={"to_user_id": r.w.ids[to]})
    r.phones.tick()
    sent = r.w.rows("SELECT 1 FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = 'whatsapp' AND rowid > ? AND status = 'sent'", nid, r.w.ids["noa"], row)
    assert len(sent) >= 1 and r.w.alert(nid)["taken_by"]["user_id"] == r.w.ids["noa"]


def test_a_delivery_row_that_was_deleted_does_not_hide_the_next_ring(r):
    """The rows are cleaned by age. A row that is gone can only make a message be sent once more, never leave one out."""
    r.w.subscribe("shay")
    r.phones.connect("noa")
    r.w.crew("shay", "noa")
    nid = r.w.emit()
    r.phones.tick()
    assert r.w.take(nid, "shay")["outcome"] == "taken"
    r.w.ok("POST", f"/shift/alerts/{nid}/pass", "shay", json={"to_user_id": r.w.ids["noa"]})
    r.w.run("DELETE FROM notification_deliveries")
    r.phones.tick()
    assert r.got(nid, "noa") == 1
