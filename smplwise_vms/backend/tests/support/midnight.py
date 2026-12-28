"""TESTS-SILENT-STALE-2850: how long a test waits so that it does not run over midnight (tests/conftest.py)."""
from __future__ import annotations

import datetime as dt

from hygiene import installation_zone

LAST_SECONDS = 20.0  # of a day: longer than almost every test


def seconds_to_wait(now: float) -> float:
    """0, or the seconds left of a day that ends within LAST_SECONDS - the site's day or the UTC day."""
    at = dt.datetime.fromtimestamp(now, dt.timezone.utc)
    left = []
    for zone in (installation_zone(), dt.timezone.utc):
        day = at.astimezone(zone).date() + dt.timedelta(days=1)
        left.append(dt.datetime.combine(day, dt.time(), zone).timestamp() - now)
    return min(left) + 0.1 if min(left) <= LAST_SECONDS else 0.0
