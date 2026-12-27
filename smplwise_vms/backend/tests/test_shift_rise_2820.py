"""SHIFT-RISE-2820: an alert that opened as a warning went to everybody, and then became critical and the shift's. Whoever has the warning does not have the
danger: when nobody of the shift can be reached it goes to them too. The push service and the WhatsApp account are fakes, and nothing leaves the machine."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from notify_world import fake_push  # noqa: F401 - the fixture of `w`
from test_shift_alerts_2820 import CRITICAL, DOOR, NO_DEVICE_HERE, Alerts, _as_stored, w  # noqa: F401
from test_shift_review_2820 import phones  # noqa: F401

from smplwise.services import notify, notify_policy, notify_visibility
from smplwise.services.shifts import alerts as shift_alerts

# besides those that are critical by themselves: their severity is decided where they are found
RISES = [*CRITICAL, *(notify_policy.BY_KEY[k] for k in ("recorder.certificate", "rule.alert"))]
BOTH = ("webpush", "whatsapp")
SAID = "status IN ('sent', 'queued', 'retry')"


class Rise:
    def __init__(self, w: Alerts, phones) -> None:  # noqa: F811
        self.w, self.phones, self.row, self.key = w, phones, 0, (DOOR, "door", "gate")

    def source(self, source: str = DOOR, kind: str = "door", subject: str = "gate") -> None:
        """What is emitted from here on; whoever it goes to without a team gets it by push and by WhatsApp."""
        self.key = (source, kind, subject)
        self.w.run("UPDATE notify_policies SET enabled = 1, channels_json = ? WHERE source = ?", json.dumps({"inbox": True, "webpush": True, "whatsapp": True}), source)

    def reach(self, *users: str) -> None:
        self.w.subscribe(*users)
        self.phones.connect(*users)

    def warning(self) -> str:
        nid = self.w.emit(*self.key, severity="alert")
        self.phones.tick()
        assert self.w.rows("SELECT 1 FROM shift_alerts") == [], "a shift takes critical alerts only"
        return nid

    def danger(self, nid: str) -> None:
        window = notify_policy.BY_KEY[self.key[0].split("@")[0]].window_s
        self.w.at += dt.timedelta(minutes=min(10, window / 60 - 1) if window else 10)  # a rule folds for five minutes; later it is a new alert
        self.row = self.w.rows("SELECT COALESCE(MAX(rowid), 0) AS n FROM notification_deliveries")[0]["n"]
        assert self.w.emit(*self.key, severity="critical") == nid
        self.phones.tick()
        assert self.w.rows("SELECT 1 FROM shift_alerts WHERE notification_id = ?", nid), "the team did not take it"

    def got(self, nid: str, user: str, *channels: str) -> list[int]:
        """How many messages about the danger, by channel."""
        return [len(self.w.rows(f"SELECT 1 FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = ? AND rowid > ? AND {SAID}",
                                nid, self.w.ids[user], c, self.row)) for c in channels or BOTH]

    def lose(self, nid: str, user: str) -> None:
        """No message to this person arrived."""
        self.w.run("UPDATE notification_deliveries SET status = 'gone' WHERE notification_id = ? AND user_id = ? AND rowid > ?", nid, self.w.ids[user], self.row)


@pytest.fixture()
def r(w, phones):  # noqa: F811
    it = Rise(w, phones)
    it.source()
    return it


def test_a_worker_who_got_the_warning_gets_the_danger_as_the_shift(r):
    r.reach("shay")
    r.w.crew("shay")
    nid = r.warning()
    r.danger(nid)
    assert r.got(nid, "shay") == [1, 1]
    r.phones.tick()
    assert r.got(nid, "shay") == [1, 1]


@pytest.mark.parametrize("backup", [True, False], ids=["backup", "no_backup"])
@pytest.mark.parametrize("src", RISES, ids=lambda s: s.key)
def test_a_warning_that_became_critical_with_nobody_on_shift_wakes_somebody_at_once(r, monkeypatch, src, backup):
    sees = notify_visibility.Reach.can_see
    monkeypatch.setattr(notify_visibility.Reach, "can_see", lambda self, n: n["subject_kind"] in NO_DEVICE_HERE or sees(self, n))
    r.w.run("UPDATE notify_policies SET recipients_json = ? WHERE source = ?", json.dumps({"rule": src.who}), src.key)
    source, subject = _as_stored(r.w, src)
    r.source(source, src.subject, subject)
    r.reach("joni", *(["tamar"] if backup else []))
    r.w.join(r.w.crew(kinds=tuple(shift_alerts.KIND_SOURCES)), "omer")  # a member, and nobody is on now
    nid = r.warning()
    r.danger(nid)
    for channel in BOTH:
        assert r.got(nid, "joni", channel) != [0] or r.got(nid, "tamar", channel) != [0], f"nobody was woken by {channel}"
    r.phones.tick(60)
    assert 0 not in r.got(nid, "joni"), "the manager was not told in the end"


@pytest.mark.parametrize("backup", [True, False], ids=["backup", "no_backup"])
@pytest.mark.parametrize("src", RISES, ids=lambda s: s.key)
def test_a_danger_that_reached_nobody_goes_to_whoever_got_the_warning(r, monkeypatch, src, backup):
    """The message to the shift did not arrive, and neither the backup nor the managers have a channel: everybody is told as without a team, once."""
    monkeypatch.setattr(notify_visibility.Reach, "can_see", lambda self, n: True)  # the rights are tested elsewhere
    source, subject = _as_stored(r.w, src, "dana")
    r.source(source, src.subject, subject)
    r.reach("dana")
    r.w.subscribe("shay")
    r.w.crew("shay", kinds=tuple(shift_alerts.KIND_SOURCES), backup="tamar" if backup else None)
    nid = r.warning()
    assert r.got(nid, "dana") == [1, 1]
    r.danger(nid)
    assert r.got(nid, "shay", "webpush") == [1] and r.got(nid, "dana") == [0, 0], "the shift is asked first"
    r.lose(nid, "shay")
    for _ in range(3):
        r.phones.tick()
    assert r.got(nid, "dana") == [1, 1]
    r.phones.tick(6)
    r.phones.tick(60)
    assert r.got(nid, "dana") == [1, 1], "once"


@pytest.mark.parametrize("on_shift", [True, False], ids=["lost", "nobody"])
@pytest.mark.parametrize("before", ["open", "acknowledged", "snoozed"])
def test_a_rule_that_fires_again_after_its_window_is_a_new_alert_and_it_reaches_whoever_got_the_first(r, monkeypatch, before, on_shift):
    """It does not rise: the warning is closed and a critical alert opens. What a person did with the warning is not carried over."""
    monkeypatch.setattr(notify_visibility.Reach, "can_see", lambda self, n: True)
    r.source("rule.alert", "camera", "x1")
    r.w.run("UPDATE notify_policies SET recipients_json = ? WHERE source = 'rule.alert'", json.dumps({"rule": "users", "user_ids": [r.w.ids["dana"]]}))
    r.reach("dana")
    r.w.subscribe("shay")
    r.w.join(r.w.crew(*(["shay"] if on_shift else []), kinds=("cameras",)), "omer")
    first = r.warning()
    assert r.got(first, "dana") == [1, 1]
    if before == "acknowledged":
        assert r.w.call("POST", f"/notifications/{first}/ack", "dana").status_code == 200
        assert r.w.rows("SELECT state FROM notifications WHERE id = ?", first)[0]["state"] == "resolved", "a rule never says that it ended: an acknowledge closes it"
    if before == "snoozed":
        assert r.w.call("POST", f"/notifications/{first}/snooze", "dana", json={"minutes": 60}).status_code == 200
    r.w.at += dt.timedelta(minutes=10)
    nid = r.w.emit(*r.key, severity="critical")
    assert nid != first
    assert [(x["id"], x["state"], x["resolution"]) for x in r.w.rows("SELECT id, state, resolution FROM notifications WHERE source = 'rule.alert' ORDER BY created_at, rowid")] \
        == [(first, "resolved", "acknowledged" if before == "acknowledged" else "superseded"), (nid, "open", None)]
    r.phones.tick()
    if on_shift:
        assert r.got(nid, "shay", "webpush") == [1] and r.got(nid, "dana") == [0, 0]
        r.lose(nid, "shay")
        for _ in range(3):
            r.phones.tick()
    assert r.got(nid, "dana") == [1, 1]


def test_people_who_were_called_for_the_warning_are_called_for_the_danger(r, monkeypatch):
    """An alert type may escalate as a warning too. Those messages do not count as steps of the danger."""
    r.reach("shay", "tamar", "joni")
    r.w.crew("shay")
    nid = r.warning()
    with monkeypatch.context() as m:
        m.setattr(notify, "escalation_targets", lambda conn, esc, n: [r.w.ids[u] for u in ("shay", "tamar", "joni")])
        r.w.run("UPDATE notifications SET escalate_at = '2026-01-01T00:00:00Z' WHERE id = ?", nid)
        r.phones.tick()
    assert [r.got(nid, u) for u in ("shay", "tamar", "joni")] == [[2, 2]] * 3, "the warning, and its step"
    r.danger(nid)
    assert [r.got(nid, u) for u in ("shay", "tamar", "joni")] == [[1, 1], [0, 0], [0, 0]]
    r.phones.tick(6)
    assert r.got(nid, "tamar") == [1, 1]
    r.phones.tick(30)
    assert r.got(nid, "joni") == [1, 1]


def test_whoever_has_only_the_warning_does_not_stop_the_steps_of_the_danger(r):
    """An acknowledge stops the steps when the danger woke this person. The warning from before did not: it only marks the alert as read."""
    r.reach("dana", "tamar")
    r.w.subscribe("shay")
    r.w.crew("shay")
    nid = r.warning()
    r.danger(nid)
    assert r.w.call("POST", f"/notifications/{nid}/ack", "dana").status_code == 200
    assert r.w.rows("SELECT state FROM notifications WHERE id = ?", nid)[0]["state"] == "open"
    r.phones.tick(6)
    assert r.got(nid, "tamar") == [1, 1], "the backup is called, as if nobody had answered"


def test_a_warning_that_still_waits_in_the_queue_is_one_message_about_the_danger(r):
    r.reach("dana")
    r.w.subscribe("shay")
    r.w.crew("shay", backup=None)
    nid = r.w.emit(*r.key, severity="alert")
    r.danger(nid)
    assert r.got(nid, "shay", "webpush") == [1] and r.got(nid, "dana") == [0, 0]
    r.lose(nid, "shay")
    for _ in range(3):
        r.phones.tick()
    assert r.got(nid, "dana") == [1, 1]


def test_a_step_that_fails_gives_the_danger_to_whoever_got_the_warning_and_not_twice_to_the_shift(r, monkeypatch):
    r.reach("shay", "dana")
    r.w.crew("shay")
    nid = r.warning()
    r.danger(nid)
    assert (r.got(nid, "shay"), r.got(nid, "dana")) == ([1, 1], [0, 0])
    monkeypatch.setattr(shift_alerts, "_advance", lambda *a, **k: 1 / 0)
    for _ in range(shift_alerts.FAILURES + 1):
        r.phones.tick()
    assert (r.got(nid, "shay"), r.got(nid, "dana")) == ([1, 1], [1, 1])


def test_the_same_dispatch_run_again_is_not_a_second_whatsapp(r):
    """The outbox is at least once: the server may stop between a sending and the removal of its row."""
    r.reach("shay", "dana")
    r.w.crew("shay", backup=None)
    nid = r.warning()
    seen: list[dict] = []
    real = notify._enqueue

    def spy(conn, kind, notification_id, payload):
        seen.append(payload)
        real(conn, kind, notification_id, payload)

    with pytest.MonkeyPatch.context() as m:
        m.setattr(notify, "_enqueue", spy)
        r.danger(nid)
        r.lose(nid, "shay")
        for _ in range(3):
            r.phones.tick()
    rest = [p for p in seen if p.get("shift") == "rest"]
    ring = [p for p in seen if p.get("shift") == "step"]
    assert len(rest) == 1 and rest[0]["after"] == ring[0]["after"] == r.row
    assert r.got(nid, "dana", "whatsapp") == [1]
    with r.w.db.connection() as conn:
        real(conn, "dispatch", nid, rest[0])
    r.phones.tick()
    assert r.got(nid, "dana", "whatsapp") == [1]


def test_an_alert_that_is_critical_from_the_start_is_sent_as_before(r):
    r.reach("dana")
    r.w.subscribe("shay")
    r.w.crew("shay", backup=None)
    nid = r.w.emit(*r.key, severity="critical")
    items = [json.loads(x["payload_json"]) for x in r.w.rows("SELECT payload_json FROM notify_outbox WHERE notification_id = ? AND kind = 'dispatch' ORDER BY id", nid)]
    assert [i["mode"] for i in items] == ["new", "escalate"] and not any("after" in i for i in items)
    r.phones.tick()
    r.lose(nid, "shay")
    for _ in range(3):
        r.phones.tick()
    assert r.got(nid, "dana") == [1, 1]
