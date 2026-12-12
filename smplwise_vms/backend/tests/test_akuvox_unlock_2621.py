"""AKUVOX-UNLOCK-2621 - Arx's consumer of `stations/test_unlock` for an Akuvox station (WisKey's Akuvox release contract of 10.12,
AKUVOX_DOOR_RELEASE_WIRE.md: `accepted: true` plus `outcome` and `verification`).

The golden vectors (tests/fixtures/akuvox_unlock_2621/vectors.json) are WisKey answers and what Arx makes of them:
- success with `outcome: completed` and relay facts that agree -> 200, `release.outcome == "completed"`, the facts kept, "the command
  was accepted and completed" - never "the door opened";
- success whose facts do not show more (a sample missing, a contradiction) -> 200, `outcome: accepted`; the station's acknowledgement
  not reported (`station_acknowledged: null`) -> 200, `outcome: accepted`, the older neutral wording "WisKey accepted the command";
- review H1: success with an `outcome` WisKey has not documented (`release_unconfirmed` among them) or `station_acknowledged: false` ->
  504, outcome `unknown`, the relay held - never a green "accepted";
- success WITHOUT `outcome` / `verification` (every Hikvision station, an older WisKey) -> 200, `release == {accepted: true}` as before;
- WisKey's pre-send refusals (the firmware and model, the legacy profile, the relay's commissioning, the owner grant, the station's
  sign-in and identity, the preflight) -> 409, outcome `refused`, a clear text in Hebrew and English, nothing more sent;
- `release_unconfirmed`, a code WisKey has not documented, an answer of another shape -> 504, outcome `unknown`, the relay held: a second
  press is refused before anything is sent (never retried).
Each vector is driven twice: through the pieces (intercom_client._action_result, intercom_sync.project_release / action_error) and through
the real route over a scripted Home Assistant WebSocket (the feed of tests/test_intercom.py), the Akuvox station with the installation
switch `access.akuvox_writes_allowed` on. The browser's copy (frontend/tests/fixtures/akuvox_unlock_2621.json) is generated here.
Synthetic data only; no WisKey, no station, no device."""
from __future__ import annotations

import copy
import json
import uuid
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user
from support.waiting import soon
from test_intercom import ACTIONS_OVERVIEW, STATION, UNLOCK, actions_feed, audit_rows, env, fail, feed, ok, release, sent  # noqa: F401 - `feed` is a fixture

from smplwise.db import Database
from smplwise.error_text import english
from smplwise.errors import ApiError
from smplwise.services import akuvox_readonly as ro
from smplwise.services import intercom_client, intercom_sync
from smplwise.services import wiskey_station_caps as sc

VECTORS_FILE = Path(__file__).resolve().parent / "fixtures" / "akuvox_unlock_2621" / "vectors.json"
FRONTEND_FIXTURE = Path(__file__).resolve().parents[3] / "frontend" / "tests" / "fixtures" / "akuvox_unlock_2621.json"
VECTORS: dict[str, Any] = json.loads(VECTORS_FILE.read_text(encoding="utf-8"))["vectors"]
STATION_ID = STATION["id"]  # entry-a: one relay, online
REFUSAL_CODES = tuple(intercom_sync.RELEASE_REFUSALS)  # WisKey's Akuvox pre-send refusals with a text of their own


def _piecewise(frame: dict[str, Any]) -> dict[str, Any]:
    """What the pieces make of one answer, in the shape of a vector's `expect` (status, code, outcome, wiskey_code / release, level)."""
    try:
        raw = intercom_client._action_result(frame, "stations/test_unlock")
    except intercom_client.IntercomError as exc:
        err = intercom_sync.action_error({"state": "error", "last_error": exc.code}, "refused")
        return {"status": err.status, "code": err.code, "outcome": err.details["outcome"], "wiskey_code": exc.code}
    except intercom_client.UnclearAnswer as exc:
        err = intercom_sync.action_error({"state": "error", "last_error": exc.code}, "unknown")
        return {"status": err.status, "code": err.code, "outcome": err.details["outcome"], "wiskey_code": exc.code}
    try:
        projected = intercom_sync.project_release(raw)
    except ValueError:  # IntercomSync._settle: an acceptance whose answer cannot be read is "unknown", never refused
        err = intercom_sync.action_error({"state": "error", "last_error": "invalid_response"}, "unknown")
        return {"status": err.status, "code": err.code, "outcome": err.details["outcome"], "wiskey_code": "invalid_response"}
    return {"status": 200, "code": None, "outcome": "ok", "level": intercom_sync.release_level(projected), "release": projected}


# ---------------------------------------------------------------- the pieces


@pytest.mark.parametrize("name", sorted(VECTORS))
def test_each_vector_through_the_pieces(name):
    v = VECTORS[name]
    assert _piecewise(copy.deepcopy(v["frame"])) == v["expect"], name


def test_the_vectors_cover_what_the_lead_asked_for():
    names = set(VECTORS)
    assert {"akuvox_success_completed", "akuvox_success_without_facts", "akuvox_firmware_refused", "akuvox_unknown_release_unconfirmed"} <= names
    outcomes = {v["expect"]["outcome"] for v in VECTORS.values()}
    assert outcomes == {"ok", "refused", "unknown"}
    assert {v["expect"]["level"] for v in VECTORS.values() if v["expect"]["outcome"] == "ok"} == {"accepted", "completed", "received", "relay_not_restored"}
    # review H1: `release_unconfirmed` as an outcome, an undocumented outcome and a station that did not acknowledge are all unknown
    for name in ("akuvox_unknown_outcome_release_unconfirmed", "akuvox_unknown_outcome_not_documented", "akuvox_unknown_outcome_unrecognized_string",
                 "akuvox_unknown_station_not_acknowledged", "akuvox_unknown_not_acknowledged_without_outcome",
                 "akuvox_unknown_ack_of_the_wrong_type", "akuvox_unknown_ack_one", "akuvox_unknown_ack_string_false"):
        assert VECTORS[name]["frame"]["success"] is True and VECTORS[name]["expect"]["outcome"] == "unknown", name
    assert {v["provider"] for v in VECTORS.values()} == {"akuvox", "hikvision"}
    # every documented pre-send refusal with a text of its own has its vector
    assert {v["expect"].get("wiskey_code") for v in VECTORS.values() if v["expect"]["outcome"] == "refused"} >= set(REFUSAL_CODES)


def test_a_hikvision_answer_is_projected_exactly_as_before():
    """Backward compatible: without facts the projection is `{accepted: true}` - no new key, the same audit result, the same wire."""
    assert intercom_sync.project_release({"accepted": True}) == {"accepted": True}
    assert intercom_sync.release_level({"accepted": True}) == "accepted"
    for bad in (None, {}, {"accepted": "true"}, {"accepted": 1}, [True], {"outcome": "completed", "verification": {"station_acknowledged": True}}):
        with pytest.raises(ValueError):
            intercom_sync.project_release(bad)
    # a `verification` that is null is no facts at all (accepted, nothing invented, no key added)
    assert intercom_sync.project_release({"accepted": True, "verification": None}) == {"accepted": True}


def test_a_verification_that_is_not_an_object_is_unknown_like_an_acknowledgement_of_the_wrong_type():
    """Review 2630 L2: `verification: false` / `"failed"` / `[]` is WisKey saying something about the station that Arx cannot read - a
    contract violation, exactly like an acknowledgement of the wrong type. It raises (the action path's "outcome unknown", the relay held),
    never the plain `accepted` of a Hikvision answer. Only an absent or null `verification` is "no facts"."""
    for not_facts in (False, True, 0, 1, "failed", "completed", "", [], [True], 1.5):
        for extra in ({}, {"outcome": "accepted"}, {"outcome": "completed"}):
            with pytest.raises(ValueError):
                intercom_sync.project_release({"accepted": True, **extra, "verification": not_facts})
    assert intercom_sync.project_release({"accepted": True, "outcome": "accepted", "verification": None}) == {"accepted": True, "outcome": "accepted"}


def test_wiskeys_documented_refusals_are_pre_send_refusals_of_the_release_only():
    """WisKey's contract table: every code below is raised before a physical command was sent."""
    documented = {"station_offline", "unrecognized_model_or_firmware", "firmware_below_unified_api_threshold", "akuvox_legacy_profile_unsupported",
                  "akuvox_relay_level_not_commissioned", "lock_not_managed", "connection_closed", "release_in_progress", "akuvox_write_not_authorized",
                  "authentication_or_permission_refused", "station_identity_changed", "release_preflight_failed"}
    assert set(REFUSAL_CODES) <= documented
    for code in documented:
        assert intercom_client.refusal_is_pre_device("stations/test_unlock", code), code
    for code in REFUSAL_CODES:
        for other in ("media/signal", "tts/start", "users/update", "cards/capture_start"):
            assert not intercom_client.refusal_is_pre_device(other, code), (other, code)
    # what stays unknown: the code after the request may have reached the station, and every code WisKey has not documented as pre-send
    for code in ("release_unconfirmed", "action_failed", "outcome_unknown", "device_refused", "relay_readback_failed"):
        assert not intercom_client.refusal_is_pre_device("stations/test_unlock", code), code


@pytest.mark.parametrize("code", REFUSAL_CODES)
def test_each_refusal_text_is_clear_in_hebrew_and_english_and_not_retryable(code):
    err = intercom_sync.action_error({"state": "error", "last_error": code}, "refused")
    assert isinstance(err, ApiError) and err.status == 409 and err.retryable is False and err.code.startswith("intercom_")
    assert err.details == {"outcome": "refused", "state": "error", "wiskey_code": code}
    he, en = err.user_message, err.message_in("en")
    assert "הפקודה לא נשלחה לעמדה" in he and "פתחו את הדלת בדרך אחרת" in he
    assert en == english(he) and "Nothing was sent to the station" in en and "Open the door another way" in en
    assert "נפתחה" not in he and "opened" not in en and code not in he and code not in en, "plain words, no internal code"
    if code in ("firmware_below_unified_api_threshold", "unrecognized_model_or_firmware", "akuvox_legacy_profile_unsupported",
                "akuvox_relay_level_not_commissioned", "akuvox_write_not_authorized"):
        assert "ניסיון חוזר לא יעזור" in he and "trying again will not help" in en, "pressing again cannot change a setup refusal"
    # review L1: not retryable, so no refusal text invites trying again from Arx
    assert "נסו שוב" not in he and "try again" not in en.lower(), "retryable is false: the text must not invite a retry"
    if code == "firmware_below_unified_api_threshold":
        assert he.startswith("קושחת העמדה ישנה מדי לפתיחת דלת מ־Arx") and en.startswith("The station's firmware is too old for opening a door from Arx")
    # the same codes on a people write or the capture lane keep their own meaning (only a release can be refused with them)
    assert intercom_sync.action_error({"state": "error", "last_error": code}, "refused", lane="config").code != err.code


def test_no_level_ever_says_the_door_opened():
    for note in intercom_sync.RELEASE_NOTES.values():
        assert "אינו אישור שהדלת נפתחה" in note, note
        assert "נפתחה" not in note.replace("שהדלת נפתחה", ""), note
    assert set(intercom_sync.RELEASE_NOTES) == {"accepted", "completed", "received", "relay_not_restored"}
    assert intercom_sync.release_note({"accepted": True}).startswith("הפקודה התקבלה בעמדה")
    agree = {"station_acknowledged": True, "relay_state_before": 0, "relay_state_after": 0, "relay_returned_to_initial_state": True}
    assert intercom_sync.release_note({"accepted": True, "outcome": "completed", "verification": agree}).startswith("הפקודה התקבלה בעמדה והושלמה")
    # review H1: an acknowledgement not reported keeps the older neutral wording (WisKey accepted it; the station's receipt is not known)
    unknown_ack = {"station_acknowledged": None, "relay_state_before": None, "relay_state_after": None, "relay_returned_to_initial_state": None}
    assert intercom_sync.release_note({"accepted": True, "outcome": "accepted", "verification": unknown_ack}) == \
        "WisKey קיבל את הפקודה. זה אינו אישור שהדלת נפתחה בפועל."


def test_an_outcome_short_of_success_is_never_read_as_accepted():
    """Review H1 (the owner's rule): `release_unconfirmed` - or any outcome WisKey has not documented, or a station that did not
    acknowledge - must read "unknown" (the relay held), never a green "the station accepted the command"."""
    ack = {"station_acknowledged": True, "relay_state_before": 0, "relay_state_after": 0, "relay_returned_to_initial_state": True}
    for outcome in ("release_unconfirmed", "door_opened", "pending", "unknown", "ACCEPTED", "", None, 1, True, ["accepted"]):
        for extra in ({}, {"verification": ack}):
            with pytest.raises(ValueError):
                intercom_sync.project_release({"accepted": True, "outcome": outcome, **extra})
    for outcome in ({}, {"outcome": "accepted"}, {"outcome": "completed"}):
        with pytest.raises(ValueError):
            intercom_sync.project_release({"accepted": True, **outcome, "verification": {**ack, "station_acknowledged": False}})
    # lead, 11.12: an acknowledgement of the wrong type is a contract violation - unknown as well, never the neutral `received`
    for odd in (1, 0, "false", "true", "", [], {}, 1.0):
        for outcome in ({}, {"outcome": "accepted"}, {"outcome": "completed"}):
            with pytest.raises(ValueError):
                intercom_sync.project_release({"accepted": True, **outcome, "verification": {**ack, "station_acknowledged": odd}})
    # the two documented outcomes still project; only a genuine null / absent acknowledgement is not known - accepted, neutral wording
    assert intercom_sync.project_release({"accepted": True, "outcome": "completed", "verification": ack})["outcome"] == "completed"
    assert intercom_sync.project_release({"accepted": True, "outcome": "accepted"}) == {"accepted": True, "outcome": "accepted"}
    absent = {k: v for k, v in ack.items() if k != "station_acknowledged"}
    for facts in ({**ack, "station_acknowledged": None}, absent):
        got = intercom_sync.project_release({"accepted": True, "outcome": "completed", "verification": facts})
        assert got["outcome"] == "accepted" and got["verification"]["station_acknowledged"] is None
        assert intercom_sync.release_level(got) == "received"


def test_review_2630_l3_an_acknowledgement_not_reported_reads_received_with_or_without_the_verification_key():
    """Review 2630 L3 (lead decision): an Akuvox answer (any `outcome` key) whose station acknowledgement is not reported reads the
    neutral `received` - whether `verification` is absent, null, or carries `station_acknowledged: null` - never the green "the station
    accepted the command" for one and the neutral line for the other. A Hikvision answer (no `outcome`, no facts) keeps `accepted`. The
    signed transport's answer is marked `signed: true` (the bridge said WisKey received it, nothing about the station) and reads
    `received`, the wording of the route's own note."""
    unknown_ack = {"station_acknowledged": None, "relay_state_before": None, "relay_state_after": None, "relay_returned_to_initial_state": None}
    for outcome in ("accepted", "completed"):
        for verification in ({}, {"verification": None}, {"verification": unknown_ack}):
            got = intercom_sync.project_release({"accepted": True, "outcome": outcome, **verification})
            assert intercom_sync.release_level(got) == "received", (outcome, verification)
            assert intercom_sync.release_note(got) == intercom_sync.RELEASE_NOTES["received"], (outcome, verification)
    assert intercom_sync.release_level({"accepted": True}) == "accepted", "a Hikvision answer is unchanged"
    assert intercom_sync.release_level({"accepted": True, "signed": True}) == "received"
    assert intercom_sync.release_note({"accepted": True, "signed": True}) == "WisKey קיבל את הפקודה. זה אינו אישור שהדלת נפתחה בפועל."
    # the marker is not upgraded by anything else on the answer
    agree = {"station_acknowledged": True, "relay_state_before": 0, "relay_state_after": 0, "relay_returned_to_initial_state": True}
    assert intercom_sync.release_level({"accepted": True, "signed": True, "outcome": "completed", "verification": agree}) == "received"


def test_facts_never_carry_more_than_wiskeys_keys():
    facts = intercom_sync.release_verification({"station_acknowledged": True, "relay_state_before": 0, "relay_state_after": 0,
                                                "relay_returned_to_initial_state": True, "host": "x", "relay": 1, "user": "u"})
    assert tuple(facts) == intercom_sync.RELEASE_FACTS
    # a relay state is 0 or 1 - True / 2 / "0" are not samples; an acknowledgement and "returned" are bools, never 1
    odd = intercom_sync.release_verification({"station_acknowledged": 1, "relay_state_before": True, "relay_state_after": "0",
                                              "relay_returned_to_initial_state": 1})
    assert odd == {"station_acknowledged": None, "relay_state_before": None, "relay_state_after": None, "relay_returned_to_initial_state": None}
    # `completed` needs WisKey's word AND facts that agree; the facts alone never upgrade an answer
    agree = {"station_acknowledged": True, "relay_state_before": 0, "relay_state_after": 0, "relay_returned_to_initial_state": True}
    assert intercom_sync.release_outcome("completed", agree) == "completed"
    assert intercom_sync.release_outcome("accepted", agree) == "accepted" and intercom_sync.release_outcome(None, agree) == "accepted"
    for key, value in (("station_acknowledged", None), ("relay_state_before", None), ("relay_state_after", None),
                       ("relay_state_after", 1), ("relay_returned_to_initial_state", None), ("relay_returned_to_initial_state", False)):
        assert intercom_sync.release_outcome("completed", {**agree, key: value}) == "accepted", key


def test_a_relay_that_did_not_come_back_to_rest_is_never_the_plain_success_line():
    """Review 2630 M1: the station acknowledged the release, but its relay did not read back at rest - WisKey says it did not return to its
    initial state, or both samples are known and differ (a stuck relay, a hold-open mode, a wrong relay level). The command was accepted;
    the door may be standing unlocked. It reads `relay_not_restored` (amber "check that the door is locked") - never `accepted` /
    `completed` in the success colour, and never "the door opened"."""
    ack = {"station_acknowledged": True, "relay_state_before": 0, "relay_state_after": 0, "relay_returned_to_initial_state": True}
    for facts in ({**ack, "relay_state_after": 1, "relay_returned_to_initial_state": False},
                  {**ack, "relay_state_before": None, "relay_state_after": None, "relay_returned_to_initial_state": False},
                  {**ack, "relay_state_after": 1, "relay_returned_to_initial_state": True},  # WisKey's word contradicted by its own samples
                  {**ack, "relay_state_before": 1, "relay_state_after": 0, "relay_returned_to_initial_state": None}):
        for outcome in ("accepted", "completed"):
            got = intercom_sync.project_release({"accepted": True, "outcome": outcome, "verification": facts})
            assert got["outcome"] == "accepted" and got["verification"] == facts, (outcome, facts)
            assert intercom_sync.release_level(got) == "relay_not_restored", (outcome, facts)
            note = intercom_sync.release_note(got)
            assert note.startswith("הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה") and "בדקו שהדלת נעולה" in note, note
    # a catalogue note (the system-notes ratchet): the Hebrew above, and its English for an English reader
    from smplwise.i18n import localize

    en = localize(intercom_sync.RELEASE_NOTES["relay_not_restored"], "en")
    assert "did not read back at rest" in en and "check that the door is locked" in en and "opened" not in en.replace("actually opened", "")
    # what is NOT a relay left energised: agreeing samples, a sample missing with `returned` unknown, no acknowledgement reported
    # (AKUVOX-CONTRACT-2631: WisKey's own `accepted` and a missing sample read the neutral `received`, never the green `accepted`)
    for facts, level in (({**ack}, "received"), ({**ack, "relay_state_after": None, "relay_returned_to_initial_state": None}, "received"),
                         ({**ack, "station_acknowledged": None, "relay_state_after": 1, "relay_returned_to_initial_state": False}, "received")):
        assert intercom_sync.release_level({"accepted": True, "outcome": "accepted", "verification": facts}) == level, facts
    # facts of the wrong type are null (release_verification), never read as "differ": True is not the relay state 1
    assert not intercom_sync.relay_not_restored({**ack, "relay_state_before": True, "relay_state_after": 0, "relay_returned_to_initial_state": None})


# ---------------------------------------------------------------- through the route


def _akuvox_station(monkeypatch: pytest.MonkeyPatch, settings: Any, writes: str) -> None:
    """The station is an Akuvox station by the capabilities document (no WisKey read); the installation switch is `writes`."""
    stations = {STATION_ID: {"station_id": STATION_ID, "provider": "akuvox", "provider_known": True}}
    snap = sc.Snapshot(sc.REPORTED, None, stations)
    monkeypatch.setattr(sc, "snapshot", lambda _settings, who="": snap)
    monkeypatch.setattr(sc, "cached_providers", lambda: {STATION_ID: "akuvox"})
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (ro.AKUVOX_WRITES_KEY, writes))
    ro.invalidate_switch()


@pytest.fixture()
def clean_caps():
    sc._reset_for_tests()
    ro._reset_for_tests()
    yield
    ro.flush()
    sc._reset_for_tests()
    ro._reset_for_tests()


def _answering(frame: dict[str, Any]):
    def answer(msg: dict[str, Any]) -> list[Any] | None:
        if msg["type"] != UNLOCK:
            return None
        return [{"id": msg["id"], "type": "result", **copy.deepcopy(frame)}]
    return answer


@pytest.mark.parametrize("name", sorted(VECTORS))
def test_each_vector_through_the_release_route(name, feed, monkeypatch, clean_caps):  # noqa: F811
    v = VECTORS[name]
    want = v["expect"]
    app, fakes, c = actions_feed(feed, _answering(v["frame"]), overview=copy.deepcopy(ACTIONS_OVERVIEW))
    s = feed[1]
    if v["provider"] == "akuvox":
        _akuvox_station(monkeypatch, s, "on")
    r = release(c, STATION_ID)
    assert r.status_code == want["status"], r.text
    body = r.json()
    [frame] = sent(fakes, "stations/test_unlock")
    assert frame == {"id": frame["id"], "type": UNLOCK, "station_id": STATION_ID, "lock": 1, "api_contract": 1}, "the same frame for both makers"
    [outcome] = audit_rows(s, "intercom.release", "outcome")
    if want["outcome"] == "ok":
        # AKUVOX-CONTRACT-2631: `route` - what the route adds once it knows the station (an Akuvox `{accepted: true}` is marked `unverified`)
        route = v.get("route", want)
        assert body["release"] == route["release"] and body["state"] == "ready" and body["command_id"]
        assert body["note"] == intercom_sync.RELEASE_NOTES[route["level"]]
        assert outcome["details"]["outcome"] == "ok" and outcome["details"]["result"] == want["release"], "the facts are kept in the audit"
        return
    assert body["code"] == want["code"] and body["details"]["outcome"] == want["outcome"] and body["details"]["wiskey_code"] == want["wiskey_code"]
    assert outcome["details"]["outcome"] == want["outcome"] and outcome["reason"] == want["wiskey_code"]
    again = release(c, STATION_ID)
    if want["outcome"] == "unknown":
        # never retried: the relay is held after an unknown outcome - the second press is refused before anything is sent
        assert again.status_code == 409 and again.json()["code"] == "intercom_release_in_progress", again.text
        assert again.json()["details"]["outcome"] == "not_sent" and body["details"]["retry_after_s"] > 0
        assert len(sent(fakes, "stations/test_unlock")) == 1
    else:
        # refused: nothing reached the device and the relay is free; nothing is repeated by Arx - only a new press sends a new frame,
        # and it gets the same refusal
        assert body["retryable"] is False
        assert again.status_code == want["status"] and again.json()["code"] == want["code"]
        assert len(sent(fakes, "stations/test_unlock")) == 2


@pytest.mark.parametrize("name", ["akuvox_success_completed", "hikvision_success", "akuvox_success_acknowledgement_not_reported"])
def test_the_release_note_follows_the_readers_language(name, feed, monkeypatch, clean_caps):  # noqa: F811
    """I18N-SYSNOTES-2631: the route's `note` is a catalogue note - a Hebrew reader gets the bytes above (test_each_vector_through_the_release_route),
    an English reader its English; neither ever says the door opened."""
    v = VECTORS[name]
    app, fakes, c = actions_feed(feed, _answering(v["frame"]), overview=copy.deepcopy(ACTIONS_OVERVIEW))
    if v["provider"] == "akuvox":
        _akuvox_station(monkeypatch, feed[1], "on")
    assert c.put("/api/v1/me/prefs", json={"ui.lang": "en"}, headers=as_user("sam")).status_code == 200
    r = release(c, STATION_ID)
    assert r.status_code == 200, r.text
    level = v["expect"]["level"]
    assert r.json()["note"] == intercom_sync.RELEASE_NOTES[level].render("en") != intercom_sync.RELEASE_NOTES[level]
    assert "not a confirmation that the door actually opened" in r.json()["note"]


def test_an_akuvox_station_with_the_switch_off_is_refused_before_anything_is_sent(feed, monkeypatch, clean_caps):  # noqa: F811
    """WisKey's message of 10.12: on the Arx side the release of an Akuvox station is gated by `access.akuvox_writes_allowed` (default
    off). Unchanged by this row - pinned here beside the vectors."""
    app, fakes, c = actions_feed(feed, _answering(VECTORS["akuvox_success_completed"]["frame"]))
    _akuvox_station(monkeypatch, feed[1], "off")
    r = release(c, STATION_ID)
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE and r.json()["details"]["outcome"] == "not_sent", r.text
    assert sent(fakes, "stations/test_unlock") == []


def test_the_devices_tile_reports_the_firmware_refusal_as_refused(feed, monkeypatch, clean_caps):  # noqa: F811
    """The tile / map / home card door (POST /ha/entities/{id}/actions -> open_from_tile) rides the same `open_door`: the firmware refusal
    reaches it as the same 409, outcome `refused`, and its action row is `failed` (never `unknown`)."""
    app, fakes, c = actions_feed(feed, _answering(VECTORS["akuvox_firmware_refused"]["frame"]))
    s = feed[1]
    _akuvox_station(monkeypatch, s, "on")
    with Database(s.db_path).connection() as conn:
        conn.execute("INSERT INTO ha_entities(entity_id, domain, name, platform, config_entry_id, state, state_seen_at, first_seen_at, updated_at) "
                     "VALUES ('lock.main_gate','lock','Gate','hikvision_intercom',?,'locked','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')",
                     (STATION_ID,))
    r = c.post("/api/v1/intercom/door-map/apply-suggestions", json={"confirmed": True})
    assert r.status_code == 200 and "lock.main_gate" in r.json()["applied"], r.text
    r = c.post("/api/v1/ha/entities/lock.main_gate/actions", headers=as_user("sam"),
               json={"allowed_action_id": "lock.unlock", "client_request_id": str(uuid.uuid4()), "expires_at": soon(), "confirmation_grant": "confirmed"})
    assert r.status_code == 409 and r.json()["code"] == "intercom_firmware_too_old" and r.json()["details"]["outcome"] == "refused", r.text
    assert len(sent(fakes, "stations/test_unlock")) == 1
    with Database(s.db_path).connection(mode="read") as conn:
        row = conn.execute("SELECT status, error FROM ha_actions ORDER BY rowid DESC LIMIT 1").fetchone()
    assert row is not None and (row["status"], row["error"]) == ("failed", "intercom_firmware_too_old")


# ---------------------------------------------------------------- the browser's copy


def frontend_fixture() -> dict[str, Any]:
    """What the browser is checked against (frontend/tests/unit-akuvox-unlock-2621.spec.ts): per vector, the answer of the release route
    as the pieces make it - a success's `release`, or an error's status, code and `details.outcome`."""
    out: dict[str, Any] = {}
    for name in sorted(VECTORS):
        got = _piecewise(copy.deepcopy(VECTORS[name]["frame"]))
        if got["outcome"] == "ok":
            out[name] = {"status": 200, "body": {"release": got["release"], "note": intercom_sync.release_note(got["release"])}, "level": got["level"]}
        else:
            out[name] = {"status": got["status"], "body": {"code": got["code"], "details": {"outcome": got["outcome"], "wiskey_code": got["wiskey_code"]}}}
    return {"note": "GENERATED by smplwise_vms/backend/tests/test_akuvox_unlock_2621.py (frontend_fixture) from tests/fixtures/akuvox_unlock_2621/vectors.json",
            "answers": out}


def test_the_frontend_fixture_is_the_backend_answer():
    assert json.loads(FRONTEND_FIXTURE.read_text(encoding="utf-8")) == frontend_fixture(), "regenerate: write_frontend_fixture()"


def write_frontend_fixture() -> None:
    FRONTEND_FIXTURE.write_text(json.dumps(frontend_fixture(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":  # python tests/test_akuvox_unlock_2621.py --write
    import sys

    if "--write" in sys.argv:
        write_frontend_fixture()
        print(f"wrote {FRONTEND_FIXTURE}")
