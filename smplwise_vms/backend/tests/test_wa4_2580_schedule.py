# ruff: noqa: F811 - the fixtures are imported from the suites they belong to and named as test arguments
"""WA4-2580 (fourth deep review of the WisKey access area, WA4-08): the schedule deployment progress is never "done" while a polled job
is missing from WisKey's list (its end is unknown); `settled` (additive) says that asking again changes nothing. Fake WisKey only."""
from __future__ import annotations

from conftest import as_user
from intercom_station_scope import station_scope  # noqa: F401 - a fixture
from test_wiskey_schedule_writes import API, wx  # noqa: F401 - wx is a fixture


def test_wa4_08_a_job_missing_from_wiskeys_list_is_not_done(wx):
    _fake, c, _s = wx
    r = c.get(f"{API}/jobs", params={"ids": ["job-gone-1"]}, headers=as_user("root"))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["missing"] == ["job-gone-1"] and body["jobs"] == []
    assert body["done"] is False, "a job WisKey no longer lists has an unknown end"
    assert body["settled"] is True, "nothing found is active: asking again changes nothing"


def test_wa4_08_without_ids_nothing_can_be_missing(wx):
    _fake, c, _s = wx
    body = c.get(f"{API}/jobs", headers=as_user("root")).json()
    assert body["missing"] == [] and body["done"] is body["settled"]
