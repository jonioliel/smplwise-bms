"""SHIFT-ROSTER-2820: the end of a shift by whoever is on it, without `reports.shift` (docs/changes/SHIFT-AREA-2820.md, "The end of a shift")."""
from __future__ import annotations

import datetime as dt

import pytest
from conftest import bind
from shift_world_2820 import World

BODY = {"notes": "הכול שקט"}
SECRET = "הקוד של הכספת הוחלף"


@pytest.fixture()
def w(settings, monkeypatch) -> World:
    return World(settings, monkeypatch)


def crew(w: World, *people: str, name: str = "אבטחה", need: int = 1, **kw) -> str:
    """A team whose shift runs all day with exactly these people."""
    part = {"key": "day", "name": "", "start": "07:00", "end": "07:00", "need": max(need, len(people))}
    kw.setdefault("backup", "dana")
    return w.team(name=name, order=people, parts=[part], **kw)["id"]


def summary(w: World, on: bool) -> None:
    w.run("INSERT INTO settings(key, value) VALUES ('reports.shift.enabled', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", "true" if on else "false")


def site_handover(w: World) -> str:
    """A handover of the whole site with words that a worker of one team may not read."""
    return w.ok("POST", "/shift-handovers", status=201, json={"start": "8h", "notes": SECRET, "items": [SECRET], "closed": [], "previous_id": None})["handover"]["id"]


def record(w: World, user: str, title: str = "נזילה", team: str | None = None) -> dict:
    return w.ok("POST", "/shift/events", user, 201, json={"title": title, "team_id": team})


def end_by(w: World, who: str) -> None:
    w.ok("PUT", "/shift/settings", json={"revision": w.ok("GET", "/shift/settings")["revision"], "end_by": who})


@pytest.mark.parametrize("on", [True, False])
def test_whoever_is_on_the_shift_ends_it_without_the_right_to_the_summary(w, on):
    """With the summary on, and with it switched off."""
    t = crew(w, "shay")
    summary(w, True)
    site_handover(w)
    summary(w, on)
    a, b = record(w, "shay"), record(w, "shay", "שער תקוע")
    now = w.ok("GET", "/shift/now", "shay")
    assert now["can_end"] and now["teams"][0]["can_end"] and now["teams"][0]["handovers"] == []
    form = w.ok("GET", "/shift/end", "shay")
    assert form["team"] == {"id": t, "name": "אבטחה"} and form["teams"] == [form["team"]] and form["site"] is False
    assert (form["source"], form["from"], form["items"], form["previous_id"]) == ("shift", now["mine"]["from"], [], None)
    assert {e["id"] for e in form["events"]} == {a["id"], b["id"]}
    got = w.ok("POST", "/shift/end", "shay", 201, json={**BODY, "closed_events": [{"id": a["id"], "revision": 1}]})
    h = got["team_handover"]
    assert got["handover"] is None and [e["id"] for e in got["events"]] == [b["id"]]
    assert (h["team_id"], h["part"], h["by"]["user_id"], h["notes"], [e["id"] for e in h["open_events"]]) == (t, "day", w.ids["shay"], "הכול שקט", [b["id"]])
    assert SECRET not in str((now, form, got)) and len(w.rows("SELECT 1 FROM shift_handovers")) == 1  # the chain of the site is not touched
    d = w.audit("shift.end")[0]["details"]
    assert (d["part"], d["closed"], d["left"], d["site"]) == ("day", 1, 1, False) and "הכול שקט" not in str(w.rows("SELECT * FROM audit_log"))


def test_the_next_shift_reads_it_and_another_team_does_not(w):
    t = crew(w, "shay", "noa", manager="lior")
    crew(w, "omer", name="ניקיון", manager="tamar", kinds=("leaks",))
    w.ok("POST", "/shift/end", "shay", 201, json=BODY)
    for u in ("noa", "lior", "dana"):  # the shift, the manager, the backup
        assert w.ok("GET", "/shift/now", u)["teams"][0]["handovers"][0]["notes"] == "הכול שקט"
    other = w.ok("GET", "/shift/now", "omer")
    assert "הכול שקט" not in str(other) and [x["team"]["name"] for x in other["teams"]] == ["ניקיון"]
    for m in ("GET", "POST"):
        w.refused(m, f"/shift/end?team_id={t}" if m == "GET" else "/shift/end", "omer", 404, **({"json": {**BODY, "team_id": t}} if m == "POST" else {}))
    w.at += dt.timedelta(hours=73)
    assert w.ok("GET", "/shift/now", "noa")["teams"][0]["handovers"] == []


def test_the_second_who_ends_does_not_hide_the_words_of_the_first(w):
    """The security review of 2026-12-25."""
    crew(w, "shay", "noa", manager="lior")
    words = lambda u: [h["notes"] for h in w.ok("GET", "/shift/now", u)["teams"][0]["handovers"]]  # noqa: E731
    w.ok("POST", "/shift/end", "shay", 201, json={"notes": "כבל חשוף בחניון"})
    w.at += dt.timedelta(minutes=2)
    w.ok("POST", "/shift/end", "noa", 201, json={"notes": ""})
    assert words("shay") == words("noa") == words("lior") == words("dana") == ["", "כבל חשוף בחניון"]
    w.at += dt.timedelta(days=1)
    w.ok("POST", "/shift/end", "noa", 201, json={"notes": ""})  # the next slot, ended early
    assert words("noa") == ["", "", "כבל חשוף בחניון"]
    w.at += dt.timedelta(days=1)
    w.ok("POST", "/shift/end", "noa", 201, json={"notes": "שקט"})
    assert words("noa") == ["שקט", ""]


def test_a_worker_never_reads_the_handovers_of_the_site(w):
    crew(w, "shay")
    summary(w, True)
    hid = site_handover(w)
    for path in ("/shift-handovers/current", "/shift-handovers", f"/shift-handovers/{hid}"):
        w.refused("GET", path, "shay", 403)
    w.refused("POST", "/shift-handovers", "shay", 403, json={"start": "8h", "notes": "", "items": [], "closed": [], "previous_id": hid})
    w.refused("POST", "/shift/end", "shay", 422, json={**BODY, "items": ["משהו"]})
    w.refused("POST", "/shift/end", "shay", 422, json={**BODY, "closed": [SECRET]})  # and cannot guess what stands in them


def test_only_while_they_are_on_it(w):
    t = w.team(order=("shay", "noa"), parts=[{"key": "morning", "name": "", "start": "07:00", "end": "15:00", "need": 1}, {"key": "evening", "name": "", "start": "15:00", "end": "23:00", "need": 1}])["id"]
    first = w.who(w.ok("GET", "/shift/now")["teams"][0]["slot"])[0]
    second = "noa" if first == "shay" else "shay"
    assert not w.ok("GET", "/shift/now", second)["can_end"]
    w.refused("POST", "/shift/end", second, 409, "shift_not_running", json={**BODY, "team_id": t})
    assert w.call("POST", "/shift/end", second, json=BODY).status_code in (403, 404)
    w.at += dt.timedelta(minutes=56)  # 15:01
    assert not w.ok("GET", "/shift/now", first)["can_end"]
    w.refused("POST", "/shift/end", first, 409, "shift_not_running", json={**BODY, "team_id": t})
    assert w.ok("POST", "/shift/end", second, 201, json=BODY)["team_handover"]["part"] == "evening"
    assert w.rows("SELECT by_user_id FROM shift_team_handovers") == [{"by_user_id": w.ids[second]}]


def test_the_setting_leaves_it_to_the_manager_and_the_authorised(w):
    t = crew(w, "shay", "noa", manager="lior")
    summary(w, True)
    end_by(w, "manager")
    assert w.audit("shift.settings.update")[-1]["details"]["after"] == {"end_by": "manager"}
    assert not w.ok("GET", "/shift/now", "shay")["can_end"]
    w.refused("GET", f"/shift/end?team_id={t}", "shay", 403)
    w.refused("POST", "/shift/end", "shay", 403, json={**BODY, "team_id": t})
    w.refused("POST", "/shift/end", "shay", 403, json=BODY)
    assert w.ok("GET", "/shift/now", "lior")["can_end"]  # the manager, who is not on the shift
    assert w.ok("POST", "/shift/end", "lior", 201, json=BODY)["team_handover"]["by"]["user_id"] == w.ids["lior"]
    bind(w.c, w.settings, "noa", "operator", "installation", "*")  # may end the shift of the whole site, as before
    assert w.ok("GET", "/shift/now", "noa")["can_end"]
    got = w.ok("POST", "/shift/end", "noa", 201, json={**BODY, "start": "8h"})
    assert got["handover"]["notes"] == got["team_handover"]["notes"] == "הכול שקט"
    w.refused("PUT", "/shift/settings", None, 422, json={"revision": w.ok("GET", "/shift/settings")["revision"], "end_by": "members"})


def test_who_holds_the_right_to_the_site_and_is_on_no_shift_writes_what_they_wrote_before(w):
    t = crew(w, "shay")
    summary(w, True)
    form = w.ok("GET", "/shift/end")
    assert form["team"] is None and form["site"] and [x["id"] for x in form["teams"]] == [t]
    got = w.ok("POST", "/shift/end", status=201, json={"start": "8h", "notes": "אתר", "items": ["שער"], "closed": [], "previous_id": None})
    assert got["handover"]["items"] == ["שער"] and got["team_handover"] is None and w.rows("SELECT 1 FROM shift_team_handovers") == []
    assert "שער" not in str(w.ok("GET", "/shift/now", "shay"))


def test_items_of_the_site_do_not_reach_the_team(w):
    crew(w, "noa", "shay")
    summary(w, True)
    hid = site_handover(w)
    bind(w.c, w.settings, "noa", "operator", "installation", "*")
    form = w.ok("GET", "/shift/end", "noa")
    assert form["site"] and form["items"] == [SECRET] and form["team"]
    w.ok("POST", "/shift/end", "noa", 201, json={**BODY, "start": "8h", "items": [SECRET], "previous_id": hid})
    seen = w.ok("GET", "/shift/now", "shay")
    assert seen["teams"][0]["handovers"][0]["notes"] == "הכול שקט" and SECRET not in str(seen)


def test_a_disabled_person_and_a_person_of_no_team_end_nothing(w):
    crew(w, "shay")
    assert w.call("POST", "/shift/end", "viki", json=BODY).status_code in (403, 404)
    w.run("UPDATE users SET active = 0 WHERE id = ?", w.ids["shay"])
    assert w.call("POST", "/shift/end", "shay", json=BODY).status_code >= 400
    assert w.rows("SELECT 1 FROM shift_team_handovers") == []


def test_pressing_twice_writes_one(w):
    crew(w, "shay")
    e = record(w, "shay")
    w.ok("POST", "/shift/end", "shay", 201, json=BODY)
    w.refused("POST", "/shift/end", "shay", 409, "shift_handover_too_soon", json={**BODY, "closed_events": [{"id": e["id"], "revision": 1}]})
    assert w.ok("GET", f"/shift/events/{e['id']}", "shay")["state"] == "open" and len(w.rows("SELECT 1 FROM shift_team_handovers")) == 1


def test_closing_in_it_follows_the_setting_of_closing(w):
    crew(w, "shay")
    e = record(w, "shay")
    w.ok("PUT", "/shift/settings", json={"revision": w.ok("GET", "/shift/settings")["revision"], "events": {"close": {"on_shift": False}}})
    w.refused("POST", "/shift/end", "shay", 403, json={**BODY, "closed_events": [{"id": e["id"], "revision": 1}]})
    w.ok("POST", "/shift/end", "shay", 201, json=BODY)


def test_it_takes_nobody_off_the_shift(w):
    """The alerts go on to the people of the plan until the hour of the plan."""
    crew(w, "shay")
    w.ok("POST", "/shift/end", "shay", 201, json=BODY)
    assert w.ok("GET", "/shift/now", "shay")["mine"]["role"] == "shift"


def test_the_words_are_forgotten_with_the_history(w):
    from smplwise.services.shifts import jobs

    crew(w, "shay")
    e = record(w, "shay")
    w.ok("POST", "/shift/end", "shay", 201, json=BODY)
    for days, left in ((300, 1), (100, 0)):
        w.at += dt.timedelta(days=days)
        with w.db.connection() as conn:
            jobs.prune(conn, w.settings.data_dir)
        assert len(w.rows("SELECT 1 FROM shift_team_handovers")) == len(w.rows("SELECT 1 FROM shift_handover_events WHERE event_id = ?", e["id"])) == left
