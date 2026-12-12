"""AKUVOX-CONTRACT-2631 - Arx's reading of WisKey's Akuvox door-release answer, aligned with WisKey's contract of 12.12
(`docs/AKUVOX_DOOR_RELEASE_WIRE.md` of WisKey's delivery `dec12-regression-6ca5cbe5`, source `6ca5cbe5`, read only; nothing of it runs here).

The vectors are built from that document, one per row of its tables:
- success: `accepted: true` only with `outcome` `accepted` / `completed`; `completed` = the station acknowledged AND two reliable relay
  samples that are equal; `verification` in every Akuvox success, each sample `0` / `1` / null, `relay_returned_to_initial_state` true /
  false / null; `station_acknowledged` always true. Arx: green only for `completed` (and a Hikvision `{accepted: true}`, unchanged); a
  missing sample, WisKey's own `accepted` (verification inconclusive) and `completed` beside a missing sample are neutral (`received`);
  samples known and different are amber (`relay_not_restored`). Equal samples are the relay at two moments, never "the door opened";
- `release_unconfirmed` after a possible send: unknown, the relay held, never sent again by Arx;
- the twelve pre-send refusal codes, and the handler's routing / auth codes: refused, nothing sent, not retryable. Each of the twelve has
  plain, vendor-neutral words in Hebrew and English. The four codes WisKey's Hikvision release shares (`station_offline`,
  `lock_not_managed`, `connection_closed`, `release_in_progress`) keep their status and code (502 `intercom_action_refused`) and get their
  own words on an Akuvox station; a Hikvision station keeps its existing text (not changed by this row).
Synthetic data only; no WisKey, no station, no device."""
from __future__ import annotations

import copy
import itertools
import re
from typing import Any

import pytest
from conftest import as_user
from test_akuvox_unlock_2621 import _akuvox_station, _answering, _piecewise, clean_caps  # noqa: F401 - `clean_caps` is a fixture
from test_intercom import ACTIONS_OVERVIEW, STATION, actions_feed, feed, release, sent  # noqa: F401 - `feed` is a fixture

from smplwise.error_text import english
from smplwise.services import intercom_client, intercom_sync

STATION_ID = STATION["id"]
GREEN = {"accepted", "completed"}  # the levels worded in the success colour
VENDORS = re.compile(r"wiskey|akuvox|hikvision|וויסקי|ויסקי|אקובוקס|היקוויז'ן", re.IGNORECASE)


def _akuvox(outcome: str, before: Any, after: Any, returned: Any, ack: Any = True) -> dict[str, Any]:
    return {"success": True, "result": {"accepted": True, "outcome": outcome, "verification": {
        "station_acknowledged": ack, "relay_state_before": before, "relay_state_after": after, "relay_returned_to_initial_state": returned}}}


# WisKey's success table -> Arx's level. `completed` needs both samples known and equal; the samples are the raw relay state at the
# preparation read and at the read after the pulse; `returned` is true (equal) / false (known, different) / null (one missing).
SUCCESS: list[tuple[str, dict[str, Any], str]] = [
    ("the document's example: completed, at rest 0", _akuvox("completed", 0, 0, True), "completed"),
    ("completed, a relay at rest at 1 (NC wiring)", _akuvox("completed", 1, 1, True), "completed"),
    ("accepted, the read after the pulse missing", _akuvox("accepted", 0, None, None), "received"),
    ("accepted, the preparation read missing", _akuvox("accepted", None, 1, None), "received"),
    ("accepted, no sample at all", _akuvox("accepted", None, None, None), "received"),
    ("accepted although both samples agree (WisKey: inconclusive)", _akuvox("accepted", 0, 0, True), "received"),
    ("accepted, samples known and different", _akuvox("accepted", 0, 1, False), "relay_not_restored"),
    ("accepted, samples known and different, NC wiring", _akuvox("accepted", 1, 0, False), "relay_not_restored"),
    ("completed beside a missing read-back (a contradiction)", _akuvox("completed", 0, None, True), "received"),
    ("completed beside a missing preparation read", _akuvox("completed", None, 0, None), "received"),
    ("completed without samples", _akuvox("completed", None, None, None), "received"),
    ("compatibility: an acknowledgement not reported", _akuvox("accepted", 0, 0, True, ack=None), "received"),
    ("compatibility: an outcome without verification", {"success": True, "result": {"accepted": True, "outcome": "accepted"}}, "received"),
    ("Hikvision's success, unchanged", {"success": True, "result": {"accepted": True}}, "accepted"),
]

# The twelve pre-send refusal codes of WisKey's contract table, and Arx's status and code for each
TWELVE: dict[str, tuple[int, str]] = {
    "station_offline": (502, "intercom_action_refused"),
    "unrecognized_model_or_firmware": (409, "intercom_firmware_unrecognized"),
    "firmware_below_unified_api_threshold": (409, "intercom_firmware_too_old"),
    "akuvox_legacy_profile_unsupported": (409, "intercom_station_profile_unsupported"),
    "akuvox_relay_level_not_commissioned": (409, "intercom_relay_not_commissioned"),
    "lock_not_managed": (502, "intercom_action_refused"),
    "connection_closed": (502, "intercom_action_refused"),
    "release_in_progress": (502, "intercom_action_refused"),
    "akuvox_write_not_authorized": (409, "intercom_release_not_authorized"),
    "authentication_or_permission_refused": (409, "intercom_station_login_refused"),
    "station_identity_changed": (409, "intercom_station_identity_changed"),
    "release_preflight_failed": (409, "intercom_release_preflight_failed"),
}
SHARED = ("station_offline", "lock_not_managed", "connection_closed", "release_in_progress")  # also raised by WisKey's Hikvision release
ROUTING = ("unauthorized", "invalid_fields", "api_incompatible", "request_too_large", "rate_limited", "unknown_command")


def _words(code: str) -> str:
    """The Hebrew words of one of the twelve refusals as an Akuvox station's door shows them."""
    if code in intercom_sync.RELEASE_REFUSALS:
        return intercom_sync.RELEASE_REFUSALS[code][2]
    return intercom_sync.RELEASE_SHARED_REFUSALS[code]


# ---------------------------------------------------------------- success


@pytest.mark.parametrize(("case", "frame", "level"), SUCCESS, ids=[c for c, _, _ in SUCCESS])
def test_each_success_row_of_the_contract_reads_at_its_level(case, frame, level):
    got = _piecewise(copy.deepcopy(frame))
    assert got["status"] == 200 and got["outcome"] == "ok", case
    assert got["level"] == level, case
    assert intercom_sync.release_note(got["release"]) == intercom_sync.RELEASE_NOTES[level], case
    # green only for `completed` and Hikvision's plain answer
    assert (level in GREEN) == (case.startswith(("the document's example", "completed, a relay at rest", "Hikvision"))), case


def test_a_missing_sample_is_never_green_whatever_the_outcome_says():
    """The lead's rule for this row: `relay_returned_to_initial_state: null` beside `outcome: accepted` is neutral, never green, and
    `completed` with a null sample is not green either. Checked on the projected answer and on an unprojected one (defence in depth)."""
    for outcome, before, after, returned in itertools.product(("accepted", "completed"), (0, 1, None), (0, 1, None), (None, True)):
        if before is not None and after is not None:
            continue
        frame = _akuvox(outcome, before, after, returned)
        got = _piecewise(copy.deepcopy(frame))
        assert got["level"] == "received", frame
        raw = {"accepted": True, "outcome": outcome, "verification": frame["result"]["verification"]}
        assert intercom_sync.release_level(raw) not in GREEN, raw
    # green needs both samples known and equal AND WisKey's `completed`
    for before, after in ((0, 0), (1, 1)):
        assert _piecewise(_akuvox("completed", before, after, True))["level"] == "completed"
        assert _piecewise(_akuvox("accepted", before, after, True))["level"] == "received"


def test_hikvision_success_is_unchanged():
    assert intercom_sync.project_release({"accepted": True}) == {"accepted": True}
    assert intercom_sync.release_level({"accepted": True}) == "accepted"
    assert intercom_sync.release_note({"accepted": True}) == intercom_sync.RELEASE_NOTES["accepted"]


# ---------------------------------------------------------------- refused and unknown


def test_the_twelve_codes_are_wiskeys_table_and_each_is_mapped():
    assert set(intercom_sync.RELEASE_REFUSALS) | set(intercom_sync.RELEASE_SHARED_REFUSALS) == set(TWELVE)
    assert set(intercom_sync.RELEASE_SHARED_REFUSALS) == set(SHARED)
    for code, (status, own) in TWELVE.items():
        assert intercom_client.refusal_is_pre_device("stations/test_unlock", code), code
        got = _piecewise({"success": False, "error": {"code": code, "message": "synthetic"}})
        assert (got["status"], got["code"], got["outcome"], got["wiskey_code"]) == (status, own, "refused", code)
        err = intercom_sync.action_error({"state": "error", "last_error": code}, "refused")
        assert err.retryable is False, code


@pytest.mark.parametrize("code", sorted(TWELVE))
def test_each_of_the_twelve_has_plain_vendor_neutral_words(code):
    he = _words(code)
    en = english(he)
    assert en and en != he, f"{code}: the English is in smplwise/error_text_en.json"
    assert "הפקודה לא נשלחה לעמדה" in he and "Nothing was sent to the station" in en, code
    assert "פתחו את הדלת בדרך אחרת" in he and "Open the door another way" in en, code
    assert not VENDORS.search(he) and not VENDORS.search(en), f"{code}: no vendor name in a door message"
    assert code not in he and code not in en, f"{code}: no internal code"
    assert "נפתחה" not in he and "opened" not in en.lower(), code
    assert "נסו שוב" not in he and "try again" not in en.lower(), f"{code}: not retryable, so never an invitation to retry"


@pytest.mark.parametrize("code", ROUTING)
def test_the_handlers_routing_and_auth_codes_stay_refusals(code):
    got = _piecewise({"success": False, "error": {"code": code, "message": "synthetic"}})
    assert got["outcome"] == "refused" and got["wiskey_code"] == code


def test_release_unconfirmed_is_unknown():
    got = _piecewise({"success": False, "error": {"code": "release_unconfirmed", "message": "synthetic"}})
    assert (got["status"], got["code"], got["outcome"]) == (504, "intercom_outcome_unknown", "unknown")


# ---------------------------------------------------------------- through the route


@pytest.mark.parametrize("code", SHARED)
def test_a_shared_code_on_an_akuvox_station_has_its_own_words(code, feed, monkeypatch, clean_caps):  # noqa: F811
    app, fakes, c = actions_feed(feed, _answering({"success": False, "error": {"code": code, "message": "synthetic"}}),
                                 overview=copy.deepcopy(ACTIONS_OVERVIEW))
    _akuvox_station(monkeypatch, feed[1], "on")
    r = release(c, STATION_ID)
    body = r.json()
    assert r.status_code == 502 and body["code"] == "intercom_action_refused", r.text
    assert body["details"]["outcome"] == "refused" and body["details"]["wiskey_code"] == code and body["retryable"] is False
    assert body["user_message"] == intercom_sync.RELEASE_SHARED_REFUSALS[code]
    assert len(sent(fakes, "stations/test_unlock")) == 1
    assert c.put("/api/v1/me/prefs", json={"ui.lang": "en"}, headers=as_user("sam")).status_code == 200
    r = release(c, STATION_ID)
    assert r.status_code == 502 and r.json()["user_message"] == english(intercom_sync.RELEASE_SHARED_REFUSALS[code]), r.text


@pytest.mark.parametrize("code", SHARED)
def test_a_shared_code_on_a_hikvision_station_keeps_its_existing_text(code, feed, clean_caps):  # noqa: F811
    """Not changed by this row (the lead's instruction): a Hikvision station's refusal keeps the generic text it had in 2.63.1."""
    app, fakes, c = actions_feed(feed, _answering({"success": False, "error": {"code": code, "message": "synthetic"}}),
                                 overview=copy.deepcopy(ACTIONS_OVERVIEW))
    r = release(c, STATION_ID)
    body = r.json()
    assert r.status_code == 502 and body["code"] == "intercom_action_refused" and body["details"]["outcome"] == "refused", r.text
    assert body["user_message"] == f"WisKey דחה את הפקודה ({code}). לפי WisKey היא לא בוצעה."


def test_release_unconfirmed_ends_the_attempt_without_a_resend(feed, monkeypatch, clean_caps):  # noqa: F811
    app, fakes, c = actions_feed(feed, _answering({"success": False, "error": {"code": "release_unconfirmed", "message": "synthetic"}}),
                                 overview=copy.deepcopy(ACTIONS_OVERVIEW))
    _akuvox_station(monkeypatch, feed[1], "on")
    r = release(c, STATION_ID)
    assert r.status_code == 504 and r.json()["code"] == "intercom_outcome_unknown" and r.json()["details"]["outcome"] == "unknown", r.text
    again = release(c, STATION_ID)
    assert again.status_code == 409 and again.json()["code"] == "intercom_release_in_progress", again.text
    assert len(sent(fakes, "stations/test_unlock")) == 1, "never sent again"


@pytest.mark.parametrize(("case", "frame", "level"), [s for s in SUCCESS if s[2] == "received" and "compatibility" not in s[0]],
                         ids=[c for c, _, lv in SUCCESS if lv == "received" and "compatibility" not in c])
def test_a_neutral_success_through_the_route_carries_the_neutral_note(case, frame, level, feed, monkeypatch, clean_caps):  # noqa: F811
    app, fakes, c = actions_feed(feed, _answering(frame), overview=copy.deepcopy(ACTIONS_OVERVIEW))
    _akuvox_station(monkeypatch, feed[1], "on")
    r = release(c, STATION_ID)
    assert r.status_code == 200, r.text
    assert r.json()["note"] == intercom_sync.RELEASE_NOTES["received"], case
    assert r.json()["release"]["verification"] == frame["result"]["verification"], "the facts are kept as WisKey sent them"


# ---------------------------------------------------------------- lead decision 12.12: never green without facts


def test_a_release_marked_unverified_reads_received():
    """An Akuvox station's `{accepted: true}` without `verification` (WisKey's contract says it never sends one) is marked
    `unverified: true` by the door path and reads the neutral `received`; the plain `{accepted: true}` stays `accepted` (Hikvision)."""
    assert intercom_sync.release_level({"accepted": True, "unverified": True}) == "received"
    assert intercom_sync.release_note({"accepted": True, "unverified": True}) == intercom_sync.RELEASE_NOTES["received"]
    assert intercom_sync.release_level({"accepted": True}) == "accepted"


def _plain_success(feed: Any, monkeypatch: pytest.MonkeyPatch | None, result: dict[str, Any]) -> tuple[Any, Any]:  # noqa: F811
    app, fakes, c = actions_feed(feed, _answering({"success": True, "result": result}), overview=copy.deepcopy(ACTIONS_OVERVIEW))
    if monkeypatch is not None:
        _akuvox_station(monkeypatch, feed[1], "on")
    return fakes, c


def test_an_akuvox_station_answering_without_verification_reads_received(feed, monkeypatch, clean_caps):  # noqa: F811
    fakes, c = _plain_success(feed, monkeypatch, {"accepted": True})
    r = release(c, STATION_ID)
    assert r.status_code == 200, r.text
    assert r.json()["release"] == {"accepted": True, "unverified": True}
    assert r.json()["note"] == intercom_sync.RELEASE_NOTES["received"]
    assert len(sent(fakes, "stations/test_unlock")) == 1


def test_an_akuvox_outcome_without_verification_is_not_marked_again(feed, monkeypatch, clean_caps):  # noqa: F811
    """Already `received` by its `outcome` (review 2630 L3): the release stays exactly as projected."""
    fakes, c = _plain_success(feed, monkeypatch, {"accepted": True, "outcome": "accepted"})
    r = release(c, STATION_ID)
    assert r.status_code == 200 and r.json()["release"] == {"accepted": True, "outcome": "accepted"}, r.text
    assert r.json()["note"] == intercom_sync.RELEASE_NOTES["received"]


def test_a_hikvision_station_answering_accepted_true_is_unchanged(feed, clean_caps):  # noqa: F811
    fakes, c = _plain_success(feed, None, {"accepted": True})
    r = release(c, STATION_ID)
    assert r.status_code == 200, r.text
    assert r.json()["release"] == {"accepted": True}, "no marker for a Hikvision station"
    assert r.json()["note"] == intercom_sync.RELEASE_NOTES["accepted"]


def test_the_devices_tile_carries_the_unverified_marker(feed, monkeypatch, clean_caps):  # noqa: F811
    from test_door_result_2630 import _door_tile, _tap

    fakes, c = _plain_success(feed, monkeypatch, {"accepted": True})
    _door_tile(c, feed[1])
    r = _tap(c)
    assert r.status_code == 202 and r.json()["release"] == {"accepted": True, "unverified": True}, r.text
