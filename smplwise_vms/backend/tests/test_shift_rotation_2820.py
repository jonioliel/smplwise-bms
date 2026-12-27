"""SHIFT-ROSTER-2820 (docs/changes/SHIFT-AREA-2820.md, sections 4 and 5): the pure part - when a slot begins and ends, and who stands where.

The night the clock moves, a slot across midnight, a rotation that gives rest between two parts, fewer people than places, and the change
"from here on" that must give exactly what was asked on its day and leave the other parts alone."""
from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

import pytest

from smplwise.services.shifts import clock, rotation

TZ = ZoneInfo("Asia/Jerusalem")
PARTS = [{"key": "morning", "start": "07:00", "end": "15:00", "need": 3}, {"key": "evening", "start": "15:00", "end": "23:00", "need": 2},
         {"key": "night", "start": "23:00", "end": "07:00", "need": 1}]
NINE = list("ABCDEFGHI")
DAY = dt.date(2026, 12, 27)


def pattern(parts=PARTS, order=NINE, rotate=2, days=range(7), anchor=DAY):
    return {"parts": parts, "order": list(order), "rotate_days": rotate, "days": list(days), "anchor_day": anchor.isoformat()}


def hours(day: str, start: str, end: str) -> float:
    a, b = clock.span(dt.date.fromisoformat(day), start, end, TZ)
    return (b - a).total_seconds() / 3600


# ---------------------------------------------------------------- time

def test_a_part_that_ends_before_it_starts_ends_on_the_next_day():
    a, b = clock.span(dt.date(2026, 12, 31), "23:00", "07:00", TZ)
    assert (a.isoformat(), b.isoformat()) == ("2026-12-31T21:00:00+00:00", "2027-01-01T05:00:00+00:00")
    assert hours("2026-12-31", "08:00", "08:00") == 24


def test_the_night_the_clock_moves_has_seven_or_nine_real_hours_and_no_gap():
    # Israel: 2026-03-27 02:00 -> 03:00, 2026-10-25 02:00 -> 01:00
    assert hours("2026-03-26", "23:00", "07:00") == 7
    assert hours("2026-10-24", "23:00", "07:00") == 9
    for day in ("2026-03-26", "2026-03-27", "2026-10-24", "2026-10-25"):
        d = dt.date.fromisoformat(day)
        for border in ("01:30", "02:30", "07:00"):
            assert clock.span(d, "23:00", border, TZ)[1] == clock.span(d + dt.timedelta(days=1), border, "15:00", TZ)[0]


def test_a_local_time_that_does_not_exist_is_the_instant_the_clock_jumped_over_it():
    assert clock.instant(dt.date(2026, 3, 27), "02:30", TZ).astimezone(TZ).strftime("%H:%M") == "03:30"
    first = clock.instant(dt.date(2026, 10, 25), "01:30", TZ)
    assert first.isoformat() == "2026-10-24T22:30:00+00:00"  # the first of the two


def test_a_span_is_never_negative_or_empty_even_inside_the_missing_hour():
    assert hours("2026-03-27", "02:15", "02:45") == 0.5
    assert hours("2026-03-27", "02:30", "03:15") > 0


# ---------------------------------------------------------------- rotation

def test_every_part_gets_its_number_and_nobody_stands_twice_on_a_day():
    p = pattern()
    for i in range(40):
        got = rotation.people_on(p, DAY + dt.timedelta(days=i))
        assert {k: len(v) for k, v in got.items()} == {"morning": 3, "evening": 2, "night": 1}
        assert len({u for v in got.values() for u in v}) == 6


def test_the_work_is_shared_equally_over_a_full_round():
    p, count = pattern(), dict.fromkeys(NINE, 0)
    for i in range(18):  # 9 places, 2 days each
        for people in rotation.people_on(p, DAY + dt.timedelta(days=i)).values():
            for u in people:
                count[u] += 1
    assert set(count.values()) == {12}


def test_with_free_places_nobody_goes_from_a_night_to_a_morning():
    p = pattern()
    for rotate in (1, 2, 7):
        p["rotate_days"] = rotate
        for i in range(70):
            today, tomorrow = (rotation.people_on(p, DAY + dt.timedelta(days=i + k)) for k in (0, 1))
            assert not set(today["night"]) & set(tomorrow["morning"])


def test_one_long_duty_follows_the_order_of_the_list():
    p = pattern([{"key": "day", "start": "08:00", "end": "08:00", "need": 1}], "ABCD", rotate=2)
    assert [rotation.people_on(p, DAY + dt.timedelta(days=i))["day"][0] for i in range(9)] == list("AABBCCDDA")


def test_fewer_people_than_places_leaves_places_open_and_never_doubles_a_person():
    p = pattern(order="AB")
    for i in range(20):
        got = [u for v in rotation.people_on(p, DAY + dt.timedelta(days=i)).values() for u in v]
        assert len(got) == len(set(got)) <= 2
    assert rotation.people_on(pattern(order=[None, None]), DAY) == {"morning": [], "evening": [], "night": []}


def test_a_day_that_is_not_in_the_pattern_has_no_slots():
    p = pattern(days=[0, 1, 2, 3, 4])
    assert rotation.people_on(p, dt.date(2027, 1, 1)) == {}  # Friday
    assert rotation.people_on(p, dt.date(2027, 1, 3))  # Sunday = 0


# ---------------------------------------------------------------- from here on

@pytest.mark.parametrize("offset", [0, 1, 5, 12])
def test_a_replacement_from_here_on_gives_exactly_what_was_asked_and_leaves_the_rest(offset):
    p, day = pattern(), DAY + dt.timedelta(days=offset)
    before = rotation.people_on(p, day)
    free = next(u for u in NINE if all(u not in v for v in before.values()))
    want = [*before["morning"][:2], free]
    after = rotation.onward(p, day, "morning", want, 3)
    now = rotation.people_on(after, day)
    assert set(now["morning"]) == set(want) and now["evening"] == before["evening"] and now["night"] == before["night"]
    assert sorted(after["order"]) == NINE


def test_a_bigger_number_from_here_on_adds_a_place_and_keeps_everybody_else():
    p = pattern()
    before = rotation.people_on(p, DAY)
    after = rotation.onward(p, DAY, "morning", [*before["morning"], "Z"], 4)
    now = rotation.people_on(after, DAY)
    assert set(now["morning"]) == {*before["morning"], "Z"} and now["evening"] == before["evening"] and now["night"] == before["night"]
    assert sorted(after["order"]) == [*NINE, "Z"] and after["parts"][0]["need"] == 4
    assert p["parts"][0]["need"] == 3  # the old version is not touched


def test_leaving_the_slot_from_here_on_leaves_an_open_place():
    p = pattern()
    before = rotation.people_on(p, DAY)
    gone = before["morning"][0]
    after = rotation.onward(p, DAY, "morning", before["morning"][1:], 3)
    assert set(rotation.people_on(after, DAY)["morning"]) == set(before["morning"][1:])
    assert after["order"].count(None) == 1 and gone not in after["order"]


def test_a_smaller_number_from_here_on_makes_the_person_free():
    p = pattern()
    before = rotation.people_on(p, DAY)
    after = rotation.onward(p, DAY, "morning", before["morning"][1:], 2)
    assert set(rotation.people_on(after, DAY)["morning"]) == set(before["morning"][1:]) and sorted(after["order"]) == NINE


def test_without_a_person_closes_the_place_and_keeps_the_others_where_they_stand():
    p = pattern()
    before = rotation.people_on(p, DAY)
    free = next(u for u in NINE if all(u not in v for v in before.values()))
    after = rotation.without(p, DAY, free)
    assert free not in after["order"] and len(after["order"]) == 8
    now = rotation.people_on(after, DAY)
    assert {k: set(v) for k, v in now.items()} == {k: set(v) for k, v in before.items()}


def test_the_change_keeps_the_middle_of_a_turn():
    """A turn of two days is not cut by a change on its second day: the next turn begins when it would have begun."""
    p = pattern([{"key": "day", "start": "08:00", "end": "08:00", "need": 1}], "ABCD", rotate=2)
    after = rotation.onward(p, DAY + dt.timedelta(days=1), "day", ["C"], 1)
    assert [rotation.people_on(after, DAY + dt.timedelta(days=i))["day"][0] for i in range(1, 6)] == ["C", "B", "B", "A", "A"]
