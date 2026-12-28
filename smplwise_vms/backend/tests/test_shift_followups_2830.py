"""SHIFT-FOLLOWUPS-2830 (docs/changes/SHIFT-FOLLOWUPS-2830.md): a slot far ahead, the number of open requests to swap, and urgent requests that are not of the shift."""
from __future__ import annotations

import datetime as dt

import pytest
from shift_world_2820 import CREW, World

TODAY = dt.date(2026, 12, 29)
FAR = "far_ahead"


@pytest.fixture()
def w(settings, monkeypatch) -> World:
    return World(settings, monkeypatch)


def day(n: int) -> str:
    return (TODAY + dt.timedelta(days=n)).isoformat()


def codes(answer) -> list[str]:
    return [x["code"] for x in answer["warnings"]]


# ---------------------------------------------------------------- 1. a slot more than a year ahead

def test_a_change_more_than_a_year_ahead_is_saved_with_a_warning(w):
    t = w.team()
    assert FAR not in codes(w.put_slot(t["id"], ["omer"], day=day(366)))
    got = w.put_slot(t["id"], ["omer"], day=day(367))
    assert w.who(got["slot"]) == ["omer"]  # never a refusal
    assert [x for x in got["warnings"] if x["code"] == FAR] == [
        {"code": FAR, "user_id": None, "name": None, "team_id": t["id"], "day": day(367), "part": "morning", "hours": None, "count": None}]
    assert w.who(w.slot(t["id"], day(367))["slot"]) == ["omer"]


def test_the_manager_sees_the_warning_before_saving_and_a_worker_does_not(w):
    t = w.team()
    assert FAR in codes(w.slot(t["id"], day(400), user="lior"))
    assert FAR not in codes(w.slot(t["id"], day(400), user="shay"))
    assert FAR in codes(w.put_slot(t["id"], ["omer"], day=day(400), user="lior", apply="onward"))


# ---------------------------------------------------------------- 2. open requests to swap

def own(w, t, who: str, count: int, start: int = 1) -> list[tuple[str, str]]:
    """The next slots of a person, each in its own day."""
    out, n = [], start
    while len(out) < count:
        out += [(day(n), p) for p in ("morning", "evening", "night") if who in w.who(w.slot(t["id"], day(n), p)["slot"])]
        n += 1
    return out[:count]


def ask(w, t, who: str, slot: tuple[str, str], status: int = 201, user: str | None = None, **more):
    d, part = slot
    busy = w.who(w.slot(t["id"], d, part)["slot"])
    other = next(u for u in CREW if u not in busy)
    r = w.call("POST", "/shift/swaps", user or who, json={"team_id": t["id"], "day": d, "part": part, "to_user_id": w.ids[other], **more})
    assert r.status_code == status, (r.status_code, r.text)
    return r.json()


def limit(w, n: int) -> None:
    s = w.ok("GET", "/shift/settings")
    w.ok("PUT", "/shift/settings", json={"revision": s["revision"], "swaps": {"max_open": n}})


def test_a_person_has_ten_open_requests_and_the_eleventh_waits(w):
    t = w.team()
    slots = own(w, t, "shay", 11)
    first = [ask(w, t, "shay", s) for s in slots[:10]][0]
    before = len(w.rows("SELECT id FROM notifications"))
    assert ask(w, t, "shay", slots[10], 409)["code"] == "shift_swap_limit"
    assert len(w.rows("SELECT id FROM shift_swaps")) == 10 and len(w.rows("SELECT id FROM notifications")) == before  # nobody was told
    w.ok("DELETE", f"/shift/swaps/{first['id']}", "shay")
    ask(w, t, "shay", slots[10])


def test_an_answer_or_the_hour_of_the_slot_makes_room(w):
    t = w.team()
    limit(w, 1)
    a, b, c = own(w, t, "shay", 3)
    s = ask(w, t, "shay", a)
    ask(w, t, "shay", b, 409)
    w.ok("POST", f"/shift/swaps/{s['id']}/answer", next(u for u in CREW if w.ids[u] == s["to_user"]["user_id"]), json={"agree": False})
    ask(w, t, "shay", b)
    ask(w, t, "shay", c, 409)
    w.at = dt.datetime.combine(dt.date.fromisoformat(b[0]) + dt.timedelta(days=1), dt.time(12), dt.timezone.utc)  # nobody answered, and the slot began
    ask(w, t, "shay", own(w, t, "shay", 1, start=(w.at.date() - TODAY).days + 1)[0])


def test_the_limit_is_of_a_person_over_all_teams_and_of_nobody_else(w):
    t, other = w.team(), w.team(name="ניקיון")
    limit(w, 1)
    ask(w, t, "shay", own(w, t, "shay", 1)[0])
    ask(w, other, "shay", own(w, other, "shay", 1, start=8)[0], 409)
    ask(w, t, "noa", own(w, t, "noa", 1)[0])


def test_what_the_manager_asks_is_not_limited_and_does_not_count_for_the_worker(w):
    t = w.team()
    limit(w, 1)
    slots = own(w, t, "shay", 4)
    for s in slots[:3]:
        ask(w, t, "shay", s, user="lior", from_user_id=w.ids["shay"])
    ask(w, t, "shay", slots[3])


def test_the_limit_is_a_setting(w):
    s = w.ok("GET", "/shift/settings")
    assert s["swaps"] == {"max_open": 10} and s["ranges"]["swaps_open"] == [1, 100]
    for wrong in (0, 101, True, "5", 2.5):
        w.refused("PUT", "/shift/settings", None, 422, json={"revision": s["revision"], "swaps": {"max_open": wrong}})
    limit(w, 3)
    assert w.ok("GET", "/shift/settings")["swaps"] == {"max_open": 3}
    assert w.audit("shift.settings.update")[-1]["details"]["changed"] == ["swaps.max_open"]
    w.run("UPDATE settings SET value = '{\"swaps\": {\"max_open\": 0}}' WHERE key = 'shift.settings'")  # a stored value that does not fit
    assert w.ok("GET", "/shift/settings")["swaps"] == {"max_open": 10}


# ---------------------------------------------------------------- 3. requests of residents are not alerts of the shift

def test_a_service_request_is_no_alert_of_a_shift():
    """Do not connect one before reading "Urgent requests" in docs/changes/SHIFT-FOLLOWUPS-2830.md. A phone that rang for a request while it waited for approval
    does not ring again when it is approved (`_rung_before` in services/notify_channels.py). The shift would read that as a person who was not reached and call
    the backup at once. Whoever connects them handles the skipped ring first, tests it, and only then changes this test."""
    from smplwise.services.notify_policy import BY_KEY
    from smplwise.services.shifts.alerts import KIND_SOURCES, kind_of

    requests = [s for s in BY_KEY if s.startswith("ticket.")]
    assert "ticket.new_unassigned" in requests
    assert [s for s in requests if kind_of(s)] == []
    assert [s for names in KIND_SOURCES.values() for s in names if s.startswith("ticket")] == []
