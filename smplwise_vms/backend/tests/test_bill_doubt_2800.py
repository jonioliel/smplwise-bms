"""METER-LEVEL-MEMORY-2800: two kinds of doubt wait for a person like a jump: what is missing from a bill if the counter began again, and what false
numbers added to it before the counter was back at its level. The bill stays a draft, the issue dialog says the amount, and it is issued with a reason."""
from __future__ import annotations

import pytest

from smplwise.services.energy_provider import odd_events
from test_bill_jump_hold_2800 import T0, T1, WHY, _auto, _bill, _events, _one
from test_bill_same_days_2800 import _days, _draft, _issue
from test_energy_billing_api import w  # noqa: F401 - the fixture
from test_meter_level_memory_2800 import GOES_ON, MEDIA, READ, counted, seen, true_at
from test_meter_level_memory_2800 import T0 as START

KINDS = ("maybe_reset", "overcounted")


@pytest.mark.parametrize("kind", KINDS)
def test_the_automatic_generation_leaves_a_bill_in_doubt_a_draft(w, kind):  # noqa: F811
    a = _one(w, ("m1", T0, T1, kind, 63_470))
    out = _auto(w, a["id"])
    bill = _bill(w, a["id"])
    assert (out.created, out.issued, bill["state"], bill["waits_for"]) == (1, 0, "draft", "meter_reading")
    seen_ = _days(w, bill)
    assert [(r["kind"], r["day"], r["amount"], r["take_off"]) for r in seen_["readings"]] == [(kind, "2026-09-10", "63.47", None)] and seen_["reason_required"]
    assert _issue(w, bill).json()["code"] == "issue_needs_confirmation"
    assert _issue(w, bill, seen_["revision"]).json()["code"] == "issue_reason_required"
    assert _issue(w, bill, seen_["revision"], reason=WHY).json()["state"] == "issued"
    assert kind in str(_events(w, bill)), "who issued it, and what was said, is kept"


@pytest.mark.parametrize("kind", KINDS)
def test_a_doubt_that_hardly_changes_the_bill_is_said_and_stops_nothing(w, kind):  # noqa: F811
    """Below a hundredth of the bill, as for a jump."""
    a = _one(w, ("m1", T0, T1, kind, 5_000))
    said = _days(w, _draft(w, a["id"]))
    assert said["readings"] == [] and [(r["kind"], r["amount"]) for r in said["small"]] == [(kind, "5.00")] and not said["reason_required"]


@pytest.mark.parametrize("medium", MEDIA)
def test_the_readings_themselves_say_what_a_false_hour_added(tmp_path, medium):
    base = MEDIA[medium][2]
    store = seen(tmp_path / "m.db", medium, lambda m: GOES_ON["another meter, higher"](true_at(medium, m), base) if 100 <= m < 160 else true_at(medium, m), 300)
    more = counted(store) - (true_at(medium, 299) - true_at(medium, 0))
    found = odd_events(store, "m", START, START + 60 * 300, MEDIA[medium][1] / 3.6)
    assert more > 0 and [(x.kind, x.detail_wh, x.beyond_wh, int(x.at.timestamp()) - START) for x in found] == [("overcounted", more, None, 60 * 160 - 1)]
    assert odd_events(store, "m", START, START + 60 * 160, 1.0)[-1].kind == "overcounted", "it was counted before the reading that was back"


@pytest.mark.parametrize("medium", MEDIA)
@pytest.mark.parametrize("shown,missing", [([100, 0, 2_700, 2_800], 100), ([40_000, 46_000, 100, 200, 300, 47_000, 53_000], 46_000)], ids=["a zero", "passed its old level"])
def test_the_readings_themselves_say_what_a_restart_would_mean(tmp_path, medium, shown, missing):
    k, limit = {"electricity": (1, 100.0), "water": (20, 2_000.0)}[medium]
    store = seen(tmp_path / "m.db", medium, lambda m: k * shown[m // READ], READ * len(shown), limit)
    assert [(x.kind, x.detail_wh, x.beyond_wh) for x in odd_events(store, "m", START, START + 60 * READ * len(shown), limit / 3.6)] == [("maybe_reset", k * missing, None)]
