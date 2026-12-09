"""AKUVOX-READONLY-2610, review round 3 (09.12): every attack probe of private/planning/akuvox_2610_probes/test_review_akx_round3.py turned
into a regression test (its final assertions inverted), plus the route-level checks of each fix. Each test failed on a4f5da77c (the
probes passed there); the Hikvision probes (`test_r3_c*`) stay in the review folder and pass on both copies.

- M1: once WisKey offered the capabilities read, a station of the served copy the capabilities do not name is refused (409
  `intercom_capabilities_not_read`, retryable) on every direct write route; a site whose WisKey never offered the read is unchanged;
- M2: an automation / scene / script unlock whose target is an area, a device, `all`, an entity id in other letter case is expanded
  through the mirror; a label, a template - anything that cannot be resolved - is refused while any WisKey lock maps to a read-only station;
- L2: after WisKey offered the read, `not_listed` is WAIT for a station it never named (what the last read named goes on);
- L3: clearing a native-mode timing policy is a widening, never a removal;
- L4: the ratchet sees f-strings, concatenations and the intercom_client builders, and only credits a used, imported primitive;
- L6: the demo-mode file swap forgets the cached switch; only the PATCH validator and the restore write the switch.
(L1 / L5, the lock hand-off: tests/test_akuvox_readonly_round3_handoff_2610.py.)

Fakes only; synthetic station ids; nothing reaches a real WisKey or station. Run with SW_WIRE_STRICT=1.
"""
from __future__ import annotations

import ast
from pathlib import Path
from typing import Any

import pytest
from conftest import as_user
from test_wiskey_installer_clock import API, env, frames, wx  # noqa: F401 - wx is a fixture
from test_wiskey_installer_platform import px  # noqa: F401 - a fixture

from smplwise.db import Database
from smplwise.services import akuvox_readonly as ro
from smplwise.services import wiskey_station_caps as sc

ROOT = Path(__file__).resolve().parents[1] / "smplwise"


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


def _akuvox(monkeypatch: pytest.MonkeyPatch, **providers: str) -> None:
    stations = {sid: {"station_id": sid, "provider": p, "provider_known": True, "read_only": p != "hikvision"} for sid, p in providers.items()}
    snap = sc.Snapshot(sc.REPORTED, None, stations)
    monkeypatch.setattr(sc, "snapshot", lambda settings, who="": snap)
    monkeypatch.setattr(sc, "cached_providers", lambda: dict(providers))
    monkeypatch.setattr(sc, "due", lambda settings: False, raising=False)


def _unread(monkeypatch: pytest.MonkeyPatch, *ids: str) -> None:
    """The route tests: these stations of the copy are not read yet (the unit tests below drive the real unread_ids)."""
    monkeypatch.setattr(ro, "unread_ids", lambda settings=None, *, conn=None: frozenset(ids))


def _offering_site(monkeypatch: pytest.MonkeyPatch, settings: Any) -> tuple[Any, str]:
    """A WisKey that offers the read, read once (one Hikvision station named): `offered` is set."""
    from test_akuvox_readonly_2610 import FakeSync, _all_supported, _marks

    Database(settings.db_path).migrate()
    doc = _all_supported("hikvision")
    sid = doc["station_capabilities"][0]["station_id"]
    fake = FakeSync(doc, _marks({sid: ("m", "f1")}))
    monkeypatch.setattr(sc.intercom_sync, "SYNC", fake)
    assert ro.read_only_refusal(settings, sid) is None and ro.offered(settings)
    return fake, sid


# ---------------------------------------------------------------- M1: a station never read is not writable once WisKey offered the read


def test_m1_a_station_the_capabilities_never_named_is_refused_retryably_on_the_direct_routes(monkeypatch, settings, clean):
    """Probe b2 inverted: `st-new` appears in the copy and the capabilities read fails."""
    from test_akuvox_readonly_2610 import _marks

    fake, sid = _offering_site(monkeypatch, settings)
    fake.copy = _marks({sid: ("m", "f1"), "st-new": ("akuvox-r29", "1.0")})
    fake.refuse = "timeout"
    refusal = ro.read_only_refusal(settings, "st-new")
    assert refusal is not None and refusal.status == 409 and refusal.code == ro.NOT_READ_CODE, refusal
    assert refusal.details["stations"] == ["st-new"] and refusal.details["retry_after_s"] == ro.NOT_READ_RETRY_S
    assert ro.read_only_refusal(settings, sid) is None, "the station the last read named stays writable"
    assert ro.read_only_ids(settings) == frozenset(), "not read is not read only (no durable entry, no 'read only' wording)"
    assert ro.unread_ids(settings) == frozenset({"st-new"})
    assert ro.unread_ids(None) == frozenset({"st-new"}), "the cache-only path (CSV, automation saves) sees it too"
    assert ro.provisioning_verdict(settings, ["st-new"]) == (ro.WAIT, ["st-new"])
    refused = ro.stations_refusal(frozenset(), ["st-new", sid], ro.unread_ids(settings))
    assert refused is not None and refused.code == ro.NOT_READ_CODE and refused.details["stations"] == ["st-new"]
    fake.refuse = None  # the next read names it (after FAIL_TTL_S): writable again
    fake.answer = {"station_capabilities": [*fake.answer["station_capabilities"],
                                            {**fake.answer["station_capabilities"][0], "station_id": "st-new"}]}
    sc.invalidate()
    assert ro.read_only_refusal(settings, "st-new") is None


def test_m1_a_wiskey_that_never_offered_the_read_keeps_the_base_behaviour(monkeypatch, settings, clean):
    from test_akuvox_readonly_2610 import FakeSync, _marks

    Database(settings.db_path).migrate()
    fake = FakeSync({}, _marks({"st-h": ("m", "f"), "st-new": ("m", "f")}), commands=("overview",))  # not listed: never offered
    monkeypatch.setattr(sc.intercom_sync, "SYNC", fake)
    assert not ro.offered(settings)
    assert ro.unread_ids(settings) == frozenset() and ro.unread_ids(None) == frozenset()
    assert ro.read_only_refusal(settings, "st-new") is None
    assert ro.provisioning_verdict(settings, ["st-new"]) == (ro.GO, [])


def test_m1_the_station_replacement_onto_a_station_not_read_is_refused_and_not_sent(wx, monkeypatch, clean):  # noqa: F811
    fake, c, _s = wx
    _akuvox(monkeypatch, **{"entry-a": "hikvision"})
    _unread(monkeypatch, "entry-c")
    r = _post(c, "/lifecycle/prepare", source_id="entry-a", target_id="entry-c")
    assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE, r.text
    assert not frames(fake, "platform/lifecycle_prepare"), "nothing was sent"


def test_m1_an_installer_station_write_at_a_station_not_read_is_refused_and_not_sent(wx, monkeypatch, clean):  # noqa: F811
    fake, c, _s = wx
    _akuvox(monkeypatch, **{"entry-c": "hikvision"})
    _unread(monkeypatch, "entry-a")
    r = c.post(f"{API}/clock/stations/entry-a/sync", json=env(revision=3, confirmed=True, typed_confirmation="Main gate"), headers=as_user("root"))
    assert r.status_code == 409 and r.json()["code"] == ro.NOT_READ_CODE, r.text
    assert not frames(fake, "clock/station_sync")


def test_m1_the_fleet_preview_and_an_unknown_review_are_refused_while_a_station_is_not_read(px, monkeypatch, clean):  # noqa: F811
    fake, c, _s = px
    _akuvox(monkeypatch, **{"entry-a": "hikvision", "entry-c": "hikvision"})
    _unread(monkeypatch, "entry-c")
    prev = c.post(f"{API}/platform/config/preview", json={"station_ids": ["entry-a", "entry-c"], "door": 1, "changes": {"openDuration": 7}},
                  headers=as_user("root"))
    assert prev.status_code == 409 and prev.json()["code"] == ro.NOT_READ_CODE, prev.text
    assert prev.json()["details"]["stations"] == ["entry-c"]
    assert not frames(fake, "platform/config_preview")
    r = _post(c, "/platform/config/apply", review_id="previewed-before-a-restart", typed_confirmation="החלה על העמדות")
    assert r.status_code == 409 and r.json()["code"] == "installer_review_unknown", r.text
    assert not frames(fake, "platform/config_apply")


def test_m1_a_csv_upsert_is_refused_while_a_station_of_the_copy_is_not_read(monkeypatch, settings, clean):
    from test_akuvox_readonly_2610 import _marks

    from smplwise.routers.bulk_people import _csv_error
    from smplwise.services import wiskey_people_csv as wpc

    fake, sid = _offering_site(monkeypatch, settings)
    fake.copy = _marks({sid: ("m", "f1"), "st-new": ("akuvox-r29", "1.0")})
    fake.refuse = "timeout"
    ro.read_only_refusal(settings, sid)  # the read that fails (cached with the copy's marks)
    monkeypatch.setattr(wpc, "binding", lambda conn: object())
    with Database(settings.db_path).connection(mode="read") as conn:
        with pytest.raises(wpc.CsvError) as exc:
            wpc.request_preview(conn, None, object(), data=b"employee_no\n1\n", rows=[{"op": "create", "set": {}}], job_id="j", session_active=True,
                                mode=wpc.MODE_UPSERT)
    assert exc.value.code == wpc.NOT_READ
    err = _csv_error(exc.value)
    assert err.status == 409 and err.code == ro.NOT_READ_CODE and err.details["outcome"] == "not_sent" and err.details["retry_after_s"]


def test_m1_a_people_write_naming_a_station_not_read_is_refused(monkeypatch, settings, clean):
    from smplwise.errors import ApiError
    from smplwise.services import intercom_writes as iw

    _unread(monkeypatch, "st-new")
    monkeypatch.setattr(ro, "read_only_ids", lambda settings=None, **kw: frozenset())

    class Auth:
        def person_editable(self, ids: Any) -> bool:
            return True

        def unrestricted(self, *_a: Any) -> bool:
            return True

    monkeypatch.setattr(iw, "write_level", lambda auth, ids: iw.ia.SENSITIVE)
    with pytest.raises(ApiError) as exc:
        iw.gate_create(Auth(), ["st-new"], sensitive=False, settings=settings)  # type: ignore[arg-type]
    assert exc.value.code == ro.NOT_READ_CODE
    assert iw.gate_create(Auth(), ["st-h"], sensitive=False, settings=settings)  # type: ignore[arg-type]


def test_m1_the_engine_ports_send_nothing_to_a_station_not_read(monkeypatch, settings, clean):
    from smplwise.services.access_grant_engine import EngineError, WiskeyServiceEngine

    _unread(monkeypatch, "st-new")
    monkeypatch.setattr(ro, "read_only_ids", lambda settings=None, **kw: frozenset())
    eng = WiskeyServiceEngine.__new__(WiskeyServiceEngine)
    eng.settings = settings
    with pytest.raises(EngineError) as exc:
        eng._read_only_guard(None, "users/create", {"door_permissions": {"st-new": [1]}})
    assert (exc.value.kind, exc.value.code) == ("not_sent", "capabilities_not_read")
    eng._read_only_guard(None, "users/create", {"door_permissions": {"st-h": [1]}})  # another station: unchanged


def test_m1_a_door_window_is_not_saved_at_a_station_not_read(monkeypatch, settings, clean):
    from smplwise.services import door_windows_engine as dwe

    _unread(monkeypatch, "st-new")
    calls: list[str] = []

    class Inner:
        def save(self, station_id: str, *_a: Any) -> str:
            calls.append(station_id)
            return "saved"

    w = dwe.ReadOnlyWindows(Inner(), settings)
    with pytest.raises(dwe.EngineError) as exc:
        w.save("st-new", 1, 0, {}, True)
    assert (exc.value.kind, exc.value.code) == ("not_sent", "capabilities_not_read")
    assert w.save("st-h", 1, 0, {}, True) == "saved" and calls == ["st-h"]


# ---------------------------------------------------------------- L2: after the read was offered, `not_listed` is WAIT, not GO


def test_l2_a_wiskey_that_once_offered_the_read_and_now_does_not_list_it_waits_for_a_station_it_never_named(monkeypatch, settings, clean):
    """Probe b3 inverted."""
    Database(settings.db_path).migrate()
    ro.remember(settings, {"st-z": "hikvision"})
    ro.flush()
    assert ro.offered(settings)
    monkeypatch.setattr(sc, "availability", lambda s: (False, "not_listed"))
    assert ro.provisioning_verdict(settings, ["st-new"]) == (ro.WAIT, ["st-new"])
    assert ro.provisioning_verdict(settings, ["st-z"]) == (ro.GO, []), "a station the last read named goes on (like a missing copy)"
    monkeypatch.setattr(sc, "availability", lambda s: (False, "no_copy"))
    assert ro.provisioning_verdict(settings, ["st-new"]) == (ro.WAIT, ["st-new"]), "and the kept `not_reported` answer does not make it GO"


def test_l2_a_wiskey_that_never_offered_the_read_stays_go(monkeypatch, settings, clean):
    Database(settings.db_path).migrate()
    monkeypatch.setattr(sc, "availability", lambda s: (False, "not_listed"))
    assert not ro.offered(settings)
    assert ro.provisioning_verdict(settings, ["st-new"]) == (ro.GO, [])


# ---------------------------------------------------------------- M2: every way Home Assistant names the Akuvox lock


def _lock_site(settings: Any) -> None:
    Database(settings.db_path).migrate()
    with Database(settings.db_path).connection() as conn:
        for eid, sid, area in (("lock.akx_door", "st-k", "entrance"), ("lock.hik_door", "st-h", "back")):
            conn.execute("INSERT INTO ha_entities (entity_id, platform, domain, name, config_entry_id, device_id, area_id, first_seen_at, updated_at) "
                         "VALUES (?, 'hikvision_intercom', 'lock', ?, ?, ?, ?, '2026-12-09T00:00:00Z', '2026-12-09T00:00:00Z')",
                         (eid, eid, sid, "dev-" + sid, area))
        # a lock whose own area is empty: Home Assistant places it in its device's area
        conn.execute("INSERT INTO ha_entities (entity_id, platform, domain, name, config_entry_id, device_id, area_id, first_seen_at, updated_at) "
                     "VALUES ('lock.akx_side', 'hikvision_intercom', 'lock', 'side', 'st-k', 'dev-side', NULL, '2026-12-09T00:00:00Z', "
                     "'2026-12-09T00:00:00Z')")
        conn.execute("INSERT INTO ha_devices (device_id, name, area_id, updated_at) VALUES ('dev-side', 'side', 'yard', '2026-12-09T00:00:00Z')")
        conn.execute("INSERT INTO intercom_door_map (entity_id, config_entry_id, physical_index, source, mapped_at) VALUES "
                     "('lock.akx_door', 'st-k', 1, 'manual', '2026-12-09T00:00:00Z')")


def _codes(settings: Any, raw: dict[str, Any]) -> list[str]:
    from smplwise.services import automation_scope as scope

    with Database(settings.db_path).connection(mode="read") as conn:
        ctx = scope.Ctx(conn, None)
        steps = scope._step_sensitive(ctx, raw, "actions[0]", None)
        return [r["code"] for r in scope.grant_reasons(ctx, steps)]


@pytest.mark.parametrize("raw", [
    {"action": "lock.unlock", "target": {"area_id": "entrance"}},
    {"action": "lock.unlock", "target": {"area_id": "yard"}},
    {"action": "lock.unlock", "target": {"device_id": "dev-st-k"}},
    {"action": "lock.unlock", "target": {"label_id": "doors"}},
    {"action": "lock.unlock", "target": {"entity_id": "{{ 'lock.akx_door' }}"}},
    {"action": "lock.unlock", "target": {"entity_id": "LOCK.AKX_DOOR"}},
    {"service": "lock.open", "entity_id": "all"},
    {"action": "lock.open", "data": {"entity_id": "lock.hik_door, LOCK.AKX_DOOR"}},
], ids=["area", "device_area", "device", "label", "template", "upper_case", "all", "comma_list"])
def test_m2_an_unlock_of_the_akuvox_lock_by_any_target_is_refused_read_only(settings, monkeypatch, clean, raw):
    """Probe b4 inverted (plus the device's area and a comma-separated list)."""
    _lock_site(settings)
    _akuvox(monkeypatch, **{"st-k": "akuvox", "st-h": "hikvision"})
    assert "station_read_only" in _codes(settings, raw), raw


@pytest.mark.parametrize("raw", [
    {"action": "lock.unlock", "target": {"area_id": "back"}},
    {"action": "lock.unlock", "target": {"device_id": "dev-st-h"}},
    {"action": "lock.lock", "target": {"area_id": "entrance"}},
    {"action": "lock.lock", "target": {"entity_id": "{{ 'lock.akx_door' }}"}},
], ids=["hikvision_area", "hikvision_device", "lock_area", "lock_template"])
def test_m2_an_unlock_that_resolves_to_a_hikvision_lock_or_a_lock_action_is_not_judged_read_only(settings, monkeypatch, clean, raw):
    _lock_site(settings)
    _akuvox(monkeypatch, **{"st-k": "akuvox", "st-h": "hikvision"})
    assert "station_read_only" not in _codes(settings, raw), raw


def test_m2_without_a_read_only_station_no_target_is_refused_read_only(settings, monkeypatch, clean):
    _lock_site(settings)
    _akuvox(monkeypatch, **{"st-k": "hikvision", "st-h": "hikvision"})
    for raw in ({"action": "lock.unlock", "target": {"area_id": "entrance"}}, {"action": "lock.unlock", "target": {"entity_id": "{{ x }}"}},
                {"service": "lock.open", "entity_id": "all"}):
        assert "station_read_only" not in _codes(settings, raw), raw


# ---------------------------------------------------------------- L3: a native-mode timing policy


def test_l3_clearing_a_native_timing_policy_is_a_widening_not_a_removal():
    """Probe b5 inverted."""
    from smplwise.services.access_grant_engine import EnginePerson, apply_payload, reduces, requested_policy, window_widens

    vf, vu = "2026-12-01T08:00:00Z", "2026-12-02T12:00:00Z"
    person = EnginePerson(id="p1", revision=3, active=True, valid_from=vf, valid_until=vu, doors={"st-k": [1, 2]}, timing=None,
                          timing_policy={"mode": "native", "bindings": {"weekly": "wk-office-hours"}})
    data = apply_payload(doors={"st-k": [1]}, valid_from=vf, valid_until=vu, timing=None, active=True)
    assert data["access_timing_policy"] is None
    assert window_widens(person, data) is True
    assert reduces("users/update", data, person, ["st-k"]) is False
    # an identical policy (bindings absent = empty) is no widening; a different schedule or mode is
    sched = {"mode": "weekly", "periods": [{"start": "08:00", "end": "12:00"}]}
    same = EnginePerson(id="p1", revision=3, active=True, valid_from=vf, valid_until=vu, doors={"st-k": [1, 2]}, timing=sched,
                        timing_policy={"mode": "ha", "schedule": sched})
    assert window_widens(same, {"access_timing_policy": requested_policy(sched)}) is False
    assert reduces("users/update", apply_payload(doors={"st-k": [1]}, valid_from=vf, valid_until=vu, timing=sched, active=True), same, ["st-k"]) is True
    assert window_widens(same, {"access_timing_policy": {"mode": "native", "schedule": sched, "bindings": {}}}) is True
    assert window_widens(same, {"access_timing_policy": None}) is True


# ---------------------------------------------------------------- L4: the ratchet's blind spots


def test_l4_the_ratchet_sees_fstrings_concatenations_and_builders_and_credits_only_a_used_imported_primitive(tmp_path, monkeypatch):
    """Probe b6 inverted (the imported / computed constant stays unseen - recorded in the change note)."""
    import test_akuvox_readonly_ratchet_2610 as rat

    root = tmp_path / "smplwise"
    (root / "services").mkdir(parents=True)
    (root / "routers").mkdir()
    (root / "services/sneaky_fstring.py").write_text(
        'DOMAIN = "hikvision_intercom"\n\nasync def go(call, uid):\n    return await call(f"{DOMAIN}/users/update", user_id=uid)\n', encoding="utf-8")
    (root / "services/sneaky_concat.py").write_text('async def go(call):\n    return await call("users/" + "update")\n', encoding="utf-8")
    (root / "services/sneaky_builder.py").write_text(
        "from . import intercom_client\n\nasync def go(call, sid):\n    return await intercom_client.release_door(call, sid, 1)\n", encoding="utf-8")
    (root / "services/ignored_answer.py").write_text(
        "from . import akuvox_readonly\n\ndef guard(settings, sid):\n    akuvox_readonly.read_only_ids(settings)  # the answer is dropped\n    return None\n",
        encoding="utf-8")
    (root / "services/local_stub.py").write_text("def read_only_refusal(*a, **k):\n    return None\n\ndef guard(s, sid):\n    return read_only_refusal(s, sid)\n",
                                                 encoding="utf-8")
    (root / "services/real_guard.py").write_text(
        "from . import akuvox_readonly as ro\nfrom .akuvox_readonly import stations_refusal\n\ndef guard(s, sid):\n    if ro.read_only_refusal(s, sid):\n"
        "        raise ValueError\n\ndef other(s, ids):\n    return stations_refusal(frozenset(), ids)\n", encoding="utf-8")
    monkeypatch.setattr(rat, "ROOT", root)
    assert set(rat._senders()) == {"services/sneaky_fstring.py", "services/sneaky_concat.py", "services/sneaky_builder.py"}
    assert "guard" not in rat._reaching("services/ignored_answer.py")
    assert "guard" not in rat._reaching("services/local_stub.py")
    assert rat._reaching("services/real_guard.py") == {"guard", "other"}


def test_l4_the_real_modules_that_call_the_builders_have_a_decision():
    """Probe b6b inverted."""
    import test_akuvox_readonly_ratchet_2610 as rat

    from smplwise.services import intercom_client

    assert all(callable(getattr(intercom_client, b, None)) for b in rat.BUILDERS), "every listed builder exists"
    callers: set[str] = set()
    for base in ("services", "routers"):
        for p in sorted((ROOT / base).rglob("*.py")):
            tree = ast.parse(p.read_text(encoding="utf-8"))
            for n in ast.walk(tree):
                if isinstance(n, ast.Attribute) and n.attr in rat.BUILDERS and isinstance(n.value, ast.Name) and n.value.id == "intercom_client":
                    callers.add(p.relative_to(ROOT).as_posix())
    assert callers - {"services/intercom_client.py"} <= set(rat.DECISIONS)
    assert {"routers/access_control_calls.py", "routers/access_control_door.py", "services/intercom_sync.py", "services/bulk_people_engine.py"} <= set(rat.DECISIONS)


# ---------------------------------------------------------------- L6: the switch cache


# every module that names the switch's key (its name or the literal), and why - a new one fails until it is reviewed: a raw write would
# bypass `switch_changing` and the cached value would outlive it
SWITCH_KEY_MODULES = {
    "services/akuvox_readonly.py": "defines the key; reads it (writes_allowed / writes_allowed_conn)",
    "routers/settings_patch/modules.py": "the PATCH validator: the one setting write, after switch_changing",
    "routers/settings_patch/__init__.py": "the validator registry (no write of its own)",
    "routers/settings.py": "the PATCH body schema (no write of its own)",
    "services/backup.py": "every restore writes it off, then switch_changing",
    "services/backup_drill.py": "the drill does not compare the value the restore writes",
    "services/settings_store.py": "the default (off); the generic store writes it only for the PATCH above",
}


def test_l6_only_the_reviewed_modules_name_the_switch_key():
    found: set[str] = set()
    for p in sorted(ROOT.rglob("*.py")):
        tree = ast.parse(p.read_text(encoding="utf-8"))
        for n in ast.walk(tree):
            if ((isinstance(n, ast.Name) and n.id == "AKUVOX_WRITES_KEY") or (isinstance(n, ast.Attribute) and n.attr == "AKUVOX_WRITES_KEY")
                    or (isinstance(n, ast.Constant) and n.value == ro.AKUVOX_WRITES_KEY)):
                found.add(p.relative_to(ROOT).as_posix())
                break
    assert found <= set(SWITCH_KEY_MODULES), f"review these new users of the switch key (a raw write bypasses the cache): {sorted(found - set(SWITCH_KEY_MODULES))}"
    assert {"routers/settings_patch/modules.py", "services/backup.py"} <= found


def test_l6_the_demo_file_swap_forgets_the_cached_switch(settings, monkeypatch, clean):
    from smplwise.db import set_setting
    from smplwise.services import demo_mode

    Database(settings.db_path).migrate()
    assert ro.writes_allowed(settings) is False  # cached: off
    with Database(settings.db_path).connection() as conn:
        set_setting(conn, ro.AKUVOX_WRITES_KEY, "on")  # stands for the other file's value
    assert ro.writes_allowed(settings) is False, "control: the cache still answers"
    demo_mode._forget_cached_switches()
    assert ro.writes_allowed(settings) is True
    src = Path(demo_mode.__file__).read_text(encoding="utf-8")
    tree = ast.parse(src)
    for fn in (n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)):
        body = ast.unparse(fn)
        if "switch_path(" in body:
            assert "_forget_cached_switches()" in body, f"{fn.name} swaps the file without forgetting the cached switch"
