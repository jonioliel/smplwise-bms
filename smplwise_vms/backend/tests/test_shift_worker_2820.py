"""SHIFT-ROSTER-2820: what a worker does without a manager - asks for a swap, answers one, records an event - and two people who write at once."""
from __future__ import annotations

import threading

import pytest
from conftest import bind, png_bytes
from shift_world_2820 import CREW, World

LATER = "2027-01-20"  # weeks after the board of this week


@pytest.fixture()
def w(settings, monkeypatch) -> World:
    return World(settings, monkeypatch)


def giver(w, t, day="2026-12-30", part="morning") -> str:
    return w.who(w.slot(t["id"], day, part)["slot"])[0]


def absent(w, user, day="2026-12-30") -> None:
    w.run("INSERT INTO shift_absences(id, user_id, from_day, to_day, reason, created_at, created_by) VALUES ('ab1', ?, ?, ?, 'sick', '2026-12-29T10:00:00Z', ?)", w.ids[user], day, day, w.ids["lior"])


def ask(w, t, who, to, day="2026-12-30", part="morning", **kw):
    return w.call("POST", "/shift/swaps", who, json={"team_id": t["id"], "day": day, "part": part, "to_user_id": w.ids[to], **kw})


def on_shift(w, t) -> str:
    return giver(w, t, "2026-12-29", "morning")


# ---------------------------------------------------------------- asking for a swap

def test_a_worker_reads_whom_to_ask_chooses_and_asks(w):
    t = w.team()
    who = giver(w, t)
    got = w.slot(t["id"], user=who)
    assert got["manage"] is False and w.ids[who] not in [c["user_id"] for c in got["can_join"]]
    pick = next(c for c in got["can_join"] if c["state"] != "busy")
    assert pick["name"] and pick["reach"] is None and pick["backup"] is False
    assert ask(w, t, who, next(u for u, i in w.ids.items() if i == pick["user_id"])).status_code == 201
    assert w.slot(t["id"], user=who)["can_join"] == []  # one request at a time


def test_only_the_person_in_a_future_slot_gets_the_list(w):
    t = w.team()
    who = giver(w, t)
    other = next(u for u in CREW if u != who)
    assert w.slot(t["id"], user=other)["can_join"] == []
    w.refused("GET", f"/shift/teams/{t['id']}/slots/2026-12-30/morning", "viki", 404)
    assert w.slot(t["id"], "2026-12-29", "morning", on_shift(w, t))["can_join"] == []  # it runs already


def test_an_absence_cannot_be_told_from_a_shift_at_the_same_time(w):
    t, second = w.team(), w.team("ב")
    who = giver(w, t)
    away, works = [c for c in CREW if c != who][:2]
    absent(w, away)
    w.put_slot(second["id"], [works])
    boss = {c["user_id"]: c["state"] for c in w.slot(t["id"], user="lior")["can_join"]}
    assert boss[w.ids[away]] == "absent" and boss[w.ids[works]] == "busy"
    got = w.slot(t["id"], user=who)["can_join"]
    seen = {c["user_id"]: {k: v for k, v in c.items() if k not in ("user_id", "name")} for c in got}
    assert seen[w.ids[away]] == seen[w.ids[works]] == {"state": "busy", "rest_hours": None, "backup": False, "reach": None}
    busy = [c["name"] for c in got if c["state"] == "busy"]
    assert busy == sorted(busy)
    a, b = ask(w, t, who, away), ask(w, t, who, works)
    same = lambda r: (r.status_code, {k: v for k, v in r.json().items() if k != "correlation_id"})  # noqa: E731
    assert same(a) == same(b) and a.status_code == 422
    assert ask(w, t, "lior", works, from_user_id=w.ids[who]).status_code == 201  # a manager may, and the person decides


def test_who_is_asked_reads_the_short_rest_and_can_agree(w):
    t = w.team()
    who = giver(w, t)
    tired = next(c for c in w.slot(t["id"], user="lior")["can_join"] if c["state"] == "no_rest" and not c["backup"])
    to = next(u for u, i in w.ids.items() if i == tired["user_id"])
    s = ask(w, t, who, to)
    assert s.status_code == 201 and s.json()["warnings"] == []  # not the asker's business
    mine = next(x for x in w.ok("GET", "/shift/board?from=2026-12-27", to)["swaps"] if x["id"] == s.json()["id"])
    assert [(x["code"], x["user_id"], x["hours"]) for x in mine["warnings"]] == [("rest", tired["user_id"], tired["rest_hours"])]
    done = w.ok("POST", f"/shift/swaps/{mine['id']}/answer", to, json={"agree": True})
    assert done["state"] == "agreed" and [x["code"] for x in done["warnings"]] == ["rest"]


def test_who_is_asked_reads_an_overlap_that_came_later_and_can_agree(w):
    t, second = w.team(), w.team("ב")
    who = giver(w, t)
    to = next(u for u in CREW if w.ids[u] in [c["user_id"] for c in w.slot(t["id"], user=who)["can_join"] if c["state"] != "busy"])
    s = ask(w, t, who, to).json()
    w.put_slot(second["id"], [to])
    mine = next(x for x in w.ok("GET", "/shift/board?from=2026-12-27", to)["swaps"] if x["id"] == s["id"])
    assert [x["code"] for x in mine["warnings"]] == ["overlap"]
    assert w.ok("POST", f"/shift/swaps/{s['id']}/answer", to, json={"agree": True})["state"] == "agreed"


def test_a_request_weeks_ahead_is_counted_shown_and_linked(w):
    t = w.team()
    who = giver(w, t, LATER)
    to = next(u for u in CREW if w.ids[u] in [c["user_id"] for c in w.slot(t["id"], LATER, user=who)["can_join"] if c["state"] != "busy"])
    s = ask(w, t, who, to, LATER).json()
    assert w.ok("GET", "/shift/access", to)["waiting_swaps"] == 1
    row = [x for x in w.ok("GET", "/shift/board?from=2026-12-27", to)["swaps"] if x["id"] == s["id"]]
    assert len(row) == 1 and row[0]["can_answer"] is True
    assert len([x for x in w.ok("GET", "/shift/board?from=2027-01-17", to)["swaps"] if x["id"] == s["id"]]) == 1
    assert [x for x in w.ok("GET", "/shift/board?from=2026-12-27", who)["swaps"] if x["id"] == s["id"]] == []  # only what waits for the reader
    assert w.rows("SELECT link FROM notifications WHERE source = 'shift.swap_asked'") == [{"link": "#/shift/board?view=changes&from=2027-01-17"}]


def test_a_request_is_at_most_a_year_ahead(w):
    t = w.team()
    for day, status in (("2027-12-30", 201), ("2027-12-31", 422), ("2099-06-01", 422)):
        got = w.slot(t["id"], day, user="lior")["slot"]["people"][0]["user_id"]
        me = next(u for u, i in w.ids.items() if i == got)
        r = ask(w, t, me, next(u for u in CREW if u != me), day)
        assert r.status_code == status, (day, r.text)


def test_how_an_alert_reaches_a_colleague_is_not_sent_to_a_worker(w):
    t = w.team()
    absent(w, "noa", "2026-12-31")

    def of(reader, person):
        row = next(p for p in w.ok("GET", "/shift/people", reader)["people"] if p["user_id"] == w.ids[person])
        one = w.ok("GET", f"/shift/people/{w.ids[person]}", reader)
        assert {k: one[k] for k in row} == row
        return row, [row[k] for k in ("app", "whatsapp", "reach", "whatsapp_masked")]

    row, ways = of("shay", "noa")
    assert ways == [None] * 4 and (row["absence"]["from_day"], row["absence"]["reason"]) == ("2026-12-31", None)
    assert w.ok("GET", f"/shift/people?team_id={t['id']}", "shay")["whatsapp_connected"] is None
    for reader in ("noa", "lior"):  # the person, the manager
        row, ways = of(reader, "noa")
        assert None not in ways[:3] and row["absence"]["reason"] == "sick"
    assert w.ok("GET", "/shift/people", "lior")["whatsapp_connected"] == 0


def test_a_request_for_a_sunday_opens_the_week_that_begins_with_it(w):
    t = w.team()
    who = giver(w, t, "2027-01-03")
    to = next(u for u in CREW if u != who)
    ask(w, t, "lior", to, "2027-01-03", from_user_id=w.ids[who])
    assert {r["link"] for r in w.rows("SELECT link FROM notifications WHERE source IN ('shift.swap_asked', 'shift.swap_for_you')")} == {"#/shift/board?view=changes&from=2027-01-03"}


# ---------------------------------------------------------------- events

def new_event(w, user, status=201, **kw):
    r = w.call("POST", "/shift/events", user, json={"title": "נזילה ליד המעלית", **kw})
    assert r.status_code == status, r.text
    return r.json()


def test_the_backup_of_one_team_who_runs_another_records_for_that_one(w):
    first, second = w.team(manager="dana", backup="lior"), w.team("ב", manager="lior", backup=None)
    can = {x["team"]["id"]: x["can_record"] for x in w.ok("GET", "/shift/now", "lior")["teams"]}
    assert can == {first["id"]: False, second["id"]: True}
    assert new_event(w, "lior")["team_id"] == second["id"] and new_event(w, "lior", team_id=second["id"])["team_id"] == second["id"]
    new_event(w, "lior", 403, team_id=first["id"])


def test_on_the_shift_of_one_team_and_manager_of_another_when_only_managers_record(w):
    first = w.team(backup=None)
    me = on_shift(w, first)
    second = w.team("ב", manager=me, backup=None, order=[u for u in CREW if u != me])
    s = w.ok("GET", "/shift/settings")
    w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "events": {"record": {"on_shift": False}}})
    assert new_event(w, me)["team_id"] == second["id"]


def test_the_same_request_twice_is_one_event(w):
    t = w.team()
    me = on_shift(w, t)
    a = new_event(w, me, client_request_id="k-1")
    w.ok("PUT", f"/shift/events/{a['id']}", me, json={"revision": 1, "state": "done"})
    b = new_event(w, me, client_request_id="k-1")
    assert b["id"] == a["id"] and b["state"] == "done" and len(w.audit("shift.event.create")) == 1
    assert new_event(w, me, client_request_id="k-2")["id"] != a["id"]
    assert new_event(w, "lior", client_request_id="k-1", team_id=t["id"])["id"] != a["id"]  # another person's key
    new_event(w, me, 422, client_request_id="")
    new_event(w, me, 422, client_request_id="x" * 65)


def test_two_presses_at_once_are_one_event(w):
    me, got = on_shift(w, w.team()), []
    runs = [threading.Thread(target=lambda: got.append(new_event(w, me, client_request_id="k")["id"])) for _ in range(4)]
    [x.start() for x in runs]
    [x.join() for x in runs]
    assert len(got) == 4 and len(set(got)) == 1 and w.rows("SELECT COUNT(*) AS n FROM shift_events") == [{"n": 1}]


def test_an_open_event_is_not_pushed_out_by_handled_ones(w):
    t = w.team()
    me = on_shift(w, t)
    old = new_event(w, me)
    w.run("UPDATE shift_events SET at = '2026-12-01T08:00:00Z' WHERE id = ?", old["id"])
    for n in range(60):
        w.run("INSERT INTO shift_events(id, team_id, title, at, state, created_at, created_by, closed_at, closed_by) VALUES (?, ?, 'x', '2026-12-29T09:00:00Z', 'done', '2026-12-29T09:00:00Z', ?, ?, ?)",
              f"d{n:02}", t["id"], w.ids[me], f"2026-12-29T10:{n:02}:00Z", w.ids[me])
    got = w.ok("GET", "/shift/now", me)["events"]
    assert got["open"] == 1 and got["items"][0]["id"] == old["id"] and [x["id"] for x in got["items"][1:3]] == ["d59", "d58"] and len(got["items"]) == 51


def test_an_old_event_at_a_place_that_is_gone_is_edited_and_closed(w):
    tree, t = w.tree(), w.team()
    me = on_shift(w, t)
    place = {"type": "building", "id": tree["building"]}
    e = new_event(w, me, place=place)
    w.run("UPDATE shift_events SET at = '2026-12-20T08:00:37Z' WHERE id = ?", e["id"])
    w.run("UPDATE buildings SET deleted_at = '2026-12-28T00:00:00Z' WHERE id = ?", tree["building"])
    x = w.ok("PUT", f"/shift/events/{e['id']}", "lior", json={"revision": 1, "title": "תוקן", "at": "2026-12-20T08:00:37Z", "place": place})
    assert x["title"] == "תוקן" and x["at"] == "2026-12-20T08:00:37Z" and x["place"]["id"] == tree["building"]
    x = w.ok("PUT", f"/shift/events/{e['id']}", "lior", json={"revision": 2, "at": "2026-12-20T08:00:00Z", "place": place, "state": "done"})
    assert x["state"] == "done" and x["at"] == "2026-12-20T08:00:37Z"
    w.refused("PUT", f"/shift/events/{e['id']}", "lior", 422, json={"revision": 3, "at": "2026-12-20T09:00:00Z"})
    w.refused("PUT", f"/shift/events/{e['id']}", "lior", 422, json={"revision": 3, "place": {"type": "floor", "id": tree["building"]}})
    assert w.ok("PUT", f"/shift/events/{e['id']}", "lior", json={"revision": 3, "place": None})["place"] is None


def test_a_photo_over_a_change_of_somebody_else_is_refused(w):
    t = w.team()
    e = new_event(w, on_shift(w, t))
    file = {"file": ("x.png", png_bytes(64, 48), "image/png")}
    path = f"/shift/events/{e['id']}/photo"
    assert w.ok("POST", f"{path}?revision=1", "lior", files=file)["revision"] == 2
    w.refused("POST", f"{path}?revision=1", "lior", 409, "shift_event_changed", files=file)
    assert w.ok("GET", f"/shift/events/{e['id']}", "lior")["revision"] == 2
    w.refused("PUT", f"/shift/events/{e['id']}", "lior", 409, "shift_event_changed", json={"revision": 1, "title": "אחר"})


# ---------------------------------------------------------------- who sees the area

def test_a_team_the_operator_may_not_read_shows_no_area_and_the_summary_stays(w):
    tree = w.tree()
    other = w.ok("POST", f"/sites/{tree['site']}/buildings", None, 201, json={"name": "מבנה ב"})["id"]
    bind(w.c, w.settings, "viki", "operator", "building", tree["building"])
    w.team(place={"type": "building", "id": other})
    got = w.ok("GET", "/shift/access", "viki")
    assert (got["show"], got["tabs"], got["teams"]) == (False, [], 0)
    w.run("INSERT INTO settings(key, value) VALUES ('reports.shift.enabled', 'true') ON CONFLICT(key) DO UPDATE SET value = 'true'")
    got = w.ok("GET", "/shift/access", "viki")
    assert (got["show"], got["tabs"], got["teams"]) == (True, ["now"], 0)
    w.ok("GET", "/shift-handovers/current", "viki")
    w.team("ב", place={"type": "building", "id": tree["building"]})
    got = w.ok("GET", "/shift/access", "viki")
    assert (got["show"], got["tabs"], got["teams"]) == (True, ["now", "board", "team"], 1)
