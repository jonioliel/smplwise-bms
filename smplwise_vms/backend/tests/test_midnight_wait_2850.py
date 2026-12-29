"""TESTS-SILENT-STALE-2850: a test never starts in the last seconds of a day."""
from __future__ import annotations

import datetime as dt

import pytest
from support.midnight import LAST_SECONDS, seconds_to_wait


def at(text: str) -> float:
    return dt.datetime.fromisoformat(text).timestamp()


@pytest.mark.parametrize("midnight", ["2026-12-29T00:00:00+02:00", "2026-12-29T00:00:00+00:00", "2027-01-01T00:00:00+02:00", "2027-07-01T00:00:00+03:00", "2027-03-01T00:00:00+00:00"])
def test_the_last_seconds_of_a_day_are_waited_out(midnight):
    end = at(midnight)
    for left in (0.01, 1.0, LAST_SECONDS):
        assert end < end - left + seconds_to_wait(end - left) < end + 0.2, left


@pytest.mark.parametrize("now", ["2026-12-28T23:59:39+02:00", "2026-12-29T00:00:00+02:00", "2026-12-28T23:59:39+00:00", "2026-12-29T00:00:00+00:00", "2026-12-28T12:00:00+02:00"])
def test_any_other_moment_does_not_wait(now):
    assert seconds_to_wait(at(now)) == 0.0
