"""SAFETY-LINK-SHIFT-2870: "no connection to the safety detectors" goes to the administrators, to whoever is on shift and to people chosen by name.

The shift is the team of the whole installation; without one, or while nobody of it is on shift, the teams of the buildings that have a detector."""
from __future__ import annotations

import datetime as dt
import json

import pytest
from conftest import bind
from notify_world import fake_push  # noqa: F401 - the fixture
from test_nvr_less import publish_plan
from test_notify_sources import NO_BACKUP_ISSUE, healthy
from test_shift_alerts_2820 import Alerts

from smplwise.services import notify, notify_policy, notify_sources, safety_link

LINK = safety_link.SOURCE
PATH = f"/notify/policies/{LINK}"


class Link(Alerts):
    """Three buildings with a floor each. joni is the only system administrator; the others see no health page, and building C alone."""

    def __init__(self, settings, monkeypatch):
        super().__init__(settings, monkeypatch)
        with self.db.connection() as conn:
            conn.execute("DELETE FROM bindings WHERE subject_id != ?", (self.ids["joni"],))
        site = self.ok("POST", "/sites", status=201, json={"name": "אתר"})["id"]
        self.b = {k: self.ok("POST", f"/sites/{site}/buildings", status=201, json={"name": k})["id"] for k in ("A", "B", "C")}
        self.floor = {k: self.ok("POST", f"/buildings/{b}/floors", status=201, json={"name": f"קומה {k}", "level": 0})["id"] for k, b in self.b.items()}
        for f in self.floor.values():
            publish_plan(self.c, f)
        for u in ("shay", "noa", "yael", "omer", "tamar", "lior", "dana"):  # a place without a detector
            bind(self.c, settings, u, "viewer", "floor", self.floor["C"])

    def detector(self, building: str | None, cls: str = "smoke", name: str = "d") -> str:
        eid = f"binary_sensor.{name}_{building or 'nowhere'}".lower()
        self.run("INSERT INTO ha_entities(entity_id, name, domain, device_class, state, attributes_json, available, first_seen_at, updated_at) VALUES (?,?,'binary_sensor',?,'off','{}',1,?,?)",
                 eid, "גלאי סודי", cls, "2026-12-01T00:00:00Z", "2026-12-01T00:00:00Z")
        if building:
            self.ok("POST", f"/floors/{self.floor[building]}/anchors", status=201, json={"resource_type": "ha_entity", "resource_id": eid, "x": 0.2, "y": 0.2})
        return eid

    def at_building(self, building: str, *people: str, **kw) -> str:
        return self.crew(*people, name=f"צוות {building} {people}", place={"type": "building", "id": self.b[building]}, **{"kinds": ("smoke_gas",), "backup": None, **kw})

    def on_site(self, *people: str, **kw) -> str:
        return self.crew(*people, name="צוות האתר", **{"kinds": ("smoke_gas",), "backup": None, **kw})

    def health(self, minutes: float = 0, away: bool = True) -> None:
        self.at += dt.timedelta(minutes=minutes)
        with self.db.connection() as conn:
            notify_sources.health_tick(conn, healthy(**({"ha": "warn"} if away else {})), NO_BACKUP_ISSUE, self.at)
        self.flush()

    def lost(self) -> str:
        self.health()
        self.health(16)
        return self.one()["id"]

    def one(self) -> dict:
        rows = self.rows("SELECT * FROM notifications WHERE source = ? ORDER BY rowid", LINK)
        assert len(rows) == 1, rows
        return rows[0]

    def target(self, status: int = 200, **rec) -> dict:
        return self.ok("PUT", PATH, status=status, json={"recipients": {"rule": "safety_link", **rec}})

    def rings(self, nid: str, user: str) -> int:
        return self.rows("SELECT COUNT(*) AS n FROM notification_deliveries WHERE notification_id = ? AND user_id = ? AND status != 'skipped'", nid, self.ids[user])[0]["n"]


@pytest.fixture()
def w(settings, monkeypatch, fake_push):  # noqa: F811
    notify_sources.reset()
    x = Link(settings, monkeypatch)
    x.subscribe("joni", "shay", "noa", "yael", "omer", "dana", "tamar")
    return x


# ---------------------------------------------------------------- which team

def test_the_team_of_the_installation_gets_it_and_the_buildings_do_not(w):
    w.detector("A")
    w.on_site("shay")
    w.at_building("A", "noa")
    nid = w.lost()
    assert w.told(nid) == {"joni", "shay"}
    assert w.alert(nid)["state"] == "waiting" and w.alert(nid)["kind"] == "smoke_gas"


def test_without_one_every_building_that_has_a_detector(w):
    w.detector("A", "moisture")
    w.at_building("A", "noa")
    w.at_building("A", "yael", kinds=("elevators",))
    w.at_building("B", "omer")
    assert w.told(w.lost()) == {"joni", "noa"}, "building B has no detector, and of building A the team that takes such alerts"


def test_two_buildings_with_detectors(w):
    w.detector("A")
    w.detector("B", "gas")
    w.at_building("A", "noa")
    w.at_building("B", "omer")
    assert w.told(w.lost()) == {"joni", "noa", "omer"}


def test_a_detector_whose_building_is_not_known_counts_for_every_building(w):
    w.detector("A")
    w.detector(None)
    w.at_building("A", "noa")
    w.at_building("B", "omer")
    assert w.told(w.lost()) == {"joni", "noa", "omer"}


@pytest.mark.parametrize("scope", ["site", "building"])
def test_a_team_of_another_kind_is_better_than_none(w, scope):
    w.detector("A")
    (w.on_site if scope == "site" else lambda *p, **k: w.at_building("A", *p, **k))("noa", kinds=("elevators",))
    assert w.told(w.lost()) == {"joni", "noa"}


def test_nobody_of_the_installations_team_is_on_shift_so_the_buildings_get_it(w):
    w.detector("A")
    w.join(w.on_site(backup="tamar"), "shay")
    w.at_building("A", "noa")
    w.at_building("B", "omer")
    nid = w.lost()
    assert w.told(nid) == {"joni", "noa"}
    w.tick(6)
    assert w.told(nid) == {"joni", "noa", "tamar"}, "nobody took it: the backup"


def test_nobody_is_on_shift_anywhere_the_backup_is_called_at_once(w):
    w.detector("A")
    w.join(w.on_site(backup="tamar"), "shay")
    w.join(w.at_building("A"), "noa")
    assert w.told(w.lost()) == {"joni", "tamar"}


def test_nobody_is_on_shift_and_there_is_no_backup_the_managers_have_it(w):
    w.target(targets=["shift"])
    w.detector("A")
    w.join(w.on_site(), "shay")
    assert w.told(w.lost()) == {"joni"}


def test_whoever_comes_on_shift_later_hears_of_it(w):
    """The installation's team goes home at 15:00 and nobody comes after it; the team of the building begins then."""
    w.detector("A")
    day = lambda a, b: [{"key": "day", "name": "", "start": a, "end": b, "need": 1}]  # noqa: E731
    w.team("אתר", order=("shay",), parts=day("07:00", "15:00"), backup=None, kinds=("smoke_gas",))
    w.team("בניין", order=("noa",), parts=day("15:00", "23:00"), backup=None, kinds=("smoke_gas",), place={"type": "building", "id": w.b["A"]})
    nid = w.lost()
    assert w.told(nid) == {"joni", "shay"}
    w.tick(60)
    assert w.told(nid) == {"joni", "shay", "noa"}


# ---------------------------------------------------------------- once for a person

def test_a_person_in_two_teams_and_a_manager_on_shift_hear_it_once(w):
    w.detector("A")
    w.detector("B")
    w.at_building("A", "noa", "joni")
    w.at_building("B", "noa", "omer")
    nid = w.lost()
    assert w.told(nid) == {"joni", "noa", "omer"} and [w.rings(nid, u) for u in ("noa", "joni", "omer")] == [1, 1, 1]


def test_one_takes_it_and_the_ringing_ends_for_the_others(w):
    w.detector("A")
    w.on_site("shay", "noa", backup="tamar")
    nid = w.lost()
    assert w.take(nid, "shay")["outcome"] == "taken" and w.take(nid, "noa")["outcome"] == "taken_by_other"
    w.tick(20)
    assert w.told(nid) == {"joni", "shay", "noa"}, "not the backup"
    assert w.rings(nid, "noa") == 1, "no other round"


# ---------------------------------------------------------------- what a worker sees

def test_a_worker_reads_the_words_and_nothing_else(w):
    w.detector("A")
    w.on_site("shay")
    nid = w.lost()
    seen = {u: next(n for n in w.ok("GET", "/notifications", u)["notifications"] if n["id"] == nid) for u in ("shay", "joni")}
    assert (seen["shay"]["title"], seen["shay"]["body"]) == ("אין קשר לגלאי הבטיחות", "לא תגיע התראה על עשן, גז או מים. המערכת מנסה להתחבר שוב לבד.")
    assert not seen["shay"]["link"] and seen["joni"]["link"] == "#/system/diagnostics" and not w.alert(nid)["link"]
    assert "סודי" not in json.dumps([seen["shay"], w.alert(nid)], ensure_ascii=False)
    assert all(n["id"] != nid for n in w.ok("GET", "/notifications", "dana")["notifications"])
    assert w.call("GET", f"/notifications/{nid}", "dana").status_code == 404


def test_it_is_back_after_five_minutes_and_whom_it_woke_hears_so(w):
    w.detector("A")
    w.on_site("shay")
    nid = w.lost()
    w.health(1, away=False)
    w.health(4, away=False)
    assert w.one()["state"] == "open"
    w.health(2, away=False)
    assert w.one()["state"] == "resolved"
    assert {r["user_id"] for r in w.rows("SELECT user_id FROM notification_deliveries WHERE notification_id = ? AND mode = 'resolved'", nid)} == {w.ids["joni"], w.ids["shay"]}
    assert notify_policy.BY_KEY[LINK].resolve_text == "הקשר לגלאי הבטיחות חזר"


# ---------------------------------------------------------------- the choice

def test_the_targets(w):
    p = w.ok("GET", PATH)
    assert p["recipients"]["targets"] == ["managers", "shift"] and p["recipients"]["user_ids"] == [] and (p["severity"], p["after_s"], p["label"]) == ("critical", 900, "אין קשר לגלאי הבטיחות")
    r = w.call("PUT", PATH, json={"recipients": {"rule": "safety_link", "targets": [], "user_ids": []}})
    assert r.status_code == 422 and "צריך לבחור לפחות יעד אחד." in r.text
    for bad in ({"rule": "managers"}, {"rule": "safety_link", "targets": ["everybody"]}, {"rule": "safety_link", "targets": "shift"}, {"rule": "safety_link", "user_ids": [1]}):
        assert w.call("PUT", PATH, json={"recipients": bad}).status_code == 422, bad
    assert w.call("PUT", "/notify/policies/system.health", json={"recipients": {"rule": "safety_link", "targets": ["shift"]}}).status_code == 422
    got = w.target(targets=["shift"], user_ids=[w.ids["dana"]])["recipients"]
    assert (got["targets"], got["user_ids"]) == (["shift"], [w.ids["dana"]])


@pytest.mark.parametrize("targets,people,told", [
    (["managers"], [], {"joni"}),
    (["shift"], [], {"shay"}),
    (["managers", "shift"], ["dana"], {"joni", "shay", "dana"}),
    (["shift"], ["dana"], {"shay", "dana"}),
    ([], ["dana"], {"dana"}),
])
def test_each_target_is_woken_and_nobody_else(w, targets, people, told):
    w.target(targets=targets, user_ids=[w.ids[u] for u in people])
    w.detector("A")
    w.on_site("shay")
    assert w.told(w.lost()) == told


def test_only_the_shift_is_chosen_and_there_is_none(w):
    w.target(targets=["shift"])
    w.detector("A")
    assert w.told(w.lost()) == {"joni"}


def test_everybody_who_was_chosen_by_name_was_disabled(w):
    w.target(targets=[], user_ids=[w.ids["dana"]])
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["dana"])
    w.detector("A")
    assert w.told(w.lost()) == {"joni"}


# ---------------------------------------------------------------- the notice of the platform, and an upgrade

def test_the_notice_that_the_platform_is_disconnected_ends_without_a_word(w):
    w.detector("A")
    w.health()
    w.health(6)
    (n,) = w.rows("SELECT * FROM notifications WHERE source = 'system.health'")
    assert (n["severity"], n["state"]) == ("info", "open")
    w.health(10)
    (n,) = w.rows("SELECT * FROM notifications WHERE source = 'system.health'")
    assert (n["state"], n["resolution"]) == ("resolved", "superseded") and w.one()["state"] == "open"
    w.health(30)
    assert len(w.rows("SELECT 1 FROM notifications WHERE source = 'system.health'")) == 1


def test_switched_off_the_ordinary_notice_stays(w):
    w.ok("PUT", PATH, json={"enabled": False})
    w.detector("A")
    w.health()
    w.health(16)
    w.health(1)
    assert w.rows("SELECT 1 FROM notifications WHERE source = ?", LINK) == []
    assert [(r["severity"], r["state"]) for r in w.rows("SELECT * FROM notifications WHERE source = 'system.health'")] == [("info", "open")]


@pytest.mark.parametrize("before,after", [
    ({}, {"enabled": True, "targets": ["managers", "shift"], "people": []}),
    ({"enabled": 0}, {"enabled": False, "targets": ["managers", "shift"], "people": []}),
    ({"channels_json": json.dumps({"inbox": True, "webpush": False, "email": True})}, {"enabled": True, "targets": ["managers", "shift"], "people": [], "webpush": False}),
    ({"recipients_json": json.dumps({"rule": "users", "user_ids": ["u1"]})}, {"enabled": True, "targets": ["shift"], "people": ["u1"]}),
    ({"recipients_json": "broken"}, {"enabled": True, "targets": ["managers", "shift"], "people": []}),
])
def test_an_upgrade_keeps_what_was_chosen_for_the_system_faults(w, before, after):
    with w.db.connection() as conn:
        conn.execute("DELETE FROM notify_policies WHERE source = ?", (LINK,))
        for k, v in before.items():
            conn.execute(f"UPDATE notify_policies SET {k} = ? WHERE source = 'system.health'", (v,))
        p = notify_policy.get_policy(conn, LINK)
    assert (p["enabled"], p["recipients"]["targets"], p["recipients"]["user_ids"]) == (after["enabled"], after["targets"], after["people"])
    assert p["channels"]["webpush"] is after.get("webpush", True)
    assert p["channels"]["app"] is False


def test_an_alert_that_was_open_at_the_upgrade_is_replaced(w):
    w.detector("A")
    with w.db.connection() as conn:
        notify.emit_full(conn, notify.Signal("system.health", "system", "ha", severity="critical", params={"name": "x"}))
    w.flush()
    w.health()
    assert w.rows("SELECT state FROM notifications WHERE source = 'system.health'") == [{"state": "open"}]
    w.health(16)
    assert w.rows("SELECT state, resolution FROM notifications WHERE source = 'system.health'") == [{"state": "resolved", "resolution": "superseded"}] and w.one()["state"] == "open"
