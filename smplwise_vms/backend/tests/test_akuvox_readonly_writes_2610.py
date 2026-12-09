"""AKUVOX-READONLY-2610 (owner decision on question 6 of the row's change note): at a station Arx knows to be an Akuvox station - read
only in this version - every person and card write that touches it is refused by the SERVER, not only hidden by the screens:
409 `intercom_station_read_only`, `details.outcome = "not_sent"`, an audited refusal row, and nothing sent to WisKey.

Covered: the person writes (create / update / delete, archive / restore / on-off / temporary cancel, the photo), a card by number in
and out, the card capture (start, whether the person or the reader is at the Akuvox station; and its confirm), the station users
(adopt / delete from the station / ignore) and the approval of an external access grant whose doors include the station. A person
wholly on Hikvision stations keeps every write. Out of scope by the owner's decision: the deep health check, the CSV export.

The station is marked Akuvox the way the gate learns it (services/wiskey_station_caps.py `snapshot` / `cached_providers`); the
stateful fake WisKey (tests/fake_wiskey.py) holds u1 (entry-a + entry-b), u2 (entry-b), u3 (none), u4 (entry-c), u5 (entry-a +
entry-c). Synthetic data only."""
from __future__ import annotations

from typing import Any

import pytest
from conftest import as_user
from fake_wiskey import PREFIX
from intercom_station_scope import station_scope  # noqa: F401 - a fixture of `wx`
from test_access_grants import Env as GrantsEnv
import test_intercom as ti
from test_intercom import audit_rows, fast_capture, feed  # noqa: F401 - fixtures
from test_intercom_writes_s11 import API, PHOTO, rev, sent, wx  # noqa: F401 - `wx` is a fixture
from test_intercom_writes_s11 import env as envelope

from smplwise.errors import ApiError
from smplwise.services import access_grants as ag
from smplwise.services import akuvox_readonly as ro
from smplwise.services import intercom_writes as iw
from smplwise.services import wiskey_station_caps as caps

CODE = "intercom_station_read_only"
WRITES = ("users/create", "users/update", "users/delete", "users/archive", "users/unarchive", "users/set_active", "users/temporary_cancel",
          "cards/add", "cards/remove", "cards/capture_start", "cards/capture_confirm", "users/ignore")


def mark_akuvox(monkeypatch: pytest.MonkeyPatch, *station_ids: str) -> None:
    """The capabilities as the gate holds them: these stations reported by WisKey as provider `akuvox`, the rest not reported."""
    stations = {sid: {"station_id": sid, "provider": "akuvox", "provider_known": True} for sid in station_ids}
    snap = caps.Snapshot(caps.REPORTED, None, stations)
    monkeypatch.setattr(caps, "snapshot", lambda settings, who="": snap)
    monkeypatch.setattr(caps, "cached_providers", lambda: {sid: "akuvox" for sid in station_ids})


def refused(r: Any, what: str) -> None:
    assert r.status_code == 409, (what, r.status_code, r.text)
    j = r.json()
    assert j["code"] == CODE and j["details"]["outcome"] == "not_sent" and j["details"]["reason"] == caps.R_PHASE, (what, j)


def writes_sent(fake: Any) -> list[str]:
    return [m["type"][len(PREFIX):] for m in fake.received if str(m.get("type", "")).startswith(PREFIX) and m["type"][len(PREFIX):] in WRITES]


# ---------------------------------------------------------------- the helpers


def test_the_read_only_ids_come_from_the_capabilities_and_never_raise(monkeypatch, settings):
    assert ro.read_only_ids(settings) == frozenset(), "nothing reported: nothing is read only (today's behaviour)"
    mark_akuvox(monkeypatch, "entry-c")
    assert ro.read_only_ids(settings) == {"entry-c"} and ro.read_only_ids() == {"entry-c"}
    assert ro.stations_refusal(frozenset({"entry-c"}), ["entry-a", "entry-b"]) is None
    exc = ro.stations_refusal(frozenset({"entry-c"}), ["entry-a", "entry-c"])
    assert isinstance(exc, ApiError) and exc.status == 409 and exc.code == CODE and exc.details["stations"] == ["entry-c"]

    def boom(settings: Any, who: str = "") -> Any:
        raise RuntimeError("a feed double without the facts")

    monkeypatch.setattr(caps, "snapshot", boom)
    assert ro.read_only_ids(settings) == frozenset(), "a guard that cannot tell keeps today's behaviour"


def test_a_new_person_or_station_user_named_at_an_akuvox_station_is_refused_by_the_create_gate(monkeypatch, wx):
    """iw.gate_create is the gate of a new person AND of a station user adopted into WisKey or deleted from the station (the station
    users' route steps): with the settings it also refuses a read-only station."""
    import sqlite3

    from smplwise.rbac import Principal
    from smplwise.services import intercom_authority as ia

    _fake, _c, s = wx
    mark_akuvox(monkeypatch, "entry-c")
    conn = sqlite3.connect(s.db_path)
    conn.row_factory = sqlite3.Row
    try:
        root = ia.Authority(conn, Principal(user_id="dev-root", username="root", display_name="root", source="dev"))
        with pytest.raises(ApiError) as caught:
            iw.gate_create(root, ["entry-a", "entry-c"], sensitive=False, settings=s)
        assert caught.value.code == CODE
        assert iw.gate_create(root, ["entry-a"], sensitive=False, settings=s) in (ia.NAMES, ia.SENSITIVE)
        assert iw.gate_create(root, ["entry-c"], sensitive=False) in (ia.NAMES, ia.SENSITIVE), "without the settings: the scope rule only"
    finally:
        conn.close()


# ---------------------------------------------------------------- the person and card writes


def test_every_person_and_card_write_that_adds_or_changes_at_an_akuvox_station_is_refused_unsent_and_audited(monkeypatch, wx):
    fake, c, s = wx
    mark_akuvox(monkeypatch, "entry-c")
    before = len(writes_sent(fake))
    root = as_user("root")
    calls = (
        ("intercom.person.create", lambda: c.post(API + "/people", json=envelope(data={"display_name": "Tal", "employee_no": "2101",
                                                                                         "permission_overrides": {"entry-c": "allow"},
                                                                                         "door_permissions": {"entry-c": [1]}}), headers=root)),
        ("intercom.person.update", lambda: c.put(API + "/people/u4", json=envelope(data={"display_name": "Renamed"}, revision=rev(fake, "u4")), headers=root)),
        ("intercom.person.update", lambda: c.put(API + "/people/u2", json=envelope(data={"permission_overrides": {"entry-c": "allow"}, "door_permissions": {"entry-c": [1]}},
                                                                                   revision=rev(fake, "u2")), headers=root)),
        ("intercom.person.unarchive", lambda: c.post(API + "/people/u4/unarchive", json=envelope(revision=rev(fake, "u4"), confirmed=True), headers=root)),
        ("intercom.person.set_active", lambda: c.post(API + "/people/u4/active", json=envelope(active=True, revision=rev(fake, "u4")), headers=root)),
        ("intercom.person.card_add", lambda: c.post(API + "/people/u4/cards", json=envelope(card_no="QX7731ZK", revision=rev(fake, "u4")), headers=root)),
        ("intercom.person.photo", lambda: c.put(API + "/people/u4/photo", json=envelope(photo=PHOTO, revision=rev(fake, "u4")), headers=root)),
    )
    for action, call in calls:
        n = len(audit_rows(s, action, "refused"))
        refused(call(), action)
        rows = audit_rows(s, action, "refused")
        assert len(rows) == n + 1 and rows[-1]["reason"] == CODE, (action, rows[-1:])
    assert writes_sent(fake)[before:] == [], "nothing reached WisKey"
    assert "QX7731ZK" not in str([r["details"] for r in audit_rows(s, "intercom.person.card_add")])


def test_removals_at_an_akuvox_station_are_sent_and_audited_read_only_removal(monkeypatch, wx):
    """Owner decision (09.12, review fixes): a write that only removes access is allowed at a read-only station
    (akuvox_readonly.READ_ONLY_ALLOWS_REMOVALS) and its audit row names the read-only stations (`read_only_removal`)."""
    fake, c, s = wx
    mark_akuvox(monkeypatch, "entry-c")
    assert ro.READ_ONLY_ALLOWS_REMOVALS is True
    root = as_user("root")
    calls = (
        ("intercom.person.set_active", "users/set_active", lambda: c.post(API + "/people/u4/active", json=envelope(active=False, revision=rev(fake, "u4")), headers=root)),
        ("intercom.person.card_remove", "cards/remove", lambda: c.post(API + "/people/u5/cards/c1/remove", json=envelope(revision=rev(fake, "u5"), confirmed=True),
                                                                       headers=root)),
        ("intercom.person.archive", "users/archive", lambda: c.post(API + "/people/u5/archive", json=envelope(revision=rev(fake, "u5"), confirmed=True), headers=root)),
        ("intercom.person.delete", "users/delete", lambda: c.post(API + "/people/u4/delete", json=envelope(revision=rev(fake, "u4"), confirmed=True), headers=root)),
    )
    for action, command, call in calls:
        n = len(sent(fake, command))
        r = call()
        # the gate let it through: the command reached WisKey (the fake's own answer - e.g. an unknown card - is not the point here)
        assert r.status_code == 200 or r.json()["details"].get("outcome") != "not_sent", (action, r.status_code, r.text)
        assert len(sent(fake, command)) == n + 1, (action, "the removal reached WisKey")
        rows = [x for x in audit_rows(s, action) if (x["details"] or {}).get("read_only_removal")]
        assert rows and rows[-1]["details"]["read_only_removal"] == ["entry-c"], (action, audit_rows(s, action)[-2:])


def test_a_person_wholly_on_other_stations_keeps_every_write(monkeypatch, wx):
    fake, c, _s = wx
    mark_akuvox(monkeypatch, "entry-c")
    r = c.put(API + "/people/u2", json=envelope(data={"display_name": "Still editable"}, revision=rev(fake, "u2")), headers=as_user("root"))
    assert r.status_code == 200, r.text
    r = c.post(API + "/people/u1/cards", json=envelope(card_no="QX7731ZL", revision=rev(fake, "u1")), headers=as_user("mia"))
    assert r.status_code == 403 and r.json()["code"] == "intercom_person_scope", "the station scope still answers first for a restricted caller"
    r = c.post(API + "/people", json=envelope(data={"display_name": "Noa", "employee_no": "2102", "permission_overrides": {"entry-b": "allow"},
                                                   "door_permissions": {"entry-b": [1]}}), headers=as_user("root"))
    assert r.status_code == 200, r.text
    assert sent(fake, "users/update") and sent(fake, "users/create")


def test_a_restricted_caller_is_answered_by_the_scope_rule_before_the_read_only_rule(monkeypatch, wx):
    fake, c, _s = wx
    mark_akuvox(monkeypatch, "entry-a")
    r = c.post(API + "/people/u2/archive", json=envelope(revision=rev(fake, "u2"), confirmed=True), headers=as_user("mia"))
    assert r.status_code in (403, 404) and r.json()["code"] != CODE, "a person off her chain is not described by the station's maker"
    refused(c.put(API + "/people/u6", json=envelope(data={"display_name": "Gal B"}, revision=rev(fake, "u6")), headers=as_user("mia")), "mia u6")
    assert not sent(fake, "users/update")


def test_card_capture_at_or_for_an_akuvox_station_is_refused_unsent_and_audited(monkeypatch, wx):
    fake, c, s = wx
    mark_akuvox(monkeypatch, "entry-c")
    root = as_user("root")
    # the reader is at the Akuvox station (the person is on a Hikvision one)
    r = c.post(API + "/people/u2/card-capture", json=envelope(station_id="entry-c", reader_id=0, revision=rev(fake, "u2"), confirmed=True), headers=root)
    refused(r, "reader at entry-c")
    # the person is at the Akuvox station (the reader is on a Hikvision one)
    r = c.post(API + "/people/u5/card-capture", json=envelope(station_id="entry-a", reader_id=0, revision=rev(fake, "u5"), confirmed=True), headers=root)
    refused(r, "person on entry-c")
    rows = audit_rows(s, "intercom.card_capture.start", "refused")
    assert [row["reason"] for row in rows][-2:] == [CODE, CODE]
    assert not sent(fake, "cards/capture_start")


def test_a_capture_started_before_the_station_was_known_cannot_be_confirmed(feed, fast_capture, monkeypatch):  # noqa: F811
    """tests/test_intercom.py's scripted enrollment: a card is read at entry-a, THEN WisKey reports entry-a as an Akuvox station - the
    collected card is not added (409, audited, no `cards/capture_confirm` frame)."""
    fake = ti.FakeEnrollment()
    _, fakes, c = ti.capture_feed(feed, fake)
    r = ti.cap_start(c)
    assert r.status_code == 200, r.text
    sid = r.json()["capture"]["session_id"]
    ti.wait_state(c, sid, "waiting")
    fake.present()
    ti.wait_state(c, sid, "captured")
    mark_akuvox(monkeypatch, "entry-a")
    refused(ti.cap_confirm(c, sid), "confirm")
    assert ti.audit_rows(feed[1], "intercom.card_capture.confirm", "refused")[-1]["reason"] == CODE
    assert not ti.sent(fakes, "cards/capture_confirm")


def test_station_users_at_an_akuvox_station_are_neither_stored_nor_sent(monkeypatch, wx):
    fake, c, s = wx
    mark_akuvox(monkeypatch, "entry-c")
    r = c.post(API + "/station-people/ignore", json=envelope(employee_no="3001", station_ids=["entry-c"], ignored=True, confirmed=True), headers=as_user("root"))
    assert r.status_code == 200, r.text
    [res] = r.json()["results"]
    assert res["outcome"] == "not_sent" and res["code"] == CODE and res["stored"] is False, res
    [row] = audit_rows(s, "intercom.station_people.ignore")
    assert row["decision"] == "denied" and row["reason"] == CODE and row["resource_id"] == "entry-c"
    assert not sent(fake, "users/ignore")


# ---------------------------------------------------------------- the external access grants


@pytest.fixture()
def grants(settings, monkeypatch):
    e = GrantsEnv(settings, monkeypatch)
    yield e
    ag.reset_for_tests()


def test_a_grant_with_a_door_at_an_akuvox_station_is_not_approved_and_never_provisioned(monkeypatch, grants):
    gid = grants.request().json()["grant"]["id"]  # the doors {"st-a": [1]}
    mark_akuvox(monkeypatch, "st-a")
    r = grants.approve(gid)
    assert r.status_code == 409 and r.json()["code"] == CODE, r.text
    assert grants.grant(gid)["state"] == "requested"
    rows = audit_rows(grants.settings, "access.grant.approve")
    assert rows[-1]["decision"] == "denied" and rows[-1]["reason"] == "station_read_only"
    grants.run()
    assert grants.engine.calls == [], "the worker provisions nothing"
    # the same request at another station is approved as before
    monkeypatch.setattr(caps, "cached_providers", lambda: {"st-z": "akuvox"})
    assert grants.approve(gid).status_code == 200
