# ruff: noqa: F811 - the fixtures are imported from the suites they belong to and named as test arguments
"""WA4-2580 (fourth deep review of the WisKey access area, WA4-01 and WA4-03), against the fake WisKey of the triage and diagnosis suites.

- WA4-01: a fleet alert snooze / restore reads WisKey's alert list WITHOUT the request's write lock (another writer is not stalled while
  WisKey answers), and the command is still sent once with the fresh revision.
- WA4-03: an access-review decision that WisKey answers with a code outside its closed pre-save list (`storage_write_failed`, an empty
  code, a malformed frame) is `unknown` ("may have been saved"), never "refused"; a code of the list stays a refusal.
Nothing contacts a device, a station, Home Assistant or WisKey."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from intercom_station_scope import station_scope  # noqa: F401 - a fixture
from test_wiskey_access_diag import decide, dx  # noqa: F401 - dx is a fixture
from test_wiskey_access_diag import audit_rows as diag_rows
from test_wiskey_access_diag import sent as diag_sent
from test_wiskey_triage_2400 import alert, items, rows, sent, wx  # noqa: F401 - wx is a fixture

from smplwise.services import wiskey_access_diag as diag
from smplwise.services import wiskey_triage as tr


# ---------------------------------------------------------------- WA4-01

def test_wa4_01_the_fresh_alert_read_holds_no_write_lock(wx):
    fake, c, s = wx
    fake.alert_items = items()
    seen: list[str] = []
    orig = fake._answer

    def probe(command: str, msg: dict[str, Any], auth: dict[str, Any]) -> list[Any]:
        if command == "fleet/alerts":  # while WisKey "answers" the read: can another writer take SQLite's write lock?
            other = sqlite3.connect(s.db_path, timeout=0.2)
            try:
                other.execute("BEGIN IMMEDIATE")
                other.execute("ROLLBACK")
                seen.append("free")
            except sqlite3.OperationalError as exc:
                seen.append(str(exc))
            finally:
                other.close()
        return orig(command, msg, auth)

    fake._answer = probe  # type: ignore[method-assign]
    r = alert(c, "entry-a", "clock_drift", "snooze", duration_minutes=240, reason="network_work")
    assert r.status_code == 200, r.text
    assert seen == ["free"], f"the write lock was held across WisKey's alert read: {seen}"
    frames = sent(fake, "fleet/alerts_action")
    assert len(frames) == 1 and frames[0]["revision"] == 4, "sent once, with the revision read fresh"
    assert [t["details"]["phase"] for t in rows(s, tr.AUDIT_ALERT)] == ["attempt", "outcome"]


def test_wa4_01_a_refusal_after_the_unlocked_read_is_still_audited(wx):
    fake, c, s = wx
    fake.alert_items = items()
    gone = alert(c, "entry-a", "offline", "snooze")
    assert gone.status_code == 409 and gone.json()["code"] == "alert_not_active"
    trail = rows(s, tr.AUDIT_ALERT)
    assert trail and trail[-1]["decision"] == "denied" and trail[-1]["details"]["phase"] == "refused"
    assert not sent(fake, "fleet/alerts_action")


# ---------------------------------------------------------------- WA4-03

def _last_outcome(s: Any) -> dict[str, Any]:
    return json.loads(diag_rows(s, "intercom.access_review_decide")[-1]["details_json"])


def test_wa4_03_a_storage_failure_on_a_decision_is_unknown_not_refused(dx):
    fake, c, s = dx
    fake.fail_with[diag.DECIDE] = "storage_write_failed"
    r = decide(c)
    assert r.status_code == 504 and r.json()["code"] == "diag_decide_unknown", r.text
    assert r.json()["details"]["outcome"] == "unknown"
    out = _last_outcome(s)
    assert out["phase"] == "outcome" and out["outcome"] == "unknown"
    assert len(diag_sent(fake, diag.DECIDE)) == 1, "sent once, never again"


def test_wa4_03_an_empty_code_is_unknown_and_a_listed_refusal_stays_refused(dx):
    fake, c, s = dx
    fake.fail_with[diag.DECIDE] = "action_failed"
    assert decide(c).json()["code"] == "diag_decide_unknown"
    fake.fail_with[diag.DECIDE] = "access_review_limit"
    r = decide(c)
    assert r.status_code == 409 and r.json()["code"] == "diag_review_limit" and _last_outcome(s)["outcome"] == "refused"


def test_wa4_03_the_reader_of_the_decision():
    import pytest

    from smplwise.services.intercom_client import IntercomError, UnclearAnswer

    assert diag._decide_result({"success": True, "result": {"x": 1}}, diag.DECIDE) == {"x": 1}
    for code in sorted(diag.DECIDE_REFUSALS):
        with pytest.raises(IntercomError):
            diag._decide_result({"success": False, "error": {"code": code}}, diag.DECIDE)
    for frame in ({"success": False, "error": {"code": "storage_write_failed"}}, {"success": False}, {"weird": 1}, None):
        with pytest.raises(UnclearAnswer):
            diag._decide_result(frame, diag.DECIDE)
    with pytest.raises(IntercomError):  # the read views keep their reader: any failure is a refusal of a read
        diag._result({"success": False, "error": {"code": "storage_write_failed"}}, diag.REVIEWS)
