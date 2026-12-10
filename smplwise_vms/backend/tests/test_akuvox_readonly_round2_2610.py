"""AKUVOX-READONLY-2610, review round 2 (09.12): every probe of private/planning/akuvox_2610_probes/test_review_akx_round2.py turned into a
regression test (its final assertions inverted), plus the lead's decisions on top. Each test failed on 648bedf3b (the probes passed there).

Fakes only; synthetic station ids; nothing reaches a real WisKey or station. Run with SW_WIRE_STRICT=1.
"""
from __future__ import annotations

import ast
import json
import time
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user
from test_wiskey_installer_clock import API, env, frames, wx  # noqa: F401 - wx is a fixture
from test_wiskey_installer_lifecycle import flows  # noqa: F401 - a fixture
from test_wiskey_installer_platform import px  # noqa: F401 - a fixture

from smplwise.db import Database, get_setting
from smplwise.services import akuvox_readonly as ro
from smplwise.services import wiskey_station_caps as sc

ROOT = Path(__file__).resolve().parents[1] / "smplwise"


def _akuvox(monkeypatch: pytest.MonkeyPatch, **providers: str) -> None:
    stations = {sid: {"station_id": sid, "provider": p, "provider_known": True, "read_only": p != "hikvision"} for sid, p in providers.items()}
    snap = sc.Snapshot(sc.REPORTED, None, stations)
    monkeypatch.setattr(sc, "snapshot", lambda settings, who="": snap)
    monkeypatch.setattr(sc, "cached_providers", lambda: dict(providers))
    monkeypatch.setattr(sc, "due", lambda settings: False, raising=False)


@pytest.fixture()
def clean():
    sc._reset_for_tests()
    ro._reset_for_tests()
    yield
    ro.flush()
    sc._reset_for_tests()
    ro._reset_for_tests()


def _post(c: Any, path: str, user: str = "root", **body: Any) -> Any:
    return c.post(f"{API}{path}", json=env(**{"confirmed": True, **body}), headers=as_user(user))


def _audit(settings: Any, action: str) -> list[dict[str, Any]]:
    with Database(settings.db_path).connection(mode="read") as conn:
        rows = conn.execute("SELECT decision, reason, details_json FROM audit_log WHERE action = ? ORDER BY id", (action,)).fetchall()
    return [{"decision": r["decision"], "reason": r["reason"], "details": json.loads(r["details_json"]) if r["details_json"] else None} for r in rows]


# ---------------------------------------------------------------- H1: the station replacement never moves people ONTO a read-only station


def test_h1_a_replacement_onto_a_read_only_target_is_refused_and_not_sent(wx, monkeypatch, clean):  # noqa: F811
    fake, c, _s = wx
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "akuvox"})
    r = _post(c, "/lifecycle/prepare", source_id="entry-a", target_id="entry-c")
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert r.json()["details"]["station_id"] == "entry-c"
    assert not frames(fake, "platform/lifecycle_prepare"), "nothing was sent"


def test_h1_the_apply_rechecks_the_target_learned_read_only_after_the_prepare(wx, monkeypatch, clean):  # noqa: F811
    fake, c, _s = wx
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "hikvision"})
    r = _post(c, "/lifecycle/prepare", source_id="entry-a", target_id="entry-c")
    assert r.status_code == 200, r.text
    job = r.json()["data"]["job"]
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "akuvox"})  # the target is reported as Akuvox now
    r = _post(c, f"/lifecycle/jobs/{job['id']}/apply", fingerprint=job["fingerprint"], typed_confirmation=job["source_name"])
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert "platform/lifecycle_apply" not in [e[0] for e in fake.effects], "the people move was NOT sent"


def test_h1_retiring_a_read_only_source_is_a_removal_and_says_so(wx, monkeypatch, clean):  # noqa: F811
    fake, c, s = wx
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "akuvox"})
    r = _post(c, "/lifecycle/prepare", source_id="entry-c", target_id="entry-a")
    assert r.status_code == 200, r.text
    assert frames(fake, "platform/lifecycle_prepare")[-1]["source_id"] == "entry-c"
    rows = [x for x in _audit(s, "intercom.installer.lifecycle_prepare") if (x["details"] or {}).get("read_only") == ro.REMOVAL_AUDIT]
    assert rows, "the removal at the read-only source is recorded as such"


# ---------------------------------------------------------------- H2: the fleet door configuration never reaches a read-only station


def test_h2_the_preview_naming_a_read_only_station_is_refused_and_not_sent(px, monkeypatch, clean):  # noqa: F811
    fake, c, _s = px
    _akuvox(monkeypatch, **{"entry-a": "akuvox", "entry-c": "hikvision"})
    prev = c.post(f"{API}/platform/config/preview", json={"station_ids": ["entry-a", "entry-c"], "door": 1, "changes": {"openDuration": 7}},
                  headers=as_user("root"))
    assert prev.status_code == 409 and prev.json()["code"] == ro.READ_ONLY_CODE, prev.text
    assert prev.json()["details"]["stations"] == ["entry-a"]
    assert not frames(fake, "platform/config_preview")


def test_h2_the_apply_rechecks_the_reviews_stations_and_refuses_an_unknown_review(px, monkeypatch, clean):  # noqa: F811
    fake, c, _s = px
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "hikvision"})
    prev = c.post(f"{API}/platform/config/preview", json={"station_ids": ["entry-a", "entry-c"], "door": 1, "changes": {"openDuration": 7}},
                  headers=as_user("root"))
    assert prev.status_code == 200, prev.text
    review_id = prev.json()["data"]["review_id"]
    _akuvox(monkeypatch, **{"entry-a": "akuvox", "entry-c": "hikvision"})  # learned after the preview
    r = _post(c, "/platform/config/apply", review_id=review_id, typed_confirmation="החלה על העמדות")
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert "platform/config_apply" not in [e[0] for e in fake.effects]
    r = _post(c, "/platform/config/apply", review_id="never-previewed", typed_confirmation="החלה על העמדות")
    assert r.status_code == 409 and r.json()["code"] == "installer_review_unknown", r.text
    assert "platform/config_apply" not in [e[0] for e in fake.effects]


def test_h2_a_hikvision_review_still_applies(px, monkeypatch, clean):  # noqa: F811
    fake, c, _s = px
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "hikvision"})
    prev = c.post(f"{API}/platform/config/preview", json={"station_ids": ["entry-a", "entry-c"], "door": 1, "changes": {"openDuration": 7}},
                  headers=as_user("root"))
    assert prev.status_code == 200, prev.text
    r = _post(c, "/platform/config/apply", review_id=prev.json()["data"]["review_id"], typed_confirmation="החלה על העמדות")
    assert r.status_code == 200, r.text


def test_h2_without_a_read_only_station_a_review_arx_does_not_hold_applies_as_on_the_base(px, monkeypatch, clean):  # noqa: F811
    fake, c, _s = px
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "hikvision"})
    r = _post(c, "/platform/config/apply", review_id="previewed-before-a-restart", typed_confirmation="החלה על העמדות")
    assert r.json().get("code") != "installer_review_unknown", r.text
    assert frames(fake, "platform/config_apply"), "sent: WisKey itself judges a review it does not know, as on the base"


# ---------------------------------------------------------------- M1: the re-onboarding wizard never pulses a read-only station's relay


def test_m1_the_reconfigure_wizard_of_a_read_only_station_never_reaches_the_pulse(wx, flows, monkeypatch, clean):  # noqa: F811
    _fake, c, _s = wx
    _akuvox(monkeypatch, **{"entry-a": "akuvox"})
    first = _post(c, "/onboarding", kind="reconfigure", entry_id="entry-a")
    assert first.status_code == 200, first.text
    fid = first.json()["data"]["flow_id"]
    creds = {"name": "Lobby", "host": "intercom.local", "username": "admin", "password": "", "scheme": "http", "port": 80, "verify_ssl": True,
             "rtsp_port": 554}
    _post(c, f"/onboarding/{fid}/steps/reconfigure", input=creds)
    _post(c, f"/onboarding/{fid}/steps/confirm_device", input={})
    r = _post(c, f"/onboarding/{fid}/steps/locks", input={"mode": "map_active_relay"})
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    from smplwise.services import wiskey_installer_lifecycle as wl

    r = _post(c, f"/onboarding/{fid}/steps/mapping", input={"api_id": 1, "test_unlock": True}, typed_confirmation=wl.PULSE_PHRASE)
    assert r.status_code in (409,), r.text
    assert flows.pulses == 0, "the relay of the station known read only was never pulsed"


# ---------------------------------------------------------------- H3: a restore never turns Akuvox writes on


@pytest.mark.parametrize("mode", ["replace", "merge"])
def test_h3_a_restore_lands_the_switch_off_audited_and_the_archive_never_carries_it(settings, clean, mode):
    import zipfile

    from fastapi.testclient import TestClient

    from smplwise.main import create_app

    c = TestClient(create_app(settings))
    db = Database(settings.db_path)
    with db.connection() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, 'on')", (ro.AKUVOX_WRITES_KEY,))
    ro.invalidate_switch()
    assert ro.writes_allowed(settings) is True
    e = c.post("/api/v1/backups", json={"note": "switch on"}).json()
    path = next(Path(settings.data_dir).rglob(e["name"]))
    with zipfile.ZipFile(path) as z:
        rows = json.loads(z.read("data/settings.json"))
    assert ro.AKUVOX_WRITES_KEY not in {r.get("key") for r in rows}, "the switch is never exported"
    res = c.post(f"/api/v1/backups/{e['name']}/restore", json={"mode": mode, "confirm": "RESTORE"})
    assert res.status_code == 200, res.text
    with db.connection(mode="read") as conn:
        assert get_setting(conn, ro.AKUVOX_WRITES_KEY, "off") == "off", "a restore never leaves Akuvox writes on"
    assert ro.writes_allowed(settings) is False and ro.writes_allowed(None) is False
    rows = _audit(settings, ro.AKUVOX_WRITES_KEY)
    assert rows and rows[-1]["decision"] == "allowed" and rows[-1]["details"] == {"from": "on", "to": "off", "via": "restore"}, rows


# ---------------------------------------------------------------- M2: the switch turned off is seen at once by every path


from intercom_station_scope import station_scope  # noqa: E402,F401 - a fixture of `app`
from test_station_caps_2600 import app, fake  # noqa: E402,F401 - fixtures


def test_m2_after_the_switch_is_turned_off_the_settingsless_paths_see_it_at_once(app, settings, monkeypatch, clean):  # noqa: F811
    c, _f = app
    _akuvox(monkeypatch, **{"st-k": "akuvox"})
    r = c.patch("/api/v1/settings", json={ro.AKUVOX_WRITES_KEY: "on"}, headers=as_user("root"))
    assert r.status_code == 200, r.text
    assert ro.read_only_ids(settings) == frozenset() and ro.read_only_ids(None) == frozenset(), "on: Akuvox writable everywhere"
    r = c.patch("/api/v1/settings", json={ro.AKUVOX_WRITES_KEY: "off"}, headers=as_user("root"))
    assert r.status_code == 200, r.text
    assert ro.read_only_ids(None) == {"st-k"}, "a caller without settings sees the switch off"
    assert ro.read_only_ids(settings) == {"st-k"}


def test_m2_a_change_to_off_in_flight_is_closed_before_its_commit_and_never_caches_the_old_value(settings, clean):
    from smplwise import db as dbm

    Database(settings.db_path).migrate()
    db = Database(settings.db_path)
    with db.connection() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, 'on')", (ro.AKUVOX_WRITES_KEY,))
    ro.invalidate_switch()
    assert ro.writes_allowed(settings) is True
    with db.connection() as conn:
        ro.switch_changing(conn, "off")
        assert ro.writes_allowed(settings) is False and ro.writes_allowed(None) is False, "closed before the commit"
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, 'off')", (ro.AKUVOX_WRITES_KEY,))
    assert ro.writes_allowed(settings) is False and ro.writes_allowed(None) is False
    with db.connection() as conn:  # a change to on that is rolled back: the stored value stays off
        ro.switch_changing(conn, "on")
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, 'on')", (ro.AKUVOX_WRITES_KEY,))
        dbm.rollback_now(conn)
    assert ro.writes_allowed(settings) is False


# ---------------------------------------------------------------- M3: the Hikvision behaviour of grant approval is the base's


def _grants(settings: Any, monkeypatch: pytest.MonkeyPatch) -> Any:
    from test_access_grants import Env as GrantsEnv

    from smplwise.services import access_grants as ag

    sc._reset_for_tests()
    ro._reset_for_tests()
    e = GrantsEnv(settings, monkeypatch)
    monkeypatch.setattr(ag, "_SETTINGS", settings)  # the worker as the app starts it
    return e


@pytest.mark.parametrize("why", ["no_copy", "commands_unknown"])
def test_m3_a_hikvision_grant_is_approved_while_the_copy_of_a_wiskey_without_capabilities_is_missing(monkeypatch, settings, why):
    from test_akuvox_readonly_grants_worker_2610 import grants as _g  # noqa: F401

    from smplwise.services import access_grants as ag

    e = _grants(settings, monkeypatch)
    try:
        monkeypatch.setattr(sc, "availability", lambda s: (False, "not_listed"))
        assert sc.snapshot(settings).mode == sc.NOT_REPORTED
        monkeypatch.setattr(sc, "availability", lambda s: (False, why))
        assert sc.snapshot(settings).mode == sc.NOT_REPORTED, "the last real answer is kept"
        gid = e.request().json()["grant"]["id"]
        r = e.approve(gid)
        assert r.status_code == 200, r.text
    finally:
        ag.reset_for_tests()
        sc._reset_for_tests()
        ro._reset_for_tests()


@pytest.mark.parametrize("why", ["no_copy", "commands_unknown"])
def test_m3_after_a_restart_with_no_capability_data_approval_is_the_bases(monkeypatch, settings, why):
    from smplwise.services import access_grants as ag

    e = _grants(settings, monkeypatch)
    try:
        monkeypatch.setattr(sc, "availability", lambda s: (False, why))
        assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.GO, [])
        gid = e.request().json()["grant"]["id"]
        assert e.approve(gid).status_code == 200
    finally:
        ag.reset_for_tests()
        sc._reset_for_tests()
        ro._reset_for_tests()


def test_m3_a_wiskey_that_once_offered_the_read_still_waits_while_its_copy_is_missing(monkeypatch, settings):
    from smplwise.services import access_grants as ag

    e = _grants(settings, monkeypatch)
    try:
        ro.remember(settings, {"st-z": "hikvision"})  # a successful read happened once (durable)
        ro.flush()
        with Database(settings.db_path).connection(mode="read") as conn:
            assert get_setting(conn, ro.OFFERED_KEY, "") == "on"
        ro._reset_for_tests()  # a restart: memory gone, the stored flag stays
        monkeypatch.setattr(sc, "availability", lambda s: (False, "no_copy"))
        assert ro.provisioning_verdict(settings, ["st-a"]) == (ro.WAIT, ["st-a"]), "a station of a WisKey that offers the read may be Akuvox"
        gid = e.request().json()["grant"]["id"]
        r = e.approve(gid)
        assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE, r.text
    finally:
        ag.reset_for_tests()
        sc._reset_for_tests()
        ro._reset_for_tests()


# ---------------------------------------------------------------- M3b: schedule writes fail closed when the station cannot be resolved


def test_m3b_schedule_refusal_waits_when_the_plan_or_job_cannot_be_resolved(monkeypatch, settings, clean):
    from smplwise.routers import access_control_schedule_writes as rsw

    _akuvox(monkeypatch, **{"st-k": "akuvox"})

    class Req:
        app = type("A", (), {"state": type("S", (), {"settings": settings})()})()

    monkeypatch.setattr(rsw, "settings_of", lambda request: settings)
    monkeypatch.setattr(rsw, "_plans_now", lambda request, user: None)
    r = rsw._read_only_refusal(Req(), "u", {"plan_id": "plan-on-st-k", "revision": 1})
    assert r is not None and r.code == ro.NOT_READ_CODE and r.details["outcome"] == "not_sent" and r.details["retry_after_s"], "unreadable: WAIT"
    monkeypatch.setattr(rsw, "_plans_now", lambda request, user: {})
    assert rsw._read_only_refusal(Req(), "u", {"plan_id": "plan-on-st-k", "revision": 1}).code == ro.NOT_READ_CODE, "not in the list: WAIT"
    monkeypatch.setattr(rsw, "_jobs_now", lambda request, user: {"job-of-st-k": {"id": "job-of-st-k", "station_id": "st-k", "plan_id": "p"}})
    assert rsw._read_only_refusal(Req(), "u", {"job_id": "job-of-st-k", "revision": 1}).code == ro.READ_ONLY_CODE, "job_check resolved"
    monkeypatch.setattr(rsw, "_jobs_now", lambda request, user: None)
    assert rsw._read_only_refusal(Req(), "u", {"job_id": "job-of-st-k", "revision": 1}).code == ro.NOT_READ_CODE
    assert "job_check" not in rsw.REMOVAL_ACTIONS
    monkeypatch.setattr(rsw, "_jobs_now", lambda request, user: {"job-h": {"id": "job-h", "station_id": "st-h"}})
    assert rsw._read_only_refusal(Req(), "u", {"job_id": "job-h", "revision": 1}) is None, "a job at another station passes"


def test_m3b_without_a_read_only_station_nothing_is_read_or_refused(monkeypatch, settings, clean):
    from smplwise.routers import access_control_schedule_writes as rsw

    _akuvox(monkeypatch, **{"st-h": "hikvision"})
    monkeypatch.setattr(rsw, "settings_of", lambda request: settings)
    monkeypatch.setattr(rsw, "_plans_now", lambda request, user: pytest.fail("no read while nothing is read only"))
    assert rsw._read_only_refusal(object(), "u", {"plan_id": "p", "revision": 1}) is None


# ---------------------------------------------------------------- M4: the ratchet sees the door feature, sync v1, the lease capture and talk


def _named(path: Path, names: set[str]) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    return {n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str) and n.value in names}


def test_m4_the_ratchet_sees_every_station_directed_command_the_review_named():
    import test_akuvox_readonly_ratchet_2610 as rat

    unseen = {"features/start", "sync/station_v1", "capture_start", "capture_confirm", "media/talk_close", "pulse", "hold_open"}
    assert unseen <= rat.NAMES
    senders = {p.relative_to(ROOT).as_posix() for base in ("services", "routers") for p in sorted((ROOT / base).rglob("*.py")) if _named(p, unseen)}
    assert senders <= set(rat.DECISIONS), sorted(senders - set(rat.DECISIONS))
    assert rat.DECISIONS["services/wiskey_installer_lifecycle.py"][0] != rat.X and rat.DECISIONS["services/wiskey_installer_platform.py"][0] != rat.X
    assert not hasattr(rat, "GUARD_MARKS"), "the substring check is gone"
    assert not rat._reaching("services/intercom_adapter.py"), "a file that only maps events is not a guard"


# ---------------------------------------------------------------- H4: the acceptance tool's door pulse never opens a read-only station's door


from test_wiskey_live_validation_2390 import _pulse, env as lv_env  # noqa: E402,F401 - lv_env is a fixture


def test_h4_the_acceptance_door_pulse_of_a_read_only_station_is_refused_unsent_and_audited(lv_env, monkeypatch, clean):  # noqa: F811
    _akuvox(monkeypatch, **{"st-a": "akuvox"})
    r = _pulse(lv_env)
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert lv_env.port.pulses == [], "no pulse was sent"


# ---------------------------------------------------------------- L2: no database connection per check; no WisKey read under the write lock


def test_l2_the_switch_is_read_once_and_then_served_from_memory(settings, monkeypatch, clean):
    Database(settings.db_path).migrate()
    _akuvox(monkeypatch, **{"st-a": "hikvision"})
    opened: list[str] = []
    real = Database.connection

    def counting(self, *a, **kw):  # noqa: ANN001
        opened.append(kw.get("label") or "")
        return real(self, *a, **kw)

    monkeypatch.setattr(Database, "connection", counting)
    t = time.perf_counter()
    for _ in range(200):
        ro.read_only_ids(settings)
    per_call_ms = (time.perf_counter() - t) / 200 * 1000
    assert sum(1 for x in opened if x == "akuvox writes switch") <= 1, opened[:5]
    assert per_call_ms < 20, per_call_ms


def test_l2_a_due_capabilities_read_runs_with_the_write_lock_handed_on(settings, monkeypatch, clean):
    from smplwise import db as dbm

    Database(settings.db_path).migrate()
    seen: list[tuple[bool, bool]] = []
    gate = dbm.gate_for(Path(settings.db_path))

    def snap(_settings, who=""):  # noqa: ANN001
        seen.append((conn.in_transaction, gate.state()["held"]))
        return sc.Snapshot(sc.REPORTED, None, {"st-k": {"station_id": "st-k", "provider": "akuvox", "read_only": True}})

    monkeypatch.setattr(sc, "snapshot", snap)
    monkeypatch.setattr(sc, "due", lambda s: True)
    with Database(settings.db_path).connection() as conn:
        assert ro.read_only_refusal(settings, "st-k", conn=conn) is not None
        assert conn.in_transaction, "the request has its write transaction back"
    assert seen and seen[0] == (False, False), "WisKey was read with no transaction open and the write gate free"


# ---------------------------------------------------------------- L3: concurrent stores keep the newest set


def test_l3_concurrent_stores_of_the_durable_set_end_with_the_newest_set(settings, clean):
    import threading

    Database(settings.db_path).migrate()
    threads = [threading.Thread(target=ro.remember, args=(settings, {f"st-{i}": "akuvox"})) for i in range(12)]
    for th in threads:
        th.start()
    for th in threads:
        th.join()
    ro.flush()
    with Database(settings.db_path).connection(mode="read") as conn:
        stored = json.loads(get_setting(conn, ro.KNOWN_KEY, "{}"))
    assert set(stored) == {f"st-{i}" for i in range(12)}


# ---------------------------------------------------------------- M6: a longer window or another timing is never a removal


def test_m6_reduces_refuses_a_longer_window_and_a_new_timing_but_keeps_a_true_narrowing():
    from smplwise.services.access_grant_engine import EnginePerson, apply_payload, reduces

    person = EnginePerson(id="p1", revision=3, active=True, valid_from="2026-12-01T08:00:00Z", valid_until="2026-12-02T12:00:00Z",
                          doors={"st-k": [1]}, timing=None)
    longer = apply_payload(doors={"st-k": [1]}, valid_from="2026-11-01T00:00:00Z", valid_until="2027-12-31T23:59:00Z", timing=None, active=True)
    assert reduces("users/update", longer, person, ["st-k"]) is False
    later_end = apply_payload(doors={"st-k": [1]}, valid_from="2026-12-01T08:00:00Z", valid_until="2026-12-03T12:00:00Z", timing=None, active=True)
    assert reduces("users/update", later_end, person, ["st-k"]) is False
    timed = apply_payload(doors={"st-k": [1]}, valid_from="2026-12-01T08:00:00Z", valid_until="2026-12-02T12:00:00Z", timing={"weekly": []},
                          active=True)
    assert reduces("users/update", timed, person, ["st-k"]) is False
    narrower = apply_payload(doors={"st-k": [1]}, valid_from="2026-12-01T09:00:00Z", valid_until="2026-12-02T10:00:00Z", timing=None, active=True)
    assert reduces("users/update", narrower, person, ["st-k"]) is True
    fewer = apply_payload(doors={}, valid_from="2026-12-01T08:00:00Z", valid_until="2026-12-02T12:00:00Z", timing=None, active=True)
    assert reduces("users/update", fewer, person, ["st-k"]) is True


# ---------------------------------------------------------------- M5: the people CSV upsert while a read-only station is known


def test_m5_a_csv_upsert_is_refused_while_a_read_only_station_is_known(settings, monkeypatch, clean):
    from smplwise.services import wiskey_people_csv as wpc

    Database(settings.db_path).migrate()
    _akuvox(monkeypatch, **{"st-k": "akuvox"})
    monkeypatch.setattr(wpc, "binding", lambda conn: object())
    with Database(settings.db_path).connection(mode="read") as conn:
        with pytest.raises(wpc.CsvError) as exc:
            wpc.request_preview(conn, None, object(), data=b"employee_no\n1\n", rows=[{"op": "create", "set": {}}], job_id="j", session_active=True,
                                mode=wpc.MODE_UPSERT)
    assert exc.value.code == wpc.STATION_READ_ONLY and exc.value.outcome == "local"
    from smplwise.routers.bulk_people import _csv_error

    err = _csv_error(exc.value)
    assert err.status == 409 and err.code == ro.READ_ONLY_CODE and err.details["outcome"] == "not_sent"


def test_m5_create_mode_and_a_site_without_read_only_stations_are_unchanged(settings, monkeypatch, clean):
    from smplwise.services import wiskey_people_csv as wpc

    Database(settings.db_path).migrate()
    _akuvox(monkeypatch, **{"st-h": "hikvision"})
    monkeypatch.setattr(wpc, "binding", lambda conn: object())
    with Database(settings.db_path).connection(mode="read") as conn:
        with pytest.raises(wpc.CsvError) as exc:  # the next check (nothing to preview) answers: the upsert passed the read-only rule
            wpc.request_preview(conn, None, object(), data=b"x", rows=[], job_id="j", session_active=True, mode=wpc.MODE_UPSERT)
    assert exc.value.code == "csv_nothing_to_preview"


# ---------------------------------------------------------------- M7: Arx-written automations and scenes never open a read-only station's door


def _lock_site(settings: Any) -> None:
    Database(settings.db_path).migrate()
    with Database(settings.db_path).connection() as conn:
        for eid, sid in (("lock.akx_door", "st-k"), ("lock.hik_door", "st-h")):
            conn.execute("INSERT INTO ha_entities (entity_id, platform, domain, name, config_entry_id, first_seen_at, updated_at) "
                         "VALUES (?, 'hikvision_intercom', 'lock', ?, ?, '2026-12-09T00:00:00Z', '2026-12-09T00:00:00Z')", (eid, eid, sid))
        conn.execute("INSERT INTO intercom_door_map (entity_id, config_entry_id, physical_index, source, mapped_at) VALUES "
                     "('lock.akx_door', 'st-k', 1, 'manual', '2026-12-09T00:00:00Z')")


def test_m7_an_unlock_of_a_read_only_stations_lock_is_refused_in_every_save_and_run_path(settings, monkeypatch, clean):
    from smplwise.services import automation_ops, automation_scope as scope, schedule_ops

    _lock_site(settings)
    _akuvox(monkeypatch, **{"st-k": "akuvox", "st-h": "hikvision"})
    with Database(settings.db_path).connection(mode="read") as conn:
        ctx = scope.Ctx(conn, None)
        step = {"path": "actions[0]", "action": "lock.unlock", "entity_id": "lock.akx_door", "role": "device", "sens": "lock"}
        reasons = scope.grant_reasons(ctx, [step, {**step, "action": "lock.open"}])
        assert [r["code"] for r in reasons] == ["station_read_only"] and reasons[0]["stations"] == ["st-k"], reasons
        for mapper in (automation_ops.reason_error, schedule_ops.reason_error):
            err = mapper(reasons[0])
            assert err.status == 409 and err.code == ro.READ_ONLY_CODE and err.details["stations"] == ["st-k"]
        assert scope.read_only_lock_station(ctx, {**step, "action": "lock.lock"}) is None, "locking stays allowed"
        assert scope.read_only_lock_station(ctx, {**step, "entity_id": "lock.hik_door"}) is None, "a Hikvision station's lock is unchanged"


def test_m7_the_lock_of_an_unmapped_entity_is_judged_by_its_own_station(settings, monkeypatch, clean):
    from smplwise.services import automation_scope as scope

    _lock_site(settings)
    _akuvox(monkeypatch, **{"st-h": "akuvox"})  # the unmapped lock's own config entry is a read-only station
    with Database(settings.db_path).connection(mode="read") as conn:
        ctx = scope.Ctx(conn, None)
        step = {"path": "actions[0]", "action": "lock.unlock", "entity_id": "lock.hik_door", "role": "device", "sens": "lock"}
        assert scope.read_only_lock_station(ctx, step) == "st-h"


# ---------------------------------------------------------------- L1: every refused change of the switch is audited


def test_l1_every_refused_switch_change_is_audited(app, settings, monkeypatch, clean):  # noqa: F811
    from smplwise import rbac

    c, _f = app
    r = c.patch("/api/v1/settings", json={ro.AKUVOX_WRITES_KEY: "on"}, headers=as_user("vera"))  # no system.configure: the settings gate's row
    assert r.status_code == 403, r.text
    assert [x["decision"] for x in _audit(settings, "system.configure")][-1:] == ["denied"]
    monkeypatch.setattr(rbac, "is_system_admin", lambda conn, uid: False)  # may configure, is not a system administrator: the switch's row
    r = c.patch("/api/v1/settings", json={ro.AKUVOX_WRITES_KEY: "on"}, headers=as_user("root"))
    assert r.status_code == 403, r.text
    rows = _audit(settings, ro.AKUVOX_WRITES_KEY)
    assert rows and rows[-1]["decision"] == "denied" and rows[-1]["reason"] == "not_system_admin", rows
    assert ro.writes_allowed(settings) is False
