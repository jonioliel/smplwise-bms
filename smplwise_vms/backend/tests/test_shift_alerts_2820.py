"""SHIFT-ALERT-2820 (docs/changes/SHIFT-AREA-2820.md, section 8): an alert to the whole shift, one person takes it, the backup and the managers when nobody did.

The push service is a fake and nothing leaves the machine. WhatsApp stays off, except where the test says how it is replaced."""
from __future__ import annotations

import datetime as dt
import json
import threading
from pathlib import Path

import pytest
from conftest import as_user, bind
from notify_world import fake_push  # noqa: F401 - the fixture
from shift_world_2820 import API, NOW, World
from test_push import Browser

from smplwise.services import generator_alerts, notify, notify_channels, notify_policy, notify_visibility
from smplwise.services.shifts import alerts as shift_alerts

DOOR = "door.relock_unconfirmed"  # critical, the kind `doors`
MIN = dt.timedelta(minutes=1)


class Alerts(World):
    """14:05 on a Tuesday: the morning shift runs until 15:00. joni is the system administrator (and an alert manager)."""

    def __init__(self, settings, monkeypatch):
        super().__init__(settings, monkeypatch)
        monkeypatch.setattr(notify, "now_utc", lambda: self.at)
        self.browsers: dict[str, Browser] = {}
        for u in ("shay", "noa", "yael", "omer", "tamar", "lior", "dana"):
            bind(self.c, settings, u, "operator", "installation", "*")
        with self.db.connection() as conn:  # the door alerts go to the managers only by default; here the administrator chose everybody who may see them
            notify_policy.ensure_defaults(conn)
            conn.execute("UPDATE notify_policies SET recipients_json = '{\"rule\": \"scope\"}' WHERE source LIKE 'door.%'")

    def subscribe(self, *users: str) -> None:
        for u in users:
            b = self.browsers[u] = Browser(u)
            assert self.call("POST", "/push/subscriptions", u, json=b.body()).status_code == 201

    def crew(self, *people: str, need: int = 1, **kw) -> str:
        """A team whose running shift holds exactly these people."""
        part = {"key": "day", "name": "", "start": "07:00", "end": "07:00", "need": max(need, len(people))}
        kw.setdefault("backup", "tamar")
        return self.team(order=people or (None,), parts=[part], **kw)["id"]

    def join(self, team: str, *people: str) -> None:
        """Members who have no place in the order."""
        rev = self.ok("GET", f"/shift/teams/{team}")["revision"]
        self.ok("POST", f"/shift/teams/{team}/members", json={"revision": rev, "user_ids": [self.ids[u] for u in people], "in_order": False})

    def emit(self, source: str = DOOR, kind: str = "door", subject: str = "gate", **kw) -> str:
        with self.db.connection() as conn:
            r = notify.emit_full(conn, notify.Signal(source, kind, subject, params={"name": "שער"}, **kw))
        assert r.id, r.action
        return r.id

    def flush(self) -> None:
        while notify_channels.process_outbox_now(self.db):
            pass

    def tick(self, minutes: float = 0) -> None:
        self.at += minutes * MIN
        notify_channels.escalate(self.db)
        self.flush()

    def told(self, nid: str) -> set[str]:
        """Who was woken: a push was queued or sent."""
        back = {v: k for k, v in self.ids.items()}
        return {back[r["user_id"]] for r in self.rows("SELECT DISTINCT user_id FROM notification_deliveries WHERE notification_id = ? AND status != 'skipped'", nid)}

    def inbox(self, nid: str) -> set[str]:
        back = {v: k for k, v in self.ids.items()}
        return {back[r["user_id"]] for r in self.rows("SELECT user_id FROM notification_recipients WHERE notification_id = ?", nid)}

    def alert(self, nid: str, user: str = "shay") -> dict:
        return self.ok("GET", f"/shift/alerts/{nid}", user)

    def take(self, nid: str, user: str) -> dict:
        return self.ok("POST", f"/shift/alerts/{nid}/take", user)

    def set(self, **body) -> None:
        rev = self.ok("GET", "/shift/settings")["revision"]
        self.ok("PUT", "/shift/settings", json={"revision": rev, **body})


@pytest.fixture()
def w(settings, monkeypatch, fake_push):  # noqa: F811
    return Alerts(settings, monkeypatch)


# ---------------------------------------------------------------- the upgrade alone changes nothing

def test_without_a_team_the_alert_goes_to_whom_it_goes_today(w):
    w.subscribe("shay", "dana", "joni")
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"shay", "dana", "joni"}
    assert w.rows("SELECT * FROM shift_alerts") == []
    w.refused("GET", f"/shift/alerts/{nid}", "shay", 404)


@pytest.mark.parametrize("how", ["other_kind", "future", "off", "closed", "day_off"])
def test_a_team_that_does_not_run_now_changes_nothing(w, how):
    w.subscribe("shay", "dana")
    if how == "other_kind":
        w.crew("shay", kinds=("leaks",))
    elif how == "future":
        w.crew("shay", from_day="2026-12-31")
    else:
        t = w.crew("shay", days=[0, 1, 3, 4, 5, 6]) if how == "day_off" else w.crew("shay")
        if how == "off":
            w.set(enabled=False)
        if how == "closed":
            rev = w.ok("GET", f"/shift/teams/{t}")["revision"]
            w.ok("DELETE", f"/shift/teams/{t}?revision={rev}")
    nid = w.emit()
    w.flush()
    if how == "day_off":  # the team takes the kind and nobody works: straight to the backup, who has no phone here, and so to everybody as today
        assert w.told(nid) >= {"shay", "dana"}
    else:
        assert w.told(nid) == {"shay", "dana"} and w.rows("SELECT * FROM shift_alerts") == []


def test_only_critical_alerts_go_through_the_shift_until_the_setting_adds_the_others(w):
    w.subscribe("shay", "dana")
    w.crew("shay")
    one = w.emit("opening.left_open", "door", "g1")
    w.flush()
    assert w.told(one) == {"shay", "dana"} and w.rows("SELECT * FROM shift_alerts") == []
    w.set(alerts={"severities": "alert"})
    two = w.emit("opening.left_open", "door", "g2")
    w.flush()
    assert w.told(two) == {"shay"}


# ---------------------------------------------------------------- who is told, and when

def test_the_whole_shift_is_told_at_once_and_the_others_find_it_in_the_inbox(w):
    w.subscribe("shay", "noa", "dana", "tamar", "joni")
    w.crew("shay", "noa")
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"shay", "noa"}
    assert {"dana", "tamar", "joni"} <= w.inbox(nid)
    a = w.alert(nid)
    assert a["state"] == "waiting" and {p["user_id"] for p in a["people"]} == {w.ids["shay"], w.ids["noa"]}
    assert all(p["step"] == "shift" and p["status"] == "sent" for p in a["people"])
    assert a["next_step"]["step"] == "backup" and a["next_step"]["at"] == "2026-12-29T12:10:00Z" and a["can_take"]


def test_quiet_hours_do_not_hold_an_alert_to_people_who_work(w):
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay")
    w.crew("shay")
    w.at = NOW + dt.timedelta(hours=10)  # 00:05
    nid = w.emit("opening.left_open", "door", "g1")
    w.flush()
    assert w.told(nid) == {"shay"}


def test_a_marked_alert_goes_on_waking_everybody_and_nobody_twice(w):
    """Owner, 2026-12-24: per alert, off by default."""
    w.set(alerts={"ring_everyone": [DOOR]})
    w.subscribe("shay", "dana")
    w.crew("shay")
    marked = w.emit()
    plain = w.emit("door.emergency.started", "door", "gate")
    w.flush()
    assert w.told(marked) == {"shay", "dana"} and w.told(plain) == {"shay"}
    sent = w.rows("SELECT user_id FROM notification_deliveries WHERE notification_id = ? AND status != 'skipped'", marked)
    assert sorted(r["user_id"] for r in sent) == sorted([w.ids["shay"], w.ids["dana"]])  # one message for a person, not one as a worker and one as today
    a = w.alert(marked)
    assert [p["user_id"] for p in a["people"]] == [w.ids["shay"]] and a["next_step"]["step"] == "backup"


def test_one_rule_is_marked_and_the_other_rules_are_not(w):
    w.set(alerts={"severities": "alert"})
    for rid in ("r1", "r2"):
        w.run("INSERT INTO rules(id, name, trigger_json, scope_json, window_json, actions_json, created_at, updated_at) VALUES (?,?,'{}','{}','{}','[]','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')", rid, f"כלל {rid}")
    choices = {c["key"]: c for c in w.ok("GET", "/shift/settings")["alert_choices"]}
    assert choices["rule:r1"]["rule"] and choices["rule:r1"]["name"] == "כלל r1" and DOOR in choices and "rule.alert" not in choices and not any(c["on"] for c in choices.values())
    w.set(alerts={"ring_everyone": ["rule:r1"]})
    assert [c["key"] for c in w.ok("GET", "/shift/settings")["alert_choices"] if c["on"]] == ["rule:r1"]
    w.subscribe("shay", "dana")
    w.crew("shay", kinds=("cameras",))
    cam = w.ok("POST", "/cameras", status=201, json={"channel": 1, "alias": "לובי"})["id"]
    one, two = (w.emit("rule.alert", "camera", cam, severity="alert", dedupe_key=r, origin={"camera_id": cam, "events_scope": True, "rule_id": r}) for r in ("r1", "r2"))
    w.flush()
    assert w.told(one) == {"shay", "dana"} and w.told(two) == {"shay"}


def test_a_mark_changes_nothing_when_no_team_takes_the_alert(w):
    w.set(alerts={"ring_everyone": [DOOR]})
    w.subscribe("shay", "dana")
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"shay", "dana"}


def test_five_minutes_to_the_backup_and_ten_to_the_managers_from_the_beginning(w):
    w.subscribe("shay", "tamar", "joni", "dana")
    w.crew("shay")
    nid = w.emit()
    w.flush()
    w.tick(4.9)
    assert w.told(nid) == {"shay"}
    w.tick(0.2)
    assert w.told(nid) == {"shay", "tamar"}
    a = w.alert(nid)
    assert a["backup_told_at"] and a["next_step"]["step"] == "managers" and a["next_step"]["at"] == "2026-12-29T12:15:00Z"
    w.tick(4.8)
    assert w.told(nid) == {"shay", "tamar"}
    w.tick(0.2)
    assert w.told(nid) == {"shay", "tamar", "joni"}  # dana manages no alerts
    assert w.alert(nid)["next_step"] is None
    assert [r["details"]["step"] for r in w.audit("shift.alert.step")] == ["shift", "backup", "managers"]


def test_the_people_of_the_next_shift_are_added_at_the_next_step(w):
    w.subscribe("shay", "noa", "yael", "tamar")
    order = ("shay", "noa", "yael")
    w.team(order=order, backup="tamar")
    w.at = dt.datetime(2026, 12, 29, 12, 57, tzinfo=dt.timezone.utc)  # 14:57
    nid = w.emit()
    w.flush()
    first = w.told(nid)
    assert len(first) == 1
    w.tick(5)  # 15:02: another shift
    assert first < w.told(nid) and "tamar" in w.told(nid) and len(w.told(nid)) == 3


def test_a_team_has_its_own_time(w):
    w.subscribe("shay", "tamar")
    t = w.crew("shay")
    w.run("UPDATE shift_teams SET take_minutes = 2 WHERE id = ?", t)
    nid = w.emit()
    w.flush()
    w.tick(2)
    assert w.told(nid) == {"shay", "tamar"}


# ---------------------------------------------------------------- never without a recipient

def test_an_empty_shift_goes_to_the_backup_at_once(w):
    w.subscribe("tamar", "dana")
    w.join(w.crew(), "omer")
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"tamar"}


@pytest.mark.parametrize("why", ["disabled", "no_channel", "no_right"])
def test_a_shift_that_cannot_be_reached_goes_to_the_backup_at_once(w, why):
    w.subscribe("shay", "tamar", "dana") if why != "no_channel" else w.subscribe("tamar", "dana")
    w.join(w.crew("shay"), "omer")  # another member who is not on now: a team without one active member takes no alert at all
    if why == "disabled":
        w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["shay"])
    if why == "no_right":
        w.run("DELETE FROM bindings WHERE subject_id = ?", w.ids["shay"])
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"tamar"}


def test_shift_and_backup_unreachable_everybody_is_told_as_today(w):
    w.subscribe("dana", "joni")
    w.crew("shay")
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"dana", "joni"}
    assert len(w.rows("SELECT * FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND status = 'sent'", nid, w.ids["dana"])) == 1


CRITICAL = [s for s in notify_policy.SOURCES if s.severity == "critical" and shift_alerts.kind_of(s.key)]  # the server's own list: a new one is tested by itself


NO_DEVICE_HERE = ("entity", "alarm_panel", "elevator", "temperature", "water", "incident")  # who may see such a device is tested with its own module


def _as_stored(w, src, *who: str, device: str = "g1") -> tuple[str, str]:
    """The source and the subject as the product stores them, and the people it goes to. Only a generator adds its device to the name (generator_alerts.source_of)."""
    users = [w.ids[u] for u in who]
    if src.who != "generator":
        if who:
            w.run("UPDATE notify_policies SET recipients_json = ?, channels_json = ? WHERE source = ?", json.dumps({"rule": "users", "user_ids": users}), json.dumps({"inbox": True, "webpush": True}), src.key)
        return src.key, "x1"
    key = src.key.split(".", 1)[1]
    w.run("INSERT INTO generator_devices(id, name, source_kind, source_device_ref, detected_at) VALUES (?,'גנרטור','generic',?,'2026-01-01T00:00:00Z')", device, f"ref-{device}")
    w.run("INSERT INTO generator_alert_policies(device_id, alert_key, severity, recipients_json, channels_json) VALUES (?,?,'critical',?,'[\"push\"]')", device, key,
          json.dumps({"roles": [], "users": users or [w.ids["joni"]]}))
    with w.db.connection() as conn:
        generator_alerts._sync_source(conn, device, key)
    return generator_alerts.source_of(device, key), device


@pytest.mark.parametrize("backup", [True, False], ids=["backup", "no_backup"])
@pytest.mark.parametrize("src", CRITICAL, ids=lambda s: s.key)
def test_a_critical_alert_with_nobody_on_shift_wakes_somebody_at_once(w, monkeypatch, src, backup):
    sees = notify_visibility.Reach.can_see
    monkeypatch.setattr(notify_visibility.Reach, "can_see", lambda self, n: n["subject_kind"] in NO_DEVICE_HERE or sees(self, n))
    w.run("UPDATE notify_policies SET enabled = 1 WHERE source = ?", src.key)  # the fire service of an elevator is off until somebody turns it on
    w.run("UPDATE notify_policies SET recipients_json = ? WHERE source = ?", json.dumps({"rule": src.who}), src.key)
    source, subject = _as_stored(w, src)
    w.subscribe("joni", *(["tamar"] if backup else []))
    w.join(w.crew(kinds=tuple(shift_alerts.KIND_SOURCES)), "omer")  # a member, and nobody is on now
    nid = w.emit(source, src.subject, subject)
    w.flush()
    assert w.rows("SELECT 1 FROM shift_alerts WHERE notification_id = ?", nid), "the team did not take it"
    assert w.told(nid), "nobody was woken"


@pytest.mark.parametrize("marked", [False, True], ids=["plain", "marked"])
@pytest.mark.parametrize("src", CRITICAL, ids=lambda s: s.key)
def test_a_mark_wakes_a_person_who_is_not_on_shift_for_every_critical_alert(w, monkeypatch, src, marked):
    monkeypatch.setattr(notify_visibility.Reach, "can_see", lambda self, n: True)  # the rights are tested elsewhere: here it is whom the mark wakes
    w.run("UPDATE notify_policies SET enabled = 1 WHERE source = ?", src.key)
    source, subject = _as_stored(w, src, "joni")
    w.set(alerts={"ring_everyone": [src.key] if marked else []})  # the name that the screens send
    w.subscribe("shay", "joni")
    w.crew("shay", kinds=tuple(shift_alerts.KIND_SOURCES))
    nid = w.emit(source, src.subject, subject)
    w.flush()
    assert w.told(nid) == ({"shay", "joni"} if marked else {"shay"})


def test_impact_names_the_people_of_every_generator_once(w):
    fast, stop = notify_policy.BY_KEY["generator.overspeed"], notify_policy.BY_KEY["generator.emergency_stop"]
    w.subscribe("shay", "dana", "noa", "joni")
    ask = {"team_id": None, "place": {"type": "installation", "id": "*"}, "kinds": ["generator"], "people": [w.ids["shay"], w.ids["viki"]]}  # viki may not see a generator

    def says(what: str) -> list[str]:
        return sorted(p["user_id"] for p in w.ok("POST", "/shift/alerts/impact", json=ask)[what])

    assert (says("stop"), says("start"), says("unseen")) == ([], [w.ids["shay"]], [w.ids["viki"]])  # a team that is made before the generator is there
    _as_stored(w, fast, "dana", "joni", "shay")
    _as_stored(w, stop, "noa", "joni", device="g2")
    assert says("stop") == sorted([w.ids["dana"], w.ids["noa"], w.ids["joni"]])  # joni is told by both, and is named once
    assert says("start") == [] and says("unseen") == [w.ids["viki"]]  # shay is woken by one of them already
    stored = {r["source"] for r in w.rows("SELECT source FROM notify_policies WHERE source LIKE 'generator.%@%'")}
    assert stored == {"generator.overspeed@g1", "generator.emergency_stop@g2"}  # the question wrote nothing
    w.set(alerts={"ring_everyone": [fast.key]})
    assert says("stop") == sorted([w.ids["noa"], w.ids["joni"]])  # what is marked goes on waking dana
    w.set(alerts={"ring_everyone": [fast.key, stop.key]})
    assert says("stop") == []


def test_the_alerts_of_a_generator_are_offered_only_where_there_is_one(w):
    kinds = lambda: {c["kind"] for c in w.ok("GET", "/shift/settings")["alert_choices"]}  # noqa: E731
    assert "generator" not in kinds() and "doors" in kinds()
    _as_stored(w, notify_policy.BY_KEY["generator.overspeed"])
    assert "generator" in kinds()
    w.run("UPDATE generator_devices SET status = 'removed'")
    assert "generator" not in kinds()


def test_the_screens_are_tested_with_every_alert_of_a_shift():
    """The page of the notifications gives each of them a row with its mark (frontend/tests/evidence-shift-screens-2820.spec.ts reads this file)."""
    file = Path(__file__).resolve().parents[3] / "frontend" / "tests" / "fixtures" / "shift-alerts.json"
    want = [{"key": s.key, "label": str.__str__(s.label), "category": s.category, "severity": s.severity, "kind": shift_alerts.kind_of(s.key)}
            for s in notify_policy.SOURCES if shift_alerts.kind_of(s.key) and s.key != "rule.alert"]  # the rules are marked one by one
    assert json.loads(file.read_text(encoding="utf-8")) == want, "write the list of the server into the file"


def test_nobody_at_all_can_be_reached_the_alert_is_still_in_every_inbox(w):
    w.crew("shay")
    nid = w.emit()
    w.flush()
    w.tick(20)
    assert {"shay", "dana", "joni"} <= w.inbox(nid)
    assert w.alert(nid)["people"][0]["status"] == "not_reached"


def test_a_sending_that_failed_for_the_whole_shift_moves_on_at_once(w):
    w.subscribe("shay", "noa", "tamar", "dana")
    w.crew("shay", "noa")
    nid = w.emit()
    w.flush()
    w.run("UPDATE notification_deliveries SET status = 'failed' WHERE notification_id = ? AND user_id = ?", nid, w.ids["shay"])
    w.tick(0.2)
    assert w.told(nid) == {"shay", "noa"}  # one of them was reached
    w.run("UPDATE notification_deliveries SET status = 'gone' WHERE notification_id = ? AND user_id = ?", nid, w.ids["noa"])
    w.tick(0.2)
    assert w.told(nid) == {"shay", "noa", "tamar"}


def test_everything_failed_everybody_is_told_as_today(w):
    w.subscribe("shay", "tamar", "dana")
    w.crew("shay")
    nid = w.emit()
    w.flush()
    for _ in range(3):
        w.run("UPDATE notification_deliveries SET status = 'failed' WHERE notification_id = ? AND user_id != ?", nid, w.ids["dana"])
        w.tick(0.2)
    assert "dana" in w.told(nid)
    assert w.rows("SELECT 1 FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND status = 'sent'", nid, w.ids["dana"])


def test_a_shift_waiting_for_its_sending_is_not_a_failure(w):
    w.subscribe("shay", "tamar")
    w.crew("shay")
    nid = w.emit()
    notify_channels.escalate(w.db)  # before the outbox ran
    w.flush()
    assert w.told(nid) == {"shay"}


def test_an_error_in_the_shift_rule_leaves_the_alert_as_today(w, monkeypatch):
    from smplwise.services.shifts import alerts

    w.subscribe("shay", "dana")
    w.crew("shay")
    monkeypatch.setattr(alerts, "_open", lambda *a, **k: 1 / 0)
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"shay", "dana"} and w.rows("SELECT * FROM shift_alerts") == []


def test_the_area_switched_off_in_the_middle_of_an_alert_wakes_the_others(w):
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = w.emit()
    w.flush()
    w.set(enabled=False)
    w.tick(0.2)
    assert w.told(nid) == {"shay", "dana"}


# ---------------------------------------------------------------- one person takes it

def test_the_first_takes_it_and_the_others_see_who(w):
    w.subscribe("shay", "noa", "tamar", "joni")
    w.crew("shay", "noa")
    nid = w.emit()
    w.flush()
    mine = w.take(nid, "shay")
    assert mine["outcome"] == "taken" and mine["alert"]["state"] == "taken" and mine["alert"]["can_done"] and mine["alert"]["can_pass"]
    late = w.take(nid, "noa")
    assert late["outcome"] == "taken_by_other" and late["alert"]["taken_by"]["user_id"] == w.ids["shay"] and not late["alert"]["can_done"]
    assert w.take(nid, "shay")["outcome"] == "already_mine"
    assert len(w.audit("shift.alert.take")) == 1
    w.tick(30)
    assert w.told(nid) == {"shay", "noa"}  # no backup and no managers any more
    n = w.rows("SELECT * FROM notifications WHERE id = ?", nid)[0]
    assert n["state"] == "acknowledged" and n["acked_by"] == w.ids["shay"] and n["escalate_at"] is None


def test_two_people_take_it_in_the_same_moment_and_exactly_one_gets_it(w):
    people = ("shay", "noa", "yael", "omer")
    w.subscribe(*people)
    w.crew(*people)
    nid = w.emit()
    w.flush()
    gate, got = threading.Barrier(len(people)), {}

    def press(u: str) -> None:
        gate.wait()
        got[u] = w.c.post(f"{API}/shift/alerts/{nid}/take", headers=as_user(u)).json()

    threads = [threading.Thread(target=press, args=(u,)) for u in people]
    [t.start() for t in threads]
    [t.join() for t in threads]
    outcomes = sorted(a["outcome"] for a in got.values())
    assert outcomes == ["taken", "taken_by_other", "taken_by_other", "taken_by_other"]
    winner = next(u for u, a in got.items() if a["outcome"] == "taken")
    assert {a["alert"]["taken_by"]["user_id"] for a in got.values()} == {w.ids[winner]}
    assert len(w.audit("shift.alert.take")) == 1


def test_the_acknowledge_button_of_the_phone_takes_it_with_the_same_rule(w):
    w.subscribe("shay", "noa")
    w.crew("shay", "noa")
    nid = w.emit()
    w.flush()
    assert w.call("POST", f"/notifications/{nid}/ack", "noa").status_code == 200
    a = w.alert(nid)
    assert a["state"] == "taken" and a["taken_by"]["user_id"] == w.ids["noa"]
    assert w.call("POST", f"/notifications/{nid}/ack", "shay").status_code == 200
    assert w.alert(nid)["taken_by"]["user_id"] == w.ids["noa"]


def test_a_worker_who_was_told_needs_no_right_to_acknowledge(w):
    reads = w.ok("POST", "/access/roles", status=201, json={"name": "רואה אירועים", "permissions": ["map.read", "events.read", "shift.view"], "sensitive": []})["id"]
    bind(w.c, w.settings, "viki", reads, "installation", "*")
    w.subscribe("viki")
    w.set(alerts={"severities": "alert"})
    w.crew("viki", kinds=("cameras",))
    cam = w.ok("POST", "/cameras", status=201, json={"channel": 1, "alias": "לובי"})["id"]
    nid = w.emit("rule.alert", "camera", cam, origin={"camera_id": cam, "events_scope": True})
    w.flush()
    assert w.told(nid) == {"viki"}
    assert w.take(nid, "viki")["outcome"] == "taken"


def test_who_was_not_told_does_not_take_and_does_not_see(w):
    w.subscribe("shay", "dana")
    w.crew("shay")
    nid = w.emit()
    w.flush()
    w.refused("POST", f"/shift/alerts/{nid}/take", "viki", 404)
    assert w.ok("GET", "/shift/alerts", "viki")["items"] == []


def test_taking_after_it_ended_is_closed(w):
    w.subscribe("shay")
    w.crew("shay")
    nid = w.emit()
    w.flush()
    with w.db.connection() as conn:
        notify.emit(conn, notify.Signal(DOOR, "door", "gate", resolve=True))
    got = w.take(nid, "shay")
    assert got["outcome"] == "closed" and got["alert"]["state"] == "ended" and not got["alert"]["can_take"]


# ---------------------------------------------------------------- pass and done

def test_pass_and_done(w):
    w.subscribe("shay", "noa", "tamar")
    w.crew("shay", "noa")
    nid = w.emit()
    w.flush()
    w.refused("POST", f"/shift/alerts/{nid}/done", "shay", 409, "shift_alert_changed")
    a = w.take(nid, "shay")["alert"]
    assert {p["user_id"] for p in a["pass_to"]} == {w.ids["noa"], w.ids["tamar"]}
    w.refused("POST", f"/shift/alerts/{nid}/pass", "shay", 422, json={"to_user_id": w.ids["dana"]})
    a = w.ok("POST", f"/shift/alerts/{nid}/pass", "shay", json={"to_user_id": w.ids["tamar"]})
    assert a["taken_by"]["user_id"] == w.ids["tamar"] and not a["can_done"]
    told = w.rows("SELECT * FROM notifications WHERE source = 'shift.alert_passed'")
    assert [t["subject_id"] for t in told] == [w.ids["tamar"]]
    w.refused("POST", f"/shift/alerts/{nid}/done", "shay", 409, "shift_alert_changed")
    a = w.ok("POST", f"/shift/alerts/{nid}/done", "tamar")
    assert a["state"] == "done" and a["done_by"]["user_id"] == w.ids["tamar"]
    w.refused("POST", f"/shift/alerts/{nid}/pass", "tamar", 409, "shift_alert_changed", json={"to_user_id": w.ids["shay"]})
    assert w.take(nid, "noa")["outcome"] == "closed"
    assert [len(w.audit(f"shift.alert.{x}")) for x in ("take", "pass", "done")] == [1, 1, 1]
    assert w.ok("GET", "/shift/alerts?state=open", "shay")["items"] == [] and len(w.ok("GET", "/shift/alerts?state=all", "shay")["items"]) == 1


def test_the_team_manager_closes_what_a_worker_left(w):
    w.subscribe("shay")
    w.crew("shay", manager="lior")
    nid = w.emit()
    w.flush()
    w.take(nid, "shay")
    assert w.ok("POST", f"/shift/alerts/{nid}/done", "lior")["done_by"]["user_id"] == w.ids["lior"]


def test_a_new_alert_of_a_source_that_never_ends_is_not_swallowed_by_the_one_in_care(w):
    w.set(alerts={"severities": "alert"})
    w.subscribe("shay")
    w.crew("shay", kinds=("doors",))
    first = w.emit("door.window_not_started", "door", "gate")
    w.flush()
    w.take(first, "shay")
    second = w.emit("door.window_not_started", "door", "gate")
    w.flush()
    assert second != first and w.told(second) == {"shay"}
    assert w.alert(first)["state"] == "taken" and w.alert(second)["state"] == "waiting"


# ---------------------------------------------------------------- one building

def test_a_team_of_one_building_gets_its_own_alerts_only(w):
    t = w.tree()
    other = w.ok("POST", f"/sites/{t['site']}/buildings", status=201, json={"name": "בניין ב"})["id"]
    f2 = w.ok("POST", f"/buildings/{other}/floors", status=201, json={"name": "קומה 1", "level": 1})["id"]
    w.subscribe("shay", "noa")
    w.crew("shay", name="בניין א", place={"type": "building", "id": t["building"]}, kinds=("break_in",))
    w.crew("noa", name="כולם", kinds=("break_in",))
    mine = w.emit("incident.opened", "incident", "i1", origin={"floor_id": t["floor2"]})
    theirs = w.emit("incident.opened", "incident", "i2", origin={"floor_id": f2})
    nowhere = w.emit("incident.opened", "incident", "i3")
    w.flush()
    assert (w.told(mine), w.told(theirs), w.told(nowhere)) == ({"shay"}, {"noa"}, {"noa"})


def test_two_teams_of_the_same_place_are_told_together_and_one_person_takes_it(w):
    w.subscribe("shay", "noa")
    w.crew("shay", name="א")
    w.crew("noa", name="ב")
    nid = w.emit()
    w.flush()
    assert w.told(nid) == {"shay", "noa"}
    assert w.take(nid, "noa")["outcome"] == "taken" and w.take(nid, "shay")["outcome"] == "taken_by_other"


# ---------------------------------------------------------------- the screen's words before a team is saved

def test_impact_names_who_stops_who_starts_and_who_will_never_see(w):
    w.subscribe("dana", "joni", "lior")
    body = {"team_id": None, "place": {"type": "installation", "id": "*"}, "kinds": ["doors"], "people": [w.ids["shay"], w.ids["viki"], w.ids["dana"]]}
    a = w.ok("POST", "/shift/alerts/impact", json=body)
    names = lambda key: {p["user_id"] for p in a[key]}  # noqa: E731
    assert {w.ids["joni"], w.ids["lior"]} <= names("stop") and w.ids["dana"] not in names("stop") and w.ids["shay"] not in names("stop")
    assert w.ids["shay"] in names("start") and w.ids["dana"] not in names("start")
    assert names("unseen") == {w.ids["viki"]}
    assert a["marked"] == []
    doors = [c["key"] for c in w.ok("GET", "/shift/settings")["alert_choices"] if c["kind"] == "doors" and c["severity"] == "critical"]
    w.set(alerts={"ring_everyone": doors[:1]})
    a = w.ok("POST", "/shift/alerts/impact", json=body)
    assert [m["key"] for m in a["marked"]] == doors[:1] and w.ids["joni"] in names("stop")  # the other door alerts still stop
    w.set(alerts={"ring_everyone": doors})
    a = w.ok("POST", "/shift/alerts/impact", json={**body, "kinds": ["doors", "leaks"]})
    assert all(p["kinds"] == ["leaks"] for p in a["stop"]) and {m["key"] for m in a["marked"]} == set(doors)
    assert w.ok("POST", "/shift/alerts/impact", json=body)["stop"] == []
    w.refused("POST", "/shift/alerts/impact", "shay", 403, json=body)


def test_the_shell_counts_the_open_alerts(w):
    w.subscribe("shay")
    w.crew("shay")
    assert w.ok("GET", "/shift/access", "shay")["open_alerts"] == 0
    nid = w.emit()
    assert w.ok("GET", "/shift/access", "shay")["open_alerts"] == 1
    w.take(nid, "shay")
    w.ok("POST", f"/shift/alerts/{nid}/done", "shay")
    assert w.ok("GET", "/shift/access", "shay")["open_alerts"] == 0


# ---------------------------------------------------------------- WhatsApp

def test_a_confirmed_whatsapp_gets_it_although_the_source_has_no_whatsapp_and_the_others_do_not(w, monkeypatch):
    """The channel is replaced by one that records whom it was asked to reach: no account, no message."""
    from smplwise.services.shifts import people

    asked: list[tuple[str, list[str]]] = []

    class Recorder(notify_channels.Channel):
        name = "whatsapp"

        def plan(self, d, conn):
            asked.append((d.mode, list(d.users)))
            return [notify_channels.Target("whatsapp", u, "***", "queued") for u in d.users]

        def send(self, notifier, d, targets):
            return None

    monkeypatch.setitem(notify_channels.CHANNELS, "whatsapp", Recorder())
    monkeypatch.setattr(people.Reachable, "of", lambda self, u: {"app": False, "whatsapp": "connected", "digits": None, "reach": "whatsapp"})
    w.crew("shay")
    w.emit()
    w.flush()
    assert asked == [("escalate", [w.ids["shay"]])]
