"""AKUVOX-READONLY-2610 (Fable review of 09.12, findings 3/4/5): ONE ratchet over every module that names a WisKey command which changes
a station, a person's access or WisKey's device configuration.

Each such module of services/ and routers/ has a recorded read-only decision below:

- ``guarded``: the read-only check runs in the listed files (each must consult services/akuvox_readonly.py) before anything is sent;
- ``port``: the module is a transport / catalogue / port whose every caller is guarded (the callers are listed);
- ``exempt``: the command changes no access and no device at a station (the reason is recorded).

A NEW module that names such a command fails this test until its decision is recorded here; an entry whose module no longer names one
fails too (keep the table honest). AST only - nothing is imported from the scanned modules.
"""
from __future__ import annotations

import ast
from pathlib import Path

from smplwise.services import intercom_client, wiskey_channels as w

ROOT = Path(__file__).resolve().parents[1] / "smplwise"
GUARD_MARKS = ("akuvox_readonly", "station_for_write", "gate_person_write", "gate_create")  # the last two: services/intercom_writes.py

_SCHEDULE_WRITES = {"create", "update", "delete", "baseline_save", "baseline_clear", "import_apply", "operations_create", "operations_cancel",
                    "operations_claim_confirm", "operations_claim_release", "operations_archive", "plan_save", "plan_delete"}
_INSTALLER_WRITES = {"clock/host_apply", "clock/settings_update", "clock/station_sync", "platform/config_apply", "platform/save", "platform/import_apply",
                     "platform/lifecycle_apply", "platform/lifecycle_remove", "platform/maintenance_enqueue", "platform/retention_apply",
                     "platform/webhook_save", "platform/webhook_key", "stations/technical_update"}

WRITES = (
    (set(w.SERVICE_WRITES) - {"cards/reader_capabilities", "cards/capture_cancel"})
    | (set(w.DOOR_TECHNICAL) - {"overview"})
    | {"users/adopt", "users/delete_unmanaged", "users/ignore", "profiles/settings_apply", "users/access_review_decide"}
    | {c for c in w.SCHEDULES if c.split("/", 1)[1] in _SCHEDULE_WRITES}
    | {c for c in w.INSTALLER if c in _INSTALLER_WRITES}
    | set(w.MAINTENANCE) | (set(w.TRIAGE) - {"conflicts/review"}) | set(w.VISITS_PUSH)
    | {"media/talk_open", "media/talk_frame", "media/talk_floor", "jobs/action", "fleet/alerts_action"}
)
NAMES = WRITES | {f"{intercom_client.DOMAIN}/{c}" for c in WRITES}

G, P, X = "guarded", "port", "exempt"
DECISIONS: dict[str, tuple[str, tuple[str, ...], str]] = {
    # ---- people and cards
    "services/access_grant_engine.py": (G, ("services/access_grant_engine.py",), "WiskeyServiceEngine._write / delete: _read_only_guard"),
    "services/access_service_writer.py": (P, ("services/access_grant_engine.py",), "the grant engine's direct writer; the engine port guards"),
    "services/intercom_writes.py": (G, ("services/intercom_writes.py",), "gate_create / gate_person_write (removals allowed, audited)"),
    "services/intercom_authority.py": (P, ("services/intercom_writes.py",), "the permission catalogue of the person writes"),
    "services/intercom_client.py": (P, ("services/intercom_writes.py", "routers/access_control_door.py"), "the command builders"),
    "services/wiskey_native_write.py": (P, ("routers/access_control_writes.py", "routers/access_control_people.py"), "the native transport"),
    "services/wiskey_service_write.py": (P, ("services/access_grant_engine.py",), "the service-write transport of the grant engine"),
    "services/wiskey_direct_discovery.py": (P, ("services/access_grant_engine.py",), "transport discovery: names the commands it may carry"),
    "services/wiskey_direct_join.py": (P, ("services/access_grant_engine.py", "services/door_windows_engine.py"), "the direct transport join"),
    "services/station_people.py": (P, ("routers/access_control_station_people.py",), "adopt / ignore refused; delete_unmanaged = removal"),
    "routers/access_control_people.py": (G, ("routers/access_control_people.py", "services/intercom_writes.py"), "create / update / delete"),
    "routers/access_control_writes.py": (G, ("routers/access_control_writes.py", "services/intercom_writes.py"), "archive / cards / active"),
    "routers/access_control_capture.py": (G, ("routers/access_control_capture.py",), "card capture start / confirm"),
    "routers/access_control_station_people.py": (G, ("routers/access_control_station_people.py",), "station users"),
    # ---- door technical settings, windows, schedules
    "services/wiskey_door_tech.py": (P, ("routers/access_control_door_tech.py",), "hold / program / codes: refused in _begin"),
    "services/wiskey_program_direct.py": (P, ("services/door_windows_engine.py",), "window programs: ReadOnlyWindows / ReadOnlyEmergency"),
    "services/wiskey_selected_readonly.py": (X, (), "a read-only probe; names the program commands only to never call them"),
    "services/wiskey_schedule_writes.py": (P, ("routers/access_control_schedule_writes.py",), "schedule writes: _require_station / plan check"),
    "services/wiskey_profiles.py": (P, ("routers/access_control_profiles.py",), "a group gains no read-only station"),
    # ---- maintenance, installer, triage
    "services/wiskey_station_ops.py": (P, ("routers/access_control_station_ops.py",), "sync / clock refresh refused; rescan and health read"),
    "services/wiskey_installer_clock.py": (P, ("routers/wiskey_installer_clock.py", "routers/wiskey_installer_common.py"), "station_for_write"),
    "services/wiskey_installer_technical.py": (P, ("routers/wiskey_installer_technical.py", "routers/wiskey_installer_common.py"), "station_for_write"),
    "services/wiskey_installer_lifecycle.py": (X, (), "add / re-onboard / remove a station: WisKey's own onboarding; open question in the change note"),
    "services/wiskey_installer_platform.py": (X, (), "platform-wide WisKey settings, no station named; open question in the change note"),
    "routers/wiskey_installer.py": (X, (), "the installer catalogue of the two rows above and the guarded clock / technical rows"),
    "services/wiskey_triage.py": (P, ("routers/access_control_triage.py",), "a resolution refused; a held deletion = removal"),
    # ---- no access and no device change
    "services/wiskey_access_diag.py": (X, (), "access_review_decide: a durable receipt, changes no access and no device"),
    "services/wiskey_ops_views.py": (X, (), "jobs/action: WisKey's own job queue (retry / cancel of a job it already holds)"),
    "services/wiskey_visits.py": (X, (), "the visit record of a grant Arx decided; the grant's door writes are guarded by the worker"),
    "services/wiskey_media_contract.py": (P, ("routers/intercom_media.py",), "talk: refused per station by the capabilities (phase_not_approved)"),
    "services/intercom_adapter.py": (X, (), "names platform/lifecycle_apply as a version-history action (a read)"),
    "services/wiskey_channels.py": (X, (), "the channel allow-lists themselves"),
}


def _named(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    return {n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str) and n.value in NAMES}


def _senders() -> dict[str, set[str]]:
    out: dict[str, set[str]] = {}
    for base in ("services", "routers"):
        for p in sorted((ROOT / base).rglob("*.py")):
            found = _named(p)
            if found:
                out[p.relative_to(ROOT).as_posix()] = found
    return out


def test_every_module_naming_a_station_write_has_a_recorded_read_only_decision():
    senders = _senders()
    missing = {m: sorted(c) for m, c in senders.items() if m not in DECISIONS}
    assert not missing, f"record the read-only decision of these new senders in DECISIONS: {missing}"
    stale = sorted(m for m in DECISIONS if m not in senders)
    assert not stale, f"these entries no longer name a station write - drop them: {stale}"


def test_every_guarded_or_port_decision_points_at_a_file_that_consults_the_read_only_rule():
    for module, (kind, guards, why) in DECISIONS.items():
        assert kind in (G, P, X) and why, module
        if kind == X:
            assert not guards, module
            continue
        assert guards, module
        for g in guards:
            text = (ROOT / g).read_text(encoding="utf-8")
            assert any(mark in text for mark in GUARD_MARKS), f"{module}: {g} does not consult services/akuvox_readonly.py"
