"""ELEC-ONE-PLACE-2790: the electricity section of the monthly report says, under the total of the main meter, what the units measured and the difference."""
import pytest

from smplwise.services.building_report_layout import _below


def total(of="main", total=139948.7, units=130798.4, **more):
    return {"total": total, "of": of, "main": total, "units": units, "gap": None if units is None else total - units, "missing": 0, "units_missing": 0, "behind": 0, **more}


def test_the_units_and_the_difference_under_the_total():
    he, en = _below(total(), "he"), _below(total(), "en")
    assert "נמדד ביחידות 130,798 קוט״ש, הפרש 9,151 קוט״ש" in he
    assert "Measured in the units 130,798 kWh, difference 9,151 kWh" in en


def test_the_difference_is_of_the_numbers_as_they_are_written():
    # 100.4 and 90.6 are written 100 and 91: the reader's own sum is 9, not 10
    assert "הפרש 9 " in _below(total(total=100.4, units=90.6), "he")


def test_units_that_measured_more_than_the_main_meter():
    # a main meter that was connected in the middle of the month
    assert "10 קוט״ש יותר מהמונה הראשי" in _below(total(total=90, units=100), "he")
    assert "10 kWh more than the main meter" in _below(total(total=90, units=100), "en")


@pytest.mark.parametrize("said", [None, total(of="units"), total(units=None), {**total(), "gap": None}])
def test_nothing_is_added_without_both_numbers(said):
    assert _below(said, "he") == ""
