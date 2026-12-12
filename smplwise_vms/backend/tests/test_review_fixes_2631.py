"""REVIEW-FIXES-2631: the senior review of 2.63.0 (private/review/REVIEW_2630_FABLE_2026-12-11.md) - the findings without a test file
of their own. Each section names its finding.
"""

from __future__ import annotations

import copy
import threading
import time
from typing import Any

from test_intercom import ACTIONS_OVERVIEW, UNLOCK, actions_feed, feed, ok, release, sent  # noqa: F401 - `feed` is a fixture

from smplwise.routers import access_control
from smplwise.routers import access_control_command as acc
from smplwise.services import intercom_sync

# ---------------------------------------------------------------- L1: the relay hold window


def test_l1_a_relay_whose_call_is_over_stays_held_until_the_request_decided_its_outcome():
    """Review 2630 L1: the WisKey call's done-callback settles the relay entry on the feed loop - typically BEFORE the request thread has
    read the answer. If that reading then says "outcome unknown" (an answer Arx cannot read), the hold of UNKNOWN_HOLD_S is set only
    afterwards: in between, a second release of the same relay was admitted into an ambiguous state. The relay is now free only once
    BOTH the call is over (settle) and the request decided its outcome (finish)."""
    guard = acc._RelayGuard()
    key = ("st", 1)
    # the call is over, the request has not decided yet: held, and the wait it reports covers a hold that may still follow
    entry = guard.acquire(key)
    guard.settle(entry)
    assert guard.acquire(key) is None
    assert guard.remaining(key) >= acc.UNKNOWN_HOLD_S - 0.5
    # the request decides "unknown": held for the hold
    guard.mark_unknown(entry)
    guard.finish(entry)
    assert guard.acquire(key) is None
    assert acc.UNKNOWN_HOLD_S - 1 < guard.remaining(key) <= acc.UNKNOWN_HOLD_S
    # a clean success: free as soon as both are through
    guard.clear()
    entry = guard.acquire(key)
    guard.settle(entry)
    guard.finish(entry)
    assert guard.remaining(key) == 0.0 and guard.acquire(key) is not None
    # the request gave up first (its own timeout, "unknown"): held while the call runs, then for the hold
    guard.clear()
    entry = guard.acquire(key)
    guard.mark_unknown(entry)
    guard.finish(entry)
    assert guard.acquire(key) is None
    guard.settle(entry)
    assert guard.acquire(key) is None and guard.remaining(key) > acc.UNKNOWN_HOLD_S - 1


def test_l1_a_concurrent_release_between_the_call_settling_and_an_unknown_reading_is_refused(feed, monkeypatch):  # noqa: F811
    """Through the route: WisKey answers (the done-callback settles the relay), then the reading of that answer fails (outcome unknown).
    A second release of the same relay arriving in between is refused (409 in progress, nothing sent), and after the unknown outcome the
    relay is held - never a second pulse into an ambiguous state."""
    app, fakes, c = actions_feed(feed, lambda msg: [ok(msg, {"accepted": True})] if msg["type"] == UNLOCK else None, overview=copy.deepcopy(ACTIONS_OVERVIEW))
    key = ("entry-a", 1)
    seen: dict[str, Any] = {}

    def project(raw: Any) -> dict[str, Any]:
        entry = access_control.RELAYS._relays[key]
        deadline = time.monotonic() + 5
        while not entry.settled and time.monotonic() < deadline:  # the done-callback runs on the feed loop
            time.sleep(0.01)
        seen["settled"] = entry.settled
        # a second release of the same relay, from another request, in the window
        second: dict[str, Any] = {}
        t = threading.Thread(target=lambda: second.update(r=release(c)))
        t.start()
        t.join(10)
        seen["second"] = second["r"]
        raise ValueError("an answer Arx cannot read")

    monkeypatch.setattr(intercom_sync, "project_release", project)
    first = release(c)
    assert seen["settled"] is True, "the call was over before the reading failed (the window the review found)"
    second = seen["second"]
    assert second.status_code == 409 and second.json()["code"] == "intercom_release_in_progress", second.json()
    assert second.json()["details"]["outcome"] == "not_sent"
    assert first.status_code == 504 and first.json()["details"]["outcome"] == "unknown", first.json()
    assert first.json()["details"]["retry_after_s"] >= acc.UNKNOWN_HOLD_S - 1
    assert len(sent(fakes, "stations/test_unlock")) == 1, "one pulse, never two"
    # and the unknown outcome holds the relay
    third = release(c)
    assert third.status_code == 409 and third.json()["code"] == "intercom_release_in_progress"
