"""EMERGENCY-UNLOCK-FIRST-2870 (docs/changes/EMERGENCY-UNLOCK-FIRST-2870.md): the emergency OPEN that cancels an active emergency LOCK leaves at once -
without the 10-second gap and without the hourly limits. Every other start keeps them, and the permission, the two steps and the audit are the same.

Whether a LOCK is active is read from the server's own incidents, in the transaction that writes the OPEN. The engine is the scripted one of the door
tests; nothing reaches an access system, a station or a door."""
from __future__ import annotations

import datetime as dt
import threading
import uuid

import pytest
from fake_doorwin_adapters import ProductWorld

from smplwise.services import door_emergency as de
from smplwise.services import door_windows as dw
from smplwise.services import door_windows_engine as dwe


@pytest.fixture()
def pw(settings, monkeypatch):
    monkeypatch.setattr(dwe.WiskeyEmergencyEngine, "open_supported", True)
    monkeypatch.setitem(de.LIMITS, "prepare_per_min", 1000)  # the limit of the first step has its own tests
    w = ProductWorld(settings, monkeypatch, go_live=True)
    w.emergency_on()
    assert w.post("/doors/emergency/attestation", version=de.ATTESTATION_VERSION, accepted=True, confirmed=True).status_code == 200
    assert w.put("/doors/emergency/settings", changes={"doors.emergency.open_enabled": "on"}, confirmed=True).status_code == 200
    with w.db.connection() as conn:
        for s in ("site-a", "site-b"):
            conn.execute("INSERT INTO sites(id, name, sort_order, created_at, updated_at) VALUES (?, ?, 0, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')", (s, s))
    w.place(w.ENTRY, "site-a")
    w.place(w.SIDE, "site-b")
    return w


def tick(pw, seconds: int) -> None:
    pw.t[0] += dt.timedelta(seconds=seconds)


def ok(r) -> dict:
    assert r.status_code == 201, r.text
    return r.json()["incident"]


def limited(r, limit: str) -> None:
    assert r.status_code == 429, r.text
    assert r.json()["code"] == "rate_limited" and r.json()["details"]["limit"] == limit


def token(pw, kind: str, user: str | None = None, **scope: str) -> str:
    r = pw.post("/doors/emergency/prepare", user, kind=kind, **scope)
    assert r.status_code == 200, r.text
    return r.json()["confirm_token"]


def start(pw, tok: str, user: str | None = None, **more):
    return pw.post("/doors/emergency/incidents", user, confirm_token=tok, confirmed=True, client_request_id=str(uuid.uuid4()), **more)


def lock_row(pw, iid: str) -> dict:
    return pw.rows("SELECT * FROM door_emergency_incidents WHERE id = ?", iid)[0]


def past(pw, n: int, user: str = "dev-joni", minutes: int = 30) -> None:
    """`n` ended real incidents of `user`, inside the hour and outside the ten seconds."""
    at = dw.iso(pw.t[0] - dt.timedelta(minutes=minutes))
    with pw.db.connection() as conn:
        for _ in range(n):
            conn.execute("""INSERT INTO door_emergency_incidents(id, kind, scope_type, scope_id, state, requested_by, requested_at, request_id, doors_total)
                            VALUES (?, 'lock_secure', 'installation', '*', 'released', ?, ?, ?, 4)""", (str(uuid.uuid4()), user, at, str(uuid.uuid4())))


# ---------------------------------------------------------------- the OPEN that cancels the LOCK

def test_the_open_that_cancels_the_lock_leaves_at_once(pw):
    lock = ok(pw.press())
    tick(pw, 2)
    opened = ok(pw.press("open"))
    assert opened["state"] == "in_effect" and opened["counts"]["ok"] == 4
    row = lock_row(pw, lock["id"])
    assert (row["state"], row["superseded_by"]) == ("released", opened["id"])
    assert [(c["phase"], c["kind"]) for c in pw.emergency.calls] == [("apply", "lock_secure")] * 4 + [("release", "lock_secure")] * 4 + [("apply", "open")] * 4


def test_also_in_the_same_second(pw):
    lock = ok(pw.press())
    opened = ok(pw.press("open"))
    assert pw.get("/doors/emergency/state").json()["active"]["id"] == opened["id"], "the newer of two in one second"
    assert lock_row(pw, lock["id"])["superseded_by"] == opened["id"]


def test_without_the_hourly_limit_of_the_person(pw):
    past(pw, 4)
    ok(pw.press())  # the fifth of the hour
    tick(pw, 60)
    ok(pw.press("open"))


def test_without_the_hourly_limit_of_the_installation(pw):
    past(pw, 11, "dev-other")
    ok(pw.press())  # the twelfth
    tick(pw, 60)
    ok(pw.press("open"))


def test_a_lock_that_reached_only_some_of_the_doors_is_active_too(pw):
    pw.emergency.script = {f"{pw.ENTRY}:1": ["unknown"], f"{pw.SIDE}:1": ["refused"]}
    assert ok(pw.press())["state"] == "in_effect_partial"
    ok(pw.press("open"))


def test_a_lock_whose_release_is_still_on_its_way_is_active(pw):
    lock = ok(pw.press())
    with pw.db.connection() as conn:
        conn.execute("UPDATE door_emergency_incidents SET state = 'releasing', released_at = ? WHERE id = ?", (dw.iso(pw.t[0]), lock["id"]))
    ok(pw.press("open"))


def test_the_audit_says_what_it_said(pw):
    lock = ok(pw.press())
    ok(pw.press("open"))
    rows = pw.rows("SELECT action, decision, resource_id, reason FROM audit_log WHERE action LIKE 'door.emergency.%' AND action <> 'door.emergency.door_result' ORDER BY id")
    got = [(r["action"], r["decision"], r["reason"]) for r in rows if r["action"] in ("door.emergency.started", "door.emergency.released", "door.emergency.rate_limited")]
    assert got == [("door.emergency.started", "allowed", None), ("door.emergency.released", "allowed", "superseded_by_open"), ("door.emergency.started", "allowed", None)]
    assert [r["resource_id"] for r in rows if r["action"] == "door.emergency.released"] == [lock["id"]]


# ---------------------------------------------------------------- every other start keeps the limits

def test_a_second_open_waits(pw):
    ok(pw.press())
    opened = ok(pw.press("open"))
    assert pw.press("open").json()["code"] == "incident_active"
    assert pw.release(opened["id"], "open").status_code == 200
    limited(pw.press("open"), "user_gap")
    tick(pw, 11)
    ok(pw.press("open"))


def test_an_open_with_no_lock_waits(pw):
    past(pw, 5)
    limited(pw.press("open"), "user_hour")


def test_an_open_after_the_lock_was_released_waits(pw):
    lock = ok(pw.press())
    assert pw.release(lock["id"]).status_code == 200
    limited(pw.press("open"), "user_gap")


def test_the_open_that_left_at_once_counts_for_the_next_starts(pw):
    past(pw, 3)
    ok(pw.press())
    opened = ok(pw.press("open"))  # the fifth
    assert pw.release(opened["id"], "open").status_code == 200
    tick(pw, 11)
    limited(pw.press(), "user_hour")
    limited(pw.press("open"), "user_hour")


def test_a_lock_keeps_the_limits(pw):
    lock = ok(pw.press())
    assert pw.release(lock["id"]).status_code == 200
    limited(pw.press(), "user_gap")


def test_a_drill_of_a_lock_frees_no_real_open(pw):
    past(pw, 5)
    assert ok(pw.press(drill=True))["drill"] is True
    limited(pw.press("open"), "user_hour")


def test_a_drill_keeps_its_own_limit(pw, monkeypatch):
    monkeypatch.setitem(de.LIMITS, "drill_user_hour", 1)
    ok(pw.press(drill=True))
    limited(pw.press("open", drill=True), "drill_user_hour")


# ---------------------------------------------------------------- the server's state decides, at the moment of the start

def test_a_lock_that_ended_between_the_steps_frees_nothing(pw):
    lock = ok(pw.press())
    tok = token(pw, "open")
    assert pw.release(lock["id"]).status_code == 200
    limited(start(pw, tok), "user_gap")


def test_what_the_request_claims_changes_nothing(pw):
    past(pw, 5)
    for more in ({"incident_id": "x" * 32}, {"supersedes": "x" * 32}, {"active": {"kind": "lock_secure"}}):
        r = start(pw, token(pw, "open"), **more)
        assert r.status_code in (422, 429), r.text
    assert not pw.rows("SELECT id FROM door_emergency_incidents WHERE kind = 'open'")


# ---------------------------------------------------------------- another place, a wider place

def test_a_lock_of_another_place_frees_nothing(pw):
    ok(pw.press(scope_type="site", scope_id="site-b"))
    limited(pw.press("open", scope_type="site", scope_id="site-a"), "user_gap")


def test_a_wider_lock_frees_the_open_of_a_part_of_it(pw):
    ok(pw.press())
    opened = ok(pw.press("open", scope_type="site", scope_id="site-a"))
    assert [d["door"] for d in opened["doors"]] == [f"{pw.ENTRY}:1"]


def test_a_lock_of_a_part_frees_the_wider_open(pw):
    ok(pw.press(scope_type="site", scope_id="site-a"))
    assert ok(pw.press("open"))["counts"]["total"] == 4


# ---------------------------------------------------------------- permission

def test_nobody_opens_without_the_permission(pw):
    pw.bind("sara", "site_admin")  # may lock, may not open
    lock = ok(pw.press(user="sara"))
    assert pw.press("open", "sara").status_code == 403
    assert lock_row(pw, lock["id"])["state"] == "in_effect"


def test_a_permission_that_ended_between_the_steps_is_refused(pw):
    role = pw.role("opener", [de.OPEN])
    pw.bind("omer", role)
    lock = ok(pw.press())
    tok = token(pw, "open", "omer")
    with pw.db.connection() as conn:
        conn.execute("DELETE FROM bindings WHERE subject_id = 'dev-omer'")
    r = start(pw, tok, "omer")
    assert r.status_code == 403, r.text
    row = lock_row(pw, lock["id"])
    assert (row["state"], row["superseded_by"]) == ("in_effect", None)
    assert not [c for c in pw.emergency.calls if c["kind"] == "open"]


def test_a_door_the_person_may_not_open_frees_nothing(pw):
    """The LOCK holds one door, and the person may open every door but that one."""
    role = pw.role("opener", [de.OPEN])
    pw.bind("omer", role)
    pw.bind("omer", role, "access_control_station", pw.ENTRY, effect="deny")
    past(pw, 5, "dev-omer")
    ok(pw.press(scope_type="site", scope_id="site-a"))
    limited(pw.press("open", "omer"), "user_hour")


# ---------------------------------------------------------------- two presses at once

@pytest.mark.parametrize("second", [None, "dana"], ids=["one person", "two people"])
def test_two_presses_at_once_open_once(pw, monkeypatch, second):
    pw.bind("dana", pw.role("opener", [de.OPEN]))
    lock = ok(pw.press())
    past(pw, 5, "dev-dana")
    people = [None, second]
    toks = [token(pw, "open", u) for u in people]
    gate, out = threading.Barrier(2), [None, None]

    def go(i: int) -> None:
        gate.wait()
        out[i] = start(pw, toks[i], people[i])

    threads = [threading.Thread(target=go, args=(i,)) for i in range(2)]
    [t.start() for t in threads]
    [t.join(60) for t in threads]
    codes = sorted(r.status_code for r in out)
    assert codes[0] == 201 and codes[1] in (409, 429), [r.text for r in out]
    opens = pw.rows("SELECT id FROM door_emergency_incidents WHERE kind = 'open'")
    assert len(opens) == 1 and lock_row(pw, lock["id"])["superseded_by"] == opens[0]["id"]
    assert len([c for c in pw.emergency.calls if c["kind"] == "open"]) == 4 and len([c for c in pw.emergency.calls if c["phase"] == "release"]) == 4


def test_a_lock_is_cancelled_once(pw):
    """Its release is still on its way and the OPEN that cancelled it has ended: it frees no second OPEN."""
    lock = ok(pw.press())
    opened = ok(pw.press("open"))
    assert pw.release(opened["id"], "open").status_code == 200
    with pw.db.connection() as conn:
        conn.execute("UPDATE door_emergency_incidents SET state = 'releasing' WHERE id = ?", (lock["id"],))
    limited(pw.press("open"), "user_gap")


# ---------------------------------------------------------------- an OPEN that failed on the way

def test_an_open_that_was_not_written_leaves_the_lock_and_the_way_to_open(pw, monkeypatch):
    lock = ok(pw.press())
    tok = token(pw, "open")
    real = de._notify_started
    monkeypatch.setattr(de, "_notify_started", lambda *a: (_ for _ in ()).throw(RuntimeError("stopped")))
    with pytest.raises(RuntimeError):
        start(pw, tok)
    monkeypatch.setattr(de, "_notify_started", real)
    row = lock_row(pw, lock["id"])
    assert (row["state"], row["superseded_by"]) == ("in_effect", None) and not pw.rows("SELECT id FROM door_emergency_incidents WHERE kind = 'open'")
    ok(pw.press("open"))


def test_an_open_that_doors_did_not_answer_is_the_active_one(pw):
    """The LOCK was cancelled by it; what is left is the retry of one door and the release, as before."""
    pw.emergency.release_script = {f"{pw.ENTRY}:1": ["unknown"]}
    ok(pw.press())
    pw.emergency.script = {f"{pw.ENTRY}:1": ["unknown"]}
    opened = ok(pw.press("open"))
    assert opened["state"] == "in_effect_partial"
    assert pw.press("open").json()["code"] == "incident_active"
    tick(pw, 11)
    assert pw.press("open").json()["code"] == "incident_active"
    assert len(pw.rows("SELECT id FROM door_emergency_incidents WHERE kind = 'open'")) == 1


# ---------------------------------------------------------------- a restart

def test_after_a_restart(pw, settings):
    from fastapi.testclient import TestClient

    from smplwise.main import create_app

    past(pw, 4)
    ok(pw.press())
    de.reset_rate()
    pw.c = TestClient(create_app(settings))
    opened = ok(pw.press("open"))
    pw.c = TestClient(create_app(settings))
    assert pw.release(opened["id"], "open").status_code == 200
    limited(pw.press("open"), "user_gap")


# ---------------------------------------------------------------- what is left of the LOCK never follows the OPEN

def test_a_lock_command_that_did_not_leave_yet_never_leaves_after_the_open(pw, monkeypatch):
    real = de.submit
    monkeypatch.setattr(de, "submit", lambda *a: None)  # the LOCK is written and not sent yet
    lock = ok(pw.press())
    monkeypatch.setattr(de, "submit", real)
    ok(pw.press("open"))
    de.dispatch(pw.db, pw.settings, lock["id"], "apply")
    assert not [c for c in pw.emergency.calls if c["phase"] == "apply" and c["kind"] == "lock_secure"]


def test_the_lock_stops_pausing_doors_once_it_is_cancelled(pw, monkeypatch):
    lock = ok(pw.press())
    paused: list[str] = []

    def pause(db, settings, station_id, relay, until, **kw):
        paused.append(f"{station_id}:{relay}")
        if len(paused) == 1:
            ok(pw.press("open"))  # the OPEN arrives while the LOCK goes from door to door
        return "paused", ""

    monkeypatch.setattr(dw, "pause_door", pause)
    de.pause_windows_for_lock(pw.db, pw.settings, lock["id"])
    assert len(paused) == 1
