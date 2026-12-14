"""ALARM-STATS-2670 (idea 4, stage 2 of the operator's alarm procedure): the statistics (which detector should somebody look at, how long
until somebody responded, until it was closed - by period and by place) and the queue of open incidents (by urgency, then waiting time,
with who handles each). Read from what stage 1 keeps; off until the alarm procedure is on. Fakes only: no device, no Home Assistant."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import bind
from fastapi.routing import APIRoute
from test_alarm_procedure_2660 import ProcWorld
from test_liveevent_100 import _st

from smplwise.db import bump_permission_revision, new_id, now_iso
from smplwise.routers import incident_stats as stats_router
from smplwise.services import incident_queue as queue
from smplwise.services import incident_stats as stats
from smplwise.services import incidents as svc

API = "/api/v1"
# 14:00 in Jerusalem on a Monday; the site's zone is Asia/Jerusalem (UTC+2 in winter)
NOW = dt.datetime(2027, 1, 18, 12, 0, tzinfo=dt.timezone.utc)


def _iso(t: dt.datetime) -> str:
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def ago(**kw) -> dt.datetime:
    return NOW - dt.timedelta(**kw)


class StatsWorld(ProcWorld):
    """The procedure world plus: max (site admin at the installation: may manage people) and bob (a site admin of floor 2 alone)."""

    def __init__(self, settings) -> None:
        super().__init__(settings)
        bind(self.c, settings, "max", "site_admin", "installation", "*")
        bind(self.c, settings, "bob", "site_admin", "floor", self.f2)

    def since(self, at: dt.datetime) -> None:
        """The module's switch history as if it was turned on at `at` (the audit rows of the settings PUT are the history)."""
        with self.app.state.db.connection() as conn:
            conn.execute("UPDATE audit_log SET at = ? WHERE action = 'incident.module.enable'", (_iso(at),))

    def switch(self, on: bool, at: dt.datetime) -> None:
        with self.app.state.db.connection() as conn:
            conn.execute("INSERT INTO audit_log(at, actor_username, action, resource_type, resource_id, decision, permission_revision) VALUES (?, 'joni', ?, 'installation', 'incidents', 'allowed', 0)",
                         (_iso(at), "incident.module.enable" if on else "incident.module.disable"))

    def put(self, opened: dt.datetime, *, cls: str | None = None, detector: tuple[str, str, str] | None = None, floor: str | None = "f2", itype: str = "intrusion",
            seen_s: int | None = None, close_s: int | None = None, by: str | None = None, source: str = "alarm", source_ref: str | None = None,
            anchor_id: str | None = None, assignee: str | None = None, closer: str | None = "dev-dana", seer: str | None = "dev-dana", facts: dict | None = None) -> str:
        """One stored incident: opened by the system (`by` = a person's user id), seen after `seen_s`, closed after `close_s` with `cls`."""
        iid = new_id()
        fid = {"f2": self.f2, "f3": self.f3, None: None}[floor]
        f = dict(facts or {})
        if detector:
            f["detector"] = {"kind": detector[0], "id": detector[1], "name": detector[2]}
        closed = opened + dt.timedelta(seconds=close_s) if close_s is not None else None
        with self.app.state.db.connection() as conn:
            conn.execute(
                "INSERT INTO incidents(id, status, source, source_ref, title, floor_id, anchor_id, opened_at, opened_by, opened_by_user_id, last_trigger_at, acked_at, acked_by,"
                " closed_at, closed_by, close_note, facts_json, incident_type, classification, assignee_user_id, assignee_name, assigned_at)"
                " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (iid, "closed" if closed else "open", source, source_ref or ("alarm_control_panel.home" if source == "alarm" else None), "פריצה", fid, anchor_id, _iso(opened),
                 "system" if by is None else by, by, _iso(opened), _iso(opened + dt.timedelta(seconds=seen_s)) if seen_s is not None else None, "דנה" if seen_s is not None else None,
                 _iso(closed) if closed else None, "דנה" if closed else None, "נסגר" if closed else None, json.dumps(f, ensure_ascii=False), itype, cls,
                 assignee, assignee, _iso(opened) if assignee else None))
            if seen_s is not None:
                conn.execute("INSERT INTO incident_steps(incident_id, at, kind, actor, actor_user_id, actor_kind) VALUES (?,?,'acked',?,?,'user')",
                             (iid, _iso(opened + dt.timedelta(seconds=seen_s)), seer, seer))
            if closed:
                conn.execute("INSERT INTO incident_steps(incident_id, at, kind, actor, actor_user_id, actor_kind) VALUES (?,?,'closed',?,?,'user')", (iid, _iso(closed), closer, closer))
        return iid

    def stats(self, user: str | None = None, **q) -> dict:
        r = self.c.get(f"{API}/incident-stats", params=q, headers=self.h(user) if user else None)
        assert r.status_code == 200, r.text
        return r.json()

    def listed(self, user: str | None = None, **q) -> dict:
        r = self.c.get(f"{API}/incidents", params=q, headers=self.h(user) if user else None)
        assert r.status_code == 200, r.text
        return r.json()


@pytest.fixture()
def w(settings, monkeypatch) -> StatsWorld:
    world = StatsWorld(settings)
    monkeypatch.setattr(stats_router, "now_ts", lambda: NOW.timestamp())
    return world


GATE = ("sensor", "binary_sensor.gate", "גלאי שער")
HALL = ("sensor", "binary_sensor.hall", "גלאי לובי")


# ---------------------------------------------------------------- off by default

def test_everything_is_off_until_the_procedure_is_on(w):
    assert w.c.get(f"{API}/incident-stats").json()["code"] == "feature_disabled"
    w.enable()  # the live incident module alone
    r = w.c.get(f"{API}/incident-stats")
    assert r.status_code == 404 and r.json()["code"] == "feature_disabled"
    w.open("general")
    w.open("fire", floor=w.f3)
    body = w.listed()
    assert "queue" not in body and all("queue" not in i for i in body["incidents"]), "the list is as before while the procedure is off"


# ---------------------------------------------------------------- which detector should somebody look at

def test_the_detector_with_the_false_alarms_is_named_first(w):
    w.on()
    w.since(ago(days=60))
    for i in range(4):
        w.put(ago(days=i + 1), cls="false_alarm", detector=GATE, seen_s=60, close_s=600)
    w.put(ago(days=6), cls="real", detector=GATE, seen_s=60, close_s=600)
    for i in range(6):
        w.put(ago(days=i + 1, hours=3), cls="real", detector=HALL, floor="f3", seen_s=30, close_s=300)
    w.put(ago(days=2, hours=5), cls="false_alarm", detector=HALL, floor="f3", seen_s=30, close_s=300)
    s = w.stats()
    first, second = s["detectors"]
    assert (first["name"], first["kind"], first["look"], first["reason"]) == ("גלאי שער", "sensor", True, "false_alarm")
    assert (first["counts"]["incidents"], first["counts"]["false_alarm"], first["counts"]["rated"], first["counts"]["false_share"]) == (5, 4, 5, 80)
    assert (second["name"], second["look"], second["counts"]["false_share"]) == ("גלאי לובי", False, 14)
    assert s["advice"] == {"state": "look", "detectors": [first["key"]]}
    assert s["rule"] == {"min": stats.LOOK_MIN, "share": stats.LOOK_SHARE}


def test_a_test_is_not_an_alarm_and_an_unclassified_one_is_not_guessed(w):
    w.on()
    w.since(ago(days=60))
    w.put(ago(days=1), cls="false_alarm", detector=GATE, close_s=60)
    for i in range(5):
        w.put(ago(days=2, hours=i), cls="test", detector=GATE, close_s=60)
    w.put(ago(days=3), cls=None, detector=GATE, close_s=60)  # closed before the classes existed
    w.put(ago(days=4), detector=GATE)  # still open
    d = w.stats()["detectors"][0]["counts"]
    assert (d["incidents"], d["test"], d["unclassified"], d["open"], d["rated"], d["false_share"]) == (8, 5, 1, 1, 1, 100)


def test_a_detector_that_keeps_breaking_is_also_worth_a_look(w):
    w.on()
    w.since(ago(days=60))
    for i in range(3):
        w.put(ago(days=i + 1), cls="technical_fault", detector=GATE, close_s=60)
    s = w.stats()
    assert s["detectors"][0]["look"] is True and s["detectors"][0]["reason"] == "technical_fault" and s["detectors"][0]["counts"]["false_share"] == 0


def test_too_little_to_say_is_said(w):
    w.on()
    w.since(ago(days=60))
    w.put(ago(days=1), cls="false_alarm", detector=GATE, close_s=60)
    assert w.stats()["advice"] == {"state": "not_enough", "detectors": []}, "one false alarm is not a finding"
    for i in range(6):
        w.put(ago(days=i + 1, hours=1), cls="real", detector=HALL, close_s=60)
    assert w.stats()["advice"] == {"state": "fine", "detectors": []}


# ---------------------------------------------------------------- the detector: recorded at opening, worked out for older incidents

def test_the_alarms_zone_is_recorded_even_when_it_is_not_on_a_plan(w, monkeypatch):
    from smplwise.services import alarm as alarm_svc

    w.on(**{"incident.auto_open.alarm": True})
    monkeypatch.setattr(alarm_svc, "discover", lambda conn: {"panels": [{"entity_id": "alarm_control_panel.home", "name": "אזעקה", "zones": [
        {"entity_id": "binary_sensor.closed", "name": "גלאי סגור", "open": False}, {"entity_id": "binary_sensor.gate", "name": "גלאי שער", "open": True}]}]})
    with w.app.state.db.connection() as conn:
        row = svc.on_ha_state(conn, _st("alarm_control_panel.home", "armed_away"), _st("alarm_control_panel.home", "triggered"))
        assert json.loads(row["facts_json"])["detector"] == {"kind": "sensor", "id": "binary_sensor.gate", "name": "גלאי שער"}
        assert svc.alarm_location(conn, "alarm_control_panel.home")[1] == "אזעקת פריצה · גלאי שער", "the title stays as it was"


def test_a_panel_without_an_open_zone_is_the_panel_not_a_guess(w):
    w.on(**{"incident.auto_open.alarm": True})
    with w.app.state.db.connection() as conn:
        row = svc.on_ha_state(conn, _st("alarm_control_panel.home", "armed_away"), _st("alarm_control_panel.home", "triggered"))
    assert json.loads(row["facts_json"])["detector"]["kind"] == "panel"


def test_an_event_names_its_camera_and_a_hand_opened_incident_has_no_detector(w, monkeypatch):
    w.on()
    ev = w.event("A")
    inc = w.c.post(f"{API}/incidents", json={"event_id": ev}).json()["incident"]
    w.c.post(f"{API}/incidents", json={"floor_id": w.f3, "x": 0.5, "y": 0.5})
    anchor = w.rows("SELECT id FROM map_anchors WHERE resource_id = ?", (w.cam["B"],))[0]["id"]
    w.c.put(f"{API}/incidents/settings", json={"settings": {"incident.merge_window_s": 0}})
    w.c.post(f"{API}/incidents", json={"anchor_id": anchor})  # "open here" at a camera's marker: a person, not the camera, raised it
    monkeypatch.setattr(stats_router, "now_ts", lambda: dt.datetime.now(dt.timezone.utc).timestamp())
    s = w.stats()
    assert [(d["kind"], d["name"], d["counts"]["incidents"]) for d in s["detectors"]] == [("camera", "חניון מזרח", 1)]
    assert s["totals"]["incidents"] == 3 and s["no_detector"] == 2
    facts = json.loads(w.rows("SELECT facts_json FROM incidents WHERE id = ?", (inc["id"],))[0]["facts_json"])
    assert facts["detector"] == {"kind": "camera", "id": w.cam["A"], "name": "חניון מזרח"}


def test_incidents_from_before_this_version_find_their_detector(w):
    """Stage 1 kept no detector: the map marker of the zone, the event's camera, the camera snapshot and the panel still say which it was."""
    w.on()
    w.since(ago(days=60))
    lock = w.rows("SELECT id FROM map_anchors WHERE resource_id = 'binary_sensor.machine_door'")[0]["id"]
    ev = w.event("B")
    w.put(ago(days=1), anchor_id=lock, cls="false_alarm", close_s=60)
    w.put(ago(days=2), source="event", source_ref=ev, by="dev-dana", cls="real", close_s=60)
    w.put(ago(days=3), source="event", source_ref="pruned-event", by="dev-dana", cls="real", close_s=60,
          facts={"cameras": [{"camera_id": w.cam["C"], "name": "כניסה רחוקה", "relation": "source"}, {"camera_id": w.cam["A"], "name": "x", "relation": "floor"}]})
    w.put(ago(days=4), cls="real", close_s=60)  # the alarm panel, its zone never recorded
    got = {(d["kind"], d["name"]) for d in w.stats()["detectors"]}
    assert got == {("sensor", "דלת חדר מכונות"), ("camera", "חדר מכונות"), ("camera", "כניסה רחוקה"), ("panel", "אזעקה")}


# ---------------------------------------------------------------- response time

def test_response_times_are_typical_times_of_what_was_measured(w):
    w.on()
    w.since(ago(days=60))
    for seen, closed in ((60, 600), (120, 1200), (3600, 7200)):
        w.put(ago(days=2, seconds=seen), detector=GATE, cls="real", seen_s=seen, close_s=closed)
    w.put(ago(days=1), detector=GATE, cls="real", by="dev-dana", close_s=300)  # opened by a person: they had seen it already
    w.put(ago(hours=5), detector=GATE)  # opened by the system, nobody responded
    t = w.stats()["totals"]
    assert (t["seen_s"], t["seen_n"], t["unseen"]) == (120, 3, 1), "the typical (median) time; the one nobody saw is said, not hidden"
    assert (t["close_s"], t["close_n"]) == (900, 4)


def test_the_first_sign_of_a_person_counts_as_seen(w):
    """Seen = the first recorded action of a person: the acknowledge (also of the notification), taking it, a step, a note or the closing."""
    w.on()
    w.since(ago(days=60))
    a = w.put(ago(days=1), detector=GATE, seen_s=900, close_s=1800, cls="real")
    b = w.put(ago(days=1, hours=1), detector=GATE, close_s=500, cls="real")  # never acknowledged: closing it is the first sign
    c = w.put(ago(days=1, hours=2), detector=GATE, seen_s=700, close_s=800, cls="real")
    with w.app.state.db.connection() as conn:
        conn.execute("INSERT INTO incident_log(incident_id, at, kind, actor, actor_user_id) VALUES (?,?,'assigned','דנה','dev-dana')", (a, _iso(ago(days=1) + dt.timedelta(seconds=100))))
        conn.execute("INSERT INTO incident_log(incident_id, at, kind) VALUES (?,?,'type_raised')", (c, _iso(ago(days=1, hours=2) + dt.timedelta(seconds=5))))  # the system's own row
        first = stats.responses(conn, [a, b, c])
    assert {k: int((first[k].at - o).total_seconds()) for k, o in ((a, ago(days=1)), (b, ago(days=1, hours=1)), (c, ago(days=1, hours=2)))} == {a: 100, b: 500, c: 700}


def test_the_notifications_acknowledge_counts_as_seen(w):
    w.on()
    w.since(ago(days=60))
    iid = w.put(ago(days=1), detector=GATE, seen_s=900, close_s=1800, cls="real")
    with w.app.state.db.connection() as conn:
        at = _iso(ago(days=1))
        conn.execute("INSERT INTO notifications(id, source, category, severity, subject_kind, title, dedupe_key, first_at, last_at, created_at) VALUES ('n1', 'alarm.triggered', 'security', 'critical', 'alarm', 't', 'k1', ?, ?, ?)",
                     (at, at, at))
        conn.execute("UPDATE incidents SET notification_id = 'n1' WHERE id = ?", (iid,))
        conn.execute("INSERT INTO notification_events(notification_id, at, kind, by_user_id) VALUES ('n1', ?, 'acknowledged', 'dev-eve')", (_iso(ago(days=1) + dt.timedelta(seconds=40)),))
        assert int((stats.responses(conn, [iid])[iid].at - ago(days=1)).total_seconds()) == 40


# ---------------------------------------------------------------- by period: what was measured, and what was not

def test_days_before_the_data_are_not_zero(w):
    w.on()
    w.since(ago(days=3))
    w.put(ago(days=1), detector=GATE, cls="false_alarm", close_s=60)
    s = w.stats(**{"from": "2027-01-12", "to": "2027-01-18"})
    assert s["data"]["incidents_from"] == _iso(ago(days=3)) and s["data"]["measured"] == "part"
    got = [(x["from"], x["measured"], x["counts"]["incidents"] if x["counts"] else None) for x in s["spans"]]
    assert got == [("2027-01-12", "none", None), ("2027-01-13", "none", None), ("2027-01-14", "none", None), ("2027-01-15", "part", 0), ("2027-01-16", "full", 0),
                   ("2027-01-17", "full", 1), ("2027-01-18", "full", 0)], "nothing measured is null, a quiet day is 0"


def test_a_period_with_no_data_at_all_has_no_totals(w):
    w.on()
    w.since(ago(days=3))
    s = w.stats(**{"from": "2026-12-01", "to": "2026-12-10"})
    assert s["data"]["measured"] == "none" and s["totals"] is None and s["detectors"] == [] and s["advice"]["state"] == "not_enough"


def test_the_days_the_module_was_off_are_not_zero(w):
    w.on()
    w.since(ago(days=30))
    w.switch(False, dt.datetime(2027, 1, 13, 22, 0, tzinfo=dt.timezone.utc))  # 00:00 local on the 14th
    w.switch(True, dt.datetime(2027, 1, 15, 10, 0, tzinfo=dt.timezone.utc))
    s = w.stats(**{"from": "2027-01-12", "to": "2027-01-18"})
    assert [(x["from"][-2:], x["measured"]) for x in s["spans"]] == [("12", "full"), ("13", "full"), ("14", "none"), ("15", "part"), ("16", "full"), ("17", "full"), ("18", "full")]
    assert s["data"]["off"] == [{"from": "2027-01-13T22:00:00Z", "to": "2027-01-15T10:00:00Z"}] and s["data"]["measured"] == "part"


def test_since_when_there_are_classes_and_what_is_not_opened_by_itself(w):
    w.on()
    w.since(ago(days=60))
    w.put(ago(days=20), detector=GATE, close_s=60)  # before anybody classified
    s = w.stats()
    assert s["data"]["classified_from"] is None and s["data"]["auto_open"] is False and s["data"]["retention_days"] == 365
    w.put(ago(days=10), detector=GATE, cls="real", close_s=60)
    w.put(ago(days=5), detector=GATE, cls="false_alarm", close_s=60)
    w.on(**{"incident.auto_open.alarm": True})
    s = w.stats()
    assert s["data"]["classified_from"] == _iso(ago(days=10) + dt.timedelta(seconds=60)) and s["data"]["auto_open"] is True


def test_the_retention_edge_is_where_the_data_starts(w):
    w.on(**{"incidents.retention_days": 30})
    w.since(ago(days=200))
    s = w.stats(**{"from": "2026-11-01", "to": "2027-01-18"})
    assert s["data"]["incidents_from"] == _iso(ago(days=30)) and s["data"]["measured"] == "part"


@pytest.mark.parametrize(("first", "last", "n", "head"), [
    ("2027-01-05", "2027-01-18", 14, ("2027-01-05", "2027-01-05")),  # up to two weeks: a day a row
    ("2026-12-20", "2027-01-18", 5, ("2026-12-20", "2026-12-21")),  # up to four months: weeks that end on the last day, the first one short
    ("2026-07-15", "2027-01-18", 7, ("2026-07-15", "2026-07-31")),  # longer: calendar months
])
def test_spans_fit_the_period(first, last, n, head):
    s = stats.span_days(dt.date.fromisoformat(first), dt.date.fromisoformat(last))
    assert len(s) == n and (s[0][0].isoformat(), s[0][1].isoformat()) == head and s[-1][1].isoformat() == last
    assert all(b[0] == a[1] + dt.timedelta(days=1) for a, b in zip(s, s[1:])), "no day twice, no day missing"


def test_the_default_period_is_thirty_local_days(w):
    w.on()
    w.since(ago(days=60))
    p = w.stats()["period"]
    assert (p["from"], p["to"], p["days"], p["zone"]) == ("2026-12-20", "2027-01-18", 30, "Asia/Jerusalem")


@pytest.mark.parametrize(("q", "field"), [({"from": "2027-01-10"}, "to"), ({"from": "2027-01-10", "to": "2027-01-09"}, "from"), ({"from": "2027-01-10", "to": "2027-01-19"}, "to"),
                                          ({"from": "2025-01-10", "to": "2027-01-10"}, "from"), ({"from": "2027-13-10", "to": "2027-01-10"}, "from"), ({"area": "room:x"}, "area")])
def test_a_wrong_question_is_refused_on_its_field(w, q, field):
    w.on()
    r = w.c.get(f"{API}/incident-stats", params=q)
    assert r.status_code == 422 and field in r.json()["details"]["fields"], r.text


# ---------------------------------------------------------------- by place, and only what the reader may read

def test_by_area_and_the_place_filter(w):
    w.on()
    w.since(ago(days=60))
    w.put(ago(days=1), detector=GATE, cls="false_alarm", close_s=60)
    w.put(ago(days=2), detector=HALL, floor="f3", cls="real", close_s=120)
    w.put(ago(days=3), detector=HALL, floor="f3", cls="real", close_s=240)
    w.put(ago(days=4), floor=None, cls="test", close_s=60)
    s = w.stats()
    assert {(a["floor_id"], a["counts"]["incidents"]) for a in s["areas"]} == {(w.f2, 1), (w.f3, 2), (None, 1)}
    assert all(a["name"] for a in s["areas"] if a["floor_id"])
    only = w.stats(area=f"floor:{w.f3}")
    assert only["totals"]["incidents"] == 2 and [d["name"] for d in only["detectors"]] == ["גלאי לובי"] and only["area"] == f"floor:{w.f3}"
    building = w.rows("SELECT building_id FROM floors WHERE id = ?", (w.f3,))[0]["building_id"]
    assert w.stats(area=f"building:{building}")["totals"]["incidents"] == 3
    ids = [o["id"] for o in s["options"]["areas"]]
    assert f"building:{building}" in ids and f"floor:{w.f2}" in ids


def test_a_reader_of_one_floor_sees_that_floor_alone(w):
    w.on()
    w.since(ago(days=60))
    w.put(ago(days=1), detector=GATE, cls="false_alarm", close_s=60)
    w.put(ago(days=2), detector=HALL, floor="f3", cls="real", close_s=120)
    w.put(ago(days=4), floor=None, cls="test", close_s=60)
    s = w.stats("dana")
    assert s["totals"]["incidents"] == 1 and [a["floor_id"] for a in s["areas"]] == [w.f2] and [d["name"] for d in s["detectors"]] == ["גלאי שער"]
    assert {o["id"] for o in s["options"]["areas"]} == {f"floor:{w.f2}", f"building:{w.rows('SELECT building_id FROM floors WHERE id = ?', (w.f2,))[0]['building_id']}"}
    # a place of somebody else and a place that does not exist get the same answer
    other, unknown = (w.c.get(f"{API}/incident-stats", params={"area": a}, headers=w.h("dana")) for a in (f"floor:{w.f3}", "floor:nothing"))
    assert other.status_code == unknown.status_code == 422 and other.json()["user_message"] == unknown.json()["user_message"]


def test_without_events_read_anywhere_it_is_the_audited_403(w):
    w.on()
    r = w.c.get(f"{API}/incident-stats", headers=w.h("nobody"))
    assert r.status_code == 403
    assert [a["decision"] for a in w.audit("events.read")][-1:] == ["denied"]


# ---------------------------------------------------------------- operators are named only to those who manage them

def _handled(w) -> None:
    w.put(ago(days=1), detector=GATE, cls="false_alarm", seen_s=60, close_s=600, seer="dev-dana", closer="dev-dana", assignee="dev-dana")
    w.put(ago(days=2), detector=GATE, cls="real", seen_s=180, close_s=1200, seer="dev-dana", closer="dev-fay", assignee="dev-fay")
    w.put(ago(days=3), detector=HALL, floor="f3", cls="real", seen_s=30, close_s=300, seer="dev-fay", closer="dev-fay", assignee="dev-fay")


def test_an_operator_never_gets_the_operators(w):
    w.on()
    w.since(ago(days=60))
    _handled(w)
    for user in ("dana", "rex"):
        s = w.stats(user)
        assert s["handlers"] is None, user
        text = json.dumps(s, ensure_ascii=False)
        assert "dev-" not in text and "dana" not in text.lower() and "fay" not in text.lower(), f"{user}: no person anywhere in the answer"
    assert w.audit("reports.incidents.read") == [], "an answer without people is not a record about people"


def test_who_manages_people_gets_them_and_it_is_recorded(w):
    w.on()
    w.since(ago(days=60))
    _handled(w)
    for user in (None, "max"):
        rows = {h["user_id"]: h for h in w.stats(user)["handlers"]}
        assert set(rows) == {"dev-dana", "dev-fay"}
        assert (rows["dev-dana"]["assigned"], rows["dev-dana"]["first"], rows["dev-dana"]["first_s"], rows["dev-dana"]["closed"], rows["dev-dana"]["close_s"]) == (1, 2, 120, 1, 600)
        assert (rows["dev-fay"]["assigned"], rows["dev-fay"]["first"], rows["dev-fay"]["first_s"], rows["dev-fay"]["closed"], rows["dev-fay"]["close_s"]) == (2, 1, 30, 2, 750)
    a = w.audit("reports.incidents.read")
    assert len(a) == 2 and a[0]["details"]["people"] == 2 and "dana" not in a[0]["details_json"].lower(), "ids and counts only, never a name"


def test_a_manager_of_one_floor_gets_the_people_of_that_floor(w):
    w.on()
    w.since(ago(days=60))
    _handled(w)
    rows = {h["user_id"]: h for h in w.stats("bob")["handlers"]}
    assert (rows["dev-fay"]["closed"], rows["dev-fay"]["first"]) == (1, 0), "what Fay did on floor 3 is not told to the manager of floor 2"


# ---------------------------------------------------------------- the queue

def test_the_queue_is_urgency_then_who_waits_longest(w):
    w.on()
    old_general = w.put(ago(hours=9), itype="general", floor="f3")
    late = w.put(ago(minutes=5), itype="intrusion")
    early = w.put(ago(minutes=50), itype="intrusion", floor="f3")
    taken = w.put(ago(hours=2), itype="intrusion", assignee="dev-joni")
    fire = w.put(ago(minutes=1), itype="fire", floor=None)
    closed = w.put(ago(hours=1), itype="panic", close_s=60, cls="test")
    body = w.listed()
    assert [i["id"] for i in body["incidents"]] == [fire, early, late, taken, old_general, closed]
    q = {i["id"]: i.get("queue") for i in body["incidents"]}
    assert (q[fire]["urgency"], q[early]["urgency"], q[old_general]["urgency"]) == ("high", "high", "low") and q[closed] is None
    assert q[early] == {"state": "waiting", "urgency": "high", "since": _iso(ago(minutes=50)), "seen_at": None}
    assert q[taken]["state"] == "handled" and q[taken]["since"] == _iso(ago(hours=2))
    assert body["queue"] == {"open": 5, "unhandled": 4, "unseen": 4}


def test_seen_is_not_handled_and_a_handler_who_cannot_handle_is_nobody(w):
    w.on()
    seen = w.put(ago(minutes=30), seen_s=60)
    by_hand = w.put(ago(minutes=20), by="dev-dana", floor="f3")
    gone = w.put(ago(minutes=40), assignee="dev-fay")  # fay handles floor 3 only
    body = w.listed()
    rows = {i["id"]: i for i in body["incidents"]}
    assert rows[seen]["queue"]["state"] == "seen" and rows[seen]["queue"]["seen_at"] == _iso(ago(minutes=29))
    assert rows[by_hand]["queue"]["state"] == "seen", "the person who opened it has seen it"
    assert rows[gone]["queue"]["state"] == "waiting" and rows[gone]["assignee"]["available"] is False
    assert [i["id"] for i in body["incidents"]] == [gone, seen, by_hand] and body["queue"] == {"open": 3, "unhandled": 3, "unseen": 1}


def test_the_longest_waiting_incident_is_never_cut_off(w):
    w.on()
    oldest = w.put(ago(days=3), itype="intrusion")
    for i in range(60):
        w.put(ago(minutes=i + 1), itype="intrusion")
    body = w.listed()  # the default limit is 50
    assert body["incidents"][0]["id"] == oldest and len([i for i in body["incidents"] if i["status"] == "open"]) == 61
    assert [i["status"] for i in w.listed(status="closed")["incidents"]] == []


def test_the_queue_shows_each_reader_their_own_floors(w):
    w.on()
    w.put(ago(minutes=5))
    w.put(ago(minutes=9), floor="f3")
    assert w.listed("dana")["queue"] == {"open": 1, "unhandled": 1, "unseen": 1} and w.listed()["queue"]["open"] == 2


# ---------------------------------------------------------------- nothing physical, nothing written

def test_the_statistics_router_only_reads():
    routes = [r for r in stats_router.router.routes if isinstance(r, APIRoute)]
    assert {(m, r.path) for r in routes for m in r.methods} == {("GET", "/incident-stats")}
    src = "".join(open(m.__file__, encoding="utf-8").read() for m in (stats_router, stats, queue))
    for word in ("ha_actions", "call_bridge", "sign_message", "trusted_door", "ha_client", "ha_bridge", "INSERT", "UPDATE", "DELETE"):
        assert word not in src, word


def test_a_period_with_too_many_incidents_is_refused_before_it_is_read(w, monkeypatch):
    w.on()
    w.since(ago(days=60))
    for i in range(3):
        w.put(ago(days=i + 1), close_s=60)
    monkeypatch.setattr(stats, "MAX_ROWS", 2)
    r = w.c.get(f"{API}/incident-stats")
    assert r.status_code == 422 and r.json()["code"] == "period_too_large"


def test_the_permission_to_name_people_is_the_one_that_assigns_roles(w):
    """A custom role that only reads events and reports still gets no names; adding the right to manage people's roles gives them."""
    w.on()
    w.since(ago(days=60))
    _handled(w)
    with w.app.state.db.connection() as conn:
        conn.execute("INSERT INTO custom_roles(id, name_he, permissions_json, created_at, updated_at) VALUES ('reports_only', 'דוחות', ?, ?, ?)",
                     (json.dumps(["events.read", "events.ack", "reports.building", "reports.shift"]), now_iso(), now_iso()))
        bump_permission_revision(conn)
    bind(w.c, w.settings, "rita", "reports_only", "installation", "*")
    assert w.stats("rita")["handlers"] is None and stats.PEOPLE == "rbac.assign"
