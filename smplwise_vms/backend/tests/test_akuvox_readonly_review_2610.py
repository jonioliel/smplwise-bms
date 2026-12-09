"""AKUVOX-READONLY-2610 - the fixes of the Fable review of 09.12 (private review notes; docs/changes/AKUVOX-READONLY-2610.md, findings table).

Every test here was a probe of the review that asserted the WRONG behaviour of the branch; each one is inverted into the behaviour the fix
guarantees (fail before / pass after). Fakes only; synthetic station ids; nothing reaches a real WisKey.

- finding 1: the devices tile / map card door opening of an Akuvox station is refused before step-up and before the relay is reserved;
- finding 2: a durable set of stations known read only (settings `access.station_providers_known`) survives a lost command list, an
  incompatible api, a failed read and a restart; only a successful read naming the station with a write-approved provider removes it;
- finding 6: writable only by an allow-list (`hikvision`), provider normalised; a station named twice is read only; ids matched without
  regard to letter case;
- findings 3/4/5: the chokepoints (bulk people, the grant worker's widening push, a revocation that only removes);
- finding 7: the linked person's stations are always checked; findings 8/14: a hold is audited once and raised after HOLD_ALERT_S;
- finding 9: the English of the refusals; finding 12: private event keys dropped in the adapter;
- the installation switch `access.akuvox_writes_allowed` (owner, 09.12): default off; system administrator only, audited.
"""
from __future__ import annotations

import copy
import json
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user, bind
from intercom_station_scope import station_scope  # noqa: F401 - a fixture of `app`
from test_access_grants import T0
from test_akuvox_readonly_2610 import FakeSync, _all_supported, _marks
from test_akuvox_readonly_grants_worker_2610 import approved, grants, linked, report, started  # noqa: F401 - `grants` is a fixture
from test_intercom import audit_rows
from test_wiskey_door_path import API as DAPI
from test_wiskey_door_path import ENTRY, env as denv, map_all, tile, world  # noqa: F401 - `world` is a fixture

from smplwise.db import Database
from smplwise.services import access_grants as ag
from smplwise.services import akuvox_readonly as ro
from smplwise.services import backup
from smplwise.services import wiskey_station_caps as sc

ROOT = Path(__file__).resolve().parents[1] / "smplwise"


def _akuvox(monkeypatch: pytest.MonkeyPatch, *ids: str) -> None:
    stations = {sid: {"station_id": sid, "provider": "akuvox", "provider_known": True} for sid in ids}
    snap = sc.Snapshot(sc.REPORTED, None, stations)
    monkeypatch.setattr(sc, "snapshot", lambda settings, who="": snap)
    monkeypatch.setattr(sc, "cached_providers", lambda: {sid: "akuvox" for sid in ids})


@pytest.fixture()
def fresh(settings):
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    Database(settings.db_path).migrate()  # the settings table the durable set is stored in
    sc._reset_for_tests()
    ro._reset_for_tests()
    yield
    ro.flush()
    sc._reset_for_tests()
    ro._reset_for_tests()


def _reader(monkeypatch: pytest.MonkeyPatch, doc: dict[str, Any], marks: list[dict[str, Any]]) -> FakeSync:
    fake = FakeSync(doc, marks)
    monkeypatch.setattr(sc.intercom_sync, "SYNC", fake)
    sc._reset_for_tests()
    return fake


# ---------------------------------------------------------------- finding 1: the tile / map card door opening


def test_f1_tile_unlock_of_an_akuvox_station_is_refused_unsent_before_step_up(world, monkeypatch):
    c, s, feed = world["c"], world["settings"], world["feed"]
    bind(c, s, "dana", "door_opener", "installation", "*")
    map_all(c)
    _akuvox(monkeypatch, ENTRY)
    r = c.post(f"{DAPI}/intercom/stations/{ENTRY}/release", json=denv(confirmed=True), headers=as_user("dana"))
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    r = tile(c, "lock.entrance", "dana")
    assert r.status_code == 409 and r.json()["code"] == ro.READ_ONLY_CODE, r.text
    assert feed.sent == [], "no release frame reached WisKey"


# ---------------------------------------------------------------- finding 6: the allow-list, duplicates, letter case


@pytest.mark.parametrize("provider", ["Akuvox", "AKUVOX", "akuvox ", "akuvox_r29", "akuvox2", "", "2N", None])
def test_f6_any_provider_outside_the_allow_list_is_read_only(provider):
    doc = _all_supported("akuvox")
    doc["station_capabilities"][0]["provider"] = provider
    (st,) = sc.project(doc)["stations"].values()
    assert st["read_only"] is True and ro.is_read_only(st) is True


@pytest.mark.parametrize("provider", ["hikvision", "Hikvision", " HIKVISION "])
def test_f6_only_hikvision_however_spelled_is_writable(provider):
    doc = _all_supported("akuvox")
    doc["station_capabilities"][0]["provider"] = provider
    (st,) = sc.project(doc)["stations"].values()
    assert st["read_only"] is False and ro.WRITE_APPROVED_PROVIDERS == frozenset({"hikvision"})


def test_f6_a_station_named_twice_is_read_only_and_refused(monkeypatch, settings, fresh):
    doc = _all_supported("hikvision")
    twin = copy.deepcopy(doc["station_capabilities"][0])
    doc["station_capabilities"].append(twin)
    sid = twin["station_id"]
    assert sc.project(doc)["named"] == {sid: ro.DUPLICATE}
    _reader(monkeypatch, doc, _marks({sid: ("m", "f")}))
    assert ro.read_only_refusal(settings, sid) is not None
    assert sid in ro.read_only_ids(settings)
    assert ro.provisioning_verdict(settings, [sid])[0] == ro.DENY


def test_f6_a_station_id_in_other_letter_case_is_matched(monkeypatch, settings, fresh):
    doc = _all_supported("akuvox")
    sid = doc["station_capabilities"][0]["station_id"]
    _reader(monkeypatch, doc, _marks({sid: ("m", "f")}))
    other = sid.upper() if sid.upper() != sid else sid.lower()
    assert other != sid
    assert ro.read_only_refusal(settings, sid) is not None
    assert ro.read_only_refusal(settings, other) is not None


# ---------------------------------------------------------------- finding 2: the durable known read-only set


def test_f2_losing_the_command_list_keeps_the_verified_akuvox_station(monkeypatch, settings, fresh):
    doc = _all_supported("akuvox")
    sid = doc["station_capabilities"][0]["station_id"]
    fake = _reader(monkeypatch, doc, _marks({sid: ("m", "f")}))
    assert ro.read_only_refusal(settings, sid) is not None
    fake.facts = {"version": None, "min_client": None, "commands": None}  # an overview whose adapter projection failed
    assert ro.read_only_refusal(settings, sid) is not None, "still refused"
    assert sid in ro.read_only_ids(settings)
    assert ro.provisioning_verdict(settings, [sid]) == (ro.DENY, [sid])
    assert sc.snapshot(settings).mode == sc.UNAVAILABLE, "the not_reported copy is never stored over a reported one"


def test_f2_a_firmware_change_plus_a_failed_read_keeps_the_akuvox_station(monkeypatch, settings, fresh):
    doc = _all_supported("akuvox")
    sid = doc["station_capabilities"][0]["station_id"]
    fake = _reader(monkeypatch, doc, _marks({sid: ("m", "f1")}))
    assert ro.read_only_refusal(settings, sid) is not None
    fake.copy = _marks({sid: ("m", "f2")})
    fake.refuse = "timeout"
    assert ro.read_only_refusal(settings, sid) is not None
    assert sid in ro.read_only_ids(settings)


def test_f2_the_set_is_stored_survives_a_restart_and_only_a_write_approved_read_removes_it(monkeypatch, settings, fresh):
    doc = _all_supported("akuvox")
    sid = doc["station_capabilities"][0]["station_id"]
    fake = _reader(monkeypatch, doc, _marks({sid: ("m", "f")}))
    assert ro.read_only_refusal(settings, sid) is not None
    ro.flush()
    with Database(settings.db_path).connection(mode="read") as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (ro.KNOWN_KEY,)).fetchone()
    assert row is not None and json.loads(row["value"]) == {sid: "akuvox"}
    # a restart: nothing in memory, and the first read after it fails
    ro._reset_for_tests()
    sc._reset_for_tests()
    fake.refuse = "timeout"
    assert ro.read_only_refusal(settings, sid) is not None, "the stored set decides before anything was read"
    assert ro.known(settings) == {sid: "akuvox"}
    # a successful read that names the station as Hikvision is the one thing that removes it
    fake.refuse = None
    fake.answer = _all_supported("hikvision")
    sc._reset_for_tests()
    assert ro.read_only_refusal(settings, sid) is None
    assert ro.known(settings) == {}
    ro.flush()
    with Database(settings.db_path).connection(mode="read") as conn:
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (ro.KNOWN_KEY,)).fetchone()
    assert json.loads(row["value"]) == {}


def test_f2_the_set_and_the_switch_are_kept_on_this_installation_never_in_a_backup():
    # review round 2 (H3, the lead's decision): the switch is never exported and every restore writes it off
    # (test_akuvox_readonly_round2_2610::test_h3_...)
    assert ro.KNOWN_KEY in backup.SETTINGS_KEEP and ro.OFFERED_KEY in backup.SETTINGS_KEEP
    assert ro.AKUVOX_WRITES_KEY in backup.SETTINGS_KEEP


# ---------------------------------------------------------------- the installation switch access.akuvox_writes_allowed


def test_the_switch_is_off_by_default_and_on_frees_akuvox_but_not_a_duplicate(monkeypatch, settings, fresh):
    assert ro.writes_allowed(settings) is False
    _akuvox(monkeypatch, "st-k")
    assert ro.read_only_ids(settings) == {"st-k"}
    with Database(settings.db_path).connection() as conn:
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, 'on')", (ro.AKUVOX_WRITES_KEY,))
    ro.invalidate_switch()  # a raw write: the PATCH and the restore invalidate the cached switch themselves (review round 2, M2 / L2)
    assert ro.writes_allowed(settings) is True
    assert ro.read_only_ids(settings) == frozenset(), "Akuvox behaves like Hikvision while the switch is on"
    assert ro.label_read_only(ro.DUPLICATE, True) is True and ro.label_read_only("2n", True) is True


def test_the_switch_is_changed_by_a_system_administrator_only_and_audited(app, settings, fresh):
    c, _f = app
    key = ro.AKUVOX_WRITES_KEY
    r = c.patch("/api/v1/settings", json={key: "on"}, headers=as_user("sam"))
    assert r.status_code == 403, r.text
    assert c.patch("/api/v1/settings", json={key: "yes"}, headers=as_user("root")).status_code == 422
    r = c.patch("/api/v1/settings", json={key: "on"}, headers=as_user("root"))
    assert r.status_code == 200 and r.json()["settings"][key] == "on", r.text
    rows = audit_rows(settings, key)
    # the change is audited with who and from / to (a refused PATCH stores nothing - like the sibling station_caps_only_when_read)
    assert rows and rows[-1]["decision"] == "allowed" and rows[-1]["details"] == {"from": "off", "to": "on"}, rows
    assert ro.writes_allowed(settings) is True


# ---------------------------------------------------------------- findings 3/4/5: the chokepoints


from test_bulkpeople_295 import csv_rows, live, w  # noqa: E402,F401 - fixtures
from test_station_caps_2600 import app, fake  # noqa: E402,F401 - fixtures


def test_f4_bulk_import_and_edit_at_an_akuvox_station_are_refused_in_the_dry_run(live, monkeypatch, fresh):  # noqa: F811
    _akuvox(monkeypatch, "entry-a")
    body = csv_rows({"employee_no": "7001", "display_name": "New At Akuvox", "doors": "entry-a:1"},
                    {"employee_no": "7002", "display_name": "Elsewhere", "doors": "entry-b:1"})
    dry = live.dry(live.staged(body)["id"])
    assert "station_read_only" in json.dumps(dry), "the dry run names the refusal"
    assert dry["job"]["writes"] == 1, dry["job"]
    r = live.confirm(dry["job"])
    assert r.status_code == 200, r.text
    live.apply(dry["job"]["id"])
    assert live.engine.writes and all((x["data"].get("door_permissions") or {}).keys() <= {"entry-b"} for x in live.engine.writes), live.engine.writes


def test_f7_a_linked_persons_station_missing_from_the_capabilities_waits(monkeypatch, settings, grants, fresh):  # noqa: F811
    linked(grants, "st-c")
    gid = approved(grants)
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision"})
    grants.engine.updates.clear()
    grants.run()
    g = grants.grant(gid)
    assert g["state"] == "approved" and not grants.engine.updates, "nothing written while st-c is not read"
    assert g["hold_reason"] == "capabilities_not_read" and g["held_since"]
    grants.run()
    held = [x for x in audit_rows(settings, "access.grant.provision_held") if x["resource_id"] == gid]
    assert len(held) == 1, ("the hold is audited once", held)


def test_f8_a_long_hold_raises_the_attention_notice_and_shows_on_the_row(monkeypatch, settings, grants, fresh):  # noqa: F811
    linked(grants, "st-c")
    gid = approved(grants)
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision"})
    grants.run()
    assert grants.grant(gid)["hold_reason"] == "capabilities_not_read"
    seen: list[tuple[str, str]] = []
    monkeypatch.setattr(ag, "_notify", lambda conn, source, sid, kind, repeat=0: seen.append((source, kind)))
    grants.clock[0] = T0 + timedelta(seconds=ag.HOLD_ALERT_S + 60)
    ag.WORKER.alert_and_prune(grants.db)
    assert ("access.grant_attention", "held_capabilities_not_read") in seen
    from test_access_grants import API as GAPI

    r = grants.c.get(f"{GAPI}/access-grants/{gid}")
    assert r.status_code == 200, r.text
    view = r.json()["grant"]
    assert view["attention"] == "held_capabilities_not_read"


def test_f4_a_widening_amendment_never_reaches_an_akuvox_station(monkeypatch, settings, grants, fresh):  # noqa: F811
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision", "st-b": "hikvision"})
    gid = grants.active_grant(doors={"st-a": [1]})
    stations = {"st-a": {"station_id": "st-a", "provider": "hikvision", "provider_known": True},
                "st-b": {"station_id": "st-b", "provider": "akuvox", "provider_known": True}}
    monkeypatch.setattr(sc, "snapshot", lambda settings, who="": sc.Snapshot(sc.REPORTED, None, stations))
    monkeypatch.setattr(sc, "cached_providers", lambda: {})
    r = grants.request(doors={"st-a": [1], "st-b": [1]})
    assert r.status_code == 200 and r.json()["outcome"] == "widening", r.text
    a = grants.approve(gid)
    assert a.status_code in (200, 409), a.text
    grants.run()
    person = grants.person_of(gid)
    assert "st-b" not in (person["doors"] or {}), "the door at the Akuvox station was not written"


def test_f5_a_revocation_at_an_akuvox_station_is_sent_and_audited_read_only_removal(monkeypatch, settings, grants, fresh):  # noqa: F811
    started(monkeypatch, settings)
    report(monkeypatch, **{"st-a": "hikvision", "st-b": "hikvision"})
    gid = grants.active_grant(doors={"st-a": [1], "st-b": [1]})
    report(monkeypatch, **{"st-a": "hikvision", "st-b": "akuvox"})
    grants.engine.calls.clear()
    r = grants.post(f"/access-grants/{gid}/revoke")
    assert r.status_code == 200, r.text
    grants.run()
    assert "strip" in grants.engine.calls, "a revocation only removes access: allowed"
    rows = [x for x in audit_rows(settings, "access.grant.revoke") if (x["details"] or {}).get("kind") == ro.REMOVAL_AUDIT]
    assert rows and rows[-1]["details"]["stations"] == ["st-b"], rows


# ---------------------------------------------------------------- finding 9 and finding 12


def test_f9_the_refusals_have_their_english_text():
    en = json.loads((ROOT / "error_text_en.json").read_text(encoding="utf-8"))
    assert en.get(ro.READ_ONLY_TEXT) and en.get(ro.NOT_READ_TEXT)


def test_f12_private_event_keys_are_dropped_for_every_provider():
    event = {"event_type": "card_swipe", "card": "123", "pin": "1", "major": 5, "minor": 1, "api_door": 2, "source": "x", "station_id": "st"}
    for provider in ("akuvox", "hikvision", None):
        out = ro.map_event(dict(event), provider)
        assert not set(ro.PRIVATE_KEYS) & set(out), (provider, out)


# ---------------------------------------------------------------- findings 3/4/5: the door window and emergency engine ports


def test_f3_the_window_and_emergency_ports_refuse_additions_and_let_removals_through(monkeypatch, settings, fresh):
    from smplwise.services import door_windows_engine as dwe
    EngineError = dwe.EngineError

    class Inner:
        def __init__(self) -> None:
            self.calls: list[str] = []

        def read(self, station_id, relay):
            self.calls.append("read")

        def save(self, *a):
            self.calls.append("save")

        def pause(self, *a):
            self.calls.append("pause")

        def apply(self, *a):
            self.calls.append("apply")
            return dwe.DoorOutcome("ok", None)

        def release(self, *a):
            self.calls.append("release")
            return dwe.DoorOutcome("ok", None)

    _akuvox(monkeypatch, "st-k")
    win, em = Inner(), Inner()
    w, e = dwe.ReadOnlyWindows(win, settings), dwe.ReadOnlyEmergency(em, settings)
    with pytest.raises(EngineError) as exc:
        w.save("st-k", 1, 1, {}, True)
    assert exc.value.code == "station_read_only"
    w.read("st-k", 1)
    w.pause("st-k", 1, 1)
    assert win.calls == ["read", "pause"], "a hold program is never saved; reading and pausing (a removal) go on"
    assert e.apply("hold_open", "st-k", 1, "r1", "x").code == "station_read_only"
    assert e.release("lock_secure", "st-k", 1, "r2").code == "station_read_only", "releasing a lock-secure would unlock the door"
    e.release("open", "st-k", 1, "r3")
    assert em.calls == ["release"]
    w.save("st-h", 1, 1, {}, True)
    assert win.calls[-1] == "save", "another station is untouched"
