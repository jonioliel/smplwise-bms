"""AKUVOX-OPEN-2620 (docs/changes/AKUVOX-OPEN-2620.md) item 2, the profiles (groups) apply: the read-only rule is judged again at the APPLY
against the stations read only / not read NOW - never from the preview's own check. Before this row the apply sent a review whose group
gained a station Arx learned to be read only after the preview. A restart drops the review itself (the apply answers 404, nothing sent).

Fakes only (tests/test_wiskey_profiles.py's WisKey); synthetic station ids. Run with SW_WIRE_STRICT=1.
"""
from __future__ import annotations

from test_akuvox_readonly_round2_2610 import _akuvox, clean  # noqa: F401 - clean is a fixture
from test_wiskey_profiles import apply, audit_rows, draft, preview, sent, widen_staff, wx  # noqa: F401 - wx is a fixture
from intercom_station_scope import station_scope  # noqa: F401 - a fixture of `wx`

from smplwise.services import akuvox_readonly as ro
from smplwise.services import wiskey_profiles as wp


def _previewed(c) -> str:
    r = preview(c, widen_staff(draft(c)))  # the staff group gains entry-c
    assert r.status_code == 200, r.text
    return r.json()["review_id"]


def test_item2_a_station_learned_read_only_after_the_preview_is_refused_at_the_apply(wx, monkeypatch, clean):  # noqa: F811
    fake, c, s = wx
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-b": "hikvision", "entry-c": "hikvision"})
    review_id = _previewed(c)
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-b": "hikvision", "entry-c": "akuvox"})  # reported as Akuvox after the preview
    r = apply(c, review_id)
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert r.json()["details"]["stations"] == ["entry-c"] and r.json()["details"]["outcome"] == "not_sent"
    assert not sent(fake, "profiles/settings_apply"), "nothing was sent"
    trail = audit_rows(s, "intercom.profiles_apply")
    assert trail and trail[-1]["details"]["phase"] == "refused"


def test_item2_a_station_not_read_at_the_apply_is_refused_retryably(wx, monkeypatch, clean):  # noqa: F811
    fake, c, _s = wx
    review_id = _previewed(c)
    monkeypatch.setattr(ro, "unread_ids", lambda settings=None, *, conn=None: frozenset({"entry-c"}))
    r = apply(c, review_id)
    assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE and r.json()["details"]["retry_after_s"], r.text
    assert not sent(fake, "profiles/settings_apply")
    monkeypatch.setattr(ro, "unread_ids", lambda settings=None, *, conn=None: frozenset())
    r = apply(c, review_id)
    assert r.status_code == 200, "the review was not claimed by the refusal: once the station is read it applies"
    assert len(sent(fake, "profiles/settings_apply")) == 1


def test_item2_a_restart_between_the_preview_and_the_apply_drops_the_review(wx, monkeypatch, clean):  # noqa: F811
    fake, c, _s = wx
    review_id = _previewed(c)
    wp.REVIEWS.reset()  # the reviews live in this process's memory only
    r = apply(c, review_id)
    assert r.status_code == 404 and r.json()["code"] == "profiles_review_not_found", r.text
    assert not sent(fake, "profiles/settings_apply")


def test_item2_a_hikvision_review_still_applies(wx, monkeypatch, clean):  # noqa: F811
    fake, c, _s = wx
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-b": "hikvision", "entry-c": "hikvision"})
    r = apply(c, _previewed(c))
    assert r.status_code == 200, r.text
    assert len(sent(fake, "profiles/settings_apply")) == 1


def test_item2_a_group_that_only_loses_a_read_only_station_is_not_judged(wx, monkeypatch, clean):  # noqa: F811
    """Only stations a group GAINS are judged (a removal, READ_ONLY_ALLOWS_REMOVALS) - as at the preview."""
    fake, c, _s = wx
    d = draft(c)
    d["values"]["groups"][0]["station_ids"] = [x for x in d["values"]["groups"][0]["station_ids"] if x != "entry-b"]
    r = preview(c, d)
    assert r.status_code == 200, r.text
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-b": "akuvox"})
    assert apply(c, r.json()["review_id"]).status_code == 200
