"""FIX-WA3-2572: the third deep review of the WisKey / access area (docs/review/DEEP-REVIEW-2571-WISKEY-ACCESS.md, WA3-01..16).

FAKES ONLY: the fake direct feature port (wkcap_fakes.FakeDirectPort), the scripted emergency engine of the door product world
(fake_doorwin_adapters.ProductWorld), the fake Supervisor / Core of the managed install (test_wiskey_managed_install_2382.FakePlatform),
in-memory registries. Nothing contacts WisKey, Home Assistant, a station, a door or the lab.

Each test asserts the FIXED behaviour; the probes of the review (P1..P4) asserted the faulty one - rebuilt here the other way round.
- WA3-01: an OPEN attempt after an UNKNOWN acts for the person who asked it (an explicit retry by another administrator) and is not
  refused because the starter's account was deactivated meanwhile (owner decision a: "in an emergency we always open").
- WA3-02: a release that left doors held can be asked AGAIN (fresh confirmation, the presser's name); a refusal WisKey gave an
  earlier release is not the answer to the new one.
- WA3-03: a reused release id is refused, and the context of a release is the incident being released now.
- WA3-04 / 05 / 06: the managed install never leaves Core down after an accepted-but-unconfirmed stop, never leaves an unverified new
  tree in place after a crash or a marker failure, and offers the rollback when it could not put the tree back.
- WA3-07 / 11 / 12: card capture, WhatsApp send state and held consent messages recover instead of staying stuck.
- WA3-08 / 09 / 10 (dormant capture lease): small fixes + a go-live guard. WA3-13 / 15 / 16: lows.
"""
from __future__ import annotations

import asyncio
import datetime as dt
import json
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
import test_wkcap_295 as wk
from fake_doorwin_adapters import ProductWorld
from test_t06_admission_295 import fenv, make_user  # noqa: F401 - a fixture
from test_wiskey_adopt_2272_features import Client as JobsClient
from test_wiskey_adopt_2272_features import _db as jobs_db
from test_wiskey_adopt_2272_features import _job as job_doc
from test_wiskey_adopt_2272_features import _tpl
from test_wiskey_managed_install_2382 import API, _adopted, _audit_rows, _job, world  # noqa: F401 - a fixture
from wkcap_fakes import FakeDirectPort

from smplwise.db import bump_permission_revision, set_setting
from smplwise.errors import ApiError
from smplwise.rbac import STATION, Principal
from smplwise.services import capture_lease as cl
from smplwise.services import door_emergency as de
from smplwise.services import door_windows as dw
from smplwise.services import door_windows_engine as dwe
from smplwise.services import intercom_adapter as iad
from smplwise.services import intercom_capture as icap
from smplwise.services import intercom_consent as icons
from smplwise.services import lease_events as le
from smplwise.services import messaging_accounts as ma
from smplwise.services import wiskey_emergency_direct as ed
from smplwise.services import wiskey_installed_features as wif
from smplwise.services import wiskey_managed_install as wmi
from smplwise.services.tickets.channel import NOT_SENT, SENT, SendResult

BACKEND = Path(__file__).resolve().parents[1]


# ================================================================ WA3-01 / WA3-03: the context of a door call (direct engine)

def _open_incident(e: Any, *, starter: str, state: str = "in_effect_partial", iid: str = "inc-x", rid: str = "inc-1") -> None:
    with e.db.connection() as conn:
        conn.execute("INSERT INTO door_emergency_incidents(id, kind, scope_type, scope_id, state, actor_kind, requested_by, requested_at, request_id, "
                     "doors_total) VALUES (?, 'open', 'installation', '*', ?, 'person', ?, '2026-11-29T08:00:00Z', ?, 1)", (iid, state, starter, rid))
        conn.execute("INSERT INTO door_emergency_doors(incident_id, station_id, relay, phase, state, code, attempts, last_at) "
                     "VALUES (?, 'st-a', 1, 'apply', 'unknown', 'running', 1, '2026-11-29T08:00:01Z')", (iid,))


def _deactivate(e: Any, user_id: str) -> None:
    with e.db.connection() as conn:
        conn.execute("UPDATE users SET active = 0 WHERE id = ?", (user_id,))
        bump_permission_revision(conn)


def _actor_of_last_start(port: FakeDirectPort) -> dict[str, Any]:
    return port.sent("features/start")[-1]["policy_snapshot"]["actor"]


def _first_attempt_unknown(e: Any, port: FakeDirectPort, starter: Any) -> Any:
    """The starter's OPEN went out and its outcome is UNKNOWN (the door row says so too)."""
    _open_incident(e, starter=starter.user_id)
    eng = wk.engine_for(e, port, ed.incident_context)
    port.result_mode = "unknown"
    assert eng.apply("open", "st-a", 1, "inc-1:st-a:1", "").state == "unknown"
    port.result_mode = "finished"
    return eng


def test_wa3_01_a_bounded_retry_the_starter_can_no_longer_authorize_leaves_the_door_unknown(fenv):
    """Probe P1: the starter's account was disabled after the press. Arx's RBAC is not bypassed (nothing is sent), but the door is NOT
    "refused" - nothing was learnt about it - so another entitled person can still press "try again" (next test)."""
    e = fenv
    port = FakeDirectPort()
    starter = make_user(e, "wa3_s1", "emergency_open", STATION, "st-a")
    eng = _first_attempt_unknown(e, port, starter)
    sent = len(port.sent("features/start"))
    _deactivate(e, starter.user_id)
    out = eng.apply("open", "st-a", 1, "inc-1:st-a:1", "")
    assert out.state == "unknown" and out.code.startswith("retry_not_authorized:"), out
    assert len(port.sent("features/start")) == sent, "nothing is sent in the name of a person Arx cannot authorize"


def test_wa3_01_an_explicit_retry_by_another_administrator_is_sent_in_that_persons_name(fenv, monkeypatch):
    e = fenv
    port = FakeDirectPort()
    starter = make_user(e, "wa3_s2", "emergency_open", STATION, "st-a")
    eng = _first_attempt_unknown(e, port, starter)
    with e.db.connection() as conn:  # the starter lost everything: deactivated and every grant revoked
        conn.execute("UPDATE bindings SET revoked_at = ? WHERE subject_kind = 'user' AND subject_id = ?", ("2026-11-29T08:00:02Z", starter.user_id))
    _deactivate(e, starter.user_id)
    monkeypatch.setattr(de, "enabled", lambda conn: True)
    monkeypatch.setattr(de, "open_enabled", lambda conn, settings: True)
    monkeypatch.setattr(dw, "DOOR_DIRECTORY", lambda conn: [dw.Door("st-a", 1, "דלת א", "לובי", "Asia/Jerusalem")])
    admin = Principal(user_id=e.admin.user_id, username=e.admin.username, display_name=e.admin.display_name, source="dev")  # a system administrator
    with e.db.connection() as conn:
        r = de.retry_open(conn, e.settings, admin, incident_id="inc-x", station_id="st-a", relay=1, confirm_door="דלת א",
                          now=dt.datetime(2026, 11, 29, 8, 1, tzinfo=dt.timezone.utc), dev_mode=True)
    assert r["state"] == "pending"
    out = eng.apply("open", "st-a", 1, "inc-1:st-a:1", "")
    assert out == dwe.DoorOutcome("acknowledged", "acknowledged"), out
    assert _actor_of_last_start(port) == {"kind": "human", "user_id": admin.user_id}, "WisKey's ledger names the person who retried"
    assert port.sent("features/start")[-1]["policy_snapshot"]["private_input"]["retry_of"] is not None, "a new attempt on the same fence"
    with e.db.connection(mode="read") as conn:
        ctx = ed.incident_context(conn, "inc-1:st-a:1")
        audit = conn.execute("SELECT actor_user_id FROM audit_log WHERE action = 'door.emergency.retry_open' AND decision = 'allowed'").fetchall()
    assert ctx.principals[0].user_id == admin.user_id and [a[0] for a in audit] == [admin.user_id]


def test_wa3_01_a_release_still_needs_an_active_releaser(fenv):
    """The relaxation is for the OPEN direction only (WA2-01 stays): an inactive releaser is refused, nothing is sent."""
    e = fenv
    port = FakeDirectPort()
    starter = make_user(e, "wa3_s3", "emergency_open", STATION, "st-a")
    releaser = make_user(e, "wa3_r3", "emergency_lock", STATION, "st-a")
    _open_incident(e, starter=starter.user_id)
    eng = wk.engine_for(e, port, ed.incident_context)
    assert eng.apply("open", "st-a", 1, "inc-1:st-a:1", "").state == "acknowledged"
    with e.db.connection() as conn:
        conn.execute("UPDATE door_emergency_incidents SET state = 'releasing', released_by = ?, released_at = '2026-11-29T08:05:00Z', release_request_id = 'rel-1'",
                     (releaser.user_id,))
    _deactivate(e, releaser.user_id)
    sent = len(port.sent("features/start"))
    assert eng.release("open", "st-a", 1, "rel-1:r:st-a:1") == dwe.DoorOutcome("refused", "Unauthorized")
    assert len(port.sent("features/start")) == sent


def test_wa3_03_a_reused_release_id_resolves_the_incident_being_released_now(fenv):
    """Probe P2 the other way round: two incidents carry the same release id; the context is the one in `releasing` (B), not the older (A)."""
    e = fenv
    a = make_user(e, "wa3_a", "emergency_lock", STATION, "st-a")
    b = make_user(e, "wa3_b", "emergency_lock", STATION, "st-a")
    starter = make_user(e, "wa3_s4", "emergency_open", STATION, "st-a")
    with e.db.connection() as conn:
        for iid, rid, state, rel, at in (("inc-old", "req-old", "released", a.user_id, "2026-11-20T08:05:00Z"),
                                         ("inc-new", "req-new", "releasing", b.user_id, "2026-11-29T08:05:00Z")):
            conn.execute("INSERT INTO door_emergency_incidents(id, kind, scope_type, scope_id, state, actor_kind, requested_by, requested_at, request_id, "
                         "doors_total, released_by, released_at, release_request_id) VALUES (?, 'open', 'installation', '*', ?, 'person', ?, ?, ?, 1, ?, ?, 'rel-same')",
                         (iid, state, starter.user_id, at, rid, rel, at))
    with e.db.connection(mode="read") as conn:
        assert ed.incident_context(conn, "rel-same:r:st-a:1").principals[0].user_id == b.user_id


def test_wa3_03_the_call_forms_are_matched_by_pattern_so_a_station_id_with_a_colon_stays_a_release():
    assert ed.release_id_of("rel-1:r:st:x:1") == "rel-1", "a station id with a colon must not turn a release into an apply"
    assert ed.release_id_of("cli-9:sup:r:st-a:2") == "cli-9:sup" and ed.release_id_of("rel-1:r:st-a:1") == "rel-1"
    assert ed.release_id_of("inc-1:st-a:1") is None and ed.release_id_of("no-such-request") is None


# ================================================================ WA3-02 / WA3-03 through the product (scripted engine)

@pytest.fixture()
def pw(settings, monkeypatch):
    w = ProductWorld(settings, monkeypatch, go_live=True)
    w.emergency_on()
    return w


def _release_with(pw: ProductWorld, iid: str, kind: str, client_id: str, user: str | None = None):
    p = pw.post("/doors/emergency/prepare", user, action="release", kind=kind, incident_id=iid, drill=False)
    if p.status_code != 200:
        return p
    return pw.post(f"/doors/emergency/incidents/{iid}/release", user, confirm_token=p.json()["confirm_token"], confirmed=True, client_request_id=client_id)


def _release_calls(pw: ProductWorld, station: str) -> list[dict[str, Any]]:
    return [c for c in pw.emergency.calls if c["door"] == f"{station}:1" and c["phase"] == "release"]


def test_wa3_03_a_release_id_is_used_once(pw):
    first = pw.press("lock_secure").json()["incident"]
    assert _release_with(pw, first["id"], "lock_secure", "release-id-0001").status_code == 200
    pw.t[0] += dt.timedelta(seconds=11)
    second = pw.press("lock_secure").json()["incident"]
    r = _release_with(pw, second["id"], "lock_secure", "release-id-0001")
    assert r.status_code == 409 and r.json()["code"] == "duplicate_request", r.text
    assert pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", second["id"])[0]["state"] != "releasing"
    assert _release_with(pw, second["id"], "lock_secure", "release-id-0002").status_code == 200


def test_wa3_02_a_partly_refused_release_is_offered_again_and_released_in_the_pressers_name(pw):
    pw.emergency.release_script = {f"{pw.ENTRY}:1": ["refused", "acknowledged"]}
    inc = pw.press("lock_secure").json()["incident"]
    assert pw.release(inc["id"], "lock_secure").status_code == 200
    assert pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]["state"] == "released_partial"
    state = pw.get("/doors/emergency/state").json()
    again = state.get("release_again")
    assert again and again["id"] == inc["id"] and again["held_doors"] == 1 and again["can_release"] is True, state
    other_doors = {c["door"] for c in pw.emergency.calls if c["phase"] == "release"} - {f"{pw.ENTRY}:1"}
    pw.bind("second", "site_admin")  # another person holding the emergency permissions presses "release again"
    r = _release_with(pw, inc["id"], "lock_secure", "release-again-01", user="second")
    assert r.status_code == 200, r.text
    assert len(_release_calls(pw, pw.ENTRY)) == 2, "the held door gets ONE new release"
    assert all(len([c for c in pw.emergency.calls if c["door"] == d and c["phase"] == "release"]) == 1 for d in other_doors), "released doors untouched"
    row = pw.rows("SELECT state, released_by, release_request_id FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]
    assert row == {"state": "released", "released_by": "dev-second", "release_request_id": "release-again-01"}
    audit = pw.rows("SELECT actor_user_id, details_json FROM audit_log WHERE action = 'door.emergency.released' AND reason = 'release_again'")
    assert len(audit) == 1 and audit[0]["actor_user_id"] == "dev-second" and json.loads(audit[0]["details_json"])["doors"] == 1
    assert "release_again" not in pw.get("/doors/emergency/state").json() or pw.get("/doors/emergency/state").json()["release_again"] is None


def test_wa3_02_release_again_is_refused_while_a_newer_incident_exists(pw):
    pw.emergency.release_script = {f"{pw.ENTRY}:1": ["refused"]}
    inc = pw.press("lock_secure").json()["incident"]
    pw.release(inc["id"], "lock_secure")
    pw.t[0] += dt.timedelta(seconds=11)
    newer = pw.press("lock_secure").json()["incident"]  # a newer incident holds the doors now: its hold is the door's latest event
    r = _release_with(pw, inc["id"], "lock_secure", "release-again-02")
    assert r.status_code == 409 and r.json()["code"] == "not_releasable", r.text
    assert pw.get("/doors/emergency/state").json()["active"]["id"] == newer["id"]


def test_r6ad_02_an_open_whose_release_ended_unknown_is_offered_again(pw, monkeypatch):
    """Review 6 R6AD-02: the live case - an emergency OPEN whose release of one door ended UNKNOWN (its bounded retry was planned but
    never runs once the incident left `releasing`). The door is offered "release again"; one person's press sends ONE new release."""
    monkeypatch.setattr(dwe.WiskeyEmergencyEngine, "open_supported", True)
    assert pw.post("/doors/emergency/attestation", version=de.ATTESTATION_VERSION, accepted=True, confirmed=True).status_code == 200
    assert pw.put("/doors/emergency/settings", changes={"doors.emergency.open_enabled": "on"}, confirmed=True).status_code == 200
    pw.emergency.release_script = {f"{pw.ENTRY}:1": ["unknown", "acknowledged"]}
    inc = pw.press("open").json()["incident"]
    assert pw.release(inc["id"], "open").status_code == 200
    assert pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]["state"] == "released_partial"
    for _ in range(3):  # nothing goes out on its own
        pw.t[0] += dt.timedelta(seconds=11)
        de.retry_tick(pw.db, pw.settings, pw.t[0])
    assert len(_release_calls(pw, pw.ENTRY)) == 1
    again = pw.get("/doors/emergency/state").json().get("release_again")
    assert again and again["id"] == inc["id"] and again["held_doors"] == 1, again
    r = _release_with(pw, inc["id"], "open", "release-again-03")
    assert r.status_code == 200, r.text
    assert len(_release_calls(pw, pw.ENTRY)) == 2, "exactly one new release, on the person's press"
    assert pw.rows("SELECT state FROM door_emergency_incidents WHERE id = ?", inc["id"])[0]["state"] == "released"


def test_wa3_02_a_release_wiskey_refused_does_not_answer_a_later_release(fenv):
    """Direct engine: WisKey denied the first release; a later release (a new release id) is a NEW attempt, judged afresh."""
    e = fenv
    port = FakeDirectPort()
    starter = make_user(e, "wa3_s5", "emergency_open", STATION, "st-a")
    releaser = make_user(e, "wa3_r5", "emergency_lock", STATION, "st-a")
    _open_incident(e, starter=starter.user_id)
    eng = wk.engine_for(e, port, ed.incident_context)
    assert eng.apply("open", "st-a", 1, "inc-1:st-a:1", "").state == "acknowledged"
    with e.db.connection() as conn:
        conn.execute("UPDATE door_emergency_incidents SET state = 'releasing', released_by = ?, released_at = '2026-11-29T08:05:00Z', release_request_id = 'rel-1'",
                     (releaser.user_id,))
    port.result_outcome = "denied"
    assert eng.release("open", "st-a", 1, "rel-1:r:st-a:1") == dwe.DoorOutcome("refused", "denied")
    sent = len(port.sent("features/start"))
    port.result_outcome = "acknowledged"
    with e.db.connection() as conn:  # the person presses "release again": a new release id
        conn.execute("UPDATE door_emergency_incidents SET release_request_id = 'rel-2', released_at = '2026-11-29T08:07:00Z'")
    assert eng.release("open", "st-a", 1, "rel-2:r:st-a:1") == dwe.DoorOutcome("acknowledged", "acknowledged")
    assert len(port.sent("features/start")) == sent + 1, "exactly one new release request"


# ================================================================ WA3-04 / 05 / 06: the managed install

def test_wa3_04_an_accepted_stop_that_was_not_confirmed_in_time_is_followed_by_one_start(world, monkeypatch):
    """Probe P3 the other way round: the stop is accepted, the core API answers past the 90 s window, then Core goes down."""
    _adopted(world)
    p = world["platform"]
    late = {"down_at": None}

    def stop() -> str:
        p.calls.append("stop")
        late["down_at"] = wmi.CLOCK() + wmi.STOP_CONFIRM_S + 30
        return "ok"

    def up() -> bool:
        if late["down_at"] is not None and wmi.CLOCK() >= late["down_at"]:
            p.running, late["down_at"] = False, None
        return p.running

    monkeypatch.setattr(p, "stop_core", stop)
    monkeypatch.setattr(p, "core_api_up", up)
    target = world["cfg"] / "custom_components" / "hikvision_intercom"
    before = wmi.tree_digest(target)
    assert world["client"].post(API + "/upgrade").status_code == 202
    job = _job(world)
    assert job["state"] == "aborted" and job["code"] == "core_did_not_stop", job
    assert p.calls == ["gate", "backups", "stop", "start"], p.calls
    wmi.SLEEP(600)  # long after the run: Core answers (it was started again once it went down)
    assert up() is True and p.calls.count("start") == 1
    assert wmi.tree_digest(target) == before, "nothing else was done"


def test_wa3_04_startup_recovery_covers_an_aborted_run_whose_accepted_stop_was_never_followed_by_a_start(world):
    _adopted(world)
    p = world["platform"]
    p.running = False
    steps = [{"name": n, "state": "done", "code": None, "at": "x"} for n in ("preflight", "core_gate", "backup_check", "snapshot_before")]
    steps.append({"name": "stop_core", "state": "failed", "code": "core_did_not_stop", "at": "x"})
    with world["db"].write_aside() as conn:
        set_setting(conn, wmi.K_JOB, json.dumps({"id": "20300101T000000Z-abcdef", "state": "aborted", "code": "core_did_not_stop", "kind": "convert",
                                                 "steps": steps, "finished_at": "2030-01-01T00:00:00Z", "rollback_of": None}))
    assert wmi.recover_interrupted(world["db"], world["settings"]) == "crash_recovered"
    assert p.running and p.calls == ["start"]
    assert _job(world)["state"] == "aborted", "the status stays honest"
    assert wmi.recover_interrupted(world["db"], world["settings"]) is None and p.calls == ["start"], "once"


def _fail_once_after(monkeypatch: Any, step: str) -> None:
    real = wmi._job_update
    armed = {"on": True}

    def flaky(db: Any, job: dict[str, Any]) -> None:
        last = job["steps"][-1] if job.get("steps") else {}
        if armed["on"] and last.get("name") == step and last.get("state") == "done":
            armed["on"] = False
            raise sqlite3.OperationalError("database or disk is full")
        real(db, job)

    monkeypatch.setattr(wmi, "_job_update", flaky)


def test_wa3_05_a_crash_right_after_the_swap_puts_the_previous_tree_back_before_core_starts(world, monkeypatch):
    """Probe P4 the other way round: the bookkeeping write after the swap fails once."""
    _adopted(world)
    p = world["platform"]
    target = world["cfg"] / "custom_components" / "hikvision_intercom"
    before = wmi.tree_digest(target)
    _fail_once_after(monkeypatch, "swap")
    assert world["client"].post(API + "/upgrade").status_code == 202
    job = _job(world)
    assert job["state"] == "failed" and job["code"] == "run_crashed", job
    assert p.calls == ["gate", "backups", "stop", "start"] and p.running, p.calls
    assert wmi.tree_digest(target) == before, "Core starts on the tree that ran before, never on an unverified new one"
    assert (world["cfg"] / wmi.CONFIG_MARKER).exists(), "the config marker is back"
    view = world["client"].get(API).json()
    assert view["installed"]["ownership"] == "adopted" and view["plan"] == "convert", view["installed"]
    rows = [json.loads(x["details_json"]) for x in _audit_rows(world["db"], "wiskey.managed.run") if x["reason"] == "run_crashed"]
    assert rows and "swapped_tree_restored" in rows[-1]["core_rescue"]


def test_wa3_05_when_the_tree_cannot_be_put_back_the_owners_rollback_is_offered(world, monkeypatch):
    _adopted(world)
    _fail_once_after(monkeypatch, "swap")

    def cannot(*_a: Any, **_k: Any) -> list[str]:
        raise OSError(5, "I/O error")

    monkeypatch.setattr(wmi, "_unverified_back", cannot, raising=False)
    assert world["client"].post(API + "/upgrade").status_code == 202
    target = world["cfg"] / "custom_components" / "hikvision_intercom"
    assert wmi.tree_digest(target) == world["managed_digest"], "the new tree stayed (it could not be put back)"
    view = world["client"].get(API).json()
    assert view["rollback_available"] is True, "the previous tree is in the stage: the owner can roll back"


def test_r6ad_10_a_crash_inside_the_automatic_rollback_leaves_the_started_tree_for_the_owners_rollback(world, monkeypatch):
    """Review 6 R6AD-10: the new tree was STARTED (it may have migrated WisKey's storage) and failed its check; the automatic rollback
    stopped Core and then a bookkeeping write failed. The rescue must not put the old tree back without the storage rule: Core is started
    once, the tree stays, and the owner's rollback (which restores the storage when the schema changed) is offered."""
    _adopted(world)
    p = world["platform"]
    first_start = p.start_core

    def start_broken() -> str:  # from the first start on the new tree the entries do not load: verify fails -> automatic rollback
        p.broken.add("2.0.1-rc.10")
        return first_start()

    monkeypatch.setattr(p, "start_core", start_broken)
    real = wmi._job_update
    armed = {"on": True}

    def flaky(db: Any, job: dict[str, Any]) -> None:
        last = job["steps"][-1] if job.get("steps") else {}
        if armed["on"] and last.get("name") == "rollback" and last.get("state") == "running":
            armed["on"] = False
            raise sqlite3.OperationalError("database or disk is full")
        real(db, job)

    monkeypatch.setattr(wmi, "_job_update", flaky)
    assert world["client"].post(API + "/upgrade").status_code == 202
    job = _job(world)
    assert job["state"] == "failed" and job["code"] == "run_crashed", job
    assert p.calls[-1] == "start" and p.running, p.calls
    target = world["cfg"] / "custom_components" / "hikvision_intercom"
    assert wmi.tree_digest(target) == world["managed_digest"], "the started tree is not swapped back without its storage"
    assert world["client"].get(API).json()["rollback_available"] is True


def test_wa3_06_a_marker_move_failure_after_the_swap_undoes_the_swap(world, monkeypatch):
    _adopted(world)
    target = world["cfg"] / "custom_components" / "hikvision_intercom"
    before = wmi.tree_digest(target)
    real_replace = wmi.os.replace

    def replace(src: Any, dst: Any) -> None:
        if "markers" in str(dst):
            raise OSError(13, "Permission denied")
        real_replace(src, dst)

    monkeypatch.setattr(wmi.os, "replace", replace)
    assert world["client"].post(API + "/upgrade").status_code == 202
    job = _job(world)
    assert job["state"] == "aborted" and job["code"] == "swap_failed", job
    assert wmi.tree_digest(target) == before, "the job says nothing was changed - and nothing was"
    assert (world["cfg"] / wmi.CONFIG_MARKER).exists() and world["platform"].running


# ================================================================ WA3-07: card capture after a confirm that came back

def test_wa3_07_a_session_back_from_applying_is_followed_again(monkeypatch):
    reg = icap.CaptureRegistry()
    monkeypatch.setattr(icap, "POLL_S", 0.03)
    monkeypatch.setattr(reg, "_tick", lambda *a, **k: None)
    owner = Principal(user_id="u-1", username="u1", display_name="U", source="test")
    token = reg.reserve("u-1", "st-a")
    cap = reg.register(token, {"session_id": "s-1", "state": "waiting"}, owner, "p-1", "st-a", None, 1, 1, None, None)
    try:
        assert reg.set_state(cap, "captured") and reg.begin_applying(cap)
        deadline = time.monotonic() + 1.0
        while time.monotonic() < deadline:  # the poller's next looks while the confirm is on its way
            time.sleep(0.05)
        reg.back_to_captured(cap)  # the confirm was not sent / refused at once
        assert reg._thread is not None and reg._thread.is_alive(), "the returned session has its expiry and abandon again"
    finally:
        reg.clear()


# ================================================================ WA3-11: a WhatsApp account learnt "disconnected" from sends

def test_wa3_11_a_learnt_disconnected_lapses_to_one_probe_and_a_refresh_clears_it():
    t = [0.0]
    tr = ma.SendStateTracker(clock=lambda: t[0])
    down = SendResult(NOT_SENT, "ha_unavailable")
    tr.note("entry:x", down)
    tr.note("entry:x", down)
    assert tr.derived("entry:x") == ma.DISCONNECTED
    t[0] += ma.DISCONNECTED_PROBE_S
    assert tr.derived("entry:x") == ma.STATE_UNKNOWN, "after the cool-down one send may find out (sendable for a `sends` account)"
    assert ma.AccountStatus(tr.derived("entry:x"), "sends").sendable
    tr.note("entry:x", down)  # the probe failed: closed again for another period
    assert tr.derived("entry:x") == ma.DISCONNECTED
    tr.refresh()
    assert tr.derived("entry:x") == ma.STATE_UNKNOWN, "a mirror refresh forgets a learnt disconnected"
    tr.note("entry:y", down)
    tr.note("entry:y", SendResult(NOT_SENT, "invalid_number"))  # the account answered: not a sign that it is down
    tr.note("entry:y", down)
    assert tr.derived("entry:y") == ma.STATE_UNKNOWN, "two down answers in a row are needed"
    tr.note("entry:y", SendResult(SENT))
    assert tr.derived("entry:y") == ma.CONNECTED


# ================================================================ WA3-12: a held consent message left in `releasing`

def _held(db: Any, state: str = "releasing", created: str | None = None) -> str:
    hid = uuid.uuid4().hex
    with db.write_aside() as w:
        w.execute("INSERT INTO intercom_held_messages(id, consent_request_id, person_id, actor_user_id, actor_source, template_id, body_hash, "
                  "client_request_id, created_at, state) VALUES (?, 'cr-1', 'person-1', 'dev-joni', 'dev', 'tpl-1', 'h', ?, ?, ?)",
                  (hid, f"cli-{hid[:8]}", created or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), state))
    return hid


def _held_row(db: Any, hid: str) -> dict[str, Any]:
    with db.connection(mode="read") as conn:
        return dict(conn.execute("SELECT state, reason, message_id FROM intercom_held_messages WHERE id = ?", (hid,)).fetchone())


def test_wa3_12_a_row_left_releasing_without_a_message_record_is_due_again(client):
    db = client.app.state.db
    hid = _held(db)
    assert icons.recover_interrupted(db) == 1
    assert _held_row(db, hid)["state"] == "due", "nothing was recorded, so nothing was sent: the normal rules decide again"


def test_wa3_12_a_row_left_releasing_with_a_message_record_takes_its_outcome(client):
    db = client.app.state.db
    hid_sent, hid_pending = _held(db), _held(db)
    with db.write_aside() as w:
        for hid, outcome in ((hid_sent, "sent"), (hid_pending, "pending")):
            w.execute("INSERT INTO intercom_messages(id, at, actor_user_id, person_id, kind, chars, client_request_id, outcome) "
                      "VALUES (?, '2026-11-29T08:00:00Z', 'dev-joni', 'person-1', 'template', 10, ?, ?)", (f"m-{hid[:6]}", f"held-{hid}", outcome))
    assert icons.recover_interrupted(db) == 2
    assert _held_row(db, hid_sent) == {"state": "released", "reason": None, "message_id": f"m-{hid_sent[:6]}"}
    assert _held_row(db, hid_pending) == {"state": "released", "reason": "uncertain", "message_id": f"m-{hid_pending[:6]}"}, "never sent twice"
    with db.connection(mode="read") as conn:
        n = conn.execute("SELECT COUNT(*) FROM audit_log WHERE action = ?", (icons.AUDIT_HELD,)).fetchone()[0]
    assert n == 2


def test_wa3_12_an_exception_during_the_release_never_leaves_the_row_releasing(client, monkeypatch):
    db = client.app.state.db
    hid = _held(db, state="due")

    def boom(*_a: Any, **_k: Any) -> Any:
        raise RuntimeError("unexpected")

    monkeypatch.setattr(icons, "_release_one", boom)
    icons.release_due(db, client.app.state.settings)
    assert _held_row(db, hid)["state"] == "due"


# ================================================================ WA3-08 / 09 / 10: the dormant capture lease

def test_wa3_08_waking_the_lease_worker_never_waits_for_a_running_round():
    w = le.LeaseWorker()
    w._run = lambda stop: None  # the worker thread itself does nothing here
    holding, release = threading.Event(), threading.Event()

    def round_in_progress() -> None:
        with w._lock:  # a round holds the round lock across a transport call
            holding.set()
            release.wait(5)

    t = threading.Thread(target=round_in_progress, daemon=True)
    t.start()
    holding.wait(2)
    done = threading.Event()
    starter = threading.Thread(target=lambda: (w._ensure_thread(), done.set()), daemon=True)
    starter.start()
    try:
        assert done.wait(1.0), "a request holding the write gate must not wait for the worker's round"
    finally:
        release.set()
        t.join(2)


def test_wa3_08_09_guard_the_capture_lease_route_stays_closed():
    """Two parts of the review stay open while the route is dormant: WA3-08 is fixed for wake() only (a round still holds the round lock
    across transport calls and write_aside writes), and WA3-09's "a LOCK refuses a NEW lease" contradicts CAPEMERGENCY2-295
    (tests/test_capemergency2_295.py::test_a_lock_in_effect_does_not_refuse_a_new_lease) - an owner decision. Before the route may go
    live both must be settled."""
    assert cl.GO_LIVE_PERMITTED is False and cl.MIN_BRIDGE_FOR_CAPTURE_LEASE is None, (
        "the capture lease route is being enabled: first settle DEEP-REVIEW-2571 WA3-08 (no round lock across a transport call) and "
        "WA3-09 (does a LOCK refuse a new lease? owner decision)")


def test_wa3_09_an_incident_is_marked_done_only_after_its_revoke_ran(monkeypatch):
    calls = {"n": 0}

    def flaky(*_a: Any, **_k: Any) -> int:
        calls["n"] += 1
        if calls["n"] == 1:
            raise RuntimeError("queue unavailable")
        return 1

    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE audit_log (action TEXT, resource_id TEXT)")
    monkeypatch.setattr(cl, "route_on", lambda c: True)
    monkeypatch.setattr(cl, "live_refs", lambda: ["lease-1"])
    monkeypatch.setattr(cl, "on_authority_change", flaky)
    monkeypatch.setattr(cl, "_audit", lambda *a, **k: None)
    assert cl.on_emergency_open(conn, "inc-9", "open") == 0, "the first revoke failed (never raises)"
    assert cl.on_emergency_open(conn, "inc-9", "open") == 1, "not marked done: the next call revokes"
    assert cl.on_emergency_open(conn, "inc-9", "open") == 0, "done now"


# ================================================================ WA3-13 / 15 / 16

def test_wa3_13_another_messages_operation_id_is_a_conflict_never_its_sent():
    conn = jobs_db()
    jobs = wif.TemplateJobs(conn)
    client = JobsClient(job_doc("completed", {"state": "accepted", "code": "provider_accepted", "provider_accepted": True}))
    assert asyncio.run(jobs.enqueue(client, _tpl(req="msg-a"), ttl_s=60)).outcome == "accepted"
    other = asyncio.run(jobs.enqueue(client, _tpl(req="msg-b"), ttl_s=60))  # user B reuses user A's client request id -> the same operation id
    assert (other.outcome, other.code) == ("not_sent", "operation_conflict"), other
    assert len([c for c in client.calls if c[0] == "enqueue"]) == 1


def test_wa3_15_a_follower_of_a_technical_read_waits_the_technical_time_out(monkeypatch):
    ad = iad.IntercomAdapter()
    waited: list[float] = []

    class Flight:
        def wait(self, timeout: float) -> bool:
            waited.append(timeout)
            return True

    monkeypatch.setattr(ad.cache, "peek", lambda key, ttl: (None, False))
    monkeypatch.setattr(ad.cache, "lead", lambda key: Flight())
    monkeypatch.setattr(ad, "_read", lambda *a, **k: {"state": "error", "last_error": "x", "codes": None})
    ad._cached(None, "u-1", ("codes", "st-a"), "codes", None, None, command="stations/technical_codes_get")
    assert waited == [iad.TECHNICAL_TIMEOUT_S + 5.0]


def test_wa3_16_an_instant_at_the_edge_of_the_calendar_is_the_uniform_not_found(monkeypatch):
    ad = iad.IntercomAdapter()
    monkeypatch.setattr(ad, "_feature", lambda *a: None)
    auth = SimpleNamespace(event_portrait=lambda station: True, principal=SimpleNamespace(user_id="u-1"))
    with pytest.raises(ApiError) as exc:
        ad.event_portrait(None, auth, "ev-1", "st-a", dt.datetime(1, 1, 1, tzinfo=dt.timezone.utc))
    assert exc.value.status == 404
