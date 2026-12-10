"""AKUVOX-READONLY-2610 (Fable review of 09.12, findings 3/4/5): ONE ratchet over every module that names a WisKey command which changes
a station, a person's access or WisKey's device configuration.

Each such module of services/ and routers/ has a recorded read-only decision below:

- ``guarded``: the read-only check runs in the listed files (each must consult services/akuvox_readonly.py) before anything is sent;
- ``port``: the module is a transport / catalogue / port whose every caller is guarded (the callers are listed);
- ``exempt``: the command changes no access and no device at a station (the reason is recorded).

A NEW module that names such a command fails this test until its decision is recorded here; an entry whose module no longer names one
fails too (keep the table honest). AST only - nothing is imported from the scanned modules.

Review round 2 (09.12, M4 / H5):
- the command list also holds `features/start` (door windows, emergency, automation pulse, live-validation pulse, people CSV),
  `sync/station_v1`, the signed lease capture actions, every talk command and the door step / feature names that act on a door (`pulse`,
  `door_pulse`, `hold_open`). `release` is NOT listed: the word names release notes, claims and buttons in dozens of modules; the release of a
  hold / an emergency travels in the modules listed for `hold_open` and `features/start`;
- the guard check is STRUCTURAL: every guard file must CALL the read-only rule (an AST call to a primitive of services/akuvox_readonly.py,
  or to a recorded guard helper, directly or through a function of the same file) - containing the word is not enough;
- GUARDED_PATHS pins the functions the reviews named (each must reach such a call);
- the lifecycle and the platform fleet configuration were wrongly `exempt` (they write people / door settings AT a named station): both are
  `guarded` now. Every `exempt` entry records why it touches no access and no device.

Review round 3 (09.12, L4):
- a sender is also a module that builds a listed command in an f-string (`f"{DOMAIN}/users/update"`) or a concatenation of literals, or
  that calls one of services/intercom_client.py's write builders (`release_door`, `users_update`, `tts_start`, ...);
- a primitive counts as a guard only when it is resolved to services/akuvox_readonly.py by an import of the file (a local function of
  the same name does not) and its answer is used (a bare call statement does not); a helper counts unless the file defines its own
  function of that name;
- NOT seen (recorded in the change note): a command held in a constant imported from another module or computed (`sorted(SERVICE_WRITES)[0]`).
"""
from __future__ import annotations

import ast
from pathlib import Path

from smplwise.services import intercom_client, wiskey_channels as w
from smplwise.services import wiskey_media_contract as media

ROOT = Path(__file__).resolve().parents[1] / "smplwise"
# the read-only rule itself (services/akuvox_readonly.py)
PRIMITIVES = frozenset({"read_only_refusal", "read_only_ids", "read_only_ids_conn", "stations_refusal", "provisioning_verdict", "unread_ids",
                        "unread_ids_conn"})
# guard helpers other modules call: {name: the file that defines it} - each must itself reach a primitive
HELPERS = {"station_for_write": "routers/wiskey_installer_common.py", "gate_person_write": "services/intercom_writes.py",
           "gate_create": "services/intercom_writes.py", "gate_row": "services/bulk_people.py",
           "_station": "routers/access_control_command.py", "open_door": "routers/access_control_door.py"}
# review round 3 (L4): services/intercom_client.py's builders of station / person writes - a call to one is a send of the command
BUILDERS = frozenset({"release_door", "media_signal", "tts_start", "users_pin_generate", "users_create", "users_update", "users_delete",
                      "users_archive", "users_set_active", "users_temporary_cancel", "cards_add", "cards_remove", "capture_start", "capture_confirm"})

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
    # review round 2 (M4)
    | {"features/start", "sync/station_v1"} | (set(w.LEASE_SIGNED) - {"capture_status", "capture_cancel"}) | set(media.TALK_COMMANDS)
    | {"pulse", "door_pulse", "hold_open"}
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
    # review round 3 (L4): modules that send through the builders (no command string of their own)
    "routers/access_control_calls.py": (G, ("routers/access_control_calls.py",), "call signal / TTS: `_station` (the command route's guard)"),
    "routers/access_control_door.py": (G, ("routers/access_control_door.py",), "open_door: the one door path"),
    "services/intercom_sync.py": (P, ("routers/access_control_calls.py",), "SYNC.tts_start: the TTS route's transport"),
    "services/bulk_people_engine.py": (G, ("services/bulk_people_engine.py",), "the bulk engine port: _read_only_guard"),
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
    # review round 2 (H1 / H2 / H5): NOT exempt - a replacement moves people onto the target station, the fleet configuration writes door
    # settings (relay inversion included) at every station of a review
    "services/wiskey_installer_lifecycle.py": (P, ("routers/wiskey_installer_lifecycle.py",),
                                               "prepare / apply refuse a read-only target (the apply reads the job); the re-onboarding pulse is refused"),
    "services/wiskey_installer_platform.py": (P, ("routers/wiskey_installer_platform.py",),
                                              "config / maintenance: the preview refuses read-only stations, the apply re-checks the review's stations"),
    "routers/wiskey_installer.py": (X, (), "the installer catalogue only (no send): the tool list of the rows above and the guarded clock / technical rows"),
    "services/wiskey_triage.py": (P, ("routers/access_control_triage.py",), "a resolution refused; a held deletion = removal"),
    # ---- no access and no device change
    # WisKey source of each exemption (rc.10): access_review_decide - `access_review.py` decide() stores a receipt row and returns it, no
    # users / cards / device call; jobs/action - `jobs_api.py` action() accepts cancel only for a queued job (no new write); visits -
    # `visits_api.py` push() stores the visit record, the door writes of the grant go through users/update (the grant engine, guarded)
    "services/wiskey_access_diag.py": (X, (), "access_review_decide: a durable receipt, changes no access and no device"),
    "services/wiskey_ops_views.py": (X, (), "jobs/action: WisKey's own job queue (cancel of a job it already holds)"),
    "services/wiskey_visits.py": (X, (), "the visit record of a grant Arx decided; the grant's door writes are guarded by the worker"),
    "services/wiskey_media_contract.py": (P, ("routers/intercom_media.py",), "talk: refused per station by the capabilities (phase_not_approved)"),
    "services/intercom_adapter.py": (X, (), "names platform/lifecycle_apply as a version-history action (a read)"),
    "services/wiskey_channels.py": (X, (), "the channel allow-lists themselves"),
    # ---- review round 2 (M4): features/start, sync/station_v1, the lease capture actions, talk, the door step names
    "services/wiskey_feature_direct.py": (P, ("services/door_windows_engine.py", "services/door_automation.py", "services/wiskey_people_csv.py",
                                              "routers/wiskey_validation.py"), "the features/start transport: windows / emergency, automation, CSV, pulse"),
    "services/door_engine_live.py": (P, ("services/door_windows_engine.py",), "the live emergency engine: ReadOnlyEmergency wraps every engine"),
    "services/wiskey_emergency_direct.py": (P, ("services/door_windows_engine.py",), "hold_open / release: ReadOnlyEmergency (open refused, release = removal)"),
    "services/wiskey_join_live.py": (P, ("services/door_windows_engine.py", "services/door_automation.py"), "the join's command table (feature_host)"),
    "services/wiskey_people_csv.py": (G, ("services/wiskey_people_csv.py",), "request_preview: an upsert is refused while a read-only station is known"),
    "services/wiskey_live_validation.py": (P, ("routers/wiskey_validation.py",), "run_pulse: the pulse route refuses a read-only station"),
    "routers/wiskey_validation.py": (G, ("routers/wiskey_validation.py",), "the acceptance pulse: refused at a read-only station, before the step-up"),
    "services/capture_lease.py": (P, ("routers/access_control_capture.py",), "the signed capture lease is issued only by the guarded capture start"),
    "services/lease_answers.py": (X, (), "the answer schemas of the capture actions (parses replies; sends nothing)"),
    "services/wiskey_capture_map.py": (X, (), "the native capture composition table (names the actions; sends nothing)"),
    "services/plan_view.py": (X, (), "`pulse` is a map marker animation name, not a WisKey step"),
}

# the functions the reviews named: each must reach the read-only rule (a call, directly or through a function of its own file)
GUARDED_PATHS = (
    ("routers/access_control_door.py", "open_door"),
    ("routers/access_control_command.py", "_station"),
    ("routers/wiskey_installer_common.py", "station_for_write"),
    ("routers/wiskey_installer_lifecycle.py", "lifecycle_prepare"),
    ("routers/wiskey_installer_lifecycle.py", "_job_write"),
    ("routers/wiskey_installer_lifecycle.py", "onboarding_step"),
    ("routers/wiskey_installer_platform.py", "_preview"),
    ("routers/wiskey_installer_platform.py", "_review_write"),
    ("routers/wiskey_validation.py", "pulse"),
    ("routers/access_control_schedule_writes.py", "_send_write"),
    ("routers/access_control_schedule_writes.py", "_require_station"),
    ("services/wiskey_people_csv.py", "request_preview"),
    ("services/access_grant_engine.py", "_write"),
    ("services/bulk_people_engine.py", "_write"),
    ("services/door_windows_engine.py", "_read_only"),
)


def _folded(node: ast.AST) -> str | None:
    """The text of a string literal, an f-string (its literal parts, the holes empty) or a `+` of such, else None."""
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.JoinedStr):
        return "".join(v.value for v in node.values if isinstance(v, ast.Constant) and isinstance(v.value, str))
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        left, right = _folded(node.left), _folded(node.right)
        return left + right if left is not None and right is not None else None
    return None


def _named(path: Path) -> set[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    out: set[str] = set()
    for n in ast.walk(tree):
        if isinstance(n, ast.Constant) and isinstance(n.value, str) and n.value in NAMES:
            out.add(n.value)
        elif isinstance(n, (ast.JoinedStr, ast.BinOp)):
            text = _folded(n)
            # review round 3 (L4): an f-string or a concatenation that ends in a listed command (`f"{DOMAIN}/users/update"`)
            if text and (text in NAMES or any(text.endswith("/" + c) for c in WRITES if "/" in c)):
                out.add(text)
        elif (isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr in BUILDERS and isinstance(n.func.value, ast.Name)
              and n.func.value.id == "intercom_client" and path.name != "intercom_client.py"):
            out.add(f"intercom_client.{n.func.attr}")  # review round 3 (L4): a call of a write builder
    return out


def _senders() -> dict[str, set[str]]:
    out: dict[str, set[str]] = {}
    for base in ("services", "routers"):
        for p in sorted((ROOT / base).rglob("*.py")):
            found = _named(p)
            if found:
                out[p.relative_to(ROOT).as_posix()] = found
    return out


def _callee(node: ast.Call) -> str | None:
    f = node.func
    return f.id if isinstance(f, ast.Name) else f.attr if isinstance(f, ast.Attribute) else None


def _ro_aliases(tree: ast.AST) -> tuple[set[str], set[str]]:
    """(names bound to the akuvox_readonly MODULE, primitive names imported FROM it) by the file's imports."""
    modules: set[str] = set()
    names: set[str] = set()
    for n in ast.walk(tree):
        if isinstance(n, ast.ImportFrom):
            if (n.module or "").endswith("akuvox_readonly"):
                names |= {a.asname or a.name for a in n.names if a.name in PRIMITIVES}
            modules |= {a.asname or a.name for a in n.names if a.name == "akuvox_readonly"}
        elif isinstance(n, ast.Import):
            modules |= {a.asname for a in n.names if a.name.endswith(".akuvox_readonly") and a.asname}
    return modules, names


def _guard_calls(fn: ast.AST, modules: set[str], imported: set[str], local: set[str], helpers: set[str]) -> set[str]:
    """The guard calls of one function: a primitive of akuvox_readonly (through an import; its answer used - not a bare statement) or a
    recorded helper the file does not define itself."""
    bare = {id(s.value) for s in ast.walk(fn) if isinstance(s, ast.Expr) and isinstance(s.value, ast.Call)}
    out: set[str] = set()
    for n in ast.walk(fn):
        if not isinstance(n, ast.Call) or not (c := _callee(n)):
            continue
        f = n.func
        if c in PRIMITIVES:
            resolved = (isinstance(f, ast.Attribute) and isinstance(f.value, ast.Name) and f.value.id in modules) or (isinstance(f, ast.Name) and c in imported)
            if resolved and id(n) not in bare:
                out.add(c)
        elif c in helpers and not (isinstance(f, ast.Name) and c in local):
            out.add(c)
    return out


def _reaching(rel: str) -> set[str]:
    """The functions (and methods) of `rel` that CALL the read-only rule: a primitive or a recorded helper, directly or through other
    functions of the same file. Review round 3 (L4): see `_guard_calls`."""
    tree = ast.parse((ROOT / rel).read_text(encoding="utf-8"))
    modules, imported = _ro_aliases(tree)
    helpers = set(HELPERS) - {name for name, home in HELPERS.items() if home == rel}
    local = {n.name for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))}
    calls: dict[str, set[str]] = {}
    direct: dict[str, set[str]] = {}
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            calls.setdefault(node.name, set()).update(c for n in ast.walk(node) if isinstance(n, ast.Call) and (c := _callee(n)))
            direct.setdefault(node.name, set()).update(_guard_calls(node, modules, imported, local, helpers))
    reach = {name for name, found in direct.items() if found}
    while True:
        more = {name for name, called in calls.items() if name not in reach and called & reach}
        if not more:
            return reach
        reach |= more


def test_every_module_naming_a_station_write_has_a_recorded_read_only_decision():
    senders = _senders()
    missing = {m: sorted(c) for m, c in senders.items() if m not in DECISIONS}
    assert not missing, f"record the read-only decision of these new senders in DECISIONS: {missing}"
    stale = sorted(m for m in DECISIONS if m not in senders)
    assert not stale, f"these entries no longer name a station write - drop them: {stale}"


def test_every_guarded_or_port_decision_points_at_a_file_that_calls_the_read_only_rule():
    for module, (kind, guards, why) in DECISIONS.items():
        assert kind in (G, P, X) and why, module
        if kind == X:
            assert not guards, module
            continue
        assert guards, module
        for g in guards:
            assert _reaching(g), f"{module}: {g} never CALLS the read-only rule (services/akuvox_readonly.py or a recorded guard helper)"


def test_the_guard_helpers_and_the_named_paths_reach_the_read_only_rule():
    for name, home in HELPERS.items():
        assert name in _reaching(home), f"the guard helper {name} ({home}) does not call the read-only rule"
    for rel, function in GUARDED_PATHS:
        assert function in _reaching(rel), f"{rel}::{function} does not reach the read-only rule"


def test_the_structural_check_is_not_fooled_by_the_word_alone():
    # services/intercom_adapter.py imports akuvox_readonly for the event mapping only: the old substring check accepted it as a guard
    text = (ROOT / "services/intercom_adapter.py").read_text(encoding="utf-8")
    assert "akuvox_readonly" in text
    assert not _reaching("services/intercom_adapter.py")
