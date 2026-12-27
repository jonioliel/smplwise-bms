"""SHIFT-ROSTER-2820 (docs/changes/SHIFT-AREA-2820.md): teams, the board, one slot, absences, leaving, swaps and people.

Negative first: a person outside the team sees nothing, one building's right does not open another, a member cannot place people, an old version of a slot
or a team is refused, a person who is not active cannot be placed. Then the flows, and the edges the owner's plan names: an empty slot, a slot across
midnight, a disabled worker, a worker without WhatsApp, two managers at once."""
from __future__ import annotations

import datetime as dt
import threading

import pytest
from conftest import as_user, bind
from shift_world_2820 import API, CREW, PARTS, UTC, World

ROUTES = [("GET", "/shift/now"), ("GET", "/shift/board"), ("GET", "/shift/people"), ("GET", "/shift/teams"), ("GET", "/shift/events"), ("GET", "/shift/places")]


@pytest.fixture()
def w(settings, monkeypatch) -> World:
    return World(settings, monkeypatch)


# ---------------------------------------------------------------- who may

def test_switched_off_everything_is_the_uniform_404_and_the_shell_hides_the_area(w):
    t = w.team()
    s = w.ok("GET", "/shift/settings")
    w.ok("PUT", "/shift/settings", json={"enabled": False, "revision": s["revision"]})
    for method, path in [*ROUTES, ("GET", f"/shift/teams/{t['id']}")]:
        w.refused(method, path, None, 404)
    assert w.ok("GET", "/shift/access")["enabled"] is False
    w.ok("GET", "/shift/settings")  # stays open: this is where it is turned on again


def test_a_person_outside_every_team_sees_no_area_and_no_team(w):
    t = w.team()
    assert w.ok("GET", "/shift/access", "viki")["show"] is False
    assert w.ok("GET", "/shift/teams", "viki") == {"teams": []}
    for path in (f"/shift/teams/{t['id']}", f"/shift/teams/{t['id']}/slots/2026-12-30/morning", f"/shift/people/{w.ids['shay']}"):
        w.refused("GET", path, "viki", 404)
    w.refused("GET", f"/shift/board?team_id={t['id']}", "viki", 404)
    assert w.ok("GET", "/shift/board", "viki")["teams"] == []


def test_without_a_team_only_whoever_may_create_one_sees_the_area(w):
    """An upgrade alone puts nothing in anybody's menu: `shift.view` shows the area from the first team the person reads."""
    bind(w.c, w.settings, "viki", "operator", "installation", "*")
    before = w.ok("GET", "/shift/access", "viki")
    assert before["enabled"] is True and before["show"] is False and before["tabs"] == [] and before["teams"] == 0
    assert w.ok("GET", "/shift/access")["show"] is True
    w.team()
    after = w.ok("GET", "/shift/access", "viki")
    assert after["show"] is True and after["tabs"] == ["now", "board", "team"] and after["teams"] == 1


def test_a_member_reads_the_team_and_changes_nothing(w):
    t = w.team()
    assert w.ok("GET", f"/shift/teams/{t['id']}", "shay")["manage"] is False
    s = w.slot(t["id"], user="shay")
    assert s["manage"] is False and s["can_join"] == []
    body = {"version": s["slot"]["version"], "people": [], "need": 1, "apply": "once"}
    w.refused("PUT", f"/shift/teams/{t['id']}/slots/2026-12-30/morning", "shay", 403, json=body)
    w.refused("PUT", f"/shift/teams/{t['id']}", "shay", 403, json={"revision": 1, "name": "x"})
    w.refused("PUT", f"/shift/teams/{t['id']}/pattern", "shay", 403, json={"revision": 1, "pattern": w.pattern()})
    w.refused("POST", "/shift/absences", "shay", 403, json={"user_id": w.ids["noa"], "from_day": "2026-12-30", "to_day": "2026-12-30", "reason": "sick", "dry_run": True})
    w.refused("GET", "/shift/users?q=", "shay", 403)
    w.refused("GET", "/shift/settings", "shay", 403)
    assert [r for r in w.audit("shift.manage") if r["decision"] == "denied"]


def test_the_manager_runs_the_team_but_not_its_place_kinds_manager_or_end(w):
    t = w.team()
    got = w.ok("GET", f"/shift/teams/{t['id']}", "lior")
    assert got["manage"] is True and got["administer"] is False
    w.put_slot(t["id"], ["omer"], user="lior")
    rev = w.ok("GET", f"/shift/teams/{t['id']}", "lior")["revision"]
    for field, value in (("kinds", ["cameras"]), ("manager_user_id", w.ids["shay"]), ("place", {"type": "installation", "id": "*"})):
        w.refused("PUT", f"/shift/teams/{t['id']}", "lior", 403, json={"revision": rev, field: value})
    w.refused("DELETE", f"/shift/teams/{t['id']}?revision={rev}", "lior", 403)
    w.refused("POST", "/shift/teams", "lior", 403, json={"name": "אחר", "place": {"type": "installation", "id": "*"}, "kinds": [], "manager_user_id": w.ids["lior"],
                                                         "backup_user_id": None, "take_minutes": None, "pattern": w.pattern()})
    assert w.ok("PUT", f"/shift/teams/{t['id']}", "lior", json={"revision": rev, "name": "אבטחה ובקרה"})["name"] == "אבטחה ובקרה"


def test_a_right_on_one_building_opens_that_building_only(w):
    tree = w.tree()
    other = w.ok("POST", f"/sites/{tree['site']}/buildings", None, 201, json={"name": "מבנה ב"})["id"]
    bind(w.c, w.settings, "dana", "site_admin", "building", tree["building"])
    mine = w.team("א", place={"type": "building", "id": tree["building"]}, user="dana")
    theirs, all_ = w.team("ב", place={"type": "building", "id": other}), w.team("ג")
    assert [t["id"] for t in w.ok("GET", "/shift/teams", "dana")["teams"]] == [mine["id"]]
    for t in (theirs, all_):
        w.refused("GET", f"/shift/teams/{t['id']}", "dana", 404)
        w.refused("PUT", f"/shift/teams/{t['id']}/slots/2026-12-30/morning", "dana", 404, json={"version": "x", "people": [], "need": 1, "apply": "once"})
    w.refused("PUT", f"/shift/teams/{mine['id']}", "dana", 403, json={"revision": 1, "place": {"type": "building", "id": other}})
    w.refused("PUT", f"/shift/teams/{mine['id']}", "dana", 403, json={"revision": 1, "place": {"type": "installation", "id": "*"}})
    assert {t["id"] for t in w.ok("GET", "/shift/teams")["teams"]} == {mine["id"], theirs["id"], all_["id"]}


def test_a_disabled_manager_loses_the_right_at_once(w):
    t = w.team()
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["lior"])
    r = w.call("PUT", f"/shift/teams/{t['id']}/slots/2026-12-30/morning", "lior", json={"version": "x", "people": [], "need": 1, "apply": "once"})
    assert r.status_code in (401, 403, 404)


# ---------------------------------------------------------------- the board

def test_the_board_draws_the_rotation_and_names_what_is_missing(w):
    t = w.team(order=("shay", "noa"))
    b = w.ok("GET", "/shift/board")
    assert (b["from"], b["days"], b["zone"]) == ("2026-12-27", 7, "Asia/Jerusalem")
    slots = b["teams"][0]["slots"]
    assert [s["day"] for s in slots if s["part"] == "morning"] == [f"2026-12-{d}" for d in (29, 30, 31)] + ["2027-01-01", "2027-01-02"]  # nothing before the first day
    assert all(s["have"] + s["missing"] == 1 for s in slots) and b["missing"] and b["missing"][0]["need"] == 1
    assert {"part_name": "בוקר", "start": "07:00", "end": "15:00"}.items() <= slots[0].items()
    assert w.ok("GET", "/shift/board?from=2026-12-29&days=1")["days"] == 1
    for bad in ("from=2026-13-01", "days=0", "days=32", "from=x"):
        w.refused("GET", f"/shift/board?{bad}", None, 422)
    assert t["id"] == b["teams"][0]["team"]["id"]


def test_now_shows_the_night_that_began_yesterday(w):
    t = w.team(from_day="2026-12-29")
    w.at = dt.datetime(2026, 12, 30, 1, 0, tzinfo=UTC)  # 03:00, the night of the 29th
    now = w.ok("GET", "/shift/now")["teams"][0]
    assert (now["slot"]["day"], now["slot"]["part"], now["slot"]["state"]) == ("2026-12-29", "night", "now")
    assert (now["next"]["day"], now["next"]["part"]) == ("2026-12-30", "morning")
    on = w.who(now["slot"])[0]
    mine = w.ok("GET", "/shift/now", on)["mine"]
    assert mine["role"] == "shift" and mine["remaining_min"] == 240 and mine["team_id"] == t["id"]
    assert w.ok("GET", "/shift/now", "lior")["mine"]["role"] == "backup"


def test_an_empty_shift_is_shown_as_empty_and_nothing_breaks(w):
    w.team(order=(None,), backup=None)
    now = w.ok("GET", "/shift/now")
    assert now["teams"][0]["slot"]["people"] == [] and now["teams"][0]["slot"]["missing"] == 1 and now["teams"][0]["backup"] is None and now["mine"] is None


def test_a_disabled_worker_stays_in_sight_but_does_not_count(w):
    t = w.team()
    who = w.who(w.slot(t["id"])["slot"])[0]
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids[who])
    s = w.slot(t["id"])["slot"]
    assert (s["have"], s["missing"], s["people"][0]["active"]) == (0, 1, False)
    assert all(c["user_id"] != w.ids[who] for c in w.slot(t["id"])["can_join"])
    p = next(x for x in w.ok("GET", f"/shift/people?team_id={t['id']}")["people"] if x["user_id"] == w.ids[who])
    assert p["active"] is False and p["reach"] == "none"


# ---------------------------------------------------------------- a team

@pytest.mark.parametrize("change", [
    {"name": "  "}, {"kinds": ["nope"]}, {"kinds": ["doors", "doors"]}, {"manager_user_id": "ghost"}, {"backup_user_id": "ghost"}, {"take_minutes": 0}, {"take_minutes": 61}, {"extra": 1},
    {"place": {"type": "floor", "id": "f"}}, {"place": {"type": "building", "id": "ghost"}},
])
def test_a_bad_team_is_refused(w, change):
    body = {"name": "אבטחה", "place": {"type": "installation", "id": "*"}, "kinds": ["doors"], "manager_user_id": w.ids["lior"], "backup_user_id": None, "take_minutes": None, "pattern": w.pattern()}
    w.refused("POST", "/shift/teams", None, 422, json={**body, **change})
    assert w.ok("GET", "/shift/teams")["teams"] == []


@pytest.mark.parametrize("change", [
    {"parts": []}, {"parts": [{**PARTS[0], "need": 0}]}, {"parts": [{**PARTS[0], "need": 100}]}, {"parts": [{**PARTS[0], "start": "7:00"}]}, {"parts": [{**PARTS[0], "start": "24:00"}]},
    {"parts": [PARTS[0], PARTS[0]]}, {"parts": [{**PARTS[0], "key": "x"}]}, {"days": []}, {"days": [7]}, {"days": [1, 1]}, {"rotate_days": 3}, {"order": []}, {"order": ["ghost"]},
    {"from_day": "2026-12-28"}, {"from_day": "yesterday"},
])
def test_a_bad_pattern_is_refused(w, change):
    w.refused("POST", "/shift/plan", None, 422, json={"team_id": None, "pattern": {**w.pattern(), **change}, "days": 14})


def test_the_same_person_twice_in_the_order_is_refused(w):
    w.refused("POST", "/shift/plan", None, 422, json={"team_id": None, "pattern": w.pattern(("shay", "shay")), "days": 14})


def test_the_name_of_an_open_team_is_taken_and_a_closed_one_is_free(w):
    t = w.team()
    w.refused("POST", "/shift/teams", None, 409, "shift_name_taken", json={"name": " אבטחה ", "place": {"type": "installation", "id": "*"}, "kinds": [], "manager_user_id": w.ids["lior"],
                                                                         "backup_user_id": None, "take_minutes": None, "pattern": w.pattern()})
    w.ok("DELETE", f"/shift/teams/{t['id']}?revision={t['revision']}", None, 200)
    w.refused("GET", f"/shift/teams/{t['id']}", None, 404)
    w.team()


def test_the_plan_before_saving_shows_the_days_the_counts_and_the_warnings(w):
    p = w.ok("POST", "/shift/plan", json={"team_id": None, "pattern": w.pattern(("shay", "noa", "yael")), "days": 14})
    assert (p["total"], p["full"], len(p["slots"])) == (42, 42, 42)
    assert {c["shifts"] for c in p["counts"]} == {14}
    codes = {x["code"] for x in p["warnings"]}
    assert "rest" in codes and "not_reached" in codes  # three people, three parts: a night runs into a morning; nobody has a phone
    p = w.ok("POST", "/shift/plan", json={"team_id": None, "pattern": w.pattern(("shay",)), "days": 7})
    assert p["full"] < p["total"] and "missing" in {x["code"] for x in p["warnings"]}
    assert w.rows("SELECT * FROM shift_teams") == []


def test_a_new_pattern_starts_on_its_day_and_does_not_change_the_past(w):
    t = w.team()
    before = {(s["day"], s["part"]): w.who(s) for s in w.ok("GET", "/shift/board?from=2026-12-29&days=5")["teams"][0]["slots"]}
    w.at += dt.timedelta(days=2)
    body = {"revision": t["revision"], "pattern": w.pattern(("omer", "tamar"), [{**PARTS[0], "end": "19:00"}], from_day="2027-01-01")}
    got = w.ok("PUT", f"/shift/teams/{t['id']}/pattern", json=body)
    assert got["next_pattern"]["from_day"] == "2027-01-01" and got["pattern"]["from_day"] == "2026-12-29"
    after = {(s["day"], s["part"]): w.who(s) for s in w.ok("GET", "/shift/board?from=2026-12-29&days=5")["teams"][0]["slots"]}
    assert all(after[k] == v for k, v in before.items() if k[0] < "2027-01-01")
    assert ("2027-01-01", "night") not in after
    w.refused("PUT", f"/shift/teams/{t['id']}/pattern", None, 409, "shift_team_changed", json=body)  # the old revision
    w.refused("PUT", f"/shift/teams/{t['id']}/pattern", None, 422, json={**body, "revision": got["revision"], "pattern": w.pattern(from_day="2026-12-30")})  # a day that passed


# ---------------------------------------------------------------- one slot

def test_one_slot_changes_and_the_days_beside_it_do_not(w):
    t = w.team()
    board = lambda: {(s["day"], s["part"]): w.who(s) for s in w.ok("GET", "/shift/board?from=2026-12-29&days=5")["teams"][0]["slots"]}  # noqa: E731
    before = board()
    got = w.put_slot(t["id"], ["shay", "noa", "tamar"], need=3)
    assert (got["slot"]["need"], got["slot"]["need_changed"], got["slot"]["missing"]) == (3, True, 0)
    after = board()
    assert set(after.pop(("2026-12-30", "morning"))) == {"shay", "noa", "tamar"}
    before.pop(("2026-12-30", "morning"))
    assert after == before


def test_a_slot_may_be_left_with_nobody(w):
    t = w.team()
    got = w.put_slot(t["id"], [])
    assert got["slot"]["people"] == [] and got["slot"]["missing"] == 1 and "missing" in {x["code"] for x in got["warnings"]}


def test_little_rest_is_a_warning_and_never_a_refusal(w):
    t = w.team()
    night = w.who(w.slot(t["id"], "2026-12-29", "night")["slot"])[0]
    got = w.put_slot(t["id"], [night])
    assert got["slot"]["people"][0]["rest_short"] is True and got["slot"]["people"][0]["rest_hours"] == 0
    assert "rest" in {x["code"] for x in got["warnings"]}
    s = w.ok("GET", "/shift/settings")
    assert s["rest"] == {"warn": True, "hours": 11} and s["short_rest_next_14_days"] >= 1
    w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "rest": {"warn": False}})
    s = w.slot(t["id"])["slot"]
    assert s["people"][0]["rest_short"] is False and s["people"][0]["rest_hours"] == 0


def test_rest_is_real_hours_on_the_night_the_clock_moves(w):
    w.at = dt.datetime(2027, 3, 24, 8, 0, tzinfo=UTC)
    t = w.team(from_day="2027-03-24", order=(None, None, None))
    w.put_slot(t["id"], ["shay"], "2027-03-25", "evening")  # until 23:00; Friday 26.3 02:00 -> 03:00
    w.put_slot(t["id"], ["shay"], "2027-03-26", "morning")  # 07:00: eight on the wall, seven in fact
    assert w.slot(t["id"], "2027-03-26")["slot"]["people"][0]["rest_hours"] == 7
    night = w.slot(t["id"], "2027-03-25", "night")["slot"]
    assert (night["from"], night["to"]) == ("2027-03-25T21:00:00Z", "2027-03-26T04:00:00Z")


def test_who_can_join_says_free_without_rest_busy_and_absent(w):
    t = w.team()
    w.ok("POST", "/shift/absences", status=201, json={"user_id": w.ids["omer"], "from_day": "2026-12-30", "to_day": "2026-12-30", "reason": "sick", "dry_run": False,
                                                       "replacements": [{**{k: s[k] for k in ("team_id", "day", "part", "version")}, "user_id": None} for s in w.ok(
                                                           "POST", "/shift/absences", json={"user_id": w.ids["omer"], "from_day": "2026-12-30", "to_day": "2026-12-30", "reason": "sick", "dry_run": True})["slots"]]})
    s = w.slot(t["id"], "2026-12-30", "evening")
    states = {c["user_id"]: c["state"] for c in s["can_join"]}
    assert states[w.ids["omer"]] == "absent"
    assert not set(states) & {p["user_id"] for p in s["slot"]["people"]}
    free = [c["rest_hours"] if c["rest_hours"] is not None else 999 for c in s["can_join"] if c["state"] == "free"]
    assert free == sorted(free, reverse=True) and next(c for c in s["can_join"] if c["user_id"] == w.ids["lior"])["backup"] is True
    w.refused("PUT", f"/shift/teams/{t['id']}/slots/2026-12-30/evening", None, 422, json={"version": s["slot"]["version"], "people": [w.ids["omer"]], "need": 1, "apply": "once"})


def test_from_here_on_changes_the_number_and_the_rotation(w):
    t = w.team()
    got = w.put_slot(t["id"], ["shay", "dana"], need=2, apply="onward")
    assert set(w.who(got["slot"])) == {"shay", "dana"} and got["slot"]["need_changed"] is False
    team = w.ok("GET", f"/shift/teams/{t['id']}")
    assert (team["next_pattern"] or team["pattern"])["parts"][0]["need"] == 2 and w.ids["dana"] in [m["user_id"] for m in team["members"]]
    assert all(s["need"] == 2 for s in w.ok("GET", "/shift/board?from=2026-12-30&days=20")["teams"][0]["slots"] if s["part"] == "morning")
    assert w.slot(t["id"], "2026-12-29")["slot"]["need"] == 1


def test_a_past_slot_an_unknown_part_and_a_person_who_is_not_active(w):
    t = w.team()
    w.at += dt.timedelta(days=3)
    v = w.slot(t["id"], "2026-12-29")["slot"]
    assert v["state"] == "past"
    body = {"version": v["version"], "people": [], "need": 1, "apply": "once"}
    w.refused("PUT", f"/shift/teams/{t['id']}/slots/2026-12-29/morning", None, 409, "shift_slot_past", json=body)
    w.refused("GET", f"/shift/teams/{t['id']}/slots/2026-12-29/p6", None, 404)
    w.refused("GET", f"/shift/teams/{t['id']}/slots/nonsense/morning", None, 422)
    day = "2027-01-03"
    v = w.slot(t["id"], day)["slot"]["version"]
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["dana"])
    for people in ([w.ids["dana"]], ["ghost"], [w.ids["shay"], w.ids["shay"]]):
        w.refused("PUT", f"/shift/teams/{t['id']}/slots/{day}/morning", None, 422, json={"version": v, "people": people, "need": 1, "apply": "once"})


# ---------------------------------------------------------------- two at once

def test_the_second_manager_with_the_old_picture_is_told_and_nothing_is_lost(w):
    t = w.team()
    v = w.slot(t["id"])["slot"]["version"]
    w.put_slot(t["id"], ["omer"], user="lior", version=v)
    w.put_slot(t["id"], ["tamar"], version=v, status=409)
    assert w.who(w.slot(t["id"])["slot"]) == ["omer"]
    w.put_slot(t["id"], ["tamar"], "2026-12-31")  # another slot does not disturb


def test_two_managers_in_the_same_moment_have_one_winner(w):
    t = w.team()
    v = w.slot(t["id"])["slot"]["version"]
    gate, out = threading.Barrier(2), {}

    def press(user, who):
        gate.wait()
        out[who] = w.c.put(f"{API}/shift/teams/{t['id']}/slots/2026-12-30/morning", headers=as_user(user),
                           json={"version": v, "people": [w.ids[who]], "need": 1, "apply": "once"}).status_code

    threads = [threading.Thread(target=press, args=a) for a in (("lior", "omer"), ("joni", "tamar"))]
    [x.start() for x in threads]
    [x.join() for x in threads]
    assert sorted(out.values()) == [200, 409]
    assert w.who(w.slot(t["id"])["slot"]) == [k for k, s in out.items() if s == 200]


# ---------------------------------------------------------------- absence, leaving

def test_an_absence_offers_replacements_and_cancelling_brings_the_person_back(w):
    t = w.team()
    body = {"user_id": w.ids["shay"], "from_day": "2026-12-30", "to_day": "2027-01-03", "reason": "vacation"}
    before = {(s["day"], s["part"]): w.who(s) for s in w.ok("GET", "/shift/board?from=2026-12-29&days=7")["teams"][0]["slots"]}
    seen = w.ok("POST", "/shift/absences", "lior", json={**body, "dry_run": True})
    assert seen["saved"] is False and {(s["day"], s["part"]) for s in seen["slots"]} == {k for k, v in before.items() if "shay" in v and "2026-12-30" <= k[0] <= "2027-01-03"}
    assert w.rows("SELECT * FROM shift_absences") == []
    choice = [{"team_id": s["team_id"], "day": s["day"], "part": s["part"], "version": s["version"], "user_id": s["suggested_user_id"]} for s in seen["slots"]]
    w.refused("POST", "/shift/absences", "lior", 422, json={**body, "dry_run": False, "replacements": choice[1:]})
    a = w.ok("POST", "/shift/absences", "lior", 201, json={**body, "dry_run": False, "replacements": choice})
    s = w.slot(t["id"], choice[0]["day"], choice[0]["part"])["slot"]
    assert [p["user_id"] for p in s["people"]] == [choice[0]["user_id"]] and s["people"][0]["via"] == "absence"
    w.ok("DELETE", f"/shift/absences/{a['id']}", "lior", 200)
    assert {(s["day"], s["part"]): w.who(s) for s in w.ok("GET", "/shift/board?from=2026-12-29&days=7")["teams"][0]["slots"]} == before


def test_the_reason_of_an_absence_is_for_the_manager_and_the_person_only(w):
    t = w.team()
    base = {"user_id": w.ids["shay"], "from_day": "2026-12-29", "to_day": "2026-12-31", "reason": "sick"}
    seen = w.ok("POST", "/shift/absences", json={**base, "dry_run": True})
    w.ok("POST", "/shift/absences", None, 201, json={**base, "dry_run": False, "replacements": [{**{k: s[k] for k in ("team_id", "day", "part", "version")}, "user_id": None} for s in seen["slots"]]})
    get = lambda u: next(p for p in w.ok("GET", f"/shift/people?team_id={t['id']}", u)["people"] if p["user_id"] == w.ids["shay"])["absence"]  # noqa: E731
    assert get("lior")["reason"] == "sick" and get("shay")["reason"] == "sick" and get("noa")["reason"] is None
    assert all("sick" not in str(r) for r in w.rows("SELECT * FROM audit_log"))
    w.refused("POST", "/shift/absences", None, 422, json={**base, "from_day": "2027-01-02", "to_day": "2027-01-01", "dry_run": True})


@pytest.mark.parametrize("mode", ["share", "replace", "empty"])
def test_a_person_who_leaves_is_gone_from_the_future_and_stays_in_the_past(w, mode):
    t = w.team()
    w.at += dt.timedelta(days=4)
    past = {(s["day"], s["part"]): w.who(s) for s in w.ok("GET", "/shift/board?from=2026-12-29&days=4")["teams"][0]["slots"]}
    body = {"revision": t["revision"], "from_day": "2027-01-02", "mode": mode, "replace_with": w.ids["dana"] if mode == "replace" else None}
    seen = w.ok("POST", f"/shift/teams/{t['id']}/members/{w.ids['shay']}/leave", json={**body, "dry_run": True})
    choice = [{"team_id": s["team_id"], "day": s["day"], "part": s["part"], "version": s["version"], "user_id": s["suggested_user_id"]} for s in seen["slots"]]
    w.ok("POST", f"/shift/teams/{t['id']}/members/{w.ids['shay']}/leave", json={**body, "dry_run": False, "replacements": choice})
    assert {(s["day"], s["part"]): w.who(s) for s in w.ok("GET", "/shift/board?from=2026-12-29&days=4")["teams"][0]["slots"]} == past
    future = [s for d in ("2027-01-02", "2027-01-30") for s in w.ok("GET", f"/shift/board?from={d}&days=28")["teams"][0]["slots"]]
    assert all("shay" not in w.who(s) for s in future)
    if mode == "replace":
        assert any("dana" in w.who(s) for s in future)
    if mode == "share":
        assert all(s["missing"] == 0 for s in future if s["day"] > "2027-01-17")
    if mode == "empty":
        assert any(s["missing"] for s in future)
    assert w.ids["shay"] not in [m["user_id"] for m in w.ok("GET", f"/shift/teams/{t['id']}")["members"]]
    w.refused("GET", f"/shift/teams/{t['id']}", "shay", 404)


# ---------------------------------------------------------------- swaps

def asked(w, t, day="2026-12-30", part="morning"):
    who = w.who(w.slot(t["id"], day, part)["slot"])[0]
    other = next(u for u in CREW if w.ids[u] in [c["user_id"] for c in w.slot(t["id"], day, part)["can_join"] if c["state"] != "busy"])
    s = w.ok("POST", "/shift/swaps", who, 201, json={"team_id": t["id"], "day": day, "part": part, "to_user_id": w.ids[other]})
    return who, other, s


def test_a_swap_changes_the_slot_only_when_the_other_agrees(w):
    t = w.team()
    who, other, s = asked(w, t)
    assert s["state"] == "waiting" and w.who(w.slot(t["id"])["slot"]) == [who]
    third = next(u for u in CREW if u not in (who, other))
    for u in (who, third, "lior"):
        w.refused("POST", f"/shift/swaps/{s['id']}/answer", u, 403, json={"agree": True})
    w.refused("POST", f"/shift/swaps/{s['id']}/answer", "viki", 404, json={"agree": True})
    assert w.ok("GET", "/shift/access", other)["waiting_swaps"] == 1
    assert w.ok("POST", f"/shift/swaps/{s['id']}/answer", other, json={"agree": True})["state"] == "agreed"
    slot = w.slot(t["id"])["slot"]
    assert w.who(slot) == [other] and slot["people"][0]["via"] == "swap"
    w.refused("POST", f"/shift/swaps/{s['id']}/answer", other, 409, "shift_swap_closed", json={"agree": False})


def test_a_swap_that_was_refused_withdrawn_or_overtaken_changes_nothing(w):
    t = w.team()
    who, other, s = asked(w, t)
    w.ok("POST", f"/shift/swaps/{s['id']}/answer", other, json={"agree": False})
    who, other, s = asked(w, t)
    w.refused("POST", "/shift/swaps", who, 409, "shift_swap_closed", json={"team_id": t["id"], "day": "2026-12-30", "part": "morning", "to_user_id": w.ids[other]})  # one waits already
    w.ok("DELETE", f"/shift/swaps/{s['id']}", who, 200)
    assert w.who(w.slot(t["id"])["slot"]) == [who]
    who, other, s = asked(w, t)
    w.put_slot(t["id"], ["lior"])  # the manager was faster
    w.refused("POST", f"/shift/swaps/{s['id']}/answer", other, 409, "shift_swap_closed", json={"agree": True})
    assert w.who(w.slot(t["id"])["slot"]) == ["lior"]


def test_nobody_answered_before_the_slot_began(w):
    t = w.team()
    _who, other, s = asked(w, t)
    w.at += dt.timedelta(days=1)
    assert next(x for x in w.ok("GET", "/shift/board?from=2026-12-27")["swaps"] if x["id"] == s["id"])["state"] == "expired"
    w.refused("POST", f"/shift/swaps/{s['id']}/answer", other, 409, "shift_swap_closed", json={"agree": True})


def test_only_the_person_in_the_slot_or_the_manager_asks(w):
    t = w.team()
    who = w.who(w.slot(t["id"])["slot"])[0]
    other = next(u for u in CREW if u != who)
    w.refused("POST", "/shift/swaps", other, 409, "shift_slot_changed", json={"team_id": t["id"], "day": "2026-12-30", "part": "morning", "to_user_id": w.ids["lior"]})
    w.refused("POST", "/shift/swaps", who, 422, json={"team_id": t["id"], "day": "2026-12-30", "part": "morning", "to_user_id": w.ids["viki"]})  # not in the team
    w.ok("POST", "/shift/swaps", "lior", 201, json={"team_id": t["id"], "day": "2026-12-30", "part": "morning", "from_user_id": w.ids[who], "to_user_id": w.ids[other]})


# ---------------------------------------------------------------- people, messages

def test_people_say_how_an_alert_reaches_them_and_the_number_is_never_shown(w):
    w.numbers()
    t = w.team()
    w.ok("POST", f"/shift/people/{w.ids['shay']}/whatsapp", "lior", json={"phone": "050-555-0154"})
    get = lambda u: next(p for p in w.ok("GET", f"/shift/people?team_id={t['id']}", u)["people"] if p["user_id"] == w.ids["shay"])  # noqa: E731
    p = get("lior")
    assert (p["whatsapp_masked"], p["reach"], p["app"]) == ("····54", "none", False) and p["whatsapp"] in ("waiting", "off")
    assert get("noa")["whatsapp_masked"] is None
    for u in (None, "lior", "noa", "shay"):
        assert "5550154" not in w.call("GET", f"/shift/people/{w.ids['shay']}", u).text
    assert all("5550154" not in str(r) for r in w.rows("SELECT * FROM audit_log"))


def test_a_number_before_whatsapp_was_ever_switched_on_is_told_in_plain_words(w):
    w.team()
    w.refused("POST", f"/shift/people/{w.ids['shay']}/whatsapp", "lior", 409, "shift_whatsapp_off", json={"phone": "050-555-0154"})


def test_a_manager_cannot_turn_somebodys_messages_to_another_number(w):
    w.numbers()
    w.team()
    path = f"/shift/people/{w.ids['shay']}/whatsapp"
    w.ok("POST", path, "lior", json={"phone": "050-555-0154"})
    w.refused("POST", path, "lior", 409, "shift_phone_exists", json={"phone": "050-555-0199"})
    w.ok("POST", path, "lior", json={})  # asks again
    w.refused("POST", path, "noa", 403, json={"phone": "050-555-0154"})
    w.refused("POST", f"/shift/people/{w.ids['viki']}/whatsapp", "lior", 404, json={"phone": "050-555-0111"})
    w.refused("POST", f"/shift/people/{w.ids['noa']}/whatsapp", "lior", 422, json={"phone": "12"})
    assert w.ok("GET", "/me/notify-whatsapp", "shay")["opted_in"] is False  # the consent stays the person's own


def test_another_number_for_a_person_asks_what_the_ticket_settings_ask(w, monkeypatch):
    from smplwise.services import step_up

    w.numbers()
    w.team()
    path, asked = f"/shift/people/{w.ids['shay']}/whatsapp", []
    monkeypatch.setattr(step_up, "on_grant", lambda conn, principal, permission: asked.append(permission))
    w.ok("POST", path, "lior", json={"phone": "050-555-0154"})
    w.refused("POST", path, "lior", 409, "shift_phone_exists", json={"phone": "050-555-0199"})
    assert "tickets.configure" not in asked
    w.ok("POST", path, json={"phone": "050-555-0199"})
    assert "tickets.configure" in asked


def test_another_number_is_refused_before_anything_is_written(w):
    w.numbers()
    w.team()
    path = f"/shift/people/{w.ids['shay']}/whatsapp"
    kept = lambda: w.rows("SELECT phone_e164 FROM ticket_contacts WHERE user_id = ?", w.ids["shay"])  # noqa: E731
    w.ok("POST", path, "lior", json={"phone": "050-555-0154"})
    for blank in ("", "  ", "-", "( )"):  # an empty number takes the kept one off
        w.refused("POST", path, None, 422, json={"phone": blank})
    w.run("UPDATE ticket_contacts SET active = 0 WHERE user_id = ?", w.ids["shay"])
    w.refused("POST", path, "lior", 409, "shift_phone_exists", json={"phone": "050-555-0199"})
    w.refused("POST", path, None, 422, json={"phone": "050-555-0199"})
    assert kept() == [{"phone_e164": "972505550154"}]


def test_the_number_to_call_is_for_the_same_shift_and_the_manager_and_is_written_down(w):
    w.numbers()
    t = w.team(parts=[{**PARTS[0], "need": 2}])
    a, b = w.who(w.slot(t["id"], "2026-12-29")["slot"])
    w.ok("POST", f"/shift/people/{w.ids[b]}/whatsapp", "lior", json={"phone": "050-555-0154"})
    assert w.ok("POST", f"/shift/people/{w.ids[b]}/call", a) == {"tel": "+972505550154"}
    off = next(u for u in CREW if u not in (a, b))
    w.refused("POST", f"/shift/people/{w.ids[b]}/call", off, 403)
    w.refused("POST", f"/shift/people/{w.ids[a]}/call", "lior", 409, "no_address")
    assert len(w.audit("shift.phone.view")) == 1


def test_people_are_told_what_changed_for_them_and_only_them(w):
    t = w.team()
    w.run("DELETE FROM notifications")
    old = w.who(w.slot(t["id"])["slot"])[0]
    new = next(u for u in CREW if u != old)
    w.put_slot(t["id"], [new], user="lior")
    told = {r["user_id"]: r["source"] for r in w.rows("SELECT r.user_id, n.source FROM notification_recipients r JOIN notifications n ON n.id = r.notification_id WHERE n.source LIKE 'shift.%'")}
    assert told == {w.ids[old]: "shift.changed", w.ids[new]: "shift.assigned"}
    assert w.slot(t["id"])["tells"] is True and w.slot(t["id"], "2027-03-01")["tells"] is False  # so far ahead nobody is told
    s = w.ok("GET", "/shift/settings")
    w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "tell_changes": False})
    w.run("DELETE FROM notifications")
    assert w.put_slot(t["id"], [old])["tells"] is False
    assert w.rows("SELECT * FROM notifications WHERE source LIKE 'shift.%'") == []


def test_every_change_is_written_down_without_names_or_text(w):
    t = w.team()
    w.put_slot(t["id"], ["omer"], user="lior")
    row = w.audit("shift.slot.update")[0]
    assert row["resource_id"] == t["id"] and row["details"]["day"] == "2026-12-30" and row["details"]["part"] == "morning"
    assert w.audit("shift.team.create")
