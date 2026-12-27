"""OPENING-READING-CORRECTED-2830: the opening reading of a meter is typed in the draft of a corrected bill, after the bill itself was issued.

The world of test_late_meter_bill_2820.py: the main meter uses 1 an hour, and the sub meter that is taken off it 0.4. The first bill has the hours 0 to 240 and
the second 240 to 480. A sub meter that reports from hour R on is taken off from R only, so the first bill has 240 - 0.4 * (240 - R) hours until somebody types
what the sub meter showed when the period began, and 144 with it (2,400 and 1,440 kWh, 12.000 and 7.200 cubic metres). Invented names and numbers."""
from __future__ import annotations

import pytest
from bill_ratio_story_2790 import account as energy_account
from test_bill_removed_and_back_2800 import SECOND, TZ, energy_app, water_app, world  # noqa: F401 - fixtures
from test_late_meter_bill_2820 import LAST, REPORTS, iso, w  # noqa: F401 - fixtures
from test_water_billing_s3 import account as water_account

from smplwise.services import energy_store as st

EARLY = 100  # the sub meter reports from inside the first bill


@pytest.fixture()
def early(w):  # noqa: F811
    """The sub meter was added in the days of the first bill, so its opening reading adds nothing to the second one."""
    added, t = iso(w.start + EARLY * 3600 - 1800), "energy" if w.q == "kwh" else "water"
    with w.db.connection() as conn:
        conn.execute(f"UPDATE {t}_meters SET created_at = ? WHERE id = ?", (added, w.sub))
        conn.execute(f"UPDATE {t}_meter_epochs SET started_at = ? WHERE meter_id = ?", (added, w.sub))
    w.until(LAST)
    report(w, EARLY)
    return w


def report(w, since: int) -> None:  # noqa: F811
    for h in range(since, LAST + 1):
        w.store.apply([st.Sample(w.sub, w.start + h * 3600, w.sub_base + h * w.sub_hour, w.limit)], TZ)


def typed(w, *, hour: int = 0, shows: int | None = None, corrected: bool = True, dry: bool = False):  # noqa: F811
    """Types at `hour` what the sub meter showed at the hour `shows`."""
    raw = w.sub_base + (hour if shows is None else shows) * w.sub_hour
    value, unit = (raw / 1000, "kWh") if w.q == "kwh" else (raw / 1_000_000, "m3")
    return w.c.post(f"{w.api}/meters/{w.sub}/manual-readings",
                    json={"read_at": iso(w.start + hour * 3600), "value": str(value), "unit": unit, "corrected_bill": corrected, "dry_run": dry})


def said(r) -> tuple:
    """(what the reading does, why, the other bill), whether it was taken or refused."""
    body = r.json()
    if r.status_code == 422:
        return "refused", body["details"].get("reason"), body["details"].get("other_bill")
    assert r.status_code == 200, r.text
    kept = body.get("reading") or body
    return kept["effect"], kept.get("effect_reason") or kept.get("reason"), body["other_bill"]


COUNTS = ("allocation", "head_gap", None)


def rows(w) -> list[tuple]:  # noqa: F811
    t = "energy_meter_manual_readings" if w.q == "kwh" else "water_meter_manual_readings"
    with w.db.connection(mode="read") as conn:
        return [(r["effect"], r["void_reason"]) for r in conn.execute(f"SELECT effect, void_reason FROM {t} WHERE meter_id = ? ORDER BY rowid", (w.sub,))]


def total(w, a: int = 0, b: int = EARLY) -> int:  # noqa: F811
    return w.store.consumption(w.sub, w.start + a * 3600, w.start + b * 3600, tz=TZ, interval_floor=None)["wh"] or 0


def sub_account(w) -> str:  # noqa: F811
    """The sub meter has a customer of its own."""
    if w.q == "kwh":
        return energy_account(w.c, "the tenant", "[tenant]", w.tariff)
    return water_account(w.c, w.ids, "the tenant", {"m": w.sub})["id"]


def test_the_corrected_bill_begins_where_the_period_begins(early):
    w = early  # noqa: F811
    first = w.issue(w.draft())
    assert first[w.q] == w.text(184)
    fix = w.correct(first)
    assert said(typed(w)) == COUNTS
    assert w.again(fix)[w.q] == w.text(144)
    assert (w.now(first)["state"], w.now(first)[w.q], w.now(first)["total"]) == ("issued", w.text(184), first["total"]), "as it was sealed, until the other is issued"
    assert w.issue(fix)[w.q] == w.text(144) and w.now(first)["state"] == "void"
    assert total(w) == EARLY * w.sub_hour, "what the sub meter used, once"


def test_without_an_open_correction_the_days_are_billed(early):
    w = early  # noqa: F811
    first = w.issue(w.draft())
    for corrected in (False, True):
        effect, why, _other = said(typed(w, corrected=corrected))
        assert effect != "allocation" and why == "billed"
    assert not total(w)
    assert w.issue(w.correct(first))[w.q] == w.text(184)


def test_a_reading_that_was_only_recorded_is_typed_again_in_the_correction(early):
    """Electricity keeps a reading of billed days for comparison. The same moment is typed again, and one reading is left."""
    w = early  # noqa: F811
    first = w.issue(w.draft())
    before = said(typed(w, corrected=False))
    fix = w.correct(first)
    assert said(typed(w)) == COUNTS and w.again(fix)[w.q] == w.text(144)
    assert [r for r in rows(w) if r[1] is None] == [("allocation", None)]
    assert len(rows(w)) == (2 if before[0] == "record" else 1)


def test_an_opening_reading_that_was_typed_wrong_is_replaced(early):
    """Typed as if the meter had already used 50 hours: 0.4 * (240 - 50) = 76 are taken off, 164. Replaced once, and nothing is counted twice."""
    w = early  # noqa: F811
    assert said(typed(w, shows=50, corrected=False)) == COUNTS
    first = w.issue(w.draft())
    assert first[w.q] == w.text(164)
    fix = w.correct(first)
    assert said(typed(w, dry=True)) == COUNTS and total(w) == 50 * w.sub_hour, "the question changes nothing"
    assert rows(w) == [("allocation", None)]
    assert said(typed(w)) == COUNTS
    assert rows(w) == [("allocation", "replaced"), ("allocation", None)] and total(w) == EARLY * w.sub_hour
    assert w.issue(w.again(fix))[w.q] == w.text(144)


def test_a_wrong_reading_is_not_replaced_outside_the_correction(early):
    w = early  # noqa: F811
    typed(w, shows=50, corrected=False)
    w.correct(w.issue(w.draft()))
    typed(w, corrected=False)
    assert total(w) == 50 * w.sub_hour and rows(w)[0] == ("allocation", None)


def test_the_bill_of_somebody_else_with_the_same_days_has_to_be_corrected_too(early):
    """The sub meter is in two bills. Until both are being corrected the reading would be in one of them only."""
    w = early  # noqa: F811
    first = w.issue(w.draft())
    mine = sub_account(w)
    other = w.issue(w.draft(account=mine))
    assert other[w.q] == w.text((240 - EARLY) * w.sub_hour / w.hour)
    fix = w.correct(first)
    effect, why, named = said(typed(w))
    assert effect != "allocation" and (why, named) == ("billed", {"number": other["number"]}) and not total(w)
    second = w.correct(other)
    if effect == "record":
        assert rows(w) == [("record", None)]
    assert said(typed(w)) == COUNTS
    assert w.again(fix)[w.q] == w.text(144) and w.again(second)[w.q] == w.text(240 * w.sub_hour / w.hour)


def test_a_bill_that_ends_where_the_correction_begins_does_not_stand_in_the_way(w):  # noqa: F811
    """The first bill ends at hour 240 and stays as it is. The second begins there: 240 - 0.4 * 215 = 154 hours, and 144 with the reading of hour 240."""
    w.until(LAST)
    report(w, REPORTS)
    first, second = w.issue(w.draft()), w.issue(w.draft(SECOND))
    assert (first[w.q], second[w.q]) == (w.text(240), w.text(154))
    fix = w.correct(second)
    assert said(typed(w, hour=240)) == COUNTS
    assert w.issue(w.again(fix))[w.q] == w.text(144) and w.now(first)[w.q] == w.text(240)


def test_the_next_bill_was_issued_already_and_does_not_change(early):
    w = early  # noqa: F811
    first, after = w.issue(w.draft()), w.issue(w.draft(SECOND))
    fix = w.correct(first)
    assert said(typed(w)) == COUNTS
    assert w.issue(w.again(fix))[w.q] == w.text(144)
    now = w.now(after)
    assert (now["state"], now[w.q], now["total"]) == ("issued", w.text(144), after["total"])


def test_a_reading_that_adds_to_the_next_bill_too_waits_for_its_correction(w):  # noqa: F811
    """The sub meter reports from hour 265, inside the second bill, so what the reading adds is in both."""
    w.until(LAST)
    report(w, REPORTS)
    first, after = w.issue(w.draft()), w.issue(w.draft(SECOND))
    fix = w.correct(first)
    effect, why, named = said(typed(w))
    assert effect != "allocation" and (why, named) == ("billed", {"number": after["number"]})
    second = w.correct(after)
    assert said(typed(w)) == COUNTS
    assert (w.again(fix)[w.q], w.again(second)[w.q]) == (w.text(144), w.text(144))


def test_the_correction_is_deleted_after_the_reading_was_typed(early):
    """The reading is what the meter showed, so it stays. The bill keeps its sum, and the next correction has the reading."""
    w = early  # noqa: F811
    first = w.issue(w.draft())
    fix = w.correct(first)
    typed(w)
    r = w.c.delete(f"{w.api}/bills/{fix['id']}", params={"row_version": w.now(fix)["row_version"]})
    assert r.status_code == 204, r.text
    assert (w.now(first)["state"], w.now(first)[w.q]) == ("issued", w.text(184)) and total(w) == EARLY * w.sub_hour
    assert w.correct(first)[w.q] == w.text(144)


def test_the_numbers_by_hand(w):  # noqa: F811
    assert [w.text(h) for h in (144, 184, 240)] == {"m3": ["7.200", "9.200", "12.000"], "kwh": ["1440.00", "1840.00", "2400.00"]}[w.q]
