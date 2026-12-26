"""SHIFT-ALERT-2820: the findings of the security review of the shift area, one test or more for each (docs/changes/SHIFT-AREA-2820.md, sections 7, 8 and 11).

The push service is a fake and nothing leaves the machine."""
from __future__ import annotations

import datetime as dt

import pytest
from fake_ha_whatsapp import FakeHaWhatsapp, PairedAccount
from notify_world import fake_push  # noqa: F401 - the fixture
from test_shift_alerts_2820 import Alerts, w  # noqa: F401 - the fixture

from smplwise.db import now_iso
from smplwise.services import messaging_accounts as ma
from smplwise.services import messaging_runtime as mr
from smplwise.services import mobile_push, notify_channels, push
from smplwise.services import notify_whatsapp as wa
from smplwise.services.shifts import alerts

LATE = dt.datetime(2026, 12, 29, 22, 5, tzinfo=dt.timezone.utc)  # 00:05: the quiet hours of the default settings
EIGHT = [{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}, {"key": "evening", "name": "", "start": "15:00", "end": "23:00", "need": 1}]


def rings(w: Alerts, nid: str, user: str) -> int:  # noqa: F811
    return len(w.rows("SELECT 1 FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = 'webpush' AND status != 'skipped'", nid, w.ids[user]))


def door(w: Alerts, severity: str | None = None) -> str:  # noqa: F811
    nid = w.emit(severity=severity) if severity else w.emit()
    w.flush()
    return nid


def give(w: Alerts, nid: str, to: str, by: str = "shay") -> dict:  # noqa: F811
    a = w.ok("POST", f"/shift/alerts/{nid}/pass", by, json={"to_user_id": w.ids[to]})
    w.flush()
    return a


def leave(w: Alerts, t: str, user: str, day: str = "2026-12-29", **kw) -> dict:  # noqa: F811
    path, body = f"/shift/teams/{t}/members/{w.ids[user]}/leave", {"revision": w.ok("GET", f"/shift/teams/{t}")["revision"], "from_day": day, "mode": "empty", **kw}
    slots = w.ok("POST", path, json={**body, "dry_run": True})["slots"]
    return w.ok("POST", path, json={**body, "replacements": [{**{k: s[k] for k in ("team_id", "day", "part", "version")}, "user_id": None} for s in slots]})


# ---------------------------------------------------------------- 1: passed to a person who does not hear it

def test_whoever_it_is_passed_to_is_woken_at_night_too(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.crew("shay")
    w.at = LATE
    nid = door(w)
    w.take(nid, "shay")
    a = give(w, nid, "tamar")
    assert rings(w, nid, "tamar") == 1 and a["open_by"] is not None
    assert w.take(nid, "tamar")["outcome"] == "already_mine"
    assert w.alert(nid, "tamar")["open_by"] is None
    w.tick(60)
    assert w.alert(nid)["state"] == "taken" and rings(w, nid, "shay") == 1


def test_a_person_whom_nothing_reaches_is_not_offered_and_not_accepted(w):  # noqa: F811
    w.subscribe("shay")
    w.crew("shay")
    nid = door(w)
    assert w.take(nid, "shay")["alert"]["pass_to"] == []
    w.refused("POST", f"/shift/alerts/{nid}/pass", "shay", 422, json={"to_user_id": w.ids["tamar"]})


@pytest.mark.parametrize("how", ["not_opened", "failed"])
def test_who_did_not_open_it_loses_it_and_the_steps_begin_again(w, how):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay")
    nid = door(w)
    w.take(nid, "shay")
    give(w, nid, "tamar")
    if how == "failed":
        w.run("UPDATE notification_deliveries SET status = 'gone' WHERE notification_id = ? AND user_id = ?", nid, w.ids["tamar"])
        w.tick(0.2)
    else:
        w.tick(4)
        assert w.alert(nid)["state"] == "taken"
        w.tick(1)
    assert w.alert(nid)["state"] == "waiting" and rings(w, nid, "shay") == 2
    w.tick(5)
    w.tick(5)
    assert "joni" in w.told(nid)  # and on to the managers, as from the beginning
    assert [r["details"]["reason"] for r in w.audit("shift.alert.release")] == ["not_opened"]


def test_opening_it_in_the_inbox_is_enough(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.crew("shay")
    nid = door(w)
    w.take(nid, "shay")
    give(w, nid, "tamar")
    w.run("UPDATE notification_recipients SET read_at = '2026-12-29T12:06:00Z' WHERE notification_id = ? AND user_id = ?", nid, w.ids["tamar"])
    w.tick(30)
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["tamar"] and w.alert(nid)["open_by"] is None


# ---------------------------------------------------------------- 2: the severity rose while somebody held it

def test_a_held_alert_that_rises_rings_at_the_holder_and_the_shift(w):  # noqa: F811
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "noa", "dana")
    w.crew("shay", "noa")
    nid = door(w, "alert")
    w.take(nid, "shay")
    assert door(w, "critical") == nid
    assert (rings(w, nid, "shay"), rings(w, nid, "noa")) == (2, 2) and "dana" not in w.told(nid)
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["shay"]


@pytest.mark.parametrize("how", ["runs", "off", "closed"])
def test_a_held_alert_that_becomes_critical_reaches_somebody_when_the_area_does_not_run(w, how):  # noqa: F811
    """ALERTS-REACH-2820: held as a warning, and then the area was switched off or its team was closed."""
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "dana")
    team = w.crew("shay")
    nid = door(w, "alert")
    w.take(nid, "shay")
    before = rings(w, nid, "shay")
    if how == "off":
        w.set(enabled=False)
    elif how == "closed":
        w.run("UPDATE shift_teams SET closed_at = ? WHERE id = ?", "2026-12-01T00:00:00Z", team)
    assert door(w, "critical") == nid
    [n] = w.rows("SELECT state, escalate_at FROM notifications WHERE id = ?", nid)
    assert rings(w, nid, "shay") == before + 1
    marks = [r["by_user_id"] for r in w.rows("SELECT by_user_id FROM notification_events WHERE notification_id = ? AND kind = 'reopened'", nid)]
    assert marks == ([] if how == "runs" else [w.ids["shay"]])
    if how == "runs":
        assert n["state"] == "acknowledged" and "dana" not in w.told(nid), "it stays with the person who took it"
    else:
        assert n["state"] == "open" and n["escalate_at"] and "dana" in w.told(nid), "as without a team"


@pytest.mark.parametrize("taken", [True, False])
def test_a_rise_whose_rule_fails_goes_to_everybody(w, monkeypatch, taken):  # noqa: F811
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = door(w, "alert")
    if taken:
        w.take(nid, "shay")
    before = rings(w, nid, "shay")

    def broken(*a):
        raise RuntimeError("x")

    monkeypatch.setattr(alerts, "_rose", broken)
    door(w, "critical")
    [n] = w.rows("SELECT state, escalate_at FROM notifications WHERE id = ?", nid)
    assert n["state"] == "open" and n["escalate_at"] and "dana" in w.told(nid)
    assert rings(w, nid, "shay") == before + 1, "who heard of the warning hears of the danger"
    marks = [r["by_user_id"] for r in w.rows("SELECT by_user_id FROM notification_events WHERE notification_id = ? AND kind = 'reopened'", nid)]
    assert marks == ([w.ids["shay"]] if taken else []), "the timeline says who had taken it"


def test_a_rise_goes_to_everybody_when_the_settings_of_the_area_cannot_be_read(w, monkeypatch):  # noqa: F811
    """ALERTS-REACH-2820: whatever fails while it is asked who has it, the alert becomes critical."""
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = door(w, "alert")
    w.take(nid, "shay")
    before = rings(w, nid, "shay")

    def broken(*a):
        raise ValueError("x")

    monkeypatch.setattr(alerts.shift_settings, "load", broken)
    assert door(w, "critical") == nid
    [n] = w.rows("SELECT severity, state, escalate_at FROM notifications WHERE id = ?", nid)
    assert (n["severity"], n["state"]) == ("critical", "open") and n["escalate_at"] and "dana" in w.told(nid)
    assert rings(w, nid, "shay") == before + 1


def test_what_is_let_go_does_not_say_that_the_backup_heard_of_the_danger(w):  # noqa: F811
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "tamar", "dana")
    w.crew("shay")
    nid = door(w, "alert")
    w.tick(5.1)
    w.take(nid, "shay")
    assert w.rows("SELECT backup_told_at FROM shift_alerts WHERE notification_id = ?", nid)[0]["backup_told_at"], "of the warning"
    w.set(enabled=False)
    assert door(w, "critical") == nid
    [a] = w.rows("SELECT taken_by, as_today, backup_told_at FROM shift_alerts WHERE notification_id = ?", nid)
    assert (a["taken_by"], a["as_today"], a["backup_told_at"]) == (None, 1, None)


@pytest.mark.parametrize("why", ["disabled", "done"])
def test_a_rise_that_nobody_holds_any_more_begins_again(w, why):  # noqa: F811
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay", "noa")
    w.crew("shay", "noa")
    nid = door(w, "alert")
    w.take(nid, "shay")
    if why == "disabled":
        w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["shay"])
    else:
        w.ok("POST", f"/shift/alerts/{nid}/done", "shay")
    if w.rows("SELECT 1 FROM notifications WHERE id = ? AND state = 'resolved'", nid):
        pytest.skip("a source that never ends opens a new alert instead")
    assert door(w, "critical") == nid
    assert w.alert(nid, "noa")["state"] == "waiting" and rings(w, nid, "noa") == 2
    marks = [r["by_user_id"] for r in w.rows("SELECT by_user_id FROM notification_events WHERE notification_id = ? AND kind = 'reopened'", nid)]
    assert marks == [w.ids["shay"]], "the timeline says who had taken the warning"


# ---------------------------------------------------------------- 3: who may stop the steps

def test_an_acknowledge_of_somebody_who_was_not_woken_stops_nothing(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay")
    nid = door(w)
    assert w.call("POST", f"/notifications/{nid}/ack", "dana").status_code == 200
    assert w.alert(nid)["state"] == "waiting"
    assert w.rows("SELECT read_at FROM notification_recipients WHERE notification_id = ? AND user_id = ?", nid, w.ids["dana"])[0]["read_at"]
    w.tick(5)
    w.tick(5)
    assert {"tamar", "joni"} <= w.told(nid)


def test_an_alert_manager_and_whoever_was_woken_may_stop_them(w):  # noqa: F811
    w.set(alerts={"ring_everyone": ["door.relock_unconfirmed"]})
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = door(w)
    assert w.call("POST", f"/notifications/{nid}/ack", "dana").status_code == 200  # the mark: they were woken
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["dana"]
    w.set(alerts={"ring_everyone": []})
    two = w.emit(subject="other")
    w.flush()
    assert w.call("POST", f"/notifications/{two}/ack").status_code == 200  # joni manages the alerts
    assert w.alert(two)["state"] == "taken"


# ---------------------------------------------------------------- 4: a holder who is not there any more

def test_a_disabled_holder_gives_it_back(w):  # noqa: F811
    w.subscribe("shay", "noa")
    w.crew("shay", "noa")
    nid = door(w)
    w.take(nid, "shay")
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["shay"])
    w.tick(0.2)
    assert w.alert(nid, "noa")["state"] == "waiting" and rings(w, nid, "noa") == 2


def test_the_next_shift_hears_of_what_was_left_and_takes_it_over(w):  # noqa: F811
    w.subscribe("shay", "noa", "tamar")
    w.team(order=("shay", "noa"), parts=EIGHT, backup="tamar")
    first, second = ("shay", "noa") if w.ok("GET", "/shift/now")["teams"][0]["slot"]["people"][0]["user_id"] == w.ids["shay"] else ("noa", "shay")
    nid = door(w)
    w.take(nid, first)
    w.tick(54)
    assert rings(w, nid, second) == 0
    w.tick(2)  # 15:01
    w.tick(1)
    assert rings(w, nid, second) == 1 and rings(w, nid, "tamar") == 0
    a = w.alert(nid, second)
    assert a["state"] == "taken" and a["taken_by"]["user_id"] == w.ids[first] and a["can_take"]
    assert w.take(nid, second)["outcome"] == "taken"
    assert w.alert(nid, second)["taken_by"]["user_id"] == w.ids[second] and w.take(nid, first)["outcome"] == "taken_by_other"
    assert w.audit("shift.alert.take_over")[0]["details"]["from_user_id"] == w.ids[first]


def test_an_empty_next_shift_leaves_it_to_the_backup(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.team(order=("shay",), parts=EIGHT[:1], backup="tamar")
    nid = door(w)
    w.take(nid, "shay")
    w.tick(57)
    w.tick(1)
    w.tick(1)
    assert rings(w, nid, "tamar") == 1


def test_a_holder_who_was_taken_out_of_the_running_shift_gives_it_back(w):  # noqa: F811
    w.subscribe("shay", "noa")
    t = w.crew("shay", "noa")
    nid = door(w)
    w.take(nid, "shay")
    leave(w, t, "shay")
    w.tick(0.2)
    assert w.alert(nid, "noa")["taken_by"]["user_id"] == w.ids["shay"]  # they work to the end of the shift
    w.join(t, "shay")
    leave(w, t, "shay", from_running=True)
    w.tick(0.2)
    assert w.alert(nid, "noa")["state"] == "waiting" and rings(w, nid, "noa") == 2 and rings(w, nid, "shay") == 1
    assert w.audit("shift.alert.release")[-1]["details"]["reason"] == "holder_left"


def test_a_backup_who_holds_it_is_not_a_shift_that_ended(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.crew("shay")
    nid = door(w)
    w.tick(5)
    w.take(nid, "tamar")
    w.tick(1)
    assert rings(w, nid, "shay") == 1 and not w.alert(nid)["can_take"]
    assert w.take(nid, "shay")["outcome"] == "taken_by_other"


# ---------------------------------------------------------------- a held alert on WhatsApp: the channel itself checks again before it sends

class Phones:
    """The real WhatsApp channel over a fake account: numbers, consent, the check before every attempt. No phone and no network."""

    def __init__(self, w: Alerts, monkeypatch) -> None:  # noqa: F811
        self.w, self.fake = w, FakeHaWhatsapp([PairedAccount("01JFAKEENTRYA", "15555550191")])
        monkeypatch.setattr(mr, "ws_connected", lambda: True)
        monkeypatch.setattr(wa, "TRANSPORT", self.fake)
        monkeypatch.setattr(wa, "RETRY_DELAYS_S", (3600.0, 3600.0, 3600.0))
        w.numbers()
        now = now_iso()
        with w.db.connection() as conn:
            for r in self.fake.mirror_rows():
                conn.execute("INSERT INTO ha_entities(entity_id, unique_id, platform, config_entry_id, domain, device_class, state, available, disabled, name, first_seen_at, updated_at) "
                             "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?)",
                             (r.entity_id, r.unique_id, r.platform, r.config_entry_id, r.domain, r.device_class, r.state, int(r.available), int(r.disabled), now, now))
            key = "entry:01JFAKEENTRYA"
            mr.store_doc(conn, ma.MappingDoc(1, (ma.Account(key, "discovered", label="office"),), {wa.USE_KEY: key}))
        w.ok("PUT", "/notify/whatsapp", json={"enabled": True})

    def connect(self, *users: str) -> None:
        now = now_iso()
        for u in users:
            uid = self.w.ids[u]
            with self.w.db.connection() as conn:
                n = conn.execute("SELECT COUNT(*) FROM ticket_contacts").fetchone()[0]
                conn.execute("INSERT INTO ticket_contacts(id, kind, user_id, display_name, phone_e164, preferred_channel, lang, created_by, created_at, updated_at) "
                             "VALUES (?, 'person', ?, ?, ?, 'whatsapp', 'he', 'test', ?, ?)", (f"c-{u}", uid, u, f"+97250555020{n}", now, now))
            token = self.w.ok("GET", "/me/notify-whatsapp", u)["confirm"]
            self.w.ok("PUT", "/me/notify-whatsapp", u, json={"opted_in": True, "confirm": token})

    def tick(self, minutes: float = 0.2) -> None:
        self.w.run("UPDATE messaging_send_ledger SET at = '2000-01-01T00:00:00.000Z'")  # the account's own pace is not the subject
        self.w.tick(minutes)
        assert wa.worker_for(self.w.db).drain(20)

    def got(self, nid: str, user: str) -> list[str]:
        return [r["status"] for r in self.w.rows("SELECT status FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND channel = 'whatsapp' ORDER BY rowid", nid, self.w.ids[user])]


@pytest.fixture()
def phones(w, monkeypatch):  # noqa: F811
    wa.reset_state()
    yield Phones(w, monkeypatch)
    wa.reset_state()


def two_shifts(w: Alerts, **kw) -> tuple[str, str]:  # noqa: F811
    """(who works now, who works from 15:00)."""
    w.team(order=("shay", "noa"), parts=EIGHT, **kw)
    first = w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"])[0]
    return first, "noa" if first == "shay" else "shay"


def test_whoever_it_is_passed_to_gets_it_on_whatsapp(w, phones):  # noqa: F811
    w.subscribe("shay")
    phones.connect("tamar")
    w.crew("shay")
    nid = door(w)
    w.take(nid, "shay")
    w.ok("POST", f"/shift/alerts/{nid}/pass", "shay", json={"to_user_id": w.ids["tamar"]})
    phones.tick()
    assert phones.got(nid, "tamar") == ["sent"] and len(phones.fake.calls) == 1
    assert "עדיין לא אושר" not in phones.fake.sent_texts()[0]  # somebody has it
    phones.tick()
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["tamar"]


def test_the_next_shift_hears_of_it_on_whatsapp(w, phones):  # noqa: F811
    phones.connect("shay", "noa")
    w.subscribe("tamar", "joni")
    first, second = two_shifts(w, backup="tamar")
    nid = w.emit()
    phones.tick()
    w.take(nid, first)
    phones.tick(56)
    phones.tick()
    phones.tick()
    assert phones.got(nid, second) == ["sent"] and rings(w, nid, "tamar") == rings(w, nid, "joni") == 0


def test_a_message_to_the_next_shift_that_did_not_leave_goes_on_to_the_backup_and_the_managers(w, phones):  # noqa: F811
    phones.connect("shay", "noa")
    w.subscribe("tamar", "joni", "dana")
    first, second = two_shifts(w, backup="tamar")
    nid = w.emit()
    phones.tick()
    w.take(nid, first)
    phones.fake.default = "refused"
    phones.tick(56)
    assert phones.got(nid, second) == ["failed"] and rings(w, nid, "tamar") == 0
    phones.tick()
    assert rings(w, nid, "tamar") == 1 and rings(w, nid, "joni") == 0
    phones.tick()
    assert (rings(w, nid, "tamar"), rings(w, nid, "joni")) == (1, 0)
    assert w.alert(nid, "tamar")["can_take"]
    w.run("UPDATE notification_deliveries SET status = 'gone' WHERE notification_id = ? AND user_id = ?", nid, w.ids["tamar"])
    for _ in range(3):
        phones.tick()
    assert rings(w, nid, "joni") == 1 and rings(w, nid, "dana") == 0
    assert w.take(nid, "joni")["outcome"] == "taken" and w.alert(nid)["taken_by"]["user_id"] == w.ids["joni"]


@pytest.mark.parametrize("how", ["comes_back", "restart"])
def test_a_push_to_the_next_shift_that_failed_once(w, fake_push, how):  # noqa: F811
    """It is tried again although somebody holds the alert; when a restart forgot the retry, the backup is told after the time to take it."""
    w.subscribe("shay", "noa", "tamar")
    first, second = two_shifts(w, backup="tamar")
    nid = door(w)
    w.take(nid, first)
    fake_push.script[w.browsers[second].endpoint] = [503, 201]
    w.at += dt.timedelta(minutes=56)
    notify_channels.escalate(w.db)
    n = push.PushNotifier()
    n.db = w.db
    while notify_channels.process_outbox(n):
        pass
    status = lambda: w.rows("SELECT status FROM notification_deliveries WHERE notification_id = ? AND user_id = ?", nid, w.ids[second])[-1]["status"]  # noqa: E731
    assert status() == "retry"
    if how == "comes_back":
        assert n.run_due() == 1 and status() == "sent"
    w.tick(1)
    assert rings(w, nid, "tamar") == 0
    w.tick(5)
    w.tick(1)
    assert rings(w, nid, "tamar") == int(how == "restart")


def test_a_retry_that_may_not_go_out_any_more_is_written_down(w, fake_push):  # noqa: F811
    w.subscribe("shay")
    w.crew("shay")
    fake_push.script[w.browsers["shay"].endpoint] = [503]
    nid = w.emit()
    n = push.PushNotifier()
    n.db = w.db
    while notify_channels.process_outbox(n):
        pass
    w.run("UPDATE notifications SET state = 'resolved' WHERE id = ?", nid)
    n.run_due()
    rows = w.rows("SELECT status, reason FROM notification_deliveries WHERE notification_id = ? AND channel = 'webpush' AND mode = 'escalate'", nid)
    assert [(r["status"], r["reason"]) for r in rows] == [("skipped", "no_reach")]


def test_nobody_after_the_shift_at_all_reaches_the_managers(w):  # noqa: F811
    w.subscribe("shay", "joni")
    w.team(order=("shay",), parts=EIGHT[:1], backup=None)
    nid = door(w)
    w.take(nid, "shay")
    w.tick(56)
    w.tick(1)
    w.tick(1)
    assert rings(w, nid, "joni") == 1 and rings(w, nid, "shay") == 1


@pytest.mark.parametrize("in_care", [True, False])
def test_a_retry_of_a_held_alert_is_checked_for_everything_but_being_open(w, monkeypatch, in_care):  # noqa: F811
    w.subscribe("shay")
    w.crew("shay")
    nid = door(w)
    w.take(nid, "shay")
    with w.db.connection() as conn:
        sub = conn.execute("SELECT id FROM push_subscriptions WHERE user_id = ?", (w.ids["shay"],)).fetchone()[0]

        def browser() -> bool:
            return push.still_allowed(conn, push.Job(sub, w.ids["shay"], "", "", "", b"", notification_id=nid, mode="escalate", in_care=in_care)) is not None

        assert browser() is in_care
    monkeypatch.setattr(mobile_push, "get_device", lambda conn, i: {"id": i, "revoked_at": None, "push_relay_token": "t"})
    monkeypatch.setattr(mobile_push, "route_of", lambda d: "relay")
    app = mobile_push._Job("d", w.ids["shay"], "t", "m", "security", "high", "srv", nid, None, "escalate", in_care=in_care)
    assert app.recheck(w.db) is in_care
    w.run("UPDATE notifications SET state = 'resolved' WHERE id = ?", nid)
    with w.db.connection() as conn:
        assert not browser()
    assert not app.recheck(w.db)


# ---------------------------------------------------------------- 5: a step that fails again and again

def test_a_step_that_keeps_failing_gives_the_alert_back_to_the_ordinary_way(w, monkeypatch):  # noqa: F811
    w.subscribe("shay", "dana", "joni")
    w.crew("shay")
    nid = door(w)
    monkeypatch.setattr(alerts, "_advance", lambda *a, **k: 1 / 0)
    for _ in range(4):
        w.tick(0.2)
    assert {"dana", "joni"} <= w.told(nid) and rings(w, nid, "shay") == 1
    assert w.rows("SELECT escalation_step FROM notifications WHERE id = ?", nid)[0]["escalation_step"] == 1


def test_a_broken_rule_never_stops_a_sending(w, monkeypatch):  # noqa: F811
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = w.emit()
    monkeypatch.setattr(alerts, "_route", lambda *a, **k: 1 / 0)
    w.flush()
    assert {"shay", "dana"} <= w.told(nid)


# ---------------------------------------------------------------- 6: overlapping hours

def test_everybody_who_works_now_is_on_the_shift(w):  # noqa: F811
    parts = [{**EIGHT[0]}, {**EIGHT[1], "start": "13:00", "end": "21:00"}]
    w.subscribe("shay", "noa")
    w.team(order=("shay", "noa"), parts=parts, backup="tamar")
    nid = door(w)
    assert w.told(nid) == {"shay", "noa"}
    now = w.ok("GET", "/shift/now", "shay")
    assert now["mine"]["role"] == "shift" and len(now["teams"][0]["also"]) == 1
    for u in ("shay", "noa"):
        w.ok("POST", "/shift/events", u, status=201, json={"title": "סיור"})


def test_an_empty_part_beside_a_full_one_does_not_wake_the_backup(w):  # noqa: F811
    w.subscribe("shay", "tamar")
    w.team(order=("shay",), parts=[{**EIGHT[0]}, {**EIGHT[1], "start": "13:00", "end": "21:00"}], backup="tamar")
    day = w.ok("GET", "/shift/now")["teams"][0]
    full = [s for s in (day["slot"], *day["also"]) if s["people"]]
    assert len(full) == 1 and w.told(door(w)) == {"shay"}


# ---------------------------------------------------------------- 7: a longer wait

def test_a_team_manager_does_not_make_the_alert_wait_longer_than_now(w):  # noqa: F811
    w.run("DELETE FROM bindings WHERE subject_id = ?", w.ids["lior"])
    t = w.crew("shay", manager="lior")
    rev = w.ok("GET", f"/shift/teams/{t}")["revision"]
    w.refused("PUT", f"/shift/teams/{t}", "lior", 403, json={"revision": rev, "take_minutes": 60})
    a = w.ok("PUT", f"/shift/teams/{t}", "lior", json={"revision": rev, "take_minutes": 3, "backup_user_id": w.ids["dana"]})
    for longer in (4, 5, None):  # what was made shorter is made longer by the administrator only, also by emptying it
        w.refused("PUT", f"/shift/teams/{t}", "lior", 403, json={"revision": a["revision"], "take_minutes": longer})
    w.ok("PUT", f"/shift/teams/{t}", json={"revision": a["revision"], "take_minutes": 60})
    assert [(r["details"]["before"], r["details"]["after"]) for r in w.audit("shift.team.update")] == [
        ({"backup_user_id": w.ids["tamar"], "take_minutes": None}, {"backup_user_id": w.ids["dana"], "take_minutes": 3}), ({"take_minutes": 3}, {"take_minutes": 60})]


# ---------------------------------------------------------------- 8 and 9: what was sent decides

def test_a_mark_that_came_later_does_not_count_as_a_ring(w):  # noqa: F811
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = door(w)
    w.set(alerts={"ring_everyone": ["door.relock_unconfirmed"]})
    w.run("UPDATE notification_deliveries SET status = 'failed' WHERE notification_id = ?", nid)
    w.tick(0.2)
    w.tick(0.2)
    assert rings(w, nid, "dana") == 1


def test_after_a_long_stop_the_shift_is_told_at_the_next_step(w):  # noqa: F811
    w.subscribe("shay", "tamar", "joni")
    w.crew("shay")
    nid = w.emit()
    w.run("UPDATE notify_outbox SET created_at = '2026-12-29T10:00:00Z' WHERE notification_id = ?", nid)
    w.flush()
    assert w.told(nid) == set() and w.alert(nid)["people"][0]["status"] == "not_reached"
    w.tick(5)
    assert "shay" in w.told(nid)


# ---------------------------------------------------------------- 10: a phone number

def test_adding_a_stranger_opens_no_number_and_they_are_told(w):  # noqa: F811
    w.numbers()
    t = w.crew("shay", manager="lior")
    w.join(t, "omer")
    assert [r["subject_id"] for r in w.rows("SELECT subject_id FROM notifications WHERE source = 'shift.team_joined'")] == [w.ids["omer"]]
    w.run("DELETE FROM bindings WHERE subject_id = ?", w.ids["lior"])
    w.refused("POST", f"/shift/people/{w.ids['omer']}/call", "lior", 403)
    w.refused("POST", f"/shift/people/{w.ids['shay']}/call", "lior", 409, "no_address")  # in the plan: allowed, and has no number
    w.refused("POST", f"/shift/people/{w.ids['omer']}/call", None, 409, "no_address")  # administers the teams


# ---------------------------------------------------------------- the second review: a refused save, and leaving in the middle of a shift

def test_a_refused_save_does_not_change_the_revision(w):  # noqa: F811
    t = w.crew("shay", "noa", manager="lior")
    rev = w.ok("GET", f"/shift/teams/{t}")["revision"]
    path, body = f"/shift/teams/{t}/members/{w.ids['shay']}/leave", {"revision": rev, "from_day": "2026-12-30", "mode": "empty"}
    w.refused("POST", path, "lior", 422, json=body)
    pattern = w.pattern(("noa",), EIGHT, from_day="2026-12-29")
    w.refused("PUT", f"/shift/teams/{t}/pattern", "lior", 422, json={"revision": rev, "pattern": pattern})  # a slot of today has begun
    assert w.ok("GET", f"/shift/teams/{t}")["revision"] == rev
    leave(w, t, "shay", "2026-12-30")  # the same screen saves


def test_ending_the_shift_with_an_event_somebody_changed_closes_none(w):  # noqa: F811
    t = w.crew("shay", manager="lior")
    a, b = (w.ok("POST", "/shift/events", "shay", status=201, json={"title": x, "team_id": t}) for x in ("א", "ב"))
    body = {"start": "8h", "notes": "", "items": [], "closed": [], "previous_id": None}
    w.refused("POST", "/shift/end", "shay", 409, "shift_event_changed", json={**body, "closed_events": [{"id": a["id"], "revision": a["revision"]}, {"id": b["id"], "revision": 9}]})
    assert [w.ok("GET", f"/shift/events/{e['id']}", "shay")["state"] for e in (a, b)] == ["open", "open"] and w.audit("shift.event.close") == []


def test_who_leaves_today_stays_to_the_end_of_the_shift_unless_taken_off(w):  # noqa: F811
    t = w.crew("shay", "noa")
    path = f"/shift/teams/{t}/members/{w.ids['shay']}/leave"
    body = {"revision": w.ok("GET", f"/shift/teams/{t}")["revision"], "from_day": "2026-12-29", "mode": "empty", "dry_run": True}
    now = w.ok("GET", "/shift/now")["teams"][0]["slot"]
    want = [{"slot": {k: now[k] for k in ("team_id", "day", "part")}, "to": now["to"], "alone": False}]
    assert w.ok("POST", path, json=body)["running"] == want
    assert w.ok("POST", path, json={**body, "from_day": "2026-12-30"})["running"] == []
    w.refused("POST", path, None, 422, json={**body, "from_day": "2026-12-30", "from_running": True})
    assert leave(w, t, "shay")["running"] == want
    on = lambda: set(w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"]))  # noqa: E731
    assert on() == {"shay", "noa"}
    w.join(t, "shay")
    assert leave(w, t, "shay", from_running=True)["running"] == [] and on() == {"noa"}
    path = f"/shift/teams/{t}/members/{w.ids['noa']}/leave"
    assert w.ok("POST", path, json={**body, "revision": w.ok("GET", f"/shift/teams/{t}")["revision"]})["running"][0]["alone"]


# ---------------------------------------------------------------- 11 and 12: what is written down

def test_a_closed_event_changes_only_when_it_is_open_again(w):  # noqa: F811
    t = w.crew("shay", "noa", manager="lior")
    e = w.ok("POST", "/shift/events", "noa", status=201, json={"title": "דלת", "team_id": t, "handler_user_id": w.ids["noa"]})
    e = w.ok("PUT", f"/shift/events/{e['id']}", "noa", json={"revision": e["revision"], "state": "done"})
    path = f"/shift/events/{e['id']}"
    assert not w.ok("GET", path, "shay")["can_edit"] and e["updated_by"] is None
    w.refused("PUT", path, "shay", 409, "shift_event_closed", json={"revision": e["revision"], "title": "אחר"})
    e = w.ok("PUT", path, "shay", json={"revision": e["revision"], "state": "open"})
    e = w.ok("PUT", path, "shay", json={"revision": e["revision"], "handler_user_id": w.ids["shay"]})
    assert e["updated_by"]["user_id"] == w.ids["shay"] and e["created_by"]["user_id"] == w.ids["noa"]
    d = w.audit("shift.event.update")[-1]["details"]
    assert (d["handler_before"], d["handler_after"]) == (w.ids["noa"], w.ids["shay"])
    e = w.ok("PUT", path, "shay", json={"revision": e["revision"], "state": "done"})
    assert w.ok("PUT", path, "lior", json={"revision": e["revision"], "title": "תיקון"})["updated_by"]["user_id"] == w.ids["lior"]


def test_the_log_says_what_changed_in_the_settings(w):  # noqa: F811
    w.set(alerts={"ring_everyone": ["sensor.smoke", "sensor.gas"]})
    w.set(alerts={"ring_everyone": ["sensor.gas"]}, rest={"hours": 7})
    a, b = [r["details"] for r in w.audit("shift.settings.update")]
    assert a["ring_added"] == ["sensor.gas", "sensor.smoke"] and a["ring_removed"] == []
    assert b["ring_removed"] == ["sensor.smoke"] and b["before"] == {"rest.hours": 11} and b["after"] == {"rest.hours": 7}


def test_a_swap_that_a_manager_asks_for_a_worker_is_told_and_written(w):  # noqa: F811
    t = w.team(manager="lior")
    s = w.slot(t["id"], "2026-12-31", "evening")["slot"]
    giver = w.who(s)[0]
    taker = next(u for u in ("shay", "noa", "yael") if u != giver)
    x = w.ok("POST", "/shift/swaps", "lior", status=201, json={"team_id": t["id"], "day": "2026-12-31", "part": "evening", "from_user_id": w.ids[giver], "to_user_id": w.ids[taker]})
    assert x["asked_by"]["user_id"] == w.ids["lior"]
    assert [r["subject_id"] for r in w.rows("SELECT subject_id FROM notifications WHERE source = 'shift.swap_for_you'")] == [w.ids[giver]]
    d = w.audit("shift.swap.request")[0]["details"]
    assert (d["from_user_id"], d["to_user_id"]) == (w.ids[giver], w.ids[taker])
