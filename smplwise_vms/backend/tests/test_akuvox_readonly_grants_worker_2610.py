"""AKUVOX-READONLY-2610, question 7 of the row's change note (the lead's decision of 09.12: add the worker-side check now).

The approval of an external access grant checks the stations against the capabilities CACHE only (the grant service holds no
settings). Two gaps followed: a grant approved before its station was reported as Akuvox was still provisioned by the worker, and after
a restart - before anything had read the capabilities - a grant at an Akuvox station could be approved and provisioned. The worker now
re-checks every grant against the CURRENT read-only stations before it sends anything:

- a read-only (Akuvox) station: nothing is sent; the step is audited `access.grant.provision` denied / `station_read_only` and the
  grant's authority is withdrawn (`refused`; a grant that never reached WisKey ends at once);
- a station whose capabilities were not read yet while WisKey offers the read (an empty cache after a restart): the existing
  provisioning hold (`provision_after`, PROVISION_RETRY_S, no attempt spent) - a retryable wait, never a denial;
- a Hikvision-only grant, or a WisKey that does not offer the read at all (an older WisKey: question 1), provisions as before;
- the code of an active grant is not written at a read-only station (code `not_delivered` / `station_read_only`).

Fakes only (tests/fake_wiskey.FakeAccessEngine, the grants harness of test_access_grants.py); synthetic station ids."""
from __future__ import annotations

from datetime import timedelta
from typing import Any

import pytest
from test_access_grants import DUE, T0
from test_access_grants import Env as GrantsEnv
from test_intercom import audit_rows

from smplwise.services import access_grants as ag
from smplwise.services import akuvox_readonly as ro
from smplwise.services import wiskey_station_caps as caps


@pytest.fixture()
def grants(settings, monkeypatch):
    caps._reset_for_tests()
    e = GrantsEnv(settings, monkeypatch)
    yield e
    ag.reset_for_tests()
    caps._reset_for_tests()


def report(monkeypatch: pytest.MonkeyPatch, **providers: str) -> None:
    """WisKey reported the capabilities: these stations with these providers (the snapshot the gate holds; the cache agrees)."""
    stations = {sid: {"station_id": sid, "provider": p, "provider_known": True} for sid, p in providers.items()}
    snap = caps.Snapshot(caps.REPORTED, None, stations)
    monkeypatch.setattr(caps, "snapshot", lambda settings, who="": snap)
    monkeypatch.setattr(caps, "cached_providers", lambda: dict(providers))


def offered_before(settings: Any) -> None:
    """This WisKey answered the capabilities read once before (the durable flag); the restart then forgets the memory. Review round 2
    (M3): only such a WisKey - or a known read-only station - makes a missing copy a WAIT; without either it is the base's GO."""
    from smplwise.db import Database

    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, 'on')", (ro.OFFERED_KEY,))
    ro._reset_for_tests()


def started(monkeypatch: pytest.MonkeyPatch, settings: Any) -> None:
    """The worker as the app starts it: with the settings (main.py -> WORKER.start(db, settings))."""
    monkeypatch.setattr(ag, "_SETTINGS", settings)


def approved(e: GrantsEnv, doors: dict | None = None) -> str:
    gid = e.request(doors=doors).json()["grant"]["id"]
    r = e.approve(gid)
    assert r.status_code == 200, r.text
    assert e.grant(gid)["state"] == "approved"
    return gid


# ---------------------------------------------------------------- the verdict helper


def test_the_verdict_fails_closed_on_what_is_not_read_and_open_only_for_an_old_wiskey(monkeypatch, settings):
    from smplwise.db import Database

    Database(settings.db_path).migrate()
    assert ro.provisioning_verdict(settings, []) == (ro.GO, [])
    assert ro.provisioning_verdict(None, ["st-a"]) == (ro.GO, []), "no settings and nothing cached: the cache cannot tell"
    report(monkeypatch, **{"st-a": "hikvision", "st-c": "akuvox"})
    assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.GO, [])
    assert ro.provisioning_verdict(settings, ["st-a", "st-c"]) == (ro.DENY, ["st-c"])
    assert ro.provisioning_verdict(None, ["st-c"]) == (ro.DENY, ["st-c"]), "without settings the cache still denies"
    assert ro.provisioning_verdict(settings, ["st-a", "st-x"]) == (ro.WAIT, ["st-x"]), "a station the document does not name waits"
    monkeypatch.setattr(caps, "snapshot", lambda settings, who="": caps.Snapshot(caps.UNAVAILABLE, "no_copy"))
    ro._reset_for_tests()
    assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.GO, []), "nothing ever read, nothing known: the base's behaviour (round 2, M3)"
    offered_before(settings)
    assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.WAIT, ["st-a"]), "a WisKey that offers the read, nothing read now: wait"
    monkeypatch.setattr(caps, "snapshot", lambda settings, who="": caps.Snapshot(caps.NOT_REPORTED, "not_listed"))
    # review round 3 (L2): this WisKey offered the read before - `not_listed` now tells nothing about a station it never named: wait
    assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.WAIT, ["st-a"])
    with Database(settings.db_path).connection() as conn:
        conn.execute("DELETE FROM settings WHERE key = ?", (ro.OFFERED_KEY,))
    ro._reset_for_tests()
    assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.GO, []), "an old WisKey (never offered the read) cannot report an Akuvox station (question 1)"

    def boom(settings: Any, who: str = "") -> Any:
        raise RuntimeError("a feed that blew up")

    monkeypatch.setattr(caps, "snapshot", boom)
    assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.WAIT, ["st-a"])


# ---------------------------------------------------------------- a grant approved before the station was known as Akuvox


@pytest.mark.parametrize("with_settings", [True, False], ids=["worker-started", "cache-only"])
def test_a_grant_approved_before_its_station_was_known_as_akuvox_is_not_provisioned(monkeypatch, settings, grants, with_settings):
    gid = approved(grants)  # the doors {"st-a": [1]}; nothing was reported yet, so the approval passed
    if with_settings:
        started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "akuvox"})  # WisKey now reports st-a as an Akuvox station
    grants.run()
    assert grants.engine.calls == [], "nothing is sent to WisKey (no person created, no door map)"
    g = grants.grant(gid)
    assert g["state"] == "revoked" and g["end_reason"] == "refused" and not g["pushed"], g
    assert g["code_state"] == "not_delivered"
    rows = [r for r in audit_rows(grants.settings, "access.grant.provision") if r["resource_id"] == gid]
    assert rows and rows[-1]["decision"] == "denied" and rows[-1]["reason"] == "station_read_only", rows
    assert rows[-1]["details"]["stations"] == ["st-a"]
    grants.clock[0] = T0 + timedelta(seconds=ag.PROVISION_RETRY_S + 1)
    grants.run()
    assert grants.engine.calls == [] and grants.transport.sent == [], "and never later"


# ---------------------------------------------------------------- a restart: the capabilities were never read


def test_after_a_restart_with_an_empty_cache_the_worker_waits_until_the_capabilities_are_read(monkeypatch, settings, grants):
    gid = approved(grants)
    caps._reset_for_tests()  # the restart: nothing cached
    offered_before(settings)
    started(monkeypatch, settings)
    # the served copy of WisKey is not there yet: the real snapshot answers "unavailable, nothing known"
    monkeypatch.setattr(caps, "availability", lambda settings: (False, "no_copy"))
    grants.run()
    assert grants.engine.calls == [], "nothing is sent while the station's capabilities are unknown"
    g = grants.grant(gid)
    assert g["state"] == "approved", "a wait, not a denial"
    assert g["provision_after"] == ag.iso(T0 + timedelta(seconds=ag.PROVISION_RETRY_S)) and g["provision_attempts"] == 0, g
    held = [r for r in audit_rows(grants.settings, "access.grant.provision_held") if r["resource_id"] == gid]
    assert held and held[-1]["reason"] == "capabilities_not_read" and held[-1]["details"]["stations"] == ["st-a"]
    assert not [r for r in audit_rows(grants.settings, "access.grant.provision") if r["resource_id"] == gid and r["decision"] == "denied"]
    # still unknown after the hold: held again, still nothing sent
    grants.clock[0] = T0 + timedelta(seconds=ag.PROVISION_RETRY_S + 1)
    grants.run()
    assert grants.engine.calls == [] and grants.grant(gid)["state"] == "approved"
    # the capabilities are read (st-a is a Hikvision station): the next retry provisions
    report(monkeypatch, **{"st-a": "hikvision"})
    grants.run()
    assert grants.grant(gid)["state"] == "approved", "the hold is kept until its time"
    grants.clock[0] = T0 + timedelta(seconds=2 * ag.PROVISION_RETRY_S + 2)
    grants.run()
    g = grants.grant(gid)
    assert g["state"] == "active" and g["provision_after"] is None, g
    assert grants.person_of(gid)["doors"] == {"st-a": [1]}


def test_after_a_restart_a_grant_at_an_akuvox_station_waits_then_is_denied_once_the_capabilities_are_read(monkeypatch, settings, grants):
    gid = approved(grants)
    caps._reset_for_tests()
    offered_before(settings)
    started(monkeypatch, settings)
    monkeypatch.setattr(caps, "availability", lambda settings: (False, "no_copy"))
    grants.run()
    assert grants.engine.calls == [] and grants.grant(gid)["state"] == "approved"
    report(monkeypatch, **{"st-a": "akuvox"})
    grants.clock[0] = T0 + timedelta(seconds=ag.PROVISION_RETRY_S + 1)
    grants.run()
    assert grants.engine.calls == []
    g = grants.grant(gid)
    assert g["state"] == "revoked" and g["end_reason"] == "refused", g


# ---------------------------------------------------------------- Hikvision and an older WisKey keep today's behaviour


def test_a_hikvision_only_grant_still_provisions(monkeypatch, settings, grants):
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision", "st-c": "akuvox"})  # an Akuvox station elsewhere changes nothing for this grant
    gid = approved(grants)
    grants.run()
    g = grants.grant(gid)
    assert g["state"] == "active", g
    assert grants.person_of(gid)["doors"] == {"st-a": [1]}
    assert not [r for r in audit_rows(grants.settings, "access.grant.provision_held") if r["resource_id"] == gid]
    grants.clock[0] = DUE
    grants.run()
    assert grants.grant(gid)["code_state"] == "sent" and len(grants.transport.sent) == 1, "and its code leaves at its due time"


def test_an_older_wiskey_that_does_not_offer_the_capabilities_keeps_todays_behaviour(monkeypatch, settings, grants):
    caps._reset_for_tests()
    started(monkeypatch, settings)
    monkeypatch.setattr(caps, "availability", lambda settings: (False, "not_listed"))
    gid = approved(grants)
    grants.run()
    assert grants.grant(gid)["state"] == "active"


# ---------------------------------------------------------------- the code of an active grant


def test_no_code_is_written_at_a_station_reported_as_akuvox_after_the_grant_became_active(monkeypatch, settings, grants):
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision"})
    gid = approved(grants)
    grants.run()
    assert grants.grant(gid)["state"] == "active" and grants.grant(gid)["code_state"] == "pending"
    report(monkeypatch, **{"st-a": "akuvox"})
    grants.clock[0] = DUE
    grants.run()
    g = grants.grant(gid)
    assert g["code_state"] == "not_delivered" and grants.transport.sent == [], g
    assert "pin_generate" not in grants.engine.calls and grants.person_of(gid)["pin"] is None
    rows = [r for r in audit_rows(grants.settings, "access.grant.code_not_delivered") if r["resource_id"] == gid]
    assert rows and rows[-1]["reason"] == "station_read_only"


def test_the_code_waits_while_the_capabilities_are_not_read(monkeypatch, settings, grants):
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision"})
    gid = approved(grants)
    grants.run()
    assert grants.grant(gid)["state"] == "active"
    caps._reset_for_tests()
    offered_before(settings)
    monkeypatch.setattr(caps, "snapshot", lambda settings, who="": caps.Snapshot(caps.UNAVAILABLE, "no_copy"))
    grants.clock[0] = DUE
    grants.run()
    assert grants.grant(gid)["code_state"] == "pending" and grants.transport.sent == [], "held, not dropped"
    report(monkeypatch, **{"st-a": "hikvision"})
    grants.clock[0] = DUE + timedelta(minutes=1)
    grants.run()
    assert grants.grant(gid)["code_state"] == "sent" and len(grants.transport.sent) == 1


# ---------------------------------------------------------------- the linked person's own stations


def linked(e: GrantsEnv, *stations: str) -> str:
    """The contact is already linked to a WisKey person Arx created, who holds access at `stations` (outside the grant's doors)."""
    pid = "wk-linked"
    e.engine.add_person(pid, doors={sid: [1] for sid in stations})
    e.sql("INSERT INTO access_person_links(id, subject_kind, subject_id, wiskey_person_id, origin, linked_by, linked_at) "
          "VALUES ('lk-1', 'contact', ?, ?, 'created_from_arx', 'test', ?)", e.tech, pid, ag.iso(T0))
    return pid


def test_an_akuvox_station_among_the_linked_persons_own_stations_denies_and_sends_nothing(monkeypatch, settings, grants):
    pid = linked(grants, "st-c")
    gid = approved(grants)  # the doors {"st-a": [1]}; st-c not reported yet, so the approval passed
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision", "st-c": "akuvox"})
    grants.engine.calls.clear()
    grants.engine.updates.clear()
    grants.run()
    assert grants.engine.updates == [], "no write reaches WisKey"
    assert set(grants.engine.calls) <= {"get_person"}, ("only the read of the person", grants.engine.calls)
    g = grants.grant(gid)
    assert g["state"] == "revoked" and g["end_reason"] == "refused", g
    assert grants.engine.people[pid]["doors"] == {"st-c": [1]}, "the person is untouched"
    rows = [r for r in audit_rows(grants.settings, "access.grant.provision") if r["resource_id"] == gid]
    assert rows and rows[-1]["decision"] == "denied" and rows[-1]["reason"] == "station_read_only"
    assert rows[-1]["details"]["stations"] == ["st-c"], "the person's station, not the grant's door"


def test_a_linked_persons_station_whose_capabilities_are_unread_makes_the_worker_wait(monkeypatch, settings, grants):
    linked(grants, "st-c")
    gid = approved(grants)
    started(monkeypatch, settings)
    # an Akuvox station is known elsewhere (st-z), so the person's stations are checked; st-c is not in the capabilities yet
    report(monkeypatch, **{"st-a": "hikvision", "st-z": "akuvox"})
    grants.engine.updates.clear()
    grants.run()
    assert grants.engine.updates == [], "nothing is written while st-c is unread"
    g = grants.grant(gid)
    assert g["state"] == "approved" and g["provision_after"] is not None and g["provision_attempts"] == 0, g
    held = [r for r in audit_rows(grants.settings, "access.grant.provision_held") if r["resource_id"] == gid]
    assert held and held[-1]["reason"] == "capabilities_not_read" and held[-1]["details"]["stations"] == ["st-c"]


def test_a_linked_person_on_hikvision_stations_only_still_provisions(monkeypatch, settings, grants):
    pid = linked(grants, "st-c")
    gid = approved(grants)
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision", "st-c": "hikvision", "st-z": "akuvox"})
    grants.run()
    g = grants.grant(gid)
    assert g["state"] == "active", g
    assert grants.engine.people[pid]["doors"].get("st-a") == [1], "the grant's door was written onto the linked person"
    assert not [r for r in audit_rows(grants.settings, "access.grant.provision_held") if r["resource_id"] == gid]
