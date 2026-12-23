"""Release gate engine (release_gate.sh is the wrapper: flock, total timeout, usage text).

False-green guards, added after the 0.1.157 gate passed with 865 instead of ~3900 preview tests: one Playwright process died at
load time ("Unsupported decorator location: field") and wrote an EMPTY report that the old code read as "nothing failed".
  * a Playwright process whose report carries load/transpile errors, has ZERO tests, hit the timeout, or exited non-zero without
    a single failed test is a FAIL (settle());
  * a pytest shard with no summary, an exit code other than 0/1, zero collected tests, or rc=1 without a parsed failure is a FAIL
    (backend_finish());
  * FIX-GATE-2570 (CD2-01): such a process-level FAIL (a shard, a Playwright process, a fixture group, a crashed pool job) carries the
    test files that process owned (`files` of the item), so a targeted `--after` re-run re-selects them whole (gate2_select
    .failed_files); one without a file list makes that re-run take the full side instead (fail closed);
  * FIX-GATE-2570 (CD2-03): a Playwright process of a category in ALL_SKIPPED_FAIL_CATS (fixture, pixel) whose tests were ALL skipped
    is a FAIL ("zero tests ran"); preview / dev processes may legitimately self-skip whole (environment-gated evidence specs) and are
    listed as SKIPPED_ALL instead; a fixture_specs.json that exists but does not parse is a FAIL (the gate still runs the built-in
    devices group; the fixture lane stops);
  * FIX-GATE-2570 (SA2-05 a): before the backend shards start, every product requirement of the branch
    (smplwise_vms/backend/requirements.txt, environment markers applied) must be installed AND importable in the test interpreter
    (category `requirements`, a hard failure; so is an installed package whose version differs from its pin in constraints.txt /
    requirements.txt - the add-on image installs exactly those; a constrained package that is not installed is only listed); and a backend
    test skipped because a product requirement cannot be imported (pytest.importorskip, read from the shards' `-rs` summary) is a
    FAIL of that test file, never a silent skip;
  * GATE-OOM-2590 (docs/changes/GATE-OOM-2590.md): a shard that dies before its summary (killed by the OOM killer or a signal, or a
    crash) is NOT a FAIL at once: its finished files keep their results (the gate_shard_progress plugin's record) and its unfinished
    files run again ALONE after the pool and the other shards; only a re-run that dies / times out / runs nothing is a FAIL. The kernel
    log (journalctl -k / dmesg) and the cgroup's memory.events name an OOM kill (item "environment"); the Playwright worker slots are
    capped by the memory left after the live shards' reservation (GATE_MEM_*), headless Chrome renderers get oom_score_adj 1000, and the
    pool's processes end early enough to keep the retry-alone and re-run reserve (GATE_SETTLE_RESERVE_SECS);
  * GATE-PLAN-MEM-2600 (docs/changes/GATE-PLAN-MEM-2600.md): the plan and the pool see that memory cap over time - cap_profile() turns
    the shard schedule into the slot cap per minute, simulate_pool() runs the pool under it, pool_order() starts the long jobs first
    when the cap binds (the order with the shortest simulated pool; unchanged "largest area first" when it does not bind), and the
    plans warn when the expected wall exceeds the limit minus the retry reserve;
  * GATE-MEM-2630 (docs/changes/GATE-MEM-2630.md): the memory model is recalibrated from the 2.62 gates (a balanced shard reserves
    its share of the whole backend's measured growth, a worker slot 1000 MB, plus /dev/shm and a 2 GB floor that MemAvailable keeps),
    and the pool's live guard is need-aware: a job starts only while MemAvailable minus the live shards' growth over the job's window,
    minus the jobs still starting and the job's own need stays above the floor; otherwise it waits (running work is never stopped);
    a job wider than the binding cap waits for the shards; the early layout stage runs on the live guard alone (its jobs are short);
  * each category's passed count is compared with its baseline; below the category's drop threshold of the baseline is a FAIL
    unless the run started with --allow-count-drop "<reason>" (check_baselines()). GATE-TRUST-2540 (TR-07): the baseline of a category
    is the HIGHER of gate_baselines.json (a tracked floor) and that category's passed count in the newest GREEN FULL tier-L run of the
    results directories (the release gates' and the nightly's; at most GATE_BASELINE_REF_DAYS = 30 days old; reference_baseline()),
    so it refreshes itself after every green full run. The threshold is per category (DEFAULT_DROP_THRESHOLDS: backend / preview /
    dev 0.90, pixel / fixture 0.85, the rest 0.70), overridable by "thresholds" in gate_baselines.json, GATE_DROP_THRESHOLD (all
    categories) and GATE_DROP_THRESHOLD_<CATEGORY> (one);
  * M074 visual step, ON BY DEFAULT in every tier and BLOCKING since T074 (docs/changes/T074-VISUAL-METRICS-2405.md): runs
    `visual.mjs run --touched` on the dist preview against the committed linux baselines (the matrix spec then leaves the pixel
    group). The flaky-render policy: a case that differs is re-captured ONCE alone after the first run; matching on the retry =
    FLAKY (reported, not a failure - the engine's "failed once, passed alone" rule), differing twice = FAIL (category `visual`,
    quarantinable like any test through gate2_quarantine.json, ticket + at most 7 days). No linux baseline = SKIPPED_NO_BASELINE
    (never a pass, a summary warning). The step not running at all (no preview, no results) = FAIL `visual-run` (a hard failure, never
    quarantined). In a gate-2 quarantine re-run (GATE2_RERUN_ONLY=1) the step re-checks exactly the first run's visual failures,
    whatever the flags say. --visual (or GATE_VISUAL=warn) = the old warning-only step (rollback), --no-visual (or GATE_VISUAL=off)
    switches it off, --visual-block = the default, --visual-base <ref> (default origin/main) selects the touched screens;
    GATE_VISUAL_SCOPE=all compares every screen instead (the nightly's warn-only drift check on main);
  * the final report lists every category with its counts, its baseline and the ratio.

Partial runs for the nightly (scripts/gate/nightly_tests.sh drives this engine; a release gate never sets them):
  GATE_SKIP_BACKEND=1   no backend shards (nightly --frontend-only); GATE_SKIP_DEV=1  no dev-server Playwright phase (--no-dev).
  A skipped category is left out of the baseline check (named in the warnings), so a partial run is not "0 of N".
  GATE_COSTS_DIR=<dir>  a second results directory whose gate_*.logs also feed the --workers=1 chunk balance (the nightly writes
  its reports to its own directory and borrows the release gates' per-file times).

Timing lane (GATELANES-297, docs/testing/GATE_LANES.md): tests tagged '@timing-lane' (Playwright) or marked timing_lane (pytest) are
left out of every gate and nightly run here; GATE_LANE=timing (set by timing_lane.sh only) runs ONLY them, non-blocking, after a gate.

Schedules (GATESPEED-293, docs/release/GATE_SPEED.md). `--schedule v1` (the default, GATE_SCHEDULE unset) is the 2.9.2 gate
unchanged. `--schedule v2` (or GATE_SCHEDULE=v2) keeps every spec, project, server kind, retry rule and false-green guard, and
only changes WHEN and HOW WIDE things run:
  * backend: GATE_BACKEND_SHARDS shards (v2: 6) balanced by the earlier gates' per-file pytest times (junit XML that v2 writes
    next to each shard log; seed `backend_seconds` in gate_durations.json; file size scaled to seconds otherwise); passed tests'
    tmp_path dirs are removed at teardown (tmp_path_retention_policy=failed); GATE_BACKEND_TMPFS=1 (v2 default) puts the shards'
    basetemp and TMPDIR on /dev/shm when it has GATE_TMPFS_MIN_GB (4) free, else on disk as in v1; GATE-ENGINE-2580: the memory-heavy
    files (HEAVY_BACKEND_DEFAULT, GATE_BACKEND_HEAVY="a.py,b.py" / "0") each run in an extra shard of their own, after the n balanced ones;
  * Playwright: the preview groups, the dev-server groups, the pixel specs, the fixture spec and the visual step are ONE pool of
    jobs under a worker budget (GATE_PW_SLOTS, 12), longest first; --workers=1 groups split into up to GATE_W1_MAX_CHUNKS (8)
    chunks of about GATE_CHUNK_TARGET_SECS (1500) each, parallel groups get up to GATE_PW_MAX_WORKERS (6) workers; every
    failure is retried alone AFTER the pool drained (the v1 rule).
Supervisor build stage (SUPERVISOR-BUILD-GATE-2341, docs/release/GATE_SPEED.md section 7): right after release_check the engine
starts scripts/gate/addon_build_check.sh of the branch under test IN THE BACKGROUND (the add-on image built as the HA Supervisor
builds it, then import / create_app / /healthz inside it) and collects it before the backend. GATE_ADDON_BUILD=auto (default):
PASS / FAIL as the script says, NOT_RUN (no docker on the machine, or the branch has no script) is a skipped item with its reason,
never a pass; =require: NOT_RUN fails the gate; =off: not started. GATE_ADDON_BUILD_SECS (600) is the stage's budget.
Frontend static checks (CR-FE-GATES-ENFORCE-2442, docs/changes/CR-FE-GATES-ENFORCE-2442.md): a branch that carries
frontend/scripts/gates-baseline.json gets three BLOCKING checks of category fe_static. Right after the build: the entry-chunk budget
(`node scripts/bundle-budget.mjs --dir dist --enforce`) and the unused-export baseline (`node scripts/unused-exports.mjs --enforce`).
GATE-ESLINT-TESTS-2750: `npm run lint:tests` (eslint over frontend/tests) is a SECOND background step beside the src lint, with its own budget
(GATE_FE_LINT_TESTS_SECS, 900), heap cap (GATE_FE_LINT_TESTS_HEAP_MB, 6144) and planned memory (GATE_MEM_LINT_TESTS_MB, 5000): it starts beside
the Playwright work only when that fits, else after it. Its report line is fe_static `eslint_tests`; a finding fails the gate like src.
ESLint over src/ (type-aware, minutes) is started IN THE BACKGROUND after release_check and collected after Playwright. A non-zero
exit is a FAIL. GATE_FE_STATIC=auto (default): a check that could not finish (over GATE_FE_LINT_SECS, 1800; eslint not in
node_modules) is a skipped NOT_RUN item with its reason, never a pass; =require: NOT_RUN fails the gate; =off: nothing runs. A
branch without the baseline file (older than this change) and the timing lane run none of them.
Residents' page build (GATE-BUILD-RESIDENT, docs/changes/GATE-BUILD-RESIDENT.md): right after the operator build the engine runs
`npm run build:resident` (frontend/dist-resident, a previous run's copy removed first) and every Playwright run gets
SW_RESIDENT_BUNDLE=<that folder>, so the residents' specs test this tree and never the committed smplwise_vms/www-resident. A failed
build is a FAIL of category build_resident (hard; no count baseline); a branch without the npm script is a skipped item.
`--plan --root <checkout>` prints the v1 and v2 plans with time estimates from the recorded costs and runs nothing.
"""
import concurrent.futures as cf, contextlib, glob, json, math, os, re, shutil, signal, socket, subprocess, sys, tempfile, threading, time, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

HB_STOP = threading.Event()
ABORT = threading.Event()   # set when main() leaves its run section (normally or by a signal) right before kill_all()

BR, TIER = "", "L"        # set by main_cli()
def visual_from_env(v):
    """GATE_VISUAL: unset/'block' -> block (the default since T074), 'warn' -> warning only, 'off'/'none' -> step disabled."""
    v = (v or "").strip().lower()
    return "" if v in ("off", "none") else (v if v in ("warn", "block") else "block")


VISUAL = visual_from_env(os.environ.get("GATE_VISUAL"))  # "block" (default, --visual-block), "warn" (--visual) or "" (--no-visual): the M074 visual-diff matrix step
VISUAL_BASE = os.environ.get("GATE_VISUAL_BASE", "origin/main")   # --touched is computed against this ref (the previous release)
# T074: "touched" (default: the screens the change touches) or "all" (every screen - the nightly's warn-only drift check on main, where
# nothing is touched; a font or browser update on the runner shows there before a release gate meets it)
VISUAL_SCOPE = "all" if (os.environ.get("GATE_VISUAL_SCOPE") or "").strip().lower() == "all" else "touched"
VISUAL_INFO = {}          # filled by run_visual(); written to the report's visual section
VISUAL_RERUN_CASES = None  # gate-2 quarantine re-run: the first run's visual FAIL case ids (only those are re-checked); None = normal run
VISUAL_RUN_CAT = "visual-run"   # the visual step could not run in block mode: a hard failure (not a test category, never quarantined)
ALLOW_DROP = ""           # --allow-count-drop "<reason>": waives the baseline check; the waiver is written into the report
DROP_THRESHOLD = float(os.environ.get("GATE_DROP_THRESHOLD", "0.70"))
# GATE-TRUST-2540 (TR-07): per-category ("per lane") thresholds. The green full runs of 13.11-26.11 move by less than 5 percent per
# category between runs (backend 44,636 / 44,902 / 46,218; preview 23,435-24,447; dev 1,126-1,146; pixel 380-420; fixture 28),
# so 0.90 catches a lost shard or a lost spec folder; pixel and fixture are small counts that follow the touched screens and stay looser.
DEFAULT_DROP_THRESHOLDS = {"backend": 0.90, "preview": 0.90, "dev": 0.90, "pixel": 0.85, "fixture": 0.85}
BASELINE_REF_DAYS = float(os.environ.get("GATE_BASELINE_REF_DAYS", "30"))      # the newest green full run older than this is not used
BASELINE_REF_WARN_DAYS = 14                                                    # ... and one older than this is used with a warning
BASELINE_REF_SKIP = (".selection", ".engine", ".anchor", ".lint", ".checkpoint", ".early", ".gate2", "quarantine", "gate_status")
BASELINE_NAME = "gate_baselines.json"
DURATIONS_NAME = "gate_durations.json"   # tracked seed of seconds per spec file (lowest priority in prior_costs())
BASELINE_ROWS = {}        # category -> {baseline, actual, ratio, state}, filled by check_baselines()
HERE = Path(__file__).resolve().parent
HOME = Path(os.environ.get("GATE_HOME") or Path.home())
BASE = HOME / "smplwisebms"
# a GATE_LANE=fixture run never writes the gate's own gate_status.json (the dashboard and the slot scripts read it)
RES = Path(os.environ.get("GATE_RESULTS_DIR") or (HOME / "smplwise-results" / ("fixture-lane" if (os.environ.get("GATE_LANE") or "").strip().lower() == "fixture" else "")))
WORK = HOME / "work"
PY = str(BASE / ".venv" / "bin" / "python")
KNOWN_FILE = HOME / "known_issues.json"
try:   # GATE-HARDEN-2520 (TR-02): every report names the engine that produced it
    import hashlib as _hl
    ENGINE_SHA256 = _hl.sha256(Path(__file__).read_bytes()).hexdigest()
except OSError:
    ENGINE_SHA256 = ""
TOTAL = int(os.environ.get("GATE_TOTAL_SECS", "5400"))
T0 = time.time()
DEADLINE = T0 + TOTAL - 150
# GATE-FAST-2291: per-phase budgets + lateness report (gate_budget.py) and the early layout stage (gate_early_layout.json); both optional files
try:
    sys.path.insert(0, str(HERE))
    import gate_budget as GB
except Exception:   # noqa: BLE001 - the engine runs without budgets when the helper is not installed next to it
    GB = None
BUDGETS = {}        # phase name -> {budget_s, source}, filled in main()
LATE = []           # lateness notes (gate_budget.late_note), reported at once in gate_status.json and at the end in the report
LATE_SEEN = set()   # phases already reported while running
try:
    import gate_summary as GS
except Exception:   # noqa: BLE001
    GS = None
LATE_LINT_ENABLED = os.environ.get("GATE_SPEC_LINT", "1") != "0"   # item 6: new specs that measure right after a click without settle()
EARLY = {}          # early layout stage facts (specs, seconds, failures, stopped), written to the report
EARLY_FILE = "gate_early_layout.json"
TAG = ""
PW_WORKERS = os.environ.get("GATE_PW_WORKERS", "3")
SKIP_BACKEND = os.environ.get("GATE_SKIP_BACKEND") == "1"
SKIP_DEV = os.environ.get("GATE_SKIP_DEV") == "1"
SKIPPED_CATS = ({"backend"} if SKIP_BACKEND else set()) | ({"dev"} if SKIP_DEV else set())
# GATELANES-297 timing lane (docs/testing/GATE_LANES.md). Wall-clock / load-sensitive tests carry a Playwright tag (LANE_TAG) or a
# pytest mark (LANE_MARK). A release gate or the nightly (GATE_LANE unset) never runs them: pytest -m "not timing_lane", Playwright
# --grep-invert @timing-lane. GATE_LANE=timing (set only by timing_lane.sh, its own results directory) runs ONLY them: no
# release_check, no visual step, no pixel step, no count-baseline check; its verdict is a report and never reaches a release gate.
LANE_TAG = "@timing-lane"
LANE_MARK = "timing_lane"
LANE = (os.environ.get("GATE_LANE") or "").strip().lower() == "timing"
LANE_MARK_RE = re.compile(r"@pytest\.mark\.timing_lane\b")


def lane_pytest_args():
    """The pytest selection of this run: a gate deselects the timing lane, the lane selects only it."""
    return ["-m", LANE_MARK if LANE else f"not {LANE_MARK}"]


def lane_grep(grep, grep_invert):
    """(grep, grep_invert) of one Playwright run: a gate leaves the lane's tagged tests out, the lane runs only them."""
    if LANE:
        return LANE_TAG, None
    return grep, (f"{grep_invert}|{LANE_TAG}" if grep_invert else LANE_TAG)


def lane_backend_files(bd):
    """The backend test files that carry the timing_lane mark (the lane runs only these files)."""
    return {os.path.basename(f) for f in glob.glob(str(Path(bd) / "tests" / "test_*.py"))
            if LANE_MARK_RE.search(Path(f).read_text(encoding="utf-8", errors="replace"))}
ADDON_BUILD = (os.environ.get("GATE_ADDON_BUILD") or "auto").strip().lower()   # auto | require | off (SUPERVISOR-BUILD-GATE-2341)
ADDON_BUILD_SECS = int(os.environ.get("GATE_ADDON_BUILD_SECS") or "600")         # the stage's budget (the script's ADDON_BUILD_SECS)
ADDON_BUILD_SCRIPT = "scripts/gate/addon_build_check.sh"
ADDON_BUILD_CAT = "addon_build"
FE_STATIC = (os.environ.get("GATE_FE_STATIC") or "auto").strip().lower()   # auto | require | off (CR-FE-GATES-ENFORCE-2442)
FE_LINT_SECS = int(os.environ.get("GATE_FE_LINT_SECS") or "1800")          # ESLint's budget (type-aware lint of all of src/)
FE_LINT_TESTS_SECS = int(os.environ.get("GATE_FE_LINT_TESTS_SECS") or "900")        # GATE-ESLINT-TESTS-2750: the tests lint's own budget
FE_LINT_TESTS_HEAP_MB = int(os.environ.get("GATE_FE_LINT_TESTS_HEAP_MB") or "6144")  # its node heap cap (= the npm script lint:tests)
MEM_LINT_TESTS_MB = int(os.environ.get("GATE_MEM_LINT_TESTS_MB") or "5000")          # what it is planned to need (measured 3.7-5 GB)
FE_STATIC_CAT = "fe_static"
FE_STATIC_MARK = "frontend/scripts/gates-baseline.json"                    # a branch without it predates the blocking checks
# GATE-BUILD-RESIDENT (docs/changes/GATE-BUILD-RESIDENT.md): the residents' page is its own Vite build (frontend/vite.resident.config.ts).
# The engine builds it (`npm run build:resident` -> frontend/dist-resident) right after the operator build and hands THAT folder to
# every Playwright run as SW_RESIDENT_BUNDLE, so the residents' specs never read the committed smplwise_vms/www-resident copy (older
# than the sources it was built from until the release rebuilds it: the false failure of tr2700r1). A failed build is a FAIL of
# category build_resident (a hard failure: gate2_verdict counts every non-test category as one); a branch without the script is skipped.
RESIDENT_BUILD_CAT = "build_resident"
RESIDENT_BUILD_CMD = ["npm", "run", "build:resident"]
RESIDENT_BUILD_SECS = int(os.environ.get("GATE_RESIDENT_BUILD_SECS") or "600")
RESIDENT_BUNDLE = {"dir": None}   # frontend/dist-resident of THIS run once the build passed (absolute path), else None
OPTIONAL_CATS = {ADDON_BUILD_CAT, FE_STATIC_CAT, "visual", VISUAL_RUN_CAT, RESIDENT_BUILD_CAT}   # no count baseline: an optional stage (no docker), a count that follows the touched screens, or a one-step build
COSTS_DIR = os.environ.get("GATE_COSTS_DIR") or ""
SELECT_BASE = os.environ.get("GATE_SELECT_BASE") or ""   # --select-base <ref>: diff-based selection (select_tests.py); "" = full tier
REDUCED_CATS = {}        # category -> "n of m files" when a selection left files out (filled by apply_selection())
SELECTION = {}           # the select_tests.py result of this run
# specs that need a fake backend and are part of the gate's routine; any other spec that needs a fixture self-skips in the
# preview run and is listed under "fixture needed but not in the gate routine"
# One source with scripts/fixture_job.py (the runner's `fixture` job): frontend/tests/fixtures/fixture_specs.json, the specs with
# "gate": true. When the JSON is not next to the script (the gate copy in ~/ on the runner) the built-in default is used; both give
# the same set, a test (test_fixture_job.py) pins that.
FIXTURE_SPECS = {"evidence-camera-card.spec.ts", "evidence-curved-walls.spec.ts", "evidence-curve-points.spec.ts"}   # CURVEDGATE-297
try:
    _fx = json.loads((HERE.parent.parent / "frontend" / "tests" / "fixtures" / "fixture_specs.json").read_text(encoding="utf-8"))["groups"]
    FIXTURE_SPECS = {n for g in _fx.values() for n, s in g["specs"].items() if s.get("gate")} or FIXTURE_SPECS
except (OSError, ValueError, KeyError):
    pass
# GATE-FIXTURE-LANE-2530: the fixture lane. The gate reads the groups of the BRANCH UNDER TEST (its worktree's fixture_specs.json,
# fixture_groups()), so the ~/ copy of this engine runs whatever groups / backends that branch declares; FIXTURE_SPECS above is only
# the fallback for a worktree without the JSON (the devices backend, as before). Every group with a "gate": true spec is one
# throwaway backend (or none: "script": null) + one vite preview, its specs run with the group's env, settled like every category.
FIXTURE_DEFAULT_GROUP = {"script": "frontend/tests/fixtures/devices_fake_ha.py", "pw_env": {"SW_LIVE": "1", "SW_DEVICES_FIXTURE": "1"}}
FIXTURE_PH = re.compile(r"\{port(?:\+(\d+))?\}")
LANE_NAME = (os.environ.get("GATE_LANE") or "").strip().lower()
FIXTURE_LANE = LANE_NAME == "fixture"   # GATE_LANE=fixture (scripts/gate/fixture_lane.sh): only build + the fixture groups


def fixture_expand(value, port, out):
    """{port} / {port+N} / {out} in a group's backend_env / pw_env value (the same rule as scripts/fixture_job.py expand)."""
    return FIXTURE_PH.sub(lambda m: str(port + int(m.group(1) or 0)), str(value)).replace("{out}", str(out))


def fixture_stages(g):
    """[(backend_env, pw_env)] of a group: the group itself, then each `then` stage (same data dir, the backend restarted)."""
    first = (dict(g.get("backend_env") or {}), dict(g.get("pw_env") or {}))
    return [first] + [({**first[0], **(st.get("backend_env") or {})}, {**first[1], **(st.get("pw_env") or {})}) for st in (g.get("then") or [])]


def fixture_groups(fe):
    """{group: group dict with only its "gate": true specs} from the worktree's frontend/tests/fixtures/fixture_specs.json, in file
    order; a worktree without the JSON gets the built-in devices group (FIXTURE_SPECS). FIX-GATE-2570 (CD2-03): a JSON that EXISTS
    but does not parse (or has no groups object) also gets the built-in group, and the error is kept in FIXTURE_JSON_ERRORS - the
    caller turns it into a FAIL (fixture_json_failure()), it is never swallowed."""
    path = Path(fe) / "tests" / "fixtures" / "fixture_specs.json"
    fallback = {"devices": dict(FIXTURE_DEFAULT_GROUP, specs={n: {"gate": True} for n in sorted(FIXTURE_SPECS)})}
    try:
        text = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        return fallback
    except OSError as exc:
        err = f"{type(exc).__name__}: {exc}"
    else:
        try:
            groups = json.loads(text)["groups"]
            out = {}
            for name, g in groups.items():
                specs = {n: s for n, s in (g.get("specs") or {}).items() if s.get("gate")}
                if specs:
                    out[name] = dict(g, specs=specs)
            return out
        except (ValueError, KeyError, AttributeError, TypeError) as exc:
            err = f"{type(exc).__name__}: {str(exc)[:160]}"
    msg = f"frontend/tests/fixtures/fixture_specs.json does not parse ({err})"
    with _LOCK:
        if msg not in FIXTURE_JSON_ERRORS:
            FIXTURE_JSON_ERRORS.append(msg)
    return fallback


def fixture_json_failure(lane=False):
    """FIX-GATE-2570 (CD2-03): a FAIL item per unreadable fixture_specs.json seen by fixture_groups(). True when there was one."""
    for msg in FIXTURE_JSON_ERRORS:
        count("fixture", "fail")
        item("fixture", "fixture_specs.json: unreadable", "FAIL",
             msg + ("; the fixture lane did not run the wrong groups" if lane else "; the built-in devices group ran in its place, the branch's groups did not"))
    return bool(FIXTURE_JSON_ERRORS)
SCHEDULE = (os.environ.get("GATE_SCHEDULE") or "v1").strip().lower()   # v1 = the 2.9.2 gate; v2 = GATESPEED-293 (--schedule)
_LOCK = threading.RLock()     # count()/item() are called from the v2 pool's threads too
STATUS = RES / "gate_status.json"
STARTED = time.strftime("%Y-%m-%dT%H:%M:%S%z")
GROUPS = []          # process groups started here (only these are ever killed)
ITEMS = []           # every non-pass finding {category,id,status,reason[,files]}
SHARD_FILES = {}     # FIX-GATE-2570 (CD2-01): backend shard k -> its test file names (a crashed shard's item names them)
SHARD_PROCS = {}     # GATE-OOM-2590: backend shard k -> (Popen, log) of its first run (the OOM guard thread watches them)
FILE_WEIGHT = {}     # GATE-OOM-2590: backend test file -> expected seconds (the shard plan's weight; a re-run's time estimate)
ENVIRONMENT = {}     # GATE-OOM-2590: memory plan, OOM kills, shard deaths and re-runs, renderer guard: the report's environment section
PROC_FILES = {}      # FIX-GATE-2570 (CD2-01): Playwright process label -> the spec file names it was started with
# FIX-GATE-2570 (CD2-03): categories in which a Playwright process whose tests were ALL skipped is a FAIL. preview / dev are not in it:
# the runner's gates 2.51-2.56 have green runs with whole preview / dev processes of environment-gated evidence specs that self-skip.
ALL_SKIPPED_FAIL_CATS = {c.strip() for c in (os.environ.get("GATE_ALL_SKIPPED_FAIL_CATS") or "fixture,pixel").split(",") if c.strip()}
FIXTURE_JSON_ERRORS = []   # FIX-GATE-2570 (CD2-03): a worktree's fixture_specs.json that exists but does not parse
COUNTS = {}          # category -> {pass,fail,flaky,known,skipped}
PHASES = []          # [{name,seconds}]
STATE = {"sha": "", "phase": "start", "summary": ""}


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%S%z")


def write_json(p, d):
    tmp = Path(f"{p}.{threading.get_ident()}.tmp")   # per thread: the heartbeat and a phase can write gate_status.json at once
    tmp.write_text(json.dumps(d, indent=1, ensure_ascii=False))
    os.replace(tmp, p)


def read_tier_fallback(text):
    """GATE-ANCHOR-CHAIN-2760: GATE2_TIER_FALLBACK (release_gate2.sh; gate_entry.py fallback), the note of a requested targeted run that
    became a FULL one: why, and the expected minutes. {} for an ordinary run or an unreadable note (it never stops the gate)."""
    try:
        d = json.loads(text) if text else {}
    except ValueError:
        return {}
    return d if isinstance(d, dict) else {}


TIER_FALLBACK = read_tier_fallback(os.environ.get("GATE2_TIER_FALLBACK") or "")


def status(state, summary=None, finished=None):
    if summary is not None:
        STATE["summary"] = summary
    write_json(STATUS, {"branch": BR, "sha": STATE["sha"], "tier": TIER, "state": state, "phase": STATE["phase"],
                        "started": STARTED, "finished": finished, "updated": now(), "pid": os.getpid(),
                        "elapsed_s": int(time.time() - T0), "summary": STATE["summary"], "late": STATE.get("late", []),
                        **({"tier_fallback": TIER_FALLBACK} if TIER_FALLBACK else {})})


def left():
    return DEADLINE - time.time()


def kill_all():
    for pg in list(GROUPS):
        for sig in (signal.SIGTERM, signal.SIGKILL):
            try:
                os.killpg(pg, sig)
            except (ProcessLookupError, PermissionError):
                break
            if sig == signal.SIGTERM:
                time.sleep(1)
    GROUPS.clear()


def spawn(cmd, cwd, log, env=None):
    e = dict(os.environ)
    e.update(env or {})
    f = open(log, "ab")
    p = subprocess.Popen([str(c) for c in cmd], cwd=str(cwd), env=e, stdout=f, stderr=subprocess.STDOUT, start_new_session=True)
    GROUPS.append(p.pid)
    p._gate_log = f
    return p


def reap(p):
    try:
        p._gate_log.close()
    except Exception:
        pass
    if p.pid in GROUPS:
        try:
            os.killpg(p.pid, signal.SIGTERM)
        except (ProcessLookupError, PermissionError):
            pass
        GROUPS.remove(p.pid)


def reap_wait(p, secs=20):
    """reap() and wait until the process is gone (SIGKILL to its own group after `secs`): its port is free again (a fixture
    group's `then` stage restarts the backend on the same port)."""
    pid = p.pid
    reap(p)
    try:
        p.wait(timeout=secs)
    except subprocess.TimeoutExpired:
        with contextlib.suppress(ProcessLookupError, PermissionError):
            os.killpg(pid, signal.SIGKILL)
        with contextlib.suppress(subprocess.TimeoutExpired):
            p.wait(timeout=10)


def run(cmd, cwd, log, env=None, timeout=None, until=None):
    """Run to completion (bounded by the global deadline); returns (rc, timed_out).
    until (GATE-OOM-2590): a callable giving an absolute end time that may move EARLIER while the process runs (the Playwright pool's
    deadline: the global deadline minus the retry / shard re-run reserve); checked every few seconds."""
    t = min(timeout or 1e9, left())
    if until is not None:
        t = min(t, until() - time.time())
    if t < 20 or ABORT.is_set():   # ABORT: the gate is stopping; a v2 pool thread must not start a new process after kill_all()
        return 124, True
    p = spawn(cmd, cwd, log, env)
    end = time.time() + t
    try:
        if until is None:
            rc = p.wait(timeout=t)
        else:
            while True:
                try:
                    rc = p.wait(timeout=max(0.1, min(5.0, min(end, until()) - time.time())))
                    break
                except subprocess.TimeoutExpired:
                    if time.time() >= min(end, until()):
                        raise
        to = False
    except subprocess.TimeoutExpired:
        to, rc = True, 124
        try:
            os.killpg(p.pid, signal.SIGTERM)
            time.sleep(3)
            os.killpg(p.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
        p.wait()
    reap(p)
    return rc, to


def free_port_range(extra):
    """A port P with P+1 .. P+extra free too (a fixture group's control / fake ports sit right above its API port)."""
    for _ in range(100):
        p = free_port()
        held = []
        try:
            for i in range(1, extra + 1):
                t = socket.socket()
                t.bind(("127.0.0.1", p + i))
                held.append(t)
            return p
        except OSError:
            continue
        finally:
            for t in held:
                t.close()
    raise RuntimeError("no free port range")


def free_port(pair=False):
    for _ in range(50):
        s = socket.socket()
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
        s.close()
        if not pair:
            return port
        s2 = socket.socket()
        try:
            s2.bind(("127.0.0.1", port + 1))
            s2.close()
            return port
        except OSError:
            continue
    raise RuntimeError("no free port pair")


def wait_http(url, secs):
    end = time.time() + secs
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=10) as r:
                if r.status < 500:
                    return True
        except Exception:
            time.sleep(1)
    return False


_REC = threading.local()   # GATE-FAST-2291: a unit of work records its own count()/item() calls (checkpoint)


def count(cat, key, n=1):
    with _LOCK:
        COUNTS.setdefault(cat, {"pass": 0, "fail": 0, "flaky": 0, "known": 0, "skipped": 0})[key] += n
    rec = getattr(_REC, "rec", None)
    if rec is not None:
        rec["counts"].setdefault(cat, {"pass": 0, "fail": 0, "flaky": 0, "known": 0, "skipped": 0})[key] += n


def item(cat, ident, st, reason="", files=None, env=None):
    """files (FIX-GATE-2570, CD2-01): the test files a process-level item stands for (a crashed shard's test files, a Playwright
    process's spec files); gate2_select.failed_files re-selects them in a targeted --after run.
    env (GATE-OOM-2590): "oom" / "signal" / "crash" - the item is about the machine (a killed process), not the product."""
    row = {"category": cat, "id": ident, "status": st, "reason": reason[:300]}
    if files is not None:
        row["files"] = sorted({os.path.basename(str(f)) for f in files})
    if env:
        row["environment"] = env
    with _LOCK:
        ITEMS.append(row)
    rec = getattr(_REC, "rec", None)
    if rec is not None:
        rec["items"].append(dict(row))


# ---------------------------------------------------------------- checkpoint + resume (GATE-FAST-2291, item 5)
RESUME = os.environ.get("GATE_RESUME") == "1"                      # --resume: reuse the finished units of the SAME full sha
RERUN_FAILED = os.environ.get("GATE_RESUME_RERUN_FAILED") == "1"   # with --resume: units that had failures run again
CKPT = {"sha": "", "units": {}, "resumed": [], "ran": []}
CKPT_LOCK = threading.RLock()


def ckpt_path():
    return RES / f"gate_{TAG}_{STATE['sha']}.checkpoint.json"


def ckpt_init(full_sha):
    """Always start a checkpoint for this sha; with --resume load the units of an earlier run of the SAME full sha only."""
    CKPT.update(sha=full_sha, units={}, resumed=[], ran=[])
    if RESUME and ckpt_path().exists():
        try:
            doc = json.loads(ckpt_path().read_text(encoding="utf-8"))
            if doc.get("sha") == full_sha and doc.get("tier") == TIER and doc.get("select_base", "") == SELECT_BASE:
                CKPT["units"] = doc.get("units", {})
        except (OSError, ValueError):
            pass
    ckpt_save()


def ckpt_save():
    with CKPT_LOCK:
        try:
            write_json(ckpt_path(), {"branch": BR, "sha": CKPT["sha"], "tier": TIER, "select_base": SELECT_BASE, "updated": now(), "units": CKPT["units"]})
        except Exception:   # noqa: BLE001 - a checkpoint write never fails the gate
            pass


def ckpt_reusable(key, sig):
    u = CKPT["units"].get(key)
    return bool(RESUME and u and u.get("sig") == sig and (u.get("clean") or not RERUN_FAILED))


def ckpt_apply(key):
    """Merge a finished unit's counts and items into this run (the unit is not run again)."""
    u = CKPT["units"][key]
    with _LOCK:
        for cat, c in u["counts"].items():
            tgt = COUNTS.setdefault(cat, {"pass": 0, "fail": 0, "flaky": 0, "known": 0, "skipped": 0})
            for k, v in c.items():
                tgt[k] += v
        ITEMS.extend(dict(i) for i in u["items"])
    CKPT["resumed"].append(key)


class Recording:
    """with Recording(key, sig): ... - everything count()/item() see in this thread becomes the unit; committed when the block ends cleanly."""
    def __init__(self, key, sig):
        self.key, self.sig = key, sig

    def __enter__(self):
        self.t = time.time()
        self.rec = {"counts": {}, "items": []}
        _REC.rec = self.rec
        return self

    def __exit__(self, et, ev, tb):
        _REC.rec = None
        if et is None:
            clean = not any(c.get("fail", 0) for c in self.rec["counts"].values())
            with CKPT_LOCK:
                CKPT["units"][self.key] = {"sig": self.sig, "counts": self.rec["counts"], "items": self.rec["items"], "clean": clean,
                                           "seconds": int(time.time() - self.t), "done": now()}
                CKPT["ran"].append(self.key)
            ckpt_save()
        return False


def spec_lint_base():
    """FIX-GATE3-2571 (CD3-02): the ref the spec lint diffs against. A targeted --after run (GATE2_AFTER_REPORT) has the red report's
    sha as its select base, so a spec that failed the lint there is no longer "added" - it lints against the release base
    (VISUAL_BASE, origin/main = the previous release) like the full run did. Otherwise the select base, else VISUAL_BASE."""
    if os.environ.get("GATE2_AFTER_REPORT"):
        return VISUAL_BASE
    return SELECT_BASE or VISUAL_BASE


def spec_lint_phase(wt, logd):
    """Item 6: the spec files ADDED since the base are linted (lint_spec_waits.py, heuristic); a finding is a FAIL of category lint,
    reported before any test runs. Silent when the helper is missing; a lint crash never fails the gate - EXCEPT (FIX-GATE3-2571,
    CD4-05) in an --after run whose report failed the lint: there a lint that did not run is a `lint` FAIL (the anchor trusts it)."""
    must = after_lint_failures()
    try:
        import lint_spec_waits as L
        with Phase("spec-lint", "spec lint: new specs that measure right after a click"):
            for f in L.new_specs(wt, spec_lint_base()):
                for c, m, txt in L.lint_text(f.read_text(encoding="utf-8", errors="replace")):
                    count("lint", "fail")
                    item("lint", f"{f.name}:{m}", "FAIL", f"geometry read {m - c} line(s) after a click with no animation wait (settle(page)); {txt}"[:300])
        if must:
            count("lint", "pass")
    except ImportError as e:
        if must:
            count("lint", "fail")
            item("lint", "spec lint did not run", "FAIL", f"lint_spec_waits.py could not be imported ({e}); the --after report has {len(must)} spec "
                 "lint failure(s) that this run must re-check (install the helper next to the engine)")
    except Exception as e:   # noqa: BLE001
        print(f"spec lint skipped: {type(e).__name__}: {e}")
        if must:
            count("lint", "fail")
            item("lint", "spec lint did not run", "FAIL", f"{type(e).__name__}: {str(e)[:160]}; the --after report has {len(must)} spec lint "
                 "failure(s) that this run must re-check")


def after_lint_failures():
    """FIX-GATE3-2571 (CD4-05): the `lint` FAIL ids of the --after report (GATE2_AFTER_REPORT); [] when none or unreadable."""
    rep = os.environ.get("GATE2_AFTER_REPORT") or ""
    if not rep:
        return []
    try:
        d = json.loads(Path(rep).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return [str(i.get("id")) for i in d.get("items", []) if i.get("category") == "lint" and i.get("status") == "FAIL"]


def job_sig(j):
    return f"{j['cat']}|{','.join(sorted(j['names']))}|{','.join(j['projects'])}|{j['workers']}"


class Phase:
    def __init__(self, name, label):
        self.name, self.label = name, label

    def __enter__(self):
        STATE["phase"] = self.name
        self.t = time.time()
        STATE["phase_t0"] = self.t
        status("running", self.label)
        return self

    def __exit__(self, *a):
        secs = int(time.time() - self.t)
        ent = {"name": self.name, "seconds": secs}
        b = (BUDGETS.get(self.name) or {}).get("budget_s")
        if b:
            ent["budget_s"] = b
            if secs > b and GB:
                if self.name in LATE_SEEN:   # already reported while running: replace that note with the final one
                    LATE[:] = [n for n in LATE if n["phase"] != self.name]
                LATE.append(GB.late_note(self.name, secs, b, RESOURCES.get("max_load1"), RESOURCES.get("min_mem_available_mb")))
                ent["late_s"] = LATE[-1]["late_s"]
                note_late()
        PHASES.append(ent)
        return False


def note_late():
    """Publish the lateness notes at once in gate_status.json (dashboard) - the summary line carries the newest."""
    STATE["late"] = [n["en"] for n in LATE][-5:]
    status("running", LATE[-1]["en"] if LATE else None)


def check_running_phase_late():
    """Heartbeat hook: the phase that is running right now is already past its budget -> report it once, without waiting for its end."""
    name, t0 = STATE.get("phase"), STATE.get("phase_t0")
    b = (BUDGETS.get(name) or {}).get("budget_s") if name else None
    if not (GB and b and t0) or name in LATE_SEEN:
        return
    secs = int(time.time() - t0)
    if secs > b:
        LATE_SEEN.add(name)
        LATE.append(GB.late_note(name, secs, b, RESOURCES.get("max_load1"), RESOURCES.get("min_mem_available_mb"), running=True))
        note_late()


# ---------------------------------------------------------------- known issues
KNOWN_MAX_DAYS = int(os.environ.get("GATE_KNOWN_MAX_DAYS", "7"))
KNOWN_REFUSED = []   # GATE-HARDEN-2520 (TR-06): entries of ~/known_issues.json the engine refused, [{id, why}] (report + summary)


def known_entry_problem(k, today=None, max_days=None):
    """Why a ~/known_issues.json entry may NOT explain a failure (None = it may). Owner rule (quarantine only with ticket + expiry, as
    gate2_quarantine.json): an entry needs a non-empty `ticket` and an `expires` date (YYYY-MM-DD) that is today or later and at most
    KNOWN_MAX_DAYS (7) days ahead. An entry without them used to hide a whole spec file for eight weeks (TR-06)."""
    import datetime as _dt
    today = today or _dt.date.today()
    max_days = KNOWN_MAX_DAYS if max_days is None else max_days
    if not isinstance(k, dict):
        return "not an object"
    if not str(k.get("ticket") or "").strip():
        return "no ticket"
    exp = str(k.get("expires") or "").strip()
    if not exp:
        return "no expiry"
    try:
        d = _dt.date.fromisoformat(exp[:10])
    except ValueError:
        return f"expiry {exp!r} is not a date (YYYY-MM-DD)"
    if d < today:
        return f"expired on {d.isoformat()}"
    if (d - today).days > max_days:
        return f"expiry {d.isoformat()} is more than {max_days} days ahead"
    return None


def load_known():
    try:
        raw = json.loads(KNOWN_FILE.read_text())
    except Exception:
        return []
    if not isinstance(raw, list):
        KNOWN_REFUSED.append({"id": str(KNOWN_FILE), "why": "the file is not a JSON list"})
        return []
    ok = []
    for k in raw:
        why = known_entry_problem(k)
        if why:
            KNOWN_REFUSED.append({"id": str((k.get("id") if isinstance(k, dict) else "") or k)[:120], "why": why})
        else:
            ok.append(k)
    return ok


KNOWN = load_known()


TIMEDEP = []   # known entries that applied only because of the time of day (shown as a warning in the verdict)


def when_applies(k):
    """An entry may carry "when_local": {"tz","from","to"} (e.g. the quiet-hours tests): it only applies inside that local window."""
    w = k.get("when_local")
    if not w:
        return True
    try:
        from zoneinfo import ZoneInfo
        import datetime as _dt
        t = _dt.datetime.now(ZoneInfo(w.get("tz", "Asia/Jerusalem"))).strftime("%H:%M")
        a, b = w.get("from", "00:00"), w.get("to", "00:00")
        return (a <= t or t < b) if a > b else (a <= t < b)
    except Exception:
        return True


def known_reason(kind, file=None, line=None, project=None, title="", nodeid=""):
    for k in KNOWN:
        if k.get("kind") != kind or not when_applies(k):
            continue
        if kind == "playwright":
            if k.get("file") and k["file"] != file:
                continue
            if k.get("line") and int(k["line"]) != int(line or -1):
                continue
            if k.get("project") not in (None, "*", project):
                continue
            if k.get("title_contains") and k["title_contains"] not in title:
                continue
        else:
            if not k.get("nodeid_contains") or k["nodeid_contains"] not in nodeid:
                continue
        if k.get("when_local"):
            TIMEDEP.append(nodeid or f"{file}:{line}")
        return k.get("reason") or k.get("id") or "known"
    return None


# ---------------------------------------------------------------- worktree
def setup_worktree():
    subprocess.run(["git", "fetch", "--all", "--prune", "-q"], cwd=BASE, timeout=180)
    rc = subprocess.run(["git", "rev-parse", "--verify", "-q", f"origin/{BR}^{{commit}}"], cwd=BASE, capture_output=True, text=True)
    if rc.returncode != 0:
        raise SystemExit(f"origin/{BR} not found (push the branch first)")
    wt = WORK / f"{'lane' if LANE else 'fxlane' if FIXTURE_LANE else 'gate'}-{TAG}"   # a lane never shares (or resets) a gate's worktree
    if not (wt / ".git").exists():
        subprocess.run(["git", "worktree", "prune"], cwd=BASE)
        subprocess.run(["git", "worktree", "add", "--detach", "-f", str(wt), f"origin/{BR}", "-q"], cwd=BASE, check=True)
    else:
        subprocess.run(["git", "-C", str(wt), "checkout", "-q", "-f", "--detach", f"origin/{BR}"], check=True)
        subprocess.run(["git", "-C", str(wt), "clean", "-fdq", "-e", "node_modules"], check=False)
    sha = subprocess.run(["git", "-C", str(wt), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    return wt, sha


def need_modules(wt, log):
    fe, bfe = wt / "frontend", BASE / "frontend"
    try:
        same = (fe / "package-lock.json").read_bytes() == (bfe / "package-lock.json").read_bytes()
    except OSError:
        same = False
    if same:
        if not (fe / "node_modules").exists():
            os.symlink(bfe / "node_modules", fe / "node_modules")
        return True
    if (fe / "node_modules").is_symlink():
        (fe / "node_modules").unlink()
    rc, _ = run(["npm", "ci"], fe, log, timeout=900)
    return rc == 0


# ---------------------------------------------------------------- GATE-OOM-2590: memory, OOM kills, killed shards, time reserve
# The 2.58.0 gate run 2 (08.12) lost 229 minutes: the runner (16 cores, 15 GB RAM, 4 GB swap) ran out of memory, the kernel's OOM killer
# took three backend pytest shards (rss 1.9-2.6 GB each, oom_score_adj 300 from the gate's systemd unit) while 8-10 Playwright worker
# slots ran next to them; the engine called each "no pytest summary" a FAIL and the lost tests also tripped the backend count-drop check.
#   1. a shard that dies before pytest's summary (no summary, or killed by a signal) is re-run ALONE after the pool and the other shards -
#      only the files its progress record (the gate_shard_progress plugin below) does not show finished - and only a re-run that dies
#      too is a FAIL; the finished files' results are kept, the re-run's are added, so the count-drop check sees the full count;
#   2. the kernel log (journalctl -k, else dmesg; no sudo) and the cgroup's memory.events name the OOM kill (item "environment": "oom");
#   3. memory-aware concurrency: the Playwright worker slots are capped by the memory left after the live shards' reservation (the cap
#      rises as shards end), the pool admits no job while the live shards' remaining growth would not fit, and the guard thread raises
#      every headless Chrome renderer's oom_score_adj to 1000, so the OOM killer takes a renderer (its test is retried alone) first;
#   4. a time reserve: the pool's Playwright processes end at the global deadline minus the retry-alone reserve and a killed shard's
#      re-run estimate, so "no time left to retry" stays rare.
# GATE_MEM_PER_SHARD_MB: the steady-state share of a long balanced shard. The 2.58 run-2 kills were at 1.9-2.6 GB (the high-water
# mark at the END of an hour-long shard), the six 2.57 shards held 9.8 GB together (1.6 GB each) when shard 5 was killed; reserving every
# shard's peak (2.8 GB) would leave a 4-shard full run 1-2 Playwright slots for three hours. The tail is covered by the renderer
# guard (a renderer dies first) and the shard re-run. Tune from the report's environment section (peak resident memory per shard).
#
# GATE-MEM-2630 (docs/changes/GATE-MEM-2630.md): those numbers were ~4 GB short. The 2.62 gates (3 shards, 6 slots, 10/11.12) planned
# "need 11,100 MB" and ran MemAvailable under 3 GB for an hour (min 102 / 79 MB, swap full, load1 128): measured balanced-shard peaks
# 2466 / 2859 / 3592 MB (the share of a 3-way split, growing over the shard's ~60-85 min), Playwright ~770 MB PSS per worker slot in
# the pool-only phase (node worker ~410, renderer ~200 on average and up to ~480 RSS each, browser/gpu/utility ~150) plus ~210 MB per
# job's runner. New model:
#   * a balanced shard reserves GATE_MEM_SHARD_BASE_MB (500) + its share of the whole backend's growth GATE_MEM_BACKEND_GROWTH_MB
#     (7500; share = its weight / the weight of ALL backend files, so 3 equal shards of a full run -> ~3000 MB each, 4 -> ~2375, 6 ->
#     ~1750 - the 2.57 / 2.58 / 2.62 measurements); a heavy one-file shard GATE_MEM_HEAVY_SHARD_MB (1200, measured 788-1197).
#     GATE_MEM_PER_SHARD_MB, when set, is the old flat reservation for every shard (the GATE-OOM-2590 model);
#   * a worker slot GATE_MEM_PER_PW_WORKER_MB (1000: the measured ~770 + the runner's share + renderer peaks);
#   * GATE_MEM_SHM_MB (400) for the shards' basetemp / TMPDIR on /dev/shm (shared memory, not in any RSS; 149 MB were left after the
#     2620r2 shards), and GATE_MEM_FLOOR_MB (2000): MemAvailable the plan and the live guard keep free at all times.
_FLAT_SHARD = (os.environ.get("GATE_MEM_PER_SHARD_MB") or "").strip()            # set: the GATE-OOM-2590 flat reservation per shard
MEM_SHARD_BASE_MB = int(os.environ.get("GATE_MEM_SHARD_BASE_MB") or "500")       # a fresh balanced shard (python + the app + pytest)
MEM_BACKEND_GROWTH_MB = int(os.environ.get("GATE_MEM_BACKEND_GROWTH_MB") or "7500")   # what the whole backend suite grows by, spread by share
MEM_HEAVY_SHARD_MB = int(os.environ.get("GATE_MEM_HEAVY_SHARD_MB") or "1200")     # a heavy one-file shard (GATE-ENGINE-2580), ~a minute
# MEM_PER_SHARD_MB: the flat value when set, else the 3-shard reference (3000) - the re-run parallelism and the texts use it
MEM_PER_SHARD_MB = int(_FLAT_SHARD) if _FLAT_SHARD else MEM_SHARD_BASE_MB + MEM_BACKEND_GROWTH_MB // 3
MEM_PER_PW_WORKER_MB = int(os.environ.get("GATE_MEM_PER_PW_WORKER_MB") or "1000")  # one Playwright worker: node worker + browser + renderers + runner share
MEM_RESERVE_MB = int(os.environ.get("GATE_MEM_RESERVE_MB") or "1200")            # vite servers, the engine, tsc / ESLint / the image build
MEM_SHM_MB = int(os.environ.get("GATE_MEM_SHM_MB") or "400")                     # GATE-MEM-2630: the shards' scratch on /dev/shm (shared memory)
MEM_FLOOR_MB = int(os.environ.get("GATE_MEM_FLOOR_MB") or "2000")                # GATE-MEM-2630: MemAvailable kept free (plan + live guard)
MEM_SHARD_MIN_GROWTH_MB = int(os.environ.get("GATE_MEM_SHARD_MIN_GROWTH_MB") or "300")   # a live shard past its reservation may still grow this much
MEM_EST_FACTOR = float(os.environ.get("GATE_MEM_EST_FACTOR") or "1.5")           # a job's memory window = its estimate x this (+ the ramp)
MEM_RAMP_SECS = float(os.environ.get("GATE_MEM_RAMP_SECS") or "90")              # a job started this recently is not yet in MemAvailable: count its need
MEM_EMPTY_WAIT_SECS = float(os.environ.get("GATE_MEM_EMPTY_WAIT_SECS") or "1800")  # an empty pool held this long by the guard starts its job anyway
MEM_SERIES_SECS = float(os.environ.get("GATE_MEM_SERIES_SECS") or "60")
POOL_RECHECK_SECS = 10.0   # a waiting pool re-checks memory / the cap this often (and whenever a job ends); the self-tests shorten it
MEM_EARLY_LIVE = (os.environ.get("GATE_MEM_EARLY_LIVE") or "1").strip() != "0"   # 1 = the early layout stage runs on the live guard, not the cap          # the shards' resident memory is sampled this often for the report
SHARD_MB = {}        # GATE-MEM-2630: backend shard k -> its reservation (MB) in this run
SHARD_WALL = {}      # GATE-MEM-2630: backend shard k -> its expected seconds (its weight), for the growth rate
MEM_GUARD = {"holds": 0, "held_s": 0.0, "min_free_mb": None, "events": [], "wide_waits": 0}   # the live guard's record (the report)
_SERIES_LAST = {"t": None}   # when the guard thread last sampled the shards' resident memory
BACKEND_FULL_WEIGHT = [0.0]  # GATE-MEM-2630: the weight of ALL backend test files of the tree (a shard's memory share is of the whole suite)
PW_MIN_SLOTS = max(1, int(os.environ.get("GATE_PW_MIN_SLOTS") or "2"))           # the cap never goes below this (a pool must move)
MEM_SIZING = (os.environ.get("GATE_MEM_SIZING") or "1").strip() != "0"           # 0 = the slot count as requested (the old behaviour)
SHARD_RERUN = (os.environ.get("GATE_SHARD_RERUN") or "1").strip() != "0"         # 0 = a killed shard is a FAIL at once (the old behaviour)
RENDERER_OOM_ADJ = (os.environ.get("GATE_RENDERER_OOM_SCORE_ADJ") or "1000").strip()   # "off" = the guard leaves the renderers alone
GUARD_SECS = float(os.environ.get("GATE_OOM_GUARD_SECS") or "5")
SHARD_RERUN_MIN_SECS = 120      # less time than this for a re-run: the killed shard is a FAIL ("no time left")
RETRY_AFTER_RERUN_SECS = 150    # kept after a shard re-run for the alone-retry of the failures (backend_finish needs 120)
PROGRESS_MODULE = "gate_shard_progress"
PROGRESS_OUTCOMES = {"passed", "failed", "error", "skipped", "xfailed", "xpassed"}
RERUN_EST = {}       # shard k -> seconds its re-run is expected to take (0 = ended normally); the guard thread sets it when the shard ends
MEM_PLAN = {}        # mem_plan() of this run; the pool's slot cap follows it
# GATE-MEM-RECAL (docs/changes/GATE-BACKEND-RECYCLE.md): the GATE-MEM-2630 model (a balanced shard = 500 MB + its share of 7500 MB) was
# cut from the 2.62 gates. The 2.67-2.73 gates measured their 3-shard full-run shards at 2.6-5.5 GB against the 2983 MB it reserved
# (2.70 r2: the shards held 13.6 GB together against 8.9 GB planned, MemAvailable fell to 393 MB), and the small shards of targeted runs
# at 1.0-2.1 GB against 1.0 GB. The estimate of a backend pytest process is now CALIBRATED FROM THE RECORDED RUNS: the newest
# GATE_MEM_CAL_REPORTS (12) reports of the results directories, at most GATE_MEM_CAL_DAYS (30) old, give one record per process -
# (weight = its expected seconds, peak = its measured resident memory): an unrecycled shard, each segment of a recycled shard
# (GATE-BACKEND-RECYCLE; its own wait4 peak), a heavy one-file shard by its file name. A process of weight w reserves the least
# non-decreasing concave envelope over those records and (0, GATE_MEM_SHARD_BASE_MB), x GATE_MEM_CAL_MARGIN (1.0): no recorded process
# exceeds its estimate, and nothing smaller guarantees that; beyond the heaviest record it grows in proportion. No report with a record
# (a fresh machine, the PC): MEM_SEED, the 13 recorded 2.67-2.73 runs. GATE_MEM_CAL=0: the GATE-MEM-2630 model; GATE_MEM_PER_SHARD_MB:
# the flat GATE-OOM-2590 one. The memory plan line and the report name the source.
MEM_CAL_ON = (os.environ.get("GATE_MEM_CAL") or "1").strip() != "0"
MEM_CAL_REPORTS = max(1, int(os.environ.get("GATE_MEM_CAL_REPORTS") or "12"))
MEM_CAL_DAYS = float(os.environ.get("GATE_MEM_CAL_DAYS") or "30")
MEM_CAL_MARGIN = float(os.environ.get("GATE_MEM_CAL_MARGIN") or "1.0")
# (weight, peak MB) of every balanced shard of the 2.67-2.73 release gates (environment.guard.shard_rss_max_mb x backend_shards, read
# on the runner on 20.12; 935d17395 6ceda1edb da23ffb1e bc0652bb2 f48200ca2 6e65fd33c 219f0d797 583dfd457 f9160b3de 2fb02bfd9 399bc5b1c
# c1785102f 3d0a9a454), the heavy one-file shards' highest peak by file, and the newest full run's balanced weight / files (2.73 r2)
MEM_SEED = {
    "source": "seed: 13 recorded 2.67-2.73 release gates", "reports": 13,
    "chunks": [(3587.4, 3300), (3587.4, 2811), (3587.4, 3245), (3389.8, 2948), (3389.8, 3150), (3389.8, 3168), (747.2, 1029),
               (747.2, 1190), (747.2, 1588), (3107.5, 2573), (3107.5, 3895), (3107.5, 2804), (1822.4, 2148), (1822.4, 2362),
               (1822.4, 2002), (2970.3, 3764), (2970.3, 3243), (2970.3, 2654), (3105.3, 4441), (3105.3, 4753), (3105.3, 4452),
               (3142.6, 5454), (3142.6, 3466), (3142.6, 4129), (724.0, 1558), (724.0, 1504), (723.9, 1484), (628.9, 1303),
               (628.9, 1304), (628.9, 1991), (3188.4, 4260), (3188.4, 4344), (3188.4, 4229), (1375.0, 2532), (1375.0, 2747),
               (1375.0, 2767), (1375.0, 2040), (1375.0, 2110), (1375.0, 2372), (528.2, 1182), (528.2, 1273), (528.2, 2107)],
    "heavy": {"test_doorwin2_calendar.py": 805, "test_error_contract_inventory_2490.py": 1182, "test_request_strict_f123_2520.py": 1337},
    "full_weight": 10836.4, "full_files": 1393,   # 3 x 3587.4 + the heavy 27.5 + 17.6 + 29.1; 463 + 463 + 464 + 3
}
_MEMCAL = [None]     # GATE-MEM-RECAL: mem_calibration() of this process (computed once)
# GATE-SHORTER-2780 (docs/changes/GATE-SHORTER-2780.md): the slot cap reserved the SUM of the shards' separate peaks, but recycled shards
# (each a chain of short processes) are not at their peaks together: the four recorded full runs reserved 6.6-10.0 GB and held 4.3-6.2 GB
# at their highest moment. The cap now keeps the highest sum any recorded run of this size held at one moment, per number of live
# shards, x GATE_MEM_JOINT_MARGIN (1.25). Limits: never more than the old sum; never so little that with every shard at its own peak at
# once and every slot full less than GATE_MEM_JOINT_HARD_MB (500) is left; only with GATE_MEM_JOINT_MIN_RUNS (3) recorded runs of at
# least 0.9 of this run's backend files; back to the old sum for the rest of the run when the shards hold more together than any
# record. ONLY the cap (and the plan of it) uses this number: the live guard (shard_growth_mb) still counts every shard at its own
# peak, and the shard count (shards_fit) too. GATE_MEM_JOINT=0: the old sum everywhere.
MEM_JOINT_ON = (os.environ.get("GATE_MEM_JOINT") or "1").strip() != "0"
MEM_JOINT_MARGIN = max(1.0, float(os.environ.get("GATE_MEM_JOINT_MARGIN") or "1.25"))
MEM_JOINT_HARD_MB = int(os.environ.get("GATE_MEM_JOINT_HARD_MB") or "500")
MEM_JOINT_MIN_RUNS = max(1, int(os.environ.get("GATE_MEM_JOINT_MIN_RUNS") or "3"))
MEM_JOINT_SAME_SIZE = 0.9
SHARD_JOINT = {}     # joint_of() of this run: {"flags": {shard k: recycled}, "table": {live shards: MB}}
_JOINT = [None]      # joint_records() of this process (read once)

PROGRESS_PLUGIN = r'''"""GATE-OOM-2590: written by release_gate.py into <logs>/_gate_plugins and loaded into every backend shard with
`-p gate_shard_progress`. It appends to $GATE_SHARD_PROGRESS (line-buffered, tab-separated):
  C <file> <n>                    per collected test file, its number of tests (after the -m deselection)
  D <total>                       the collection is complete
  S <nodeid> <reason>             a collector skipped itself (pytest.importorskip at module level)
  T <nodeid> <outcome> <message>  per finished test: passed | failed | error | skipped | xfailed | xpassed
so a shard the OOM killer took tells the engine which files it finished. It never raises: a hook error would break the shard."""
import os

_F = [None]
_OUT = {}
_MSG = {}


def _w(*parts):
    try:
        if _F[0] is None:
            p = os.environ.get("GATE_SHARD_PROGRESS")
            if not p:
                return
            _F[0] = open(p, "a", encoding="utf-8", buffering=1)
        _F[0].write("\t".join(str(x).replace("\t", " ").replace("\r", " ").replace("\n", " ") for x in parts) + "\n")
    except Exception:
        pass


def _text(report):
    try:
        lr = report.longrepr
        if isinstance(lr, tuple) and len(lr) == 3:
            return str(lr[2])
        lines = [ln for ln in (getattr(report, "longreprtext", "") or "").splitlines() if ln.strip()]
        err = [ln[1:].strip() for ln in lines if ln.startswith("E ")]   # pytest's "E   AssertionError: ..." lines
        return (err[0] if err else lines[-1].strip()) if lines else ""
    except Exception:
        return ""


def pytest_collection_finish(session):
    try:
        per = {}
        for it in session.items:
            f = it.nodeid.split("::", 1)[0]
            per[f] = per.get(f, 0) + 1
        for f, n in per.items():
            _w("C", f, n)
        _w("D", len(session.items))
    except Exception:
        pass


def pytest_collectreport(report):
    try:
        if report.skipped:
            _w("S", report.nodeid, _text(report)[:300])
    except Exception:
        pass


def pytest_runtest_logreport(report):
    try:
        nid, xf = report.nodeid, hasattr(report, "wasxfail")
        if report.when == "setup":
            if report.failed:
                _OUT[nid], _MSG[nid] = "error", _text(report)
            elif report.skipped:
                _OUT[nid], _MSG[nid] = ("xfailed" if xf else "skipped"), _text(report)
        elif report.when == "call":
            if report.passed:
                _OUT[nid] = "xpassed" if xf else "passed"
            elif report.failed:
                _OUT[nid], _MSG[nid] = "failed", _text(report)
            else:
                _OUT[nid], _MSG[nid] = ("xfailed" if xf else "skipped"), _text(report)
        elif report.when == "teardown":
            out, msg = _OUT.pop(nid, "error"), _MSG.pop(nid, "")
            if report.failed and out not in ("failed", "error"):
                out, msg = "error", _text(report)
            _w("T", nid, out, msg[:300])
    except Exception:
        pass
'''


def progress_args(logd, label):
    """(pytest arguments, environment) that make a pytest process keep its progress record <logd>/backend_<label>.progress. The
    plugin file is written next to the logs (nothing is installed). It cannot be written: ([], {}) - the shard runs as before and,
    killed, is re-run whole."""
    try:
        d = Path(logd) / "_gate_plugins"
        d.mkdir(exist_ok=True)
        src = d / f"{PROGRESS_MODULE}.py"
        if not src.exists() or src.read_text(encoding="utf-8") != PROGRESS_PLUGIN:
            src.write_text(PROGRESS_PLUGIN, encoding="utf-8")
    except OSError:
        return [], {}
    pf = Path(logd) / f"backend_{label}.progress"
    with contextlib.suppress(OSError):
        pf.unlink()
    pp = os.environ.get("PYTHONPATH", "")
    return ["-p", PROGRESS_MODULE], {"GATE_SHARD_PROGRESS": str(pf), "PYTHONPATH": str(d) + (os.pathsep + pp if pp else "")}


def read_progress(path):
    """The record progress_args() asked for: {"collected": {file: n}, "tests": {nodeid: (outcome, message)}, "skips": [(nodeid,
    reason)], "scope": None | {file}} (file = the basename). None when there is no record or the collection never completed (the
    shard is re-run whole). GATE-BACKEND-RECYCLE: a recycled shard's driver writes "B <segment> <file>..." before each segment's
    pytest process; "scope" is then the files of the segments whose collection completed (their D line) - the files of a segment
    that never started or died while collecting are NOT finished, though no C line names them (no B line: scope None, as before)."""
    try:
        text = Path(path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None
    rec, done = {"collected": {}, "tests": {}, "skips": [], "scope": None}, False
    cur, scope, segmented = None, set(), False
    for ln in text.splitlines():
        parts = ln.split("\t")
        try:
            if parts[0] == "B" and len(parts) >= 2:
                segmented, cur = True, {os.path.basename(x) for x in parts[2:] if x}
            elif parts[0] == "C" and len(parts) >= 3:
                rec["collected"][os.path.basename(parts[1])] = int(parts[2])
            elif parts[0] == "D":
                done = True
                if cur is not None:
                    scope |= cur
                    cur = None
            elif parts[0] == "S" and len(parts) >= 2:
                rec["skips"].append((parts[1], parts[2] if len(parts) > 2 else ""))
            elif parts[0] == "T" and len(parts) >= 3 and parts[2] in PROGRESS_OUTCOMES:   # a line cut by the kill is not an outcome
                rec["tests"][parts[1]] = (parts[2], parts[3] if len(parts) > 3 else "")
        except ValueError:
            continue
    if segmented:
        rec["scope"] = scope
    return rec if done else None


def _skip_line(nodeid, reason):
    """A pytest `-rs` line for requirement_skips() (FIX-GATE-2570, SA2-05 a) from a progress record's skip."""
    reason = reason[len("Skipped: "):] if reason.startswith("Skipped: ") else reason
    return f"SKIPPED [1] {nodeid.split('::', 1)[0]}:1: {reason}"


def split_progress(rec, files):
    """A killed shard's (finished files, unfinished files, credit {"passed", "skipped"}, failures [(nodeid, why)], `-rs` lines of the
    finished files). A file is finished when every one of its collected tests reported an outcome; a file the collection gave no test
    (all deselected, skipped at import) is finished too. No record: every file is unfinished (the whole shard is re-run).
    GATE-BACKEND-RECYCLE: a recycled shard's file outside the record's scope (its segment never collected) is unfinished."""
    files = [os.path.basename(str(f)) for f in files]
    if rec is None:
        return [], list(files), {"passed": 0, "skipped": 0}, [], []
    per = {}
    for nid, (out, msg) in rec["tests"].items():
        per.setdefault(os.path.basename(nid.split("::", 1)[0]), []).append((nid, out, msg))
    scope = rec.get("scope")
    fin = [f for f in files if (scope is None or f in scope) and len(per.get(f, [])) >= rec["collected"].get(f, 0)]
    unfin = [f for f in files if f not in fin]
    credit, fails, skips = {"passed": 0, "skipped": 0}, [], []
    for f in fin:
        for nid, out, msg in sorted(per.get(f, [])):
            if out == "passed":
                credit["passed"] += 1
            elif out == "skipped":
                credit["skipped"] += 1
                skips.append(_skip_line(nid, msg))
            elif out in ("failed", "error"):
                fails.append((nid, f"{out} in the shard run before the shard was killed" + (f": {msg[:150]}" if msg else "")))
    fset = set(fin)
    skips += [_skip_line(nid, why) for nid, why in rec["skips"] if os.path.basename(nid.split("::", 1)[0]) in fset]
    return fin, unfin, credit, fails, skips


def shard_died(c, rc):
    """A shard process that ended before pytest finished: no summary line, or killed by a signal (rc < 0; 137 / 143 via a shell).
    rc None = still running (the timeout path) - not "died"."""
    return rc is not None and (not c or rc < 0 or rc in (137, 143))


def rerun_possible(k, p):
    """Only a shard this engine started (its files known) is re-run; GATE_SHARD_RERUN=0 turns the re-run off."""
    return SHARD_RERUN and bool(SHARD_FILES.get(k)) and (SHARD_PROCS.get(k) or (None,))[0] is p


def _cmd_out(cmd, timeout=30):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return r.returncode, (r.stdout or "") + (r.stderr or "")
    except (OSError, subprocess.SubprocessError) as e:
        return 127, f"{type(e).__name__}: {e}"


KILLED_RE = re.compile(r"Killed process (\d+) \(([^)]*)\)(.*)")


def parse_oom_lines(text):
    """OOM kills in kernel log text (journalctl -k -o short-iso / dmesg --time-format iso): [{pid, name, kind (global | cgroup),
    anon_rss_mb, oom_score_adj, time}], one per pid (the first line wins)."""
    out, seen = [], set()
    for ln in (text or "").splitlines():
        m = KILLED_RE.search(ln)
        if not m or int(m.group(1)) in seen:
            continue
        seen.add(int(m.group(1)))
        rss = re.search(r"anon-rss:(\d+)kB", m.group(3))
        adj = re.search(r"oom_score_adj:(-?\d+)", m.group(3))
        first = ln.split()[0] if ln.split() else ""
        out.append({"pid": int(m.group(1)), "name": m.group(2), "kind": "cgroup" if "Memory cgroup" in ln else "global",
                    "anon_rss_mb": int(rss.group(1)) // 1024 if rss else None, "oom_score_adj": int(adj.group(1)) if adj else None,
                    "time": first if re.match(r"\d{4}-\d\d-\d\dT\d\d:\d\d", first) else ""})
    return out


def _iso_epoch(s):
    try:
        import datetime as _dt
        return _dt.datetime.fromisoformat(s.replace(",", ".")).timestamp()
    except (ValueError, TypeError):
        return None


def kernel_oom_events(since_epoch, runner=None):
    """([OOM event], source) since since_epoch: `journalctl -k` first, then `dmesg` (no sudo is ever asked). source is the command
    that was read, or "unreadable: ..." (the cause then falls back to the cgroup counter and the signal)."""
    runner = runner or _cmd_out
    why = []
    rc, out = runner(["journalctl", "-k", "--no-pager", "-o", "short-iso", "--since", "@" + str(int(since_epoch))])
    if rc == 0 and not re.search(r"not seeing messages|insufficient permissions|No journal files", out):
        return parse_oom_lines(out), "journalctl -k"
    why.append(f"journalctl rc={rc}" + (" (no access to the kernel messages)" if rc == 0 else ""))
    rc, out = runner(["dmesg", "--time-format", "iso"])
    if rc == 0:
        ev = [e for e in parse_oom_lines(out) if not e["time"] or (_iso_epoch(e["time"]) or since_epoch) >= since_epoch]
        return ev, "dmesg"
    why.append(f"dmesg rc={rc}: {out.strip()[:80]}")
    return [], "unreadable: " + "; ".join(why)


def cgroup_path(text):
    """The cgroup v2 path in /proc/self/cgroup text ("0::/system.slice/gate2590-run1.service"); None for cgroup v1 / nothing."""
    for ln in (text or "").splitlines():
        if ln.startswith("0::"):
            return ln[3:].strip() or "/"
    return None


def _own_cgroup(path):
    if path is not None:
        return path
    try:
        return cgroup_path(Path("/proc/self/cgroup").read_text())
    except OSError:
        return None


def cgroup_headroom_mb(root="/sys/fs/cgroup", path=None):
    """MB the gate's cgroup can still take before a memory.max (its own or an ancestor's, the tightest): max - (current -
    inactive_file). None: no limit anywhere, or no cgroup v2 (MemAvailable alone then decides). The gate's systemd unit runs with
    MemoryMax (13-14.5 GB in 2.58): MemAvailable of the machine can be high while the unit is at its limit."""
    path = _own_cgroup(path)
    if path is None:
        return None
    parts = [p for p in path.strip("/").split("/") if p]
    best = None
    for i in range(len(parts), 0, -1):
        d = Path(root, *parts[:i])
        try:
            mx = (d / "memory.max").read_text().strip()
            if mx == "max":
                continue
            cur = int((d / "memory.current").read_text().strip())
        except (OSError, ValueError):
            continue
        inactive = 0
        with contextlib.suppress(OSError, ValueError, IndexError):
            for ln in (d / "memory.stat").read_text().splitlines():
                if ln.startswith("inactive_file "):
                    inactive = int(ln.split()[1])
                    break
        try:
            room = (int(mx) - max(0, cur - inactive)) // (1024 * 1024)
        except ValueError:
            continue
        best = room if best is None else min(best, room)
    return best


def cgroup_oom_kills(root="/sys/fs/cgroup", path=None):
    """The oom_kill counter of the gate's cgroup memory.events (every OOM kill of a process in it, global or by the cgroup limit);
    None when unreadable."""
    path = _own_cgroup(path)
    if path is None:
        return None
    try:
        for ln in Path(root, *[p for p in path.strip("/").split("/") if p], "memory.events").read_text().splitlines():
            if ln.startswith("oom_kill "):
                return int(ln.split()[1])
    except (OSError, ValueError, IndexError):
        pass
    return None


def mem_budget_mb():
    """The memory the gate may still use now: the smaller of MemAvailable and the cgroup's headroom; None without /proc."""
    vals = [v for v in (mem_available_mb(), cgroup_headroom_mb()) if v is not None]
    return min(vals) if vals else None


_PAGE = 4096
with contextlib.suppress(Exception):
    _PAGE = os.sysconf("SC_PAGE_SIZE")


def proc_table(proc_root="/proc"):
    """{pid: (ppid, cmdline, rss_mb)} of every readable process (empty without /proc)."""
    out = {}
    try:
        names = os.listdir(proc_root)
    except OSError:
        return out
    for n in names:
        if not n.isdigit():
            continue
        try:
            st = Path(proc_root, n, "stat").read_text()
            ppid = int(st[st.rindex(")") + 2:].split()[1])
            cmd = Path(proc_root, n, "cmdline").read_bytes().replace(b"\0", b" ").decode("utf-8", "replace")
        except (OSError, ValueError, IndexError):
            continue
        rss = 0
        with contextlib.suppress(OSError, ValueError, IndexError):
            rss = int(Path(proc_root, n, "statm").read_text().split()[1]) * _PAGE // (1024 * 1024)
        out[int(n)] = (ppid, cmd, rss)
    return out


def descendants(table, root):
    """Every pid below `root` in the ppid tree of proc_table()."""
    kids = {}
    for pid, row in table.items():
        kids.setdefault(row[0], []).append(pid)
    out, stack = set(), [root]
    while stack:
        for c in kids.get(stack.pop(), []):
            if c not in out:
                out.add(c)
                stack.append(c)
    return out


def proc_kind(cmd):
    """GATE-MEM-2630: the kind of a process below the engine, for the report's memory breakdown."""
    c = cmd or ""
    if "workerProcessEntry" in c:
        return "pw_worker"
    if "--type=renderer" in c:
        return "chrome_renderer"
    if "chrome" in c or "chromium" in c:
        return "chrome_other"
    if "playwright" in c:
        return "pw_runner"
    if "vite" in c or "esbuild" in c:
        return "vite"
    if "eslint" in c or "tsc" in c:
        return "lint_tsc"
    if "pytest" in c:
        return "pytest_other"
    return "other"


def meminfo_mb(key, proc_root="/proc"):
    """GATE-MEM-2630: one /proc/meminfo value in MB (MemAvailable, Shmem, ...); None without it."""
    try:
        for line in Path(proc_root, "meminfo").read_text().splitlines():
            if line.startswith(key + ":"):
                return int(line.split()[1]) // 1024
    except (OSError, ValueError, IndexError):
        pass
    return None


def renderer_target():
    v = RENDERER_OOM_ADJ.lower()
    if v in ("", "off", "none", "0"):
        return None
    try:
        return max(-1000, min(1000, int(v)))
    except ValueError:
        return 1000


def raise_renderer_oom(table, mine, proc_root="/proc", target=None):
    """Raise oom_score_adj of every headless Chrome renderer (--type=renderer) among `mine` (this engine's descendants) to target
    (1000: the OOM killer's first choice). Raising needs no privilege (lowering would: the shards keep the unit's 300). A killed
    renderer crashes one page - its test fails and is retried alone - instead of a shard's hour. Returns the pids raised now."""
    target = renderer_target() if target is None else target
    if target is None:
        return []
    raised = []
    for pid in sorted(mine):
        row = table.get(pid)
        if not row or "--type=renderer" not in row[1]:
            continue
        f = Path(proc_root, str(pid), "oom_score_adj")
        try:
            if int(f.read_text().strip()) >= target:
                continue
            f.write_text(str(target))
            raised.append(pid)
        except (OSError, ValueError):
            continue
    return raised


def live_shards():
    """The backend shard processes of this run that are still running."""
    return len(live_shard_keys())


def live_shard_keys():
    """GATE-MEM-2630: the keys k of the backend shards of this run that are still running."""
    out = []
    for k, (p, _) in list(SHARD_PROCS.items()):
        poll = getattr(p, "poll", None)
        with contextlib.suppress(Exception):
            if poll is not None and poll() is None:
                out.append(k)
    return out


def shard_rss_mb(table=None):
    """{k: resident MB of shard k and its children} of the live shards (empty without /proc)."""
    table = proc_table() if table is None else table
    out = {}
    for k, (p, _) in list(SHARD_PROCS.items()):
        pid = getattr(p, "pid", None)
        if pid in table:
            out[k] = table[pid][2] + sum(table[c][2] for c in descendants(table, pid))
    return out


def mem_records(roots=None, limit=None, days=None, now=None):
    """GATE-MEM-RECAL: the measured backend processes of the recorded gate reports - the newest `limit` (GATE_MEM_CAL_REPORTS) reports
    with a record, at most `days` (GATE_MEM_CAL_DAYS) old, of `roots` (default: the results directory + GATE_COSTS_DIR; the selection,
    engine, anchor, ... JSONs are not reports). Returns {"chunks": [(weight, peak MB, report)], "heavy": {file: peak MB}, "reports":
    [names], "full": (weight, files) of the largest backend among them (all its shards, the heavy ones too) or None}. Per balanced shard: one record of its weight
    and its peak (environment.guard.shard_rss_max_mb); a recycled shard (backend_shards[i].segments) one record PER SEGMENT that ran -
    its own peak (wait4), else the shard's (an upper bound). A heavy one-file shard: its file's record."""
    limit = MEM_CAL_REPORTS if limit is None else max(1, int(limit))
    out = {"chunks": [], "heavy": {}, "reports": [], "full": None}
    for p in report_paths(roots, days, now):
        if len(out["reports"]) >= limit:
            break
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        shards = doc.get("backend_shards") if isinstance(doc, dict) else None
        peaks = ((doc.get("environment") or {}).get("guard") or {}).get("shard_rss_max_mb") if isinstance(doc, dict) else None
        if not shards or not isinstance(peaks, dict):
            continue
        got, bw, bf = 0, 0.0, 0
        for x in shards:
            try:
                pk, w = float(peaks.get(str(x.get("shard"))) or 0.0), float(x.get("weight") or 0.0)
            except (TypeError, ValueError, AttributeError):
                continue
            bw, bf = bw + w, bf + int(x.get("files") or 0)   # the run's whole backend, the heavy one-file shards included
            if x.get("alone"):
                if pk > 0:
                    f = os.path.basename(str(x["alone"]))
                    out["heavy"][f] = max(out["heavy"].get(f, 0), int(pk))
                    got += 1
                continue
            segs = x.get("segments") or []
            if segs:
                for s in segs:
                    if not isinstance(s, dict) or s.get("ran") is False:
                        continue
                    try:
                        sw, sp = float(s.get("weight") or 0.0), float(s.get("peak_mb") or s.get("maxrss_mb") or pk or 0.0)
                    except (TypeError, ValueError):
                        continue
                    if sw > 0 and sp > 0:
                        out["chunks"].append((sw, sp, p.name))
                        got += 1
            elif w > 0 and pk > 0:
                out["chunks"].append((w, pk, p.name))
                got += 1
        if got:
            out["reports"].append(p.name)
            if bw > 0 and (out["full"] is None or bf > out["full"][1]):
                out["full"] = (bw, bf)
    return out


def report_paths(roots=None, days=None, now=None):
    """GATE-MEM-RECAL: the recorded gate reports, the newest first - at most `days` (GATE_MEM_CAL_DAYS) old, of `roots` (default: the
    results directory + GATE_COSTS_DIR), each file once."""
    days = MEM_CAL_DAYS if days is None else float(days)
    now = time.time() if now is None else now
    if roots is None:
        roots = [RES] + ([Path(COSTS_DIR)] if COSTS_DIR else [])
    seen, cands = set(), []
    for r in roots:
        r = Path(r)
        if not r.is_dir():
            continue
        for p in r.glob("gate_*.json"):
            if any(x in p.name for x in BASELINE_REF_SKIP):
                continue
            try:
                key, mt = p.resolve(), p.stat().st_mtime
            except OSError:
                continue
            if key in seen or (days and now - mt > days * 86400):
                continue
            seen.add(key)
            cands.append((mt, p))
    return [p for _, p in sorted(cands, key=lambda x: -x[0])]


def mem_envelope(points, base=None):
    """GATE-MEM-RECAL: the least non-decreasing concave function over the records [(weight, peak)] and (0, base) - its corners
    [(weight, MB)], from (0, base) to the record with the highest peak (it is flat after that corner). Every record lies on or under it."""
    base = float(MEM_SHARD_BASE_MB if base is None else base)
    best = {}
    for w, pk in points:
        try:
            w, pk = float(w), float(pk)
        except (TypeError, ValueError):
            continue
        if w > 0 and pk > 0:
            best[w] = max(pk, best.get(w, 0.0))
    hull = [(0.0, base)]
    top = max(best.values(), default=0.0)
    if top <= base:
        return hull
    wtop = min(w for w, pk in best.items() if pk == top)
    for q in sorted((w, pk) for w, pk in best.items() if w <= wtop):   # the upper hull, left to right (monotone chain)
        while len(hull) >= 2 and ((hull[-1][0] - hull[-2][0]) * (q[1] - hull[-2][1]) - (hull[-1][1] - hull[-2][1]) * (q[0] - hull[-2][0])) >= 0:
            hull.pop()
        hull.append(q)
    return hull


def envelope_at(hull, w, wmax=None):
    """The envelope's MB at weight w (linear between corners, flat after the last one up to `wmax` - the heaviest record - and in
    proportion beyond it: a process heavier than anything recorded is never assumed free)."""
    w = max(0.0, float(w or 0.0))
    if not hull:
        return float(MEM_SHARD_BASE_MB)
    for (x0, y0), (x1, y1) in zip(hull, hull[1:]):
        if w <= x1:
            return y0 + (y1 - y0) * (w - x0) / (x1 - x0) if x1 > x0 else y1
    top = hull[-1][1]
    return top * w / wmax if (wmax and w > wmax) else top


def mem_calibration():
    """GATE-MEM-RECAL: the calibration this process uses (computed once): {source, reports, chunks, hull, wmax, heavy, full_weight,
    full_files} - from the recorded reports (mem_records) when any has a record, else from MEM_SEED."""
    if _MEMCAL[0] is not None:
        return _MEMCAL[0]
    try:
        rec = mem_records()
    except Exception:   # noqa: BLE001 - a broken report never stops a gate; the seed stands in
        rec = {"chunks": [], "heavy": {}, "reports": [], "full": None}
    if rec["chunks"]:
        pts, src, nrep = [(w, pk) for w, pk, _ in rec["chunks"]], "recorded runs", len(rec["reports"])
    else:
        pts, src, nrep = list(MEM_SEED["chunks"]), "seed", MEM_SEED["reports"]
    full = rec.get("full") or (MEM_SEED["full_weight"], MEM_SEED["full_files"])
    _MEMCAL[0] = {"source": src, "reports": nrep, "report_names": rec["reports"][:MEM_CAL_REPORTS], "chunks": len(pts),
                  "hull": mem_envelope(pts), "wmax": max((float(w) for w, _ in pts), default=0.0), "margin": MEM_CAL_MARGIN,
                  "heavy": dict(rec["heavy"] or MEM_SEED["heavy"]), "full_weight": float(full[0]), "full_files": int(full[1])}
    return _MEMCAL[0]


def chunk_mb(w):
    """GATE-MEM-RECAL: the MB a backend pytest process of weight w (its expected seconds) reserves: the calibrated envelope x
    GATE_MEM_CAL_MARGIN, at least GATE_MEM_SHARD_BASE_MB (rounded up: never below a record)."""
    cal = mem_calibration()
    v = envelope_at(cal["hull"], w, cal["wmax"]) * MEM_CAL_MARGIN
    return int(max(MEM_SHARD_BASE_MB, math.ceil(v - 1e-6)))


def heavy_mb(name=None):
    """GATE-MEM-RECAL: the MB a heavy one-file shard reserves: its file's highest recorded peak (x the margin), an unknown file the
    highest of all heavy records and at least GATE_MEM_HEAVY_SHARD_MB. GATE_MEM_CAL=0: GATE_MEM_HEAVY_SHARD_MB."""
    if not MEM_CAL_ON:
        return MEM_HEAVY_SHARD_MB
    hv = mem_calibration()["heavy"]
    v = hv.get(os.path.basename(name)) if isinstance(name, str) else None
    if v is None:
        v = max([MEM_HEAVY_SHARD_MB] + list(hv.values()))
    return int(math.ceil(float(v) * MEM_CAL_MARGIN - 1e-6))


def cost_scale(total):
    """GATE-MEM-RECAL: the factor from a caller's backend seconds to the engine's (the calibration's full-suite weight / `total`, the
    caller's weight of the same whole suite). The planner (gate2_select.estimate) weighs the files by the cost seed (gate2_costs.json:
    18,297 s for the backend), the engine and its records by the runner's junit (~10.8k s); the envelope is in the engine's seconds.
    None: no total, the GATE-MEM-2630 model (its share is scale-free) or the flat one."""
    if not MEM_CAL_ON or _FLAT_SHARD or not total or float(total) <= 0:
        return None
    return mem_calibration()["full_weight"] / float(total)


def shard_reservations(walls, alone=None, total=None, chunks=None, scale=None):
    """GATE-MEM-2630: the memory (MB) each backend shard reserves, in the order of `walls` (its weight / expected seconds).
    GATE-MEM-RECAL (the default): a balanced shard reserves chunk_mb() of its weight - of its LARGEST SEGMENT's weight when it is
    recycled (GATE-BACKEND-RECYCLE: `chunks[i]`, each segment is a fresh process); a heavy one-file shard (alone[i]: True or its file
    name) heavy_mb() of its file. GATE_MEM_CAL=0 (the GATE-MEM-2630 model): a heavy one GATE_MEM_HEAVY_SHARD_MB, a balanced one
    GATE_MEM_SHARD_BASE_MB + its share of the whole backend's growth (GATE_MEM_BACKEND_GROWTH_MB x weight (its segment's when
    recycled) / total; total = the weight of ALL backend files of the tree, so a selection's small shards reserve little; default: the
    sum of the balanced weights given). GATE_MEM_PER_SHARD_MB set: that flat value each. `scale` (cost_scale()): the weights are in
    another unit than the calibration's (the planner's seed seconds) - the calibrated estimate converts them first."""
    walls = [max(0.0, float(w or 0.0)) for w in walls]
    alone = list(alone) if alone is not None else [False] * len(walls)
    chunks = list(chunks) if chunks is not None and len(chunks) == len(walls) else [None] * len(walls)
    if _FLAT_SHARD:
        return [MEM_PER_SHARD_MB] * len(walls)
    if MEM_CAL_ON:
        f = float(scale) if scale else 1.0
        return [heavy_mb(a) if a else chunk_mb((c if c else w) * f) for w, a, c in zip(walls, alone, chunks)]
    bal = [w for w, a in zip(walls, alone) if not a]
    tot = float(total) if total else sum(bal)
    out = []
    for w, a, c in zip(walls, alone, chunks):
        if a:
            out.append(MEM_HEAVY_SHARD_MB)
            continue
        w = float(c) if c else w
        share = (w / tot) if tot > 0 else 1.0 / max(1, len(bal))
        out.append(int(round(MEM_SHARD_BASE_MB + MEM_BACKEND_GROWTH_MB * min(1.0, share))))
    return out


def equal_shard_mb(n):
    """GATE-MEM-2630: the reservations of n equal balanced shards of a full backend run (the planner's shard-count search).
    GATE-MEM-RECAL: the full run's weight and file count from the calibration (the largest recorded backend, else the seed), each
    shard recycled as backend_segments() would cut it (GATE_BACKEND_RECYCLE_FILES)."""
    n = max(1, int(n))
    if _FLAT_SHARD:
        return [MEM_PER_SHARD_MB] * n
    if not MEM_CAL_ON:
        return [int(round(MEM_SHARD_BASE_MB + MEM_BACKEND_GROWTH_MB / n))] * n
    cal = mem_calibration()
    w, f, r = cal["full_weight"] / n, cal["full_files"] / n, recycle_files()
    seg = math.ceil(f / r) if (r > 0 and f > r) else 1
    return [chunk_mb(w / seg)] * n


def joint_records():
    """GATE-SHORTER-2780: what the recycled shards of the recorded runs held TOGETHER: [{"report", "n" (balanced shards), "files" (theirs),
    "top": {m: the highest sum of m of them at one moment, MB}}], the newest GATE_MEM_CAL_REPORTS such runs of report_paths(). top[m]: the
    highest sum of the m largest shards in one sample of environment.guard.shard_rss_series (every 60 s); top[n] also the highest sum of
    ALL shards at a 5 s tick (shards_rss_sum_max_mb); never less than the highest single process (its own wait4 peak). A run is a record
    only when every balanced shard was recycled and the report has the series and the sum."""
    if _JOINT[0] is not None:
        return _JOINT[0]
    out = []
    for p in report_paths():
        if len(out) >= MEM_CAL_REPORTS:
            break
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
            guard = doc["environment"]["guard"]
            bal = [x for x in doc["backend_shards"] if not x.get("alone")]
            if not bal or any(len(x.get("segments") or []) < 2 for x in bal):
                continue
            series, total = guard["shard_rss_series"], float(guard["shards_rss_sum_max_mb"])
            at = {}
            for x in bal:
                for t, mb in series[str(x["shard"])]:
                    at.setdefault(t, []).append(float(mb))
            if not at or total <= 0:
                continue
            single = max(float(s.get("peak_mb") or 0.0) for x in bal for s in x["segments"])
            top = {m: max(single, max(sum(sorted(v, reverse=True)[:m]) for v in at.values())) for m in range(1, len(bal) + 1)}
            top[len(bal)] = max(top[len(bal)], total)
            out.append({"report": p.name, "n": len(bal), "files": sum(int(x.get("files") or 0) for x in bal), "top": top})
        except (OSError, ValueError, KeyError, TypeError, AttributeError, IndexError):   # a broken report is no record
            continue
    _JOINT[0] = out
    return out


def joint_table(files):
    """GATE-SHORTER-2780: {live balanced shards: MB they hold together at most, x GATE_MEM_JOINT_MARGIN} for a run whose balanced shards have
    `files` test files, from the recorded runs of at least 0.9 of that size. {} (= the old sum): switched off, another memory model, or
    fewer than GATE_MEM_JOINT_MIN_RUNS such runs."""
    if not MEM_JOINT_ON or not MEM_CAL_ON or _FLAT_SHARD or not files:
        return {}
    recs = [r for r in joint_records() if r["files"] >= MEM_JOINT_SAME_SIZE * float(files)]
    if len(recs) < MEM_JOINT_MIN_RUNS:
        return {}
    return {m: int(math.ceil(max(r["top"][m] for r in recs if m in r["top"]) * MEM_JOINT_MARGIN - 1e-6)) for m in range(1, max(r["n"] for r in recs) + 1)}


def pool_reserve_mb(mbs, flags=None, table=None):
    """GATE-SHORTER-2780: the MB the slot cap keeps for the live backend shards. mbs = each live shard's own reservation (shard_reservations),
    flags = which of them are recycled balanced shards, table = joint_table(). The recycled ones together: the recorded sum for their
    number, never above the sum of `mbs`, never below it by more than the floor minus GATE_MEM_JOINT_HARD_MB (so even all of them at their
    own peak at once leave that much free with every slot full). The others (heavy one-file shards) keep their own. A live balanced
    shard that is not recycled, or more shards than any record: the plain sum."""
    mbs = [int(x) for x in mbs]
    flags = [bool(x) for x in flags] if flags is not None and len(flags) == len(mbs) else [False] * len(mbs)
    rec = [mb for mb, f in zip(mbs, flags) if f]
    if not rec or not table or len(rec) not in table:
        return sum(mbs)
    own = sum(rec)
    return sum(mbs) - own + min(own, max(int(table[len(rec)]), own - max(0, MEM_FLOOR_MB - MEM_JOINT_HARD_MB)))


def joint_plan(alone, recycled, files):
    """GATE-SHORTER-2780: the `joint` of cap_profile() for shards planned as (alone or not), (recycled or not): None when a balanced shard is
    not recycled or there is no table - the cap is then the plain sum."""
    flags = [bool(r) and not a for a, r in zip(alone, recycled)]
    table = joint_table(files) if all(f or a for f, a in zip(flags, alone)) else {}
    return {"flags": flags, "table": table} if table else None


def joint_of(bsh):
    """GATE-SHORTER-2780: joint_plan() of the shards this run started (backend_shards of the report), the flags by shard key."""
    j = joint_plan([x.get("alone") for x in bsh], [len(x.get("segments") or []) > 1 for x in bsh],
                   sum(int(x.get("files") or 0) for x in bsh if not x.get("alone"))) or {"flags": [False] * len(bsh), "table": {}}
    return {"flags": {x["shard"]: f for x, f in zip(bsh, j["flags"])}, "table": j["table"]}


def mem_model_text():
    """The memory model in one line (the plan's "model", the report)."""
    if _FLAT_SHARD:
        return "flat GATE_MEM_PER_SHARD_MB"
    if not MEM_CAL_ON:
        return f"share of {MEM_BACKEND_GROWTH_MB} MB growth + {MEM_SHARD_BASE_MB} MB base"
    cal = mem_calibration()
    r = recycle_files()
    return (f"calibrated from {cal['source']} ({cal['reports']} report(s), {cal['chunks']} backend processes; least envelope"
            + (f" x {MEM_CAL_MARGIN:g}" if MEM_CAL_MARGIN != 1.0 else "") + ")"
            + (f"; shards recycled every {r} files" if r > 0 else "; shards not recycled"))


def shard_growth_mb(rss=None, window_s=None):
    """MB the live shards may still grow by: a shard's resident memory only rises over its run, so a Playwright job admitted now must
    leave room for it. Per live shard k: its reservation (SHARD_MB, else MEM_PER_SHARD_MB) minus its resident memory now; a shard
    already past its reservation may still grow GATE_MEM_SHARD_MIN_GROWTH_MB. GATE-MEM-2630: with `window_s` (the job's expected
    seconds) only the growth inside that window counts - the reservation's growth rate (reservation - base) / the shard's expected
    seconds x window, never more than what is left to its reservation (a short job early in a shard's hour leaves room a long one does not)."""
    rss = shard_rss_mb() if rss is None else rss
    tot = 0
    for k, v in rss.items():
        res = SHARD_MB.get(k, MEM_PER_SHARD_MB)
        left = res - v
        if left <= 0:
            tot += MEM_SHARD_MIN_GROWTH_MB
        elif window_s is None:
            tot += left
        else:
            rate = max(0, res - MEM_SHARD_BASE_MB) / max(60.0, float(SHARD_WALL.get(k) or 3600.0))
            tot += int(min(left, rate * max(0.0, float(window_s))))
    return tot


def pool_free_mb(window_s=None):
    """The pool's memory guard: the memory left now minus what the live shards may still take (None without /proc: guard off).
    GATE-MEM-2630: `window_s` limits the shards' growth to a job's window (shard_growth_mb)."""
    m = mem_budget_mb()
    return None if m is None else m - shard_growth_mb(window_s=window_s)


def job_mem_mb(job):
    """GATE-MEM-2630: the memory a Playwright job needs (its workers x GATE_MEM_PER_PW_WORKER_MB; 0 with GATE_MEM_SIZING=0)."""
    return int(job.get("workers", 1)) * MEM_PER_PW_WORKER_MB if MEM_SIZING else 0


def job_window_s(job):
    """GATE-MEM-2630: the seconds a job will hold its memory: its estimate x GATE_MEM_EST_FACTOR + the ramp (None: no estimate)."""
    est = job.get("est")
    return None if not est else float(est) * MEM_EST_FACTOR + MEM_RAMP_SECS


def slot_cap(budget0, live, req, per_shard=None, per_worker=None, reserve=None, min_slots=None, shm=None, floor=None):
    """Playwright worker slots that fit next to the live backend shards: floor((budget0 - reserve - shm - floor - the shards'
    reservation) / per_worker), at least min_slots (a pool must move), at most req. `live` = a number of shards (x per_shard, the old
    form) or GATE-MEM-2630 the list of their reservations in MB. budget0 None (no /proc) or GATE_MEM_SIZING=0: req."""
    if budget0 is None or not MEM_SIZING:
        return req
    ps = MEM_PER_SHARD_MB if per_shard is None else per_shard
    pw = MEM_PER_PW_WORKER_MB if per_worker is None else per_worker
    rs = MEM_RESERVE_MB if reserve is None else reserve
    sh = MEM_SHM_MB if shm is None else shm
    fl = MEM_FLOOR_MB if floor is None else floor
    ms = PW_MIN_SLOTS if min_slots is None else min_slots
    live_mb = sum(live) if isinstance(live, (list, tuple)) else live * ps
    fit = int((budget0 - rs - sh - fl - live_mb) // max(1, pw))
    return max(min(ms, req), min(req, fit))


def lint_tests_fits(avail_mb):
    """GATE-ESLINT-TESTS-2750: True when the tests lint may start NOW beside the running shards / Playwright: its planned memory, the
    floor and the cap's minimum Playwright slots all fit in `avail_mb` (MemAvailable now). None (no /proc) or GATE_MEM_SIZING=0: True."""
    if avail_mb is None or not MEM_SIZING:
        return True
    return avail_mb >= MEM_LINT_TESTS_MB + MEM_FLOOR_MB + PW_MIN_SLOTS * MEM_PER_PW_WORKER_MB


def mem_plan(budget0, shards, req, shard_mb=None, pool_mb=None):
    """The memory plan the report and the log show: what was asked, what fits, the cap the pool starts with. GATE-MEM-2630: shard_mb =
    the balanced shards' reservations (default: shards x MEM_PER_SHARD_MB); the need includes /dev/shm and the floor. GATE-SHORTER-2780:
    pool_mb = what the cap keeps for them together (pool_reserve_mb; default: their sum)."""
    res = [int(x) for x in shard_mb] if shard_mb is not None else [MEM_PER_SHARD_MB] * shards
    keep = sum(res) if pool_mb is None else min(sum(res), int(pool_mb))
    cap = slot_cap(budget0, [keep], req)
    need = MEM_RESERVE_MB + MEM_SHM_MB + keep + req * MEM_PER_PW_WORKER_MB + MEM_FLOOR_MB
    plan = {"budget_mb": budget0, "shards": shards, "requested_slots": req, "slots": cap, "need_mb_at_request": need,
            "per_shard_mb": max(res) if res else MEM_PER_SHARD_MB, "shard_mb": res, "pool_mb": keep, "per_worker_mb": MEM_PER_PW_WORKER_MB,
            "reserve_mb": MEM_RESERVE_MB, "shm_mb": MEM_SHM_MB, "floor_mb": MEM_FLOOR_MB, "sizing": MEM_SIZING,
            "model": mem_model_text()}   # GATE-MEM-RECAL: the calibration's source (recorded runs / seed) and the recycling
    sh_txt = (f"{shards} backend shard(s) x {res[0]} MB" if res and len(set(res)) == 1
              else f"{shards} backend shard(s) ({'+'.join(str(x) for x in res) or '0'} MB)")
    if keep < sum(res):
        sh_txt += f", measured together at most {keep} MB (x {MEM_JOINT_MARGIN:g} margin),"
    extra = (f" + {MEM_SHM_MB} MB /dev/shm" if MEM_SHM_MB else "") + (f" + {MEM_FLOOR_MB} MB kept free" if MEM_FLOOR_MB else "")
    if budget0 is None:
        plan["note"] = "no /proc/meminfo: memory sizing off, the requested slots"
    elif not MEM_SIZING:
        plan["note"] = f"GATE_MEM_SIZING=0: the requested {req} slots (need {need} MB, {budget0} MB available)"
    elif cap < req:
        plan["note"] = (f"{budget0} MB available: {sh_txt} + {MEM_RESERVE_MB} MB reserve{extra} leave room "
                        f"for {cap} of the {req} requested Playwright worker slots ({MEM_PER_PW_WORKER_MB} MB each); the cap rises as shards end")
    else:
        plan["note"] = f"{budget0} MB available: {shards} backend shard(s) and the {req} requested slots fit (need {need} MB)"
    plan["lint_tests_mb"] = MEM_LINT_TESTS_MB   # GATE-ESLINT-TESTS-2750
    plan["lint_tests_note"] = (f"lint:tests (eslint over frontend/tests) needs ~{MEM_LINT_TESTS_MB} MB on top of the {MEM_RESERVE_MB} MB reserve: it starts "
                               f"beside the shards / Playwright only when MemAvailable covers it + {MEM_FLOOR_MB} MB floor + {PW_MIN_SLOTS} worker slot(s), "
                               "else it runs after Playwright")
    if budget0 is not None and MEM_SIZING:   # GATE-MEM-2630: the shards alone eat the floor - the cap's minimum cannot keep it
        floor_need = MEM_RESERVE_MB + MEM_SHM_MB + MEM_FLOOR_MB + sum(res) + min(PW_MIN_SLOTS, req) * MEM_PER_PW_WORKER_MB
        if floor_need > budget0:
            plan["warning"] = (f"WARNING: {shards} backend shard(s) leave less than the {MEM_FLOOR_MB} MB floor even at the minimum "
                               f"{min(PW_MIN_SLOTS, req)} Playwright slot(s) ({floor_need} MB > {budget0} MB): run fewer GATE_BACKEND_SHARDS "
                               f"(the live guard still holds new jobs while memory is short)")
            plan["note"] += "; " + plan["warning"]
    if MEM_CAL_ON and not _FLAT_SHARD and shards:   # GATE-MEM-RECAL: where the shard estimates come from
        plan["note"] += f" [memory model: {plan['model']}]"
    return plan


def settle_reserve_secs():
    """Seconds the Playwright pool leaves before the global deadline for the retry-alone of its failures (GATE_SETTLE_RESERVE_SECS;
    default 6 % of the limit, 300..1200 s, never more than a tenth of it)."""
    return settle_reserve_for(TOTAL)


def settle_reserve_for(total):
    """GATE-PLAN-MEM-2600: settle_reserve_secs() for a limit of `total` seconds (the planners know the limit, not TOTAL)."""
    v = os.environ.get("GATE_SETTLE_RESERVE_SECS")
    if v:
        with contextlib.suppress(ValueError):
            return max(0, int(v))
    return int(min(1200, max(300, total * 0.06), total * 0.1))


def rerun_reserve_secs():
    """Seconds kept for the re-run of the shards that died so far (they run side by side: the longest, + the alone-retry), at most a
    quarter of the limit."""
    ests = [v for v in RERUN_EST.values() if v]
    return int(min(TOTAL * 0.25, max(ests) + RETRY_AFTER_RERUN_SECS)) if ests else 0


def pool_deadline():
    """When the pool's Playwright processes must end: the global deadline minus both reserves (moves earlier when a shard dies)."""
    return DEADLINE - settle_reserve_secs() - rerun_reserve_secs()


def rerun_estimate(k, logd):
    """Seconds the re-run of shard k should take: its unfinished files' recorded seconds (60 s for an unknown file) + 60 s start."""
    _, unfin, _, _, _ = split_progress(read_progress(Path(logd) / f"backend_s{k}.progress"), SHARD_FILES.get(k) or [])
    return int(sum(FILE_WEIGHT.get(f, 60.0) for f in unfin) + 60)


def _log_tail(path, n=65536):
    try:
        with open(path, "rb") as f:
            f.seek(0, os.SEEK_END)
            f.seek(max(0, f.tell() - n))
            return f.read().decode("utf-8", "replace")
    except OSError:
        return ""


def oom_guard_tick(proc_root="/proc"):
    """One pass of the guard thread (every GATE_OOM_GUARD_SECS): the renderers' oom_score_adj, the shards' and the rest's resident
    memory (the report's peaks, for tuning GATE_MEM_PER_*), and a shard that has ended without a summary (its re-run estimate moves
    the pool's deadline earlier at once)."""
    table = proc_table(proc_root)
    if table:
        mine = descendants(table, os.getpid())
        raised = raise_renderer_oom(table, mine, proc_root)
        rss = shard_rss_mb(table)
        shard_pids = {getattr(p, "pid", None) for p, _ in SHARD_PROCS.values()}
        in_shards = set(shard_pids)
        for pid in shard_pids:
            if pid in table:
                in_shards |= descendants(table, pid)
        rest = sum(table[p][2] for p in mine if p not in in_shards)
        kinds = {}   # GATE-MEM-2630: the rest by kind (RSS; shared pages of a browser count in every process)
        for p in mine:
            if p not in in_shards:
                kd = proc_kind(table[p][1])
                kinds[kd] = kinds.get(kd, 0) + table[p][2]
        shm, avail = meminfo_mb("Shmem", proc_root), meminfo_mb("MemAvailable", proc_root)
        now_s = int(time.time() - T0)
        with _LOCK:
            g = ENVIRONMENT.setdefault("guard", {"renderers_raised": 0, "renderer_oom_score_adj": renderer_target(),
                                                 "shard_rss_max_mb": {}, "shards_rss_sum_max_mb": 0, "rest_rss_max_mb": 0})
            g["renderers_raised"] += len(raised)
            for k, v in rss.items():
                g["shard_rss_max_mb"][str(k)] = max(v, g["shard_rss_max_mb"].get(str(k), 0))
            g["shards_rss_sum_max_mb"] = max(g["shards_rss_sum_max_mb"], sum(rss.values()))
            g["rest_rss_max_mb"] = max(g["rest_rss_max_mb"], rest)
            # GATE-MEM-2630: the numbers to recalibrate the model with - the shards' growth over time, the rest by kind, /dev/shm
            rk = g.setdefault("rest_by_kind_max_mb", {})
            for kd, v in kinds.items():
                rk[kd] = max(v, rk.get(kd, 0))
            if shm is not None:
                g["shmem_max_mb"] = max(shm, g.get("shmem_max_mb") or 0)
            if avail is not None and (g.get("mem_available_min_mb") is None or avail < g["mem_available_min_mb"]):
                g["mem_available_min_mb"], g["mem_available_min_at_s"] = avail, now_s
            ser = g.setdefault("shard_rss_series", {})
            if rss and (_SERIES_LAST["t"] is None or now_s - _SERIES_LAST["t"] >= MEM_SERIES_SECS):
                _SERIES_LAST["t"] = now_s
                for k, v in rss.items():
                    s = ser.setdefault(str(k), [])
                    if len(s) < 600:
                        s.append([now_s, v])
    for k, (p, log) in list(SHARD_PROCS.items()):
        if k in RERUN_EST or getattr(p, "poll", None) is None:
            continue
        rc = p.poll()
        if rc is None:
            continue
        c, _ = shard_counts(k, _log_tail(log))   # GATE-BACKEND-RECYCLE: a recycled shard without the driver's total died
        est = rerun_estimate(k, Path(log).parent) if (SHARD_RERUN and SHARD_FILES.get(k) and shard_died(c, rc)) else 0
        with _LOCK:
            RERUN_EST[k] = est
            if est:
                ENVIRONMENT.setdefault("deaths_seen", []).append({"shard": k, "rc": rc, "at_s": int(time.time() - T0), "rerun_est_s": est})
                print(f"oom-guard: backend shard {k} ended without a pytest summary (rc={rc}) at {int(time.time() - T0)} s; its re-run "
                      f"(~{est} s) is reserved: the pool's processes now end {rerun_reserve_secs()} s earlier", flush=True)


def wait_for_memory(need_mb, secs):
    end = time.time() + secs
    while time.time() < end:
        m = mem_budget_mb()
        if m is None or m >= need_mb:
            return m
        time.sleep(5)
    return mem_budget_mb()


def death_cause(pid, rc, events, cg_delta):
    """(text, kind) of a shard that died: the kernel's OOM line for its pid ("oom"); else SIGKILL with OOM kills counted in the gate's
    cgroup ("oom"); else the signal ("signal"); else "crash" (no summary, no signal: an interpreter crash, or a kill through a wrapper).
    GATE-BACKEND-RECYCLE: `pid` may be a list - a recycled shard's driver and its segments' pytest processes (the OOM killer takes the
    segment, the largest process, not the driver)."""
    order = [x for x in (list(pid) if isinstance(pid, (list, tuple)) else [pid]) if x is not None]
    ev = next((e for e in events if e.get("pid") in set(order)), None)
    pid = ev.get("pid") if ev else (order[0] if order else None)
    if ev:
        return ("OOM: " + ("the cgroup limit" if ev["kind"] == "cgroup" else "kernel OOM killer") + (f" at {ev['time']}" if ev.get("time") else "")
                + (f", anon-rss {ev['anon_rss_mb']} MB" if ev.get("anon_rss_mb") is not None else "") + f", pid {pid}"), "oom"
    sig = -rc if (rc is not None and rc < 0) else (rc - 128 if rc in (137, 143) else None)
    if sig == 9 and cg_delta:
        return f"OOM?: SIGKILL, {cg_delta} OOM kill(s) counted in the gate's cgroup (memory.events), pid {pid}", "oom"
    if sig == 9:
        return f"OOM?: SIGKILL, the kernel log did not name pid {pid}", "signal"
    if sig is not None:
        return f"signal {sig}, pid {pid}", "signal"
    return f"died without a pytest summary, rc={rc}", "crash"


def rerun_shard(pl, bd, logd):
    """Re-run a killed shard's unfinished files in one pytest process (the same command, its own log / progress / junit / basetemp)."""
    label = f"rerun_s{pl['k']}"
    log = Path(logd) / f"backend_{label}.log"
    pargs, env = progress_args(logd, label)
    cmd = backend_cmd(pl["unfinished"], logd, pl["k"], Path(logd) / f"tmp_{label}", True, progress=pargs, junit=Path(logd) / f"backend_{label}.xml")
    rc, to = run(cmd, bd, log, env=env, timeout=max(1, left() - RETRY_AFTER_RERUN_SECS))
    try:
        text = log.read_text(errors="replace")
    except OSError:
        text = ""
    return rc, to, text, log.name


def settle_dead_shards(dead, wt, logd, tot, allfails):
    """GATE-OOM-2590: the shards that died before pytest's summary. Each one's finished files keep their results (progress record);
    its unfinished files run again ALONE (every other shard and the Playwright pool are done; side by side as the memory allows).
    A re-run with a summary (rc 0/1, tests ran) recovers the shard: RECOVERED item "shard killed (<cause>), re-run alone: pass", its
    counts and failures join the shard results (the failures are retried alone as usual, the count-drop check sees the full count).
    A re-run that dies / times out / ran nothing, or no time for one, is a FAIL naming the unfinished files."""
    events, src = kernel_oom_events(T0 - 60)
    cg, cg0 = cgroup_oom_kills(), ENVIRONMENT.get("cgroup_oom_kills_start")
    cg_delta = (cg - cg0) if (cg is not None and cg0 is not None) else None
    with _LOCK:
        ENVIRONMENT.update(kernel_log=src, oom_events=events[:40], cgroup_oom_kills=cg_delta)
    bd = Path(wt) / "smplwise_vms" / "backend"
    plans = []
    for k, p, log, rc in dead:
        files = list(SHARD_FILES.get(k) or [])
        rec = read_progress(Path(logd) / f"backend_s{k}.progress")
        fin, unfin, credit, cfails, skips = split_progress(rec, files)
        # GATE-BACKEND-RECYCLE: a recycled shard's segments are the driver's children - the kernel's OOM line names one of them
        seg_pids = [s.get("pid") for s in ((recycle_state(logd, k) or {}).get("segments") or [])] if k in RECYCLED else []
        cause, kind = death_cause([getattr(p, "pid", None)] + seg_pids, rc, events, cg_delta)
        for w in ("passed", "skipped"):
            tot[w] += credit[w]
        allfails += cfails
        requirement_skip_items("\n".join(skips), f"backend_s{k}.progress")
        plans.append({"k": k, "rc": rc, "cause": cause, "kind": kind, "files": files, "finished": fin, "unfinished": unfin,
                      "credited": credit["passed"] + credit["skipped"] + len(cfails), "record": rec is not None, "log": log.name})
    todo = [pl for pl in plans if pl["unfinished"]]
    results = {}
    if todo and left() - RETRY_AFTER_RERUN_SECS >= SHARD_RERUN_MIN_SECS:
        m = wait_for_memory(MEM_PER_SHARD_MB, min(300.0, max(0.0, left() / 10)))
        par = max(1, min(len(todo), (m // max(1, MEM_PER_SHARD_MB)) if m else len(todo)))
        status("running", f"backend: {len(todo)} killed shard(s) re-run alone ({par} at a time)")
        with cf.ThreadPoolExecutor(max_workers=par) as ex:
            for pl, r in zip(todo, ex.map(lambda pl: rerun_shard(pl, bd, logd), todo)):
                results[pl["k"]] = r
    rows = []
    for pl in plans:
        k, unfin = pl["k"], pl["unfinished"]
        head = f"shard killed ({pl['cause']})" if pl["kind"] in ("oom", "signal") else f"shard {pl['cause']}"
        kept = (f"{len(pl['finished'])} finished file(s) kept from the first run ({pl['credited']} test result(s))" if pl["record"]
                else "no progress record: every file re-run")
        row = {"shard": k, "rc": pl["rc"], "cause": pl["cause"], "environment": pl["kind"], "files": len(pl["files"]),
               "finished": len(pl["finished"]), "rerun_files": len(unfin)}
        if not unfin:
            item("backend", f"shard {k}", "RECOVERED", f"{head}; every file had finished: the results come from its progress record "
                 f"({kept}); no re-run needed; see {pl['log']}", env=pl["kind"])
            row["outcome"] = "no re-run needed"
        elif k not in results:
            count("backend", "fail")
            item("backend", f"shard {k}", "FAIL", f"{head}; no time left to re-run its {len(unfin)} unfinished file(s) alone ({kept}); "
                 f"see {pl['log']}", files=unfin, env=pl["kind"])
            row["outcome"] = "FAIL: no time left"
        else:
            rc2, to2, text2, logname = results[k]
            c2, f2 = parse_pytest(text2)
            ran2 = c2.get("passed", 0) + c2.get("failed", 0) + c2.get("error", 0)
            why = ("the re-run alone hit the time limit" if to2 else
                   f"the re-run alone died too ({death_cause(None, rc2, [], None)[0]})" if not c2 or (rc2 is not None and rc2 < 0) else
                   f"the re-run alone exited with rc={rc2}" if rc2 not in (0, 1) else
                   "the re-run alone ran zero tests" if ran2 == 0 else
                   "the re-run alone exited rc=1 without a parsed failure" if (rc2 == 1 and not f2) else "")
            if why:
                count("backend", "fail")
                item("backend", f"shard {k}", "FAIL", f"{head}; {why}; {len(unfin)} unfinished file(s), {kept}; see {logname}", files=unfin,
                     env=pl["kind"])
                row["outcome"] = "FAIL: " + why
            else:
                for w in tot:
                    tot[w] += c2.get(w, 0)
                allfails += f2
                requirement_skip_items(text2, logname)
                res = "pass" if rc2 == 0 else f"completed, {len(f2)} failure(s) retried alone below"
                item("backend", f"shard {k}", "RECOVERED", f"{head}, re-run alone: {res} ({len(unfin)} unfinished file(s), "
                     f"{c2.get('passed', 0)} passed; {kept}); see {logname}", env=pl["kind"])
                row["outcome"] = "re-run alone: " + res
        rows.append(row)
    with _LOCK:
        ENVIRONMENT["shard_deaths"] = rows


# ---------------------------------------------------------------- backend
def backend_start(wt, logd, nshards=3, only=None):
    """only: a set of test file names (a --select-base run); None = every tests/test_*.py (the full tier)."""
    bd = wt / "smplwise_vms" / "backend"
    files = sorted(glob.glob(str(bd / "tests" / "test_*.py")), key=lambda f: -os.path.getsize(f))
    if only is not None:
        files = [f for f in files if os.path.basename(f) in only]
    shards = [[] for _ in range(nshards)]
    load = [0] * nshards
    for f in files:
        k = load.index(min(load))
        shards[k].append("tests/" + os.path.basename(f))
        load[k] += os.path.getsize(f)
    procs = []
    for k, fl in enumerate(shards, 1):
        if not fl:   # an empty shard would run pytest's testpaths (every file); the timing lane has two files
            continue
        log = logd / f"backend_s{k}.log"
        SHARD_FILES[k] = [os.path.basename(f) for f in fl]   # FIX-GATE-2570 (CD2-01)
        pargs, penv = progress_args(logd, f"s{k}")   # GATE-OOM-2590: a killed shard says which files it finished
        p = spawn([PY, "-m", "pytest", "-o", "addopts=", "-q", "-p", "no:cacheprovider", "-rfEs", "--basetemp", str(logd / f"tmp_b{k}")]
                  + pargs + lane_pytest_args() + fl, bd, log, env=penv)
        SHARD_PROCS[k] = (p, log)
        procs.append((k, p, log))
    return procs, len(files)


def parse_pytest(text):
    c = {}
    for line in reversed(text.splitlines()):
        if re.search(r"\bin [\d.]+s", line) and re.search(r"\b(passed|failed|error)", line):
            for n, w in re.findall(r"(\d+) (passed|failed|skipped|errors?|xfailed|xpassed|deselected)", line):
                c["error" if w == "errors" else w] = int(n)
            break
    fails = []
    for line in text.splitlines():
        # GATE-HARDEN-2520 (TR-01): the node id runs up to pytest's " - " message separator, NOT to the first blank - a parametrized
        # id may hold spaces (`test_gated[GET /api/v1/x]`); cutting it there made the retry run nothing and every failure FLAKY.
        # An id that itself holds " - " is still cut short: the retry then finds no PASSED line for it and it stays FAIL (fail-safe).
        # RELEASE-2520-TRAIN (gate run 1 of 2.52): only pytest's short-summary lines - ONE space after the word, then a node id that starts
        # with a .py path (`tests/x.py::name`, or `tests/x.py` for a collection error). A captured log line also starts with "ERROR",
        # padded by the logging format ("ERROR    smplwise.events:db.py:386 ...") - taken as an id, it made the alone-retry abort
        # ("file or directory not found") and every real failure of the shard FAIL without a retry.
        m = re.match(r"(FAILED|ERROR) ([\w./-]+\.py(?:::.+?)?)(?: - (.*))?$", line.rstrip())
        if m:
            fails.append((m.group(2).strip(), (m.group(3) or "")))
    return c, fails


def parse_pytest_passed(text):
    """Node ids that pytest itself reported PASSED (`-rp` short-summary lines "PASSED <nodeid>"): the only positive evidence the
    backend retry accepts (TR-01). A PASSED line carries no message, so the whole rest of the line is the id."""
    out = set()
    for line in text.splitlines():
        if line.startswith("PASSED "):
            out.add(line[len("PASSED "):].rstrip())
    return out


def retry_verdicts(todo, rc, timed_out, text):
    """GATE-HARDEN-2520 (TR-01): the verdict of each backend id that failed in its shard and was run again alone.
    Returns [(nodeid, "FLAKY"|"FAIL", reason)]. An id is FLAKY only when the retry ran properly (no timeout, a pytest summary line,
    rc 0 or 1) AND reported that exact id PASSED AND did not also report it FAILED/ERROR (a teardown error). Everything else -
    an id the retry did not find, skipped, did not reach, or a retry that crashed / timed out / ran nothing - stays FAIL."""
    c, still = parse_pytest(text)
    still_ids = {n for n, _ in still}
    passed = parse_pytest_passed(text)
    broken = ""
    if timed_out:
        broken = "the retry timed out"
    elif not c:
        broken = "the retry printed no pytest summary (crash, kill or no tests ran)"
    elif rc not in (0, 1):
        broken = f"the retry exited with rc={rc} (usage / collection error or nothing collected)"
    out = []
    for nid, why in todo:
        if nid in passed and nid not in still_ids and not broken:
            out.append((nid, "FLAKY", "failed in the shard run, passed alone"))
        elif nid in still_ids:
            out.append((nid, "FAIL", why or "failed twice"))
        else:
            out.append((nid, "FAIL", ((why + " ") if why else "") + "(not positively passed alone: "
                        + (broken or "the retry did not report this id PASSED") + ")"))
    return out


# ---------------------------------------------------------------- product requirements (FIX-GATE-2570, SA2-05 a)
# Run by the TEST interpreter (PY) on the branch's requirements.txt: every requirement whose environment marker applies must be
# installed (importlib.metadata) and its top-level modules must import. Prints one JSON line.
REQ_CHECK_SCRIPT = r"""
import importlib, importlib.metadata as md, json, re, sys
try:
    from packaging.markers import Marker
except Exception:
    Marker = None
rev = {}
try:
    for mod, dists in md.packages_distributions().items():
        for d in dists:
            rev.setdefault(re.sub(r"[-_.]+", "-", d).lower(), set()).add(mod)
except Exception:
    pass
out = {"checked": [], "missing": [], "broken": [], "mismatch": [], "skipped": [], "modules": {}, "constraints": 0,
       "constraint_not_installed": [], "fingerprint": "", "distributions": 0}
# FIX-GATE3-2571 (CD3-01): the fingerprint of the test environment (interpreter + every installed distribution and version); the
# engine puts it into the backend unit's checkpoint signature, so a --resume after any venv change runs the backend again
try:
    import hashlib
    _dists = sorted({re.sub(r"[-_.]+", "-", d.metadata["Name"]).lower() + "==" + str(d.version)
                     for d in md.distributions() if d.metadata["Name"]})
    out["distributions"] = len(_dists)
    if _dists:
        out["fingerprint"] = hashlib.sha256(json.dumps({"python": sys.version, "executable": sys.executable, "prefix": sys.prefix,
                                                        "dists": _dists}).encode("utf-8")).hexdigest()[:20]
except Exception:
    pass
def applies(marker):
    if not marker.strip():
        return True
    try:
        return Marker(marker.strip()).evaluate() if Marker else (sys.platform != "win32" if "win32" in marker else True)
    except Exception:
        return True
pins = {}
if len(sys.argv) > 2:   # FIX-GATE-2570 (lead 28.11): constraints.txt fixes the exact version of every package, direct or transitive
    for raw in open(sys.argv[2], encoding="utf-8"):
        line = raw.split("#", 1)[0].strip()
        req, _, marker = line.partition(";")
        m = re.match(r"([A-Za-z0-9_.-]+)\s*==\s*([\w.+!-]+)\s*$", req.strip())
        if m and applies(marker):
            pins[re.sub(r"[-_.]+", "-", m.group(1)).lower()] = (m.group(1), m.group(2))
    out["constraints"] = len(pins)
for raw in open(sys.argv[1], encoding="utf-8"):
    line = raw.split("#", 1)[0].strip()
    if not line or line.startswith("-"):
        continue
    req, _, marker = line.partition(";")
    m = re.match(r"[A-Za-z0-9_.-]+", req.strip())
    if not m:
        continue
    name, spec = m.group(0), req.strip()[m.end():]
    if not applies(marker):
        out["skipped"].append(name)
        continue
    key = re.sub(r"[-_.]+", "-", name).lower()
    out["checked"].append(name)
    try:
        ver = md.version(name)
    except md.PackageNotFoundError:
        out["missing"].append(name)
        continue
    pin = re.search(r"==\s*([\w.]+)", spec)
    if pin and pin.group(1) != ver and key not in pins:
        out["mismatch"].append(f"{name} {ver} (requirements.txt pins {pin.group(1)})")
    for mod in sorted(x for x in rev.get(key, ()) if not x.startswith("_")):
        out["modules"][mod] = name
        try:
            importlib.import_module(mod)
        except Exception as exc:
            out["broken"].append(f"{name}: import {mod} -> {type(exc).__name__}: {str(exc)[:120]}")
for key, (name, want) in sorted(pins.items()):
    try:
        ver = md.version(name)
    except md.PackageNotFoundError:
        out["constraint_not_installed"].append(name)
        continue
    if ver != want:
        out["mismatch"].append(f"{name} {ver} (constraints.txt pins {want})")
print(json.dumps(out))
"""
# import names of requirements that are NOT installed (no metadata to read them from): the usual distribution -> module renames
REQ_IMPORT_ALIASES = {"pillow": "PIL", "fpdf2": "fpdf", "python-multipart": "multipart", "pyyaml": "yaml", "beautifulsoup4": "bs4",
                      "pymupdf": "fitz", "python-dateutil": "dateutil", "opencv-python": "cv2", "scikit-learn": "sklearn"}
PRODUCT_MODULES = {}   # top-level import name -> product requirement (filled by product_requirements_check)


def requirement_names(req_text):
    """The distribution names of a requirements.txt text (comments, options and markers dropped)."""
    out = []
    for raw in req_text.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line or line.startswith("-"):
            continue
        m = re.match(r"[A-Za-z0-9_.-]+", line)
        if m:
            out.append(m.group(0))
    return out


def product_requirements_check(wt, logd, extra):
    """FIX-GATE-2570 (SA2-05 a): every product requirement installed and importable in the test interpreter; a hard FAIL
    (category `requirements`) per missing / broken one. Fills PRODUCT_MODULES for the skip check of backend_finish().
    FIX-GATE3-2571 (CD3-01): returns the test environment's fingerprint ('' when unknown: the check did not run)."""
    req = Path(wt) / "smplwise_vms" / "backend" / "requirements.txt"
    try:
        names = requirement_names(req.read_text(encoding="utf-8"))
    except OSError:
        extra["product_requirements"] = {"state": "not checked (no smplwise_vms/backend/requirements.txt)"}
        return ""
    for n in names:
        key = re.sub(r"[-_.]+", "-", n).lower()
        PRODUCT_MODULES[REQ_IMPORT_ALIASES.get(key, key.replace("-", "_"))] = n
    cons = req.with_name("constraints.txt")   # FIX-GATE-2570 (lead 28.11): a version other than its pin is a HARD failure
    rc, to = run([PY, "-c", REQ_CHECK_SCRIPT, str(req)] + ([str(cons)] if cons.is_file() else []), Path(wt) / "smplwise_vms" / "backend",
                 logd / "requirements_check.log", timeout=300)
    try:
        lines = [x for x in (logd / "requirements_check.log").read_text(errors="replace").splitlines() if x.startswith("{")]
        res = json.loads(lines[-1])
    except (OSError, ValueError, IndexError):
        res = None
    if res is None or rc != 0:
        count("requirements", "fail")
        item("requirements", "product requirements check", "FAIL", f"the check did not run (rc={rc}{', timeout' if to else ''}); "
             "see requirements_check.log - a product requirement may be missing from the test environment")
        extra["product_requirements"] = {"state": "check failed", "rc": rc}
        return ""
    PRODUCT_MODULES.update(res.get("modules") or {})
    for n in res.get("missing", []):
        count("requirements", "fail")
        item("requirements", f"{n}: not installed", "FAIL", f"the product requirement {n} (smplwise_vms/backend/requirements.txt) is not installed "
             f"in the test interpreter {PY}: its tests would be skipped or fail; install the pinned requirements (pip install -r "
             "requirements.txt -c constraints.txt) and run the gate again")
    for b in res.get("broken", []):
        count("requirements", "fail")
        item("requirements", b.split(":", 1)[0] + ": does not import", "FAIL", b)
    for v in res.get("mismatch", []):   # the add-on image installs exactly these versions: a test on another version proves less
        count("requirements", "fail")
        item("requirements", v.split(" ", 1)[0] + ": version differs from the pin", "FAIL", f"{v} in the test interpreter {PY}; install the "
             "pinned set (pip install -r requirements.txt -c constraints.txt) and run the gate again")
    bad = res.get("missing") or res.get("broken") or res.get("mismatch")
    if not bad:
        count("requirements", "pass")
    extra["product_requirements"] = {"state": "FAIL" if bad else "ok",
                                     "checked": len(res.get("checked", [])), "constraints": res.get("constraints", 0),
                                     "missing": res.get("missing", []), "broken": res.get("broken", []),
                                     "version_differs": res.get("mismatch", []),
                                     "constraint_not_installed": res.get("constraint_not_installed", []),
                                     "not_for_this_platform": res.get("skipped", []),
                                     "environment_fingerprint": res.get("fingerprint") or "",
                                     "distributions": res.get("distributions", 0)}
    return str(res.get("fingerprint") or "")


REQ_STOP = os.environ.get("GATE_REQUIREMENTS_STOP", "1") != "0"   # FIX-GATE3-2571 (CD3-07): a requirements failure stops the gate


def backend_unit_plan(wt, logd, extra, only):
    """FIX-GATE3-2571 (CD3-01, CD3-07): (backend unit signature, resumed, requirements failed). The product requirements check runs
    on EVERY run that counts the backend - a --resume too (it used to be skipped when the backend unit was reused, so a run red only
    through `requirements` turned green on resume). The signature = the selected files + the test environment's fingerprint (every
    installed distribution and version): a --resume after a venv change (the pinned install) runs the backend again. The unit is
    never reused when the fingerprint is unknown or the requirements failed."""
    files = "backend|" + (",".join(sorted(only)) if only else "all")
    if not (TIER in ("M", "L") and not SKIP_BACKEND and not FIXTURE_LANE):
        return files, False, False
    fp = product_requirements_check(wt, logd, extra)
    failed = (COUNTS.get("requirements") or {}).get("fail", 0) > 0
    sig = files + "|env=" + (fp or "unknown")
    resumed = bool(fp) and not failed and ckpt_reusable("backend", sig)
    old = CKPT["units"].get("backend")
    if RESUME and old and not resumed:
        extra["backend_resume_refused"] = ("the product requirements failed" if failed else "the test environment is unknown" if not fp
                                           else "the test environment or the selection differs from the checkpoint" if old.get("sig") != sig
                                           else "the unit had failures (--rerun-failed)")
    return sig, resumed, failed


SKIP_IMPORT_RE = re.compile(r"^SKIPPED \[\d+\] (?:\S+/)?(tests/test_[^:\s]+\.py)(?::\d+)?: could not import '([\w.]+)'")


def requirement_skips(text):
    """[(test file, module, requirement)] of the `-rs` lines of a shard log whose test was skipped because a PRODUCT requirement
    could not be imported (pytest.importorskip). A module that is no product requirement (an optional tool) is not listed."""
    out = []
    for line in text.splitlines():
        m = SKIP_IMPORT_RE.match(line.strip())
        if not m:
            continue
        top = m.group(2).split(".", 1)[0]
        req = PRODUCT_MODULES.get(top) or PRODUCT_MODULES.get(top.lower())
        if req:
            out.append((m.group(1), m.group(2), req))
    return out


def requirement_skip_items(text, logname):
    for tf, mod, req in sorted(set(requirement_skips(text))):   # FIX-GATE-2570 (SA2-05 a): never a silent skip
        count("backend", "fail")
        item("backend", f"{tf}: skipped - product requirement {req} cannot be imported", "FAIL",
             f"pytest.importorskip('{mod}') skipped tests of {tf}, but {req} is a product requirement (requirements.txt): its tests "
             f"never ran; install it in the test interpreter; see {logname}", files=[tf])


def backend_finish(procs, wt, logd):
    allfails = []
    tot = {"passed": 0, "failed": 0, "skipped": 0, "error": 0}
    dead = []   # GATE-OOM-2590: shards that died before pytest finished - settled by settle_dead_shards() (re-run alone)
    for k, p, log in procs:
        own = SHARD_FILES.get(k)   # FIX-GATE-2570 (CD2-01): None -> the item has no file list -> the --after re-run takes the full backend
        timed_out = False
        try:
            p.wait(timeout=max(left(), 1))
        except subprocess.TimeoutExpired:
            timed_out = True
            item("backend", f"shard {k}", "FAIL", "timeout", files=own)
            count("backend", "fail")
        reap(p)
        text = log.read_text(errors="replace")
        c, fails = shard_counts(k, text)   # GATE-BACKEND-RECYCLE: the driver's total, or no summary
        rc = p.returncode
        if not timed_out and shard_died(c, rc) and rerun_possible(k, p):
            dead.append((k, p, log, rc))
            continue
        for w in tot:
            tot[w] += c.get(w, 0)
        requirement_skip_items(text, log.name)
        if not c:
            item("backend", f"shard {k}", "FAIL", "no pytest summary (crash or timeout); see " + log.name, files=own)
            count("backend", "fail")
        elif rc is not None:
            ran = c.get("passed", 0) + c.get("failed", 0) + c.get("error", 0)
            if rc not in (0, 1):
                item("backend", f"shard {k}", "FAIL", f"pytest exited with rc={rc} (interrupted / collection or usage error); see {log.name}", files=own)
                count("backend", "fail")
            elif ran == 0:
                item("backend", f"shard {k}", "FAIL", f"pytest ran zero tests (rc={rc}); see {log.name}", files=own)
                count("backend", "fail")
            elif rc == 1 and not fails:
                item("backend", f"shard {k}", "FAIL", f"pytest rc=1 but no FAILED/ERROR line was parsed; see {log.name}", files=own)
                count("backend", "fail")
        allfails += fails
    if dead:   # GATE-OOM-2590: after every other shard (and the Playwright pool) - the re-runs run alone
        with Phase("backend-rerun", "backend: killed shards re-run alone"):
            settle_dead_shards(dead, wt, logd, tot, allfails)
    count("backend", "pass", tot["passed"])
    count("backend", "skipped", tot["skipped"])
    seen, uniq = set(), []
    for nid, why in allfails:
        if nid not in seen:
            seen.add(nid)
            uniq.append((nid, why))
    todo = []
    for nid, why in uniq:
        kr = known_reason("backend", nodeid=nid)
        if kr:
            count("backend", "known"); item("backend", nid, "KNOWN", kr)
        else:
            todo.append((nid, why))
    if todo and left() > 120:
        bd = wt / "smplwise_vms" / "backend"
        log = logd / "backend_retry.log"
        ids = [n for n, _ in todo]
        # TR-01: the ids go to pytest as separate argv entries (no shell: a space or a bracket inside an id is passed as is) and are
        # kept in backend_retry_ids.txt for the record; -rfEp prints a PASSED line per passing id - the only evidence of a pass
        try:
            (logd / "backend_retry_ids.txt").write_text("\n".join(ids) + "\n", encoding="utf-8")
        except OSError:
            pass
        rc, to = run([PY, "-m", "pytest", "-o", "addopts=", "-q", "-p", "no:cacheprovider", "-rfEp", "--basetemp", str(logd / "tmp_bretry")] + ids,
                     bd, log, timeout=900)
        try:
            text = log.read_text(errors="replace")
        except OSError:
            text = ""
        for nid, st, why in retry_verdicts(todo, rc, to, text):
            count("backend", "flaky" if st == "FLAKY" else "fail"); item("backend", nid, st, why)
    else:
        for nid, why in todo:
            count("backend", "fail"); item("backend", nid, "FAIL", (why or "") + " (no time left to retry)")


# ---------------------------------------------------------------- quarantine (GATESPEED-293 phase 2)
QUARANTINE_CATS = ("backend", "preview", "dev", "pixel", "fixture")


def first_run_reds(items):
    """Test ids that failed on their first run in one gate (FLAKY = passed alone, FAIL = failed again); gate-level items
    (a shard, a process, a server) are not tests."""
    return {i["id"]: i["category"] for i in items if i.get("status") in ("FAIL", "FLAKY") and i.get("category") in QUARANTINE_CATS
            and ("::" in i["id"] or ".spec.ts:" in i["id"])}


def quarantine(history):
    """history = [(label, {id: category})], newest first (this gate first). A test is in quarantine when it failed on its first
    run in two consecutive gates, and stays until two consecutive gates ran it without a first-run failure. Quarantine never
    skips a test: it still runs, is retried once alone, and its result counts as usual; the list is the fix-ticket queue."""
    ids = {i: c for _, reds in history for i, c in reds.items()}
    out = []
    for tid, cat in ids.items():
        seq = [tid in reds for _, reds in history]
        pair = next((k for k in range(len(seq) - 1) if seq[k] and seq[k + 1]), None)
        if pair is None:
            continue
        last = seq.index(True)
        if last >= 2:          # two clean gates since the last first-run failure: released
            continue
        out.append({"id": tid, "category": cat, "gates": [lab for (lab, reds) in reversed(history) if tid in reds],
                    "streak_from": history[pair + 1][0]})
    return sorted(out, key=lambda e: (e["category"], e["id"]))


def gate_history(current_label, current_items, limit=10):
    """This gate plus the earlier release gates' reports in RES (gate_*.json with a verdict), newest first."""
    docs = []
    for p in RES.glob("gate_*.json"):
        if p.name.endswith(".selection.json") or p.name == STATUS.name:
            continue
        try:
            d = json.loads(p.read_text())
        except Exception:
            continue
        if "verdict" in d and "items" in d and f"{d.get('branch')}@{d.get('sha')}" != current_label:
            docs.append((d.get("finished") or "", f"{d.get('branch')}@{d.get('sha')}", first_run_reds(d["items"])))
    docs.sort(reverse=True)
    return [(current_label, first_run_reds(current_items))] + [(lab, reds) for _, lab, reds in docs[: limit - 1]]


# ---------------------------------------------------------------- diff-based selection (GATESPEED-293 phase 2, opt-in)
def addon_build_mode():
    """GATE_ADDON_BUILD as one of auto / require / off (junk -> auto)."""
    return ADDON_BUILD if ADDON_BUILD in ("auto", "require", "off") else "auto"


def addon_build_start(wt, logd):
    """Start the Supervisor build check of the branch under test in the background. Returns a handle, or a finished result
    {"done": {"result": "NOT_RUN", "reason", "requirable"}} when the stage is off, in the timing lane, or the branch has no script."""
    mode = addon_build_mode()
    if mode == "off" or LANE:
        return {"done": {"result": "NOT_RUN", "reason": "GATE_ADDON_BUILD=off" if mode == "off" else "timing lane: no image build",
                         "requirable": False}}
    script = Path(wt) / ADDON_BUILD_SCRIPT
    if not script.is_file():
        return {"done": {"result": "NOT_RUN", "reason": f"the branch has no {ADDON_BUILD_SCRIPT} (older than SUPERVISOR-BUILD-GATE-2341)",
                         "requirable": True}}
    js, log = Path(logd) / "addon_build.json", Path(logd) / "addon_build.log"
    for f in (js, log):
        if f.exists():
            f.unlink()
    cmd = ["timeout", "-k", "10", str(ADDON_BUILD_SECS + 30), "bash", str(script), "--root", str(wt), "--json", str(js)]
    p = spawn(cmd, wt, log, env={"ADDON_BUILD_SECS": str(ADDON_BUILD_SECS)})
    return {"proc": p, "t0": time.time(), "json": js, "log": log}


def addon_build_settle(rc, timed_out, res, log_text, mode="auto"):
    """The stage's verdict from the script's exit code (0 PASS, 1 FAIL, 3 NOT_RUN, other = FAIL) and its JSON/log.
    Returns {"result", "reason", "status"}; status is the count key (pass / fail / skipped). NOT_RUN is never a pass."""
    res = res or {}
    tail = " | ".join(ln.strip() for ln in (log_text or "").splitlines()[-6:] if ln.strip())[:220]
    if timed_out or rc in (124, 137):
        return {"result": "FAIL", "status": "fail", "reason": f"over its {ADDON_BUILD_SECS}s budget (killed); log: {tail}"}
    if rc == 0 and res.get("result", "PASS") == "PASS":
        return {"result": "PASS", "status": "pass", "reason": res.get("reason", "built and smoke-tested")}
    if rc == 3:
        why = res.get("reason") or "no container engine"
        if mode == "require":
            return {"result": "FAIL", "status": "fail", "reason": f"NOT_RUN under GATE_ADDON_BUILD=require: {why}"}
        return {"result": "NOT_RUN", "status": "skipped", "reason": why}
    return {"result": "FAIL", "status": "fail", "reason": f"rc={rc}: {res.get('reason') or 'no result file'}; log: {tail}"}


def addon_build_finish(h, extra):
    """Collect the background check (bounded by its budget and the gate's deadline); record count/item and extra['addon_build']."""
    mode = addon_build_mode()
    if "done" in h:
        d = h["done"]
        out = addon_build_settle(3, False, d, "", mode if d.get("requirable") else "auto")
        secs = 0
    else:
        p = h["proc"]
        wait = max(5.0, min(ADDON_BUILD_SECS + 40 - (time.time() - h["t0"]), left()))
        timed_out = False
        try:
            rc = p.wait(timeout=wait)
        except subprocess.TimeoutExpired:
            timed_out, rc = True, 124
            try:
                os.killpg(p.pid, signal.SIGTERM)
                time.sleep(3)
                os.killpg(p.pid, signal.SIGKILL)
            except (ProcessLookupError, PermissionError):
                pass
            p.wait()
        reap(p)
        try:
            res = json.loads(h["json"].read_text(encoding="utf-8"))
        except (OSError, ValueError):
            res = {}
        txt = h["log"].read_text(encoding="utf-8", errors="replace") if h["log"].exists() else ""
        out = addon_build_settle(rc, timed_out, res, txt, mode)
        out.update(engine=res.get("engine", ""), builder=res.get("builder", ""), steps=res.get("steps", []), log=h["log"].name,
                   log_tail=(res.get("log_tail") or txt.splitlines())[-40:])
        secs = int(time.time() - h["t0"])
    out["seconds"], out["mode"] = secs, mode
    extra["addon_build"] = out
    count(ADDON_BUILD_CAT, out["status"])
    ident = "Supervisor build of the add-on image (scripts/gate/addon_build_check.sh)"
    if out["result"] == "FAIL":
        item(ADDON_BUILD_CAT, ident, "FAIL", out["reason"])
    elif out["result"] == "NOT_RUN":
        item(ADDON_BUILD_CAT, ident, "SKIPPED_NOT_RUN", out["reason"])
    return out


# ---------------------------------------------------------------- frontend static checks (CR-FE-GATES-ENFORCE-2442)
FE_STATIC_CHECKS = {   # name -> (item id, command run in frontend/, timeout seconds)
    "bundle-budget": ("entry-chunk budget (frontend/scripts/bundle-budget.mjs --dir dist --enforce)",
                      ["node", "scripts/bundle-budget.mjs", "--dir", "dist", "--enforce"], 180),
    "unused-exports": ("unused-export baseline (frontend/scripts/unused-exports.mjs --enforce)",
                       ["node", "scripts/unused-exports.mjs", "--enforce"], 600),
}
FE_LINT_IDENT = "ESLint (frontend: eslint src, eslint.config.mjs + eslint-suppressions.json)"


def fe_static_mode():
    """GATE_FE_STATIC as one of auto / require / off (junk -> auto)."""
    return FE_STATIC if FE_STATIC in ("auto", "require", "off") else "auto"


def fe_static_skip(wt):
    """Why the frontend static checks do not run for this worktree ("" = they run)."""
    if fe_static_mode() == "off":
        return "GATE_FE_STATIC=off"
    if LANE:
        return "timing lane: no static checks"
    if not (Path(wt) / FE_STATIC_MARK).is_file():
        return f"the branch has no {FE_STATIC_MARK} (older than CR-FE-GATES-ENFORCE-2442)"
    return ""


def fe_static_settle(rc, timed_out, log_text, mode="auto", not_run=""):
    """One check's verdict: exit 0 = PASS, any other exit = FAIL (with the log tail). A check that could not finish (its budget,
    or `not_run` = the reason it could not start) is NOT_RUN - a skipped item, never a pass - and a FAIL under mode=require.
    Returns {"result", "status", "reason"}; status is the count key (pass / fail / skipped)."""
    tail = " | ".join(ln.strip() for ln in (log_text or "").splitlines()[-8:] if ln.strip())[:240]
    if not_run or timed_out or rc in (124, 137):
        why = not_run or f"did not finish inside its budget (killed); log: {tail}"
        if mode == "require":
            return {"result": "FAIL", "status": "fail", "reason": f"NOT_RUN under GATE_FE_STATIC=require: {why}"}
        return {"result": "NOT_RUN", "status": "skipped", "reason": why}
    if rc == 0:
        return {"result": "PASS", "status": "pass", "reason": ""}
    return {"result": "FAIL", "status": "fail", "reason": f"rc={rc}: {tail}"}


def fe_static_record(name, ident, out, extra, secs=0):
    out["seconds"] = secs
    extra.setdefault("fe_static", {})[name] = out
    count(FE_STATIC_CAT, out["status"])
    if out["result"] == "FAIL":
        item(FE_STATIC_CAT, ident, "FAIL", out["reason"])
    elif out["result"] == "NOT_RUN":
        item(FE_STATIC_CAT, ident, "SKIPPED_NOT_RUN", out["reason"])
    return out


def _log_text(log):
    return Path(log).read_text(encoding="utf-8", errors="replace") if Path(log).exists() else ""


def tsc_commands(fe):
    """CR-TSCONFIG-SPLIT-2443: the type-check commands of a tree, in run order.

    Since the split, frontend/tsconfig.json is the app alone (src + the two vite configs) and tsconfig.tests.json is everything the gate
    checked before (src, tests/ without the archive, the vite and Playwright configs) - a superset of tsconfig.json with the same
    compiler options, so tsconfig.json is not run a second time. Every other frontend/tsconfig.*.json (tsconfig.scripts.json: the
    .mjs tools) is a program of its own and runs too: a config added later is in the gate without an engine change.
    A tree from before the split has no tsconfig.tests.json; its tsconfig.json still includes tests/, so plain `tsc --noEmit` is the
    full check there (plus any other tsconfig.*.json it may carry)."""
    fe = Path(fe)
    extra_cfgs = sorted(p.name for p in fe.glob("tsconfig.*.json") if p.name != "tsconfig.tests.json")
    first = ["npx", "tsc", "--noEmit", "-p", "tsconfig.tests.json"] if (fe / "tsconfig.tests.json").is_file() else ["npx", "tsc", "--noEmit"]
    return [first] + [["npx", "tsc", "--noEmit", "-p", c] for c in extra_cfgs]


def fe_static_sync(wt, fe, logd, extra, built=True):
    """The two fast checks, right after the build. The budget needs dist: without a build it is not run (the build already failed)."""
    why = fe_static_skip(wt)
    if why:
        extra.setdefault("fe_static", {})["not_run"] = why
        return
    for name, (ident, cmd, secs) in FE_STATIC_CHECKS.items():
        if name == "bundle-budget" and not built:
            continue
        log = Path(logd) / f"fe_static_{name}.log"
        if log.exists():
            log.unlink()
        t0 = time.time()
        rc, to = run(cmd, fe, log, timeout=secs)
        fe_static_record(name, ident, fe_static_settle(rc, to, _log_text(log), fe_static_mode()), extra, int(time.time() - t0))


def fe_lint_start(wt, fe, logd):
    """Start ESLint over src/ in the background. Returns a handle, {"done": reason} when it cannot start, or None when the checks are off."""
    if fe_static_skip(wt):
        return None
    cli = Path(fe) / "node_modules" / "eslint" / "bin" / "eslint.js"
    if not (cli.is_file() and (Path(fe) / "node_modules" / "typescript-eslint").exists()):
        return {"done": "eslint / typescript-eslint are not in frontend/node_modules (npm ci of this package-lock.json installs them)"}
    log = Path(logd) / "fe_static_eslint.log"
    if log.exists():
        log.unlink()
    # --pass-on-unpruned-suppressions: a fixed report whose count was not pruned yet is not a failure (the count only goes down)
    cmd = ["timeout", "-k", "10", str(FE_LINT_SECS), "nice", "-n", "10", "node", str(cli), "src", "--pass-on-unpruned-suppressions"]
    return {"proc": spawn(cmd, fe, log), "t0": time.time(), "log": log}


def fe_lint_finish(h, extra):
    """Collect the background ESLint run (bounded by its budget and the gate's deadline); record count/item and extra['fe_static']."""
    mode = fe_static_mode()
    if "done" in h:
        return fe_static_record("eslint", FE_LINT_IDENT, fe_static_settle(0, False, "", mode, not_run=h["done"]), extra)
    p = h["proc"]
    wait = max(5.0, min(FE_LINT_SECS + 20 - (time.time() - h["t0"]), left()))
    timed_out = False
    try:
        rc = p.wait(timeout=wait)
    except subprocess.TimeoutExpired:
        timed_out, rc = True, 124
        try:
            os.killpg(p.pid, signal.SIGTERM)
            time.sleep(3)
            os.killpg(p.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
        p.wait()
    reap(p)
    return fe_static_record("eslint", FE_LINT_IDENT, fe_static_settle(rc, timed_out, _log_text(h["log"]), mode), extra, int(time.time() - h["t0"]))


FE_LINT_TESTS_IDENT = "ESLint tests (frontend: npm run lint:tests = eslint tests, eslint.config.mjs + eslint-suppressions.json)"


def lint_tests_script(fe):
    """The branch's `lint:tests` npm script, or None (a branch older than ESLINT-TESTS-2730, or no package.json)."""
    try:
        pkg = json.loads((Path(fe) / "package.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    scripts = pkg.get("scripts") if isinstance(pkg, dict) else None
    return scripts.get("lint:tests") if isinstance(scripts, dict) else None


def lint_tests_cmd(cli, secs, heap_mb):
    """GATE-ESLINT-TESTS-2750: eslint over tests/ as its own process: the time budget (timeout -k), low priority, and the node heap cap -
    the same flags as the npm script lint:tests, called without npm so the budget and the cap belong to this step."""
    return ["timeout", "-k", "10", str(secs), "nice", "-n", "10", "node", f"--max-old-space-size={heap_mb}", str(cli), "tests",
            "--pass-on-unpruned-suppressions"]


def _lint_tests_spawn(fe, logd):
    cli = Path(fe) / "node_modules" / "eslint" / "bin" / "eslint.js"
    log = Path(logd) / "fe_static_eslint_tests.log"
    if log.exists():
        log.unlink()
    return {"proc": spawn(lint_tests_cmd(cli, FE_LINT_TESTS_SECS, FE_LINT_TESTS_HEAP_MB), fe, log), "t0": time.time(), "log": log}


def fe_lint_tests_start(wt, fe, logd, avail_mb=None):
    """GATE-ESLINT-TESTS-2750: start `lint:tests` in the background beside the src lint. Returns a handle, {"done": reason} when it cannot
    start, {"defer": ...} when the memory plan says it does not fit next to the running work (it is started at the collection point, after
    Playwright), or None when the checks are off / the branch has no lint:tests script. avail_mb: MemAvailable now (default: measured)."""
    if fe_static_skip(wt) or not lint_tests_script(fe):
        return None
    cli = Path(fe) / "node_modules" / "eslint" / "bin" / "eslint.js"
    if not (cli.is_file() and (Path(fe) / "node_modules" / "typescript-eslint").exists()):
        return {"done": "eslint / typescript-eslint are not in frontend/node_modules (npm ci of this package-lock.json installs them)"}
    avail = mem_budget_mb() if avail_mb is None else avail_mb
    if not lint_tests_fits(avail):
        print(f"fe_static: lint:tests deferred until Playwright is done ({avail} MB available, plan needs {MEM_LINT_TESTS_MB} MB + floor + slots)")
        return {"defer": True, "fe": fe, "logd": logd, "avail_mb": avail}
    return _lint_tests_spawn(fe, logd)


def fe_lint_tests_finish(h, extra):
    """Collect the tests lint (its own budget; a deferred one is started now). Records fe_static `eslint_tests`: exit 0 PASS, a finding
    FAIL, over its budget / not startable NOT_RUN (a FAIL under GATE_FE_STATIC=require)."""
    mode = fe_static_mode()
    if "done" in h:
        return fe_static_record("eslint_tests", FE_LINT_TESTS_IDENT, fe_static_settle(0, False, "", mode, not_run=h["done"]), extra)
    if h.get("defer"):
        h = _lint_tests_spawn(h["fe"], h["logd"])
    p = h["proc"]
    wait = max(5.0, min(FE_LINT_TESTS_SECS + 20 - (time.time() - h["t0"]), left()))
    timed_out = False
    try:
        rc = p.wait(timeout=wait)
    except subprocess.TimeoutExpired:
        timed_out, rc = True, 124
        try:
            os.killpg(p.pid, signal.SIGTERM)
            time.sleep(3)
            os.killpg(p.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):
            pass
        p.wait()
    reap(p)
    return fe_static_record("eslint_tests", FE_LINT_TESTS_IDENT, fe_static_settle(rc, timed_out, _log_text(h["log"]), mode), extra, int(time.time() - h["t0"]))


def resident_build_script(fe):
    """The branch's `build:resident` npm script, or None (a branch older than the residents' page, or no package.json)."""
    try:
        pkg = json.loads((Path(fe) / "package.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    scripts = pkg.get("scripts") if isinstance(pkg, dict) else None
    return scripts.get("build:resident") if isinstance(scripts, dict) else None


def build_resident(fe, logd):
    """GATE-BUILD-RESIDENT: `npm run build:resident` into frontend/dist-resident. Returns the bundle's absolute path (also kept in
    RESIDENT_BUNDLE for run_pw) or None. A previous run's dist-resident is removed first, so a failed build can never leave an older
    bundle for the specs to find; the folder is gitignored and this run's own."""
    RESIDENT_BUNDLE["dir"] = None
    ident = "npm run build:resident"
    if not resident_build_script(fe):
        count(RESIDENT_BUILD_CAT, "skipped")
        item(RESIDENT_BUILD_CAT, ident, "SKIPPED", "the branch has no build:resident script in frontend/package.json (no residents' page): nothing to build")
        return None
    out = Path(fe) / "dist-resident"
    shutil.rmtree(out, ignore_errors=True)
    log = Path(logd) / "build_resident.log"
    rc, to = run(RESIDENT_BUILD_CMD, fe, log, timeout=RESIDENT_BUILD_SECS)
    if rc == 0 and not to and (out / "index.html").is_file():
        count(RESIDENT_BUILD_CAT, "pass")
        RESIDENT_BUNDLE["dir"] = str(out.resolve())
        return RESIDENT_BUNDLE["dir"]
    why = f"timed out after {RESIDENT_BUILD_SECS} s" if to else (f"rc={rc}" if rc != 0 else "rc=0 but no dist-resident/index.html")
    count(RESIDENT_BUILD_CAT, "fail")
    item(RESIDENT_BUILD_CAT, ident, "FAIL", f"{why} (see build_resident.log): the residents' page specs would read the committed www-resident copy")
    return None


def compute_selection(wt, base):
    """select_tests.py (next to this script) on the worktree: base...HEAD. `base` is a ref name; origin/<base> is used when the
    worktree has no such local ref (the gate's worktree sees origin only)."""
    if str(HERE) not in sys.path:
        sys.path.insert(0, str(HERE))
    import select_tests
    ref = base
    if subprocess.run(["git", "-C", str(wt), "rev-parse", "--verify", "-q", f"{base}^{{commit}}"], capture_output=True).returncode != 0:
        ref = f"origin/{base}"
    return select_tests.select_diff(Path(wt), ref, "HEAD")


def backend_only(sel):
    """The backend file set of a selection, or None (full tier); notes the reduced category."""
    b = sel.get("backend") or {}
    if not sel or sel.get("error") or sel.get("full", {}).get("backend") or not b.get("dropped"):
        return None
    REDUCED_CATS["backend"] = f"{len(b['selected'])} of {b['total']} files"
    return set(b["selected"])


def filter_classification(cls, sel):
    """Keep only the selected spec files in every kind (rest / dev / fixture / pixel); notes the reduced categories."""
    f = sel.get("frontend") or {}
    if not sel or sel.get("error") or sel.get("full", {}).get("frontend") or not f.get("dropped"):
        return cls
    keep = set(f["selected"])
    for kind, cat in (("rest", "preview"), ("dev", "dev"), ("fixture", "fixture")):
        before = len(cls[kind])
        cls[kind] = {n: v for n, v in cls[kind].items() if n in keep}
        if len(cls[kind]) < before:
            REDUCED_CATS[cat] = f"{len(cls[kind])} of {before} spec files"
    cls["fixture_groups"] = {g: r2 for g, r in cls.get("fixture_groups", {}).items() if (r2 := {n: p for n, p in r.items() if n in cls["fixture"]})}
    before = len(cls["pixel"])
    cls["pixel"] = [n for n in cls["pixel"] if n in keep]
    if len(cls["pixel"]) < before:
        REDUCED_CATS["pixel"] = f"{len(cls['pixel'])} of {before} spec files"
    return cls


# ---------------------------------------------------------------- v2 schedule (GATESPEED-293): knobs and the backend shards
def knob(name, v1, v2, cast=int):
    """An integer/float knob: the environment wins, else the default of the active schedule (v1 = the 2.9.2 gate's value)."""
    raw = os.environ.get(name)
    if raw not in (None, ""):
        try:
            return cast(raw)
        except ValueError:
            pass
    return v2 if SCHEDULE == "v2" else v1


def _junit_file(classname):
    """'tests.test_x' / 'tests.test_x.TestY' -> 'test_x.py' (the backend tests are flat under tests/)."""
    parts = (classname or "").split(".")
    if parts and parts[0] == "tests":
        parts = parts[1:]
    return (parts[0] + ".py") if parts and parts[0] else ""


def junit_costs(path):
    """Seconds per test file from one pytest junit XML (setup + call + teardown, as pytest's default junit_duration_report)."""
    out = {}
    try:
        for _, el in ET.iterparse(str(path)):
            if el.tag == "testcase":
                f = _junit_file(el.get("classname", ""))
                try:
                    t = float(el.get("time") or 0)
                except ValueError:
                    t = 0.0
                if f:
                    out[f] = out.get(f, 0.0) + t
                el.clear()
    except (OSError, ET.ParseError):
        return {}
    return out


_BCOSTS = None


def backend_prior_costs():
    """Seconds per backend test file: the newest of the last 10 gates' backend_s*.xml wins per file, then the seed
    `backend_seconds` of gate_durations.json next to this script. {} when neither exists (the split then weighs by size)."""
    global _BCOSTS
    if _BCOSTS is not None:
        return _BCOSTS
    _BCOSTS = {}
    mine = f"gate_{TAG}_{STATE['sha']}.logs"
    roots = [RES] + ([Path(COSTS_DIR)] if COSTS_DIR and Path(COSTS_DIR).resolve() != RES.resolve() else [])
    dirs = sorted((d for r in roots if r.is_dir() for d in r.glob("gate_*.logs") if d.is_dir() and not (r == RES and d.name == mine)),
                  key=lambda d: d.stat().st_mtime, reverse=True)
    for d in dirs[:10]:
        costs = {}
        for xp in d.glob("backend_s*.xml"):
            for f, v in junit_costs(xp).items():
                costs[f] = costs.get(f, 0.0) + v
        for f, v in costs.items():
            if v > 0:
                _BCOSTS.setdefault(f, v)
    for f, v in (_seed().get("backend_seconds") or {}).items():
        if isinstance(v, (int, float)) and v > 0:
            _BCOSTS.setdefault(f, float(v))
    return _BCOSTS


def _seed():
    try:
        return json.loads((HERE / DURATIONS_NAME).read_text(encoding="utf-8"))
    except Exception:
        return {}


def backend_weights(files, costs):
    """{name: weight} of files = [(name, size_bytes)]: the recorded seconds, else the size times the median seconds-per-byte of the
    timed files, else the size (the v1 rule)."""
    ratios = sorted(costs[f] / s for f, s in files if f in costs and s > 0)
    rate = ratios[len(ratios) // 2] if ratios else None
    return {f: (costs[f] if f in costs else (s * rate if rate else float(s))) for f, s in files}


def split_backend(files, n, costs):
    """files = [(name, size_bytes)]. Longest-processing-time split into n shards: a file's weight is its recorded seconds, else
    its size times the median seconds-per-byte of the timed files, else its size (the v1 rule). Returns [(names, weight)]."""
    weight = backend_weights(files, costs)
    bins = [[0.0, i, []] for i in range(max(1, n))]
    for f in sorted(weight, key=lambda x: (-weight[x], x)):
        b = min(bins, key=lambda b: (b[0], b[1]))
        b[0] += weight[f]
        b[2].append(f)
    return [(sorted(b[2]), b[0]) for b in bins]


# GATE-ENGINE-2580: backend test files whose pytest process grows by hundreds of MB (the resident high-water mark of the 2.57 shard 5
# replay, docs/changes/GATE-RUN1-FIX-2571.md: +825 / +505 / +493 MB). Inside a balanced shard that memory stays held for the rest of
# the shard's hour, and the shard that drew all three (2.4 GB) was the one the OOM killer took. Each runs in a pytest process of its
# own (about a minute), which gives the memory back when the file ends. GATE_BACKEND_HEAVY="a.py,b.py" replaces the list, "0" / "off"
# / "none" turns it off.
HEAVY_BACKEND_DEFAULT = ("test_error_contract_inventory_2490.py", "test_request_strict_f123_2520.py", "test_doorwin2_calendar.py")


def heavy_backend_files():
    raw = os.environ.get("GATE_BACKEND_HEAVY")
    if raw is None:
        return set(HEAVY_BACKEND_DEFAULT)
    if raw.strip().lower() in ("", "0", "off", "none"):
        return set()
    return {os.path.basename(x.strip()) for x in raw.split(",") if x.strip()}


def plan_backend_shards(files, n, costs, heavy=None):
    """GATE-ENGINE-2580: the v2 shard plan - the n time-balanced shards of the other files (split_backend), then one shard per heavy
    file present in `files` (its own pytest process). Returns [(names, weight, alone)]; a balanced shard may be empty (skipped)."""
    heavy = heavy_backend_files() if heavy is None else set(heavy)
    alone = sorted(f for f, _ in files if f in heavy)
    rest = [(f, s) for f, s in files if f not in heavy]
    w = backend_weights(files, costs)
    parts = [(names, wt, False) for names, wt in (split_backend(rest, n, costs) if rest else [])]
    return parts + [([f], w[f], True) for f in alone]


SCRATCH_OWNER = "owner.json"   # inside every tmpfs scratch dir: which engine process made it (NIGHTLY-2331)


def _proc_start(pid):
    """The start time of a live process (field 22 of /proc/<pid>/stat, clock ticks since boot): None when it is not running,
    "" when it is running but /proc is not there to say when it started (not Linux). A pid that was reused has another start."""
    try:
        raw = Path(f"/proc/{int(pid)}/stat").read_text()
        return raw.rsplit(")", 1)[1].split()[19]
    except FileNotFoundError:
        if Path("/proc/self/stat").exists():
            return None   # Linux, no such process
    except (OSError, ValueError, IndexError):
        return ""         # unreadable: count it as alive
    if os.name != "posix":
        return ""         # no liveness probe here (os.kill(pid, 0) is a console event on Windows): alive
    try:
        os.kill(int(pid), 0)
    except ProcessLookupError:
        return None
    except (PermissionError, OSError, ValueError):
        pass
    return ""


def _newest_mtime(d, depth=2):
    """The newest mtime of `d` and its entries down to `depth` levels (sN/tmp_bN of a running shard change all the time)."""
    newest, level = 0.0, [d]
    for _ in range(depth + 1):
        nxt = []
        for p in level:
            try:
                newest = max(newest, p.lstat().st_mtime)
                if p.is_dir() and not p.is_symlink():
                    nxt.extend(p.iterdir())
            except OSError:
                pass
        level = nxt
    return newest


def scratch_is_stale(d, now=None):
    """True only for a scratch dir no running engine owns (NIGHTLY-2331). The 2026-11-01 nightly lost /dev/shm/smplwise-gate-main-*
    mid-run: every engine start swept EVERY smplwise-gate-* dir on the assumption that the locks keep engines apart, so any second
    engine start (another wrapper, a lane, a hand-started engine) deleted the running engine's shard basetemps. Now:
      * owner.json with a pid: stale only when that process is gone (or the pid was reused: another start time);
      * no owner.json (a dir of an engine older than this rule, or one killed before it wrote the file): stale only when nothing in
        it changed for GATE_TMPFS_STALE_MIN minutes (default 360; longer than any gate or nightly)."""
    now = time.time() if now is None else now
    try:
        meta = json.loads((d / SCRATCH_OWNER).read_text(encoding="utf-8"))
        pid = int(meta["pid"])
    except FileNotFoundError:
        meta = None
    except (OSError, ValueError, KeyError, TypeError):
        meta = None
    if meta is not None:
        start = _proc_start(pid)
        if start is None:
            return True
        return bool(start and meta.get("start") and str(meta["start"]) != start)
    stale_s = knob("GATE_TMPFS_STALE_MIN", 360, 360, float) * 60
    return now - _newest_mtime(d) > stale_s


def sweep_scratch(shm, keep=None):
    """Remove the smplwise-gate-* dirs under `shm` that no running engine owns; never `keep` (our own). Returns the removed paths."""
    removed = []
    for old in sorted(shm.glob("smplwise-gate-*")):
        if keep is not None and old == keep:
            continue
        if old.is_dir() and not old.is_symlink() and scratch_is_stale(old):
            shutil.rmtree(old, ignore_errors=True)
            removed.append(old)
    return removed


def tmpfs_root(tag):
    """A fresh directory on /dev/shm for the backend scratch, or None (no tmpfs, not writable, or under GATE_TMPFS_MIN_GB free).
    Leftovers of killed engines are swept first, but only dirs whose owner is gone (scratch_is_stale)."""
    shm = Path(os.environ.get("GATE_TMPFS_DIR", "/dev/shm"))
    try:
        st = os.statvfs(shm)
        sweep_scratch(shm)
        st = os.statvfs(shm)
        if st.f_bavail * st.f_frsize < knob("GATE_TMPFS_MIN_GB", 4, 4, float) * 1e9:
            return None
        d = Path(tempfile.mkdtemp(prefix=f"smplwise-gate-{tag}-", dir=str(shm)))
        write_scratch_owner(d, tag)
        return d
    except (OSError, AttributeError):
        return None


def write_scratch_owner(d, tag):
    """owner.json of a scratch dir: this engine's pid and start time (scratch_is_stale reads it)."""
    (d / SCRATCH_OWNER).write_text(json.dumps({"pid": os.getpid(), "start": _proc_start(os.getpid()) or "", "tag": tag,
                                                "created": int(time.time())}), encoding="utf-8")


def backend_cmd(names, logd, k, basetemp, v2, progress=None, junit=None):
    # -rfEs: the skip reasons too (FIX-GATE-2570, SA2-05 a: a product requirement that cannot be imported is found in them)
    # progress (GATE-OOM-2590): the `-p gate_shard_progress` arguments of progress_args(); junit: another XML name (a shard re-run's
    # XML must not match backend_s*.xml, which feeds the next gate's per-file costs)
    cmd = [PY, "-m", "pytest", "-o", "addopts=", "-q", "-p", "no:cacheprovider", "-rfEs", "--basetemp", str(basetemp)] + list(progress or []) + lane_pytest_args()
    if v2:   # per-file times for the next gate's split; a passed test's tmp_path is removed at its teardown
        cmd += ["-o", "tmp_path_retention_policy=failed", "--junitxml", str(junit or (logd / f"backend_s{k}.xml"))]
    return cmd + ["tests/" + x for x in names]


# ---------------------------------------------------------------- GATE-BACKEND-RECYCLE: a shard in several short pytest processes
# A backend shard used to be ONE pytest process over its ~460 files. Its resident memory is not given back between files: the 2.73 r2
# shards grew from ~100 MB to 2.8-3.3 GB over their ~65 min (2.70: up to 5.5 GB), and the memory plan held the Playwright pool at 2 of
# 10 slots for the first 54 minutes of a full gate (docs/changes/GATE-SPEED-ANALYSIS-2720.md, proposal 3 b). Now a shard of more than
# GATE_BACKEND_RECYCLE_FILES (v2: 100; v1 and 0: off) files runs as a short DRIVER process (RECYCLE_DRIVER, written next to the logs
# like the progress plugin) that starts the shard's segments - consecutive slices of its files, balanced by weight, at most that many
# files each - one after the other, each in a FRESH pytest process with exactly the engine's pytest command (its own --basetemp and
# junit XML backend_s<k>_r<i>.xml, which still feed the next gate's per-file costs), so the memory a segment grew by is given back
# when it ends. Same files, same order, same arguments: only the process boundaries move (a test that relied on state left by another
# FILE of the same shard would show up here; none is known - file order inside a shard is the name order, as before).
# For the engine the driver IS the shard (SHARD_PROCS, the guard's RSS of it and its children, the timeout, the kill): its log reads
# like one pytest run - every segment's output, then ONE summary line over all segments marked RECYCLE_MARK, printed only when every
# segment ended with a summary. A segment that dies (no summary, a signal, rc 137 / 143) ends the driver the same way and prints no
# total: the shard is "died" for backend_finish (shard_counts), the progress record's B lines tell which segments ever collected, and
# only the unfinished files are re-run alone (GATE-OOM-2590), the segments that never started included.
RECYCLE_MODULE = "gate_shard_recycle"
RECYCLE_MARK = "gate-recycle:"
RECYCLED = {}        # backend shard k -> {"plan", "state", "segments"} of a recycled shard of this run

RECYCLE_DRIVER = r'''"""GATE-BACKEND-RECYCLE: written by release_gate.py into <logs>/_gate_plugins and started as ONE backend shard
(`python gate_shard_recycle.py <plan.json>`). It runs the shard's pytest segments one after the other, each in its own process (the
memory a segment grows by is given back when it ends), and makes the shard log read like one pytest run:
  * before each segment: "B <segment> <file>..." into the progress record ($GATE_SHARD_PROGRESS), then the segment's pytest command
    exactly as the engine built it; its output goes to the shard log;
  * a segment that ends without a pytest summary, by a signal, or with rc 137 / 143 is a DEATH: no further segment runs, no total is
    printed, the driver ends the same way (the same signal, else the same rc) - the engine re-runs what did not finish;
  * after the last segment: ONE summary line over all segments, marked "gate-recycle:", and the exit code pytest would have given
    (the first rc other than 0 / 1 / 5; else 1 when a segment failed; else 5 when no segment collected a test; else 0);
  * <state.json> (rewritten after every segment): per segment its files, weight, pid, rc, wall, counts and peak resident memory.
Standard library only; it never imports pytest."""
import json
import os
import re
import signal
import subprocess
import sys
import time

MARK = "gate-recycle:"   # only on the driver's total line (the engine's RECYCLE_MARK)
INFO = "[gate-recycle]"  # the driver's own progress lines
SUMMARY = re.compile(r"\bin [\d.]+s\b")
WORDS = re.compile(r"(\d+) (passed|failed|skipped|errors?|xfailed|xpassed|deselected|warnings?)\b")
ORDER = ("failed", "passed", "skipped", "deselected", "xfailed", "xpassed", "warnings", "error")


def summary_of(text):
    """The counts of the last pytest summary line of `text` ({} for "no tests ran"); None when there is none."""
    for line in reversed(text.splitlines()):
        if MARK in line or not SUMMARY.search(line):
            continue
        found = WORDS.findall(line)
        if found or "no tests ran" in line:
            c = {}
            for n, w in found:
                key = "error" if w.startswith("error") else "warnings" if w.startswith("warning") else w
                c[key] = c.get(key, 0) + int(n)
            return c
    return None


def _pdeath():
    try:   # PR_SET_PDEATHSIG: a segment never outlives its driver (the engine kills the driver's group; this covers a lone kill)
        import ctypes
        ctypes.CDLL(None, use_errno=True).prctl(1, signal.SIGKILL)
    except Exception:
        pass


def run_segment(cmd):
    """(rc, pid, peak resident MB or None) of one segment process; rc < 0 = ended by that signal."""
    linux = sys.platform.startswith("linux")
    p = subprocess.Popen(cmd, preexec_fn=_pdeath if linux else None)
    if not hasattr(os, "wait4"):
        return p.wait(), p.pid, None
    while True:
        try:
            _, status, ru = os.wait4(p.pid, 0)
            break
        except InterruptedError:
            continue
    if hasattr(os, "waitstatus_to_exitcode"):
        rc = os.waitstatus_to_exitcode(status)
    else:
        rc = -os.WTERMSIG(status) if os.WIFSIGNALED(status) else os.WEXITSTATUS(status)
    p.returncode = rc
    kb = int(getattr(ru, "ru_maxrss", 0) or 0)
    peak = kb // 1024 if linux else kb // (1024 * 1024)   # Linux: KB, macOS: bytes
    return rc, p.pid, (peak or None)


def write_state(path, st):
    try:
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(st, f)
        os.replace(tmp, path)
    except OSError:
        pass


def progress_line(path, *parts):
    if not path:
        return
    try:
        with open(path, "a", encoding="utf-8") as f:
            f.write("\t".join(str(x).replace("\t", " ").replace("\r", " ").replace("\n", " ") for x in parts) + "\n")
    except OSError:
        pass


def word(k, n):
    if k == "error":
        return "error" if n == 1 else "errors"
    if k == "warnings":
        return "warning" if n == 1 else "warnings"
    return k


def main(plan_path):
    with open(plan_path, encoding="utf-8") as f:
        plan = json.load(f)
    segs, log, state = plan["segments"], plan.get("log") or "", plan["state"]
    prog = os.environ.get("GATE_SHARD_PROGRESS") or ""
    t0 = time.time()
    st = {"shard": plan.get("shard"), "complete": False, "rc": None, "died": None, "segments": [], "started": round(t0, 1)}
    total, rcs, n = {}, [], len(segs)
    for i, seg in enumerate(segs, 1):
        files = seg.get("files") or []
        print(f"{INFO} segment {i}/{n}: {len(files)} file(s), ~{float(seg.get('weight') or 0):.0f} s expected, a fresh pytest process", flush=True)
        progress_line(prog, "B", i, *files)
        try:
            off = os.path.getsize(log) if log else 0
        except OSError:
            off = 0
        start = time.time()
        rc, pid, peak = run_segment(seg["cmd"])
        text = ""
        if log:
            try:
                with open(log, "rb") as f:
                    f.seek(off)
                    text = f.read().decode("utf-8", "replace")
            except OSError:
                text = ""
        c = summary_of(text)
        died = c is None or rc < 0 or rc in (137, 143)
        st["segments"].append({"i": i, "files": len(files), "weight": seg.get("weight"), "pid": pid, "rc": rc,
                               "wall_s": round(time.time() - start, 1), "start": round(start, 1), "maxrss_mb": peak,
                               "counts": c or {}, "summary": c is not None})
        rcs.append(rc)
        if died:
            st.update(rc=rc, died=i, wall_s=round(time.time() - t0, 1))
            write_state(state, st)
            print(f"{INFO} segment {i}/{n} ended without a pytest summary (rc={rc}): the shard stops here and prints no total", flush=True)
            if rc < 0:
                try:
                    signal.signal(-rc, signal.SIG_DFL)
                    os.kill(os.getpid(), -rc)
                    time.sleep(5)
                except (OSError, ValueError):
                    pass
                sys.exit(128 - rc)
            sys.exit(rc or 3)
        for k, v in c.items():
            total[k] = total.get(k, 0) + v
        write_state(state, st)
        print(f"{INFO} segment {i}/{n} done (rc={rc}, {st['segments'][-1]['wall_s']:.0f} s wall"
              + (f", peak {peak} MB" if peak else "") + ")", flush=True)
    bad = [r for r in rcs if r not in (0, 1, 5)]
    rc = bad[0] if bad else 1 if 1 in rcs else 5 if (rcs and all(r == 5 for r in rcs)) else 0
    parts = [f"{total[k]} {word(k, total[k])}" for k in ORDER if total.get(k)]
    secs = time.time() - t0
    print((", ".join(parts) or "no tests ran") + f" in {secs:.2f}s {MARK} {n} pytest processes of at most "
          f"{plan.get('max_files')} files, one after the other", flush=True)
    st.update(complete=True, rc=rc, wall_s=round(secs, 1), counts=total)
    write_state(state, st)
    sys.exit(rc)


if __name__ == "__main__":
    main(sys.argv[1])
'''


def recycle_files():
    """GATE-BACKEND-RECYCLE: the most files one backend pytest process runs (GATE_BACKEND_RECYCLE_FILES; v2 100, v1 0 = off)."""
    return max(0, knob("GATE_BACKEND_RECYCLE_FILES", 0, 100))


def backend_segments(names, wmap=None, max_files=None):
    """GATE-BACKEND-RECYCLE: a shard's files `names` (in its order) cut into ceil(len / max_files) consecutive segments, never more
    than max_files (default recycle_files()) files each, whose LARGEST weight (wmap: file -> expected seconds; none known: by count)
    is as small as possible - the shard reserves the memory of its largest segment. Every file exactly once, in order. A shard of at
    most max_files files (or max_files 0) is one segment: it is not recycled."""
    names = list(names)
    mf = recycle_files() if max_files is None else int(max_files)
    if not names:
        return []
    if mf <= 0 or len(names) <= mf:
        return [names]
    ws = [max(0.0, float((wmap or {}).get(x) or 0.0)) for x in names]
    if sum(ws) <= 0:
        ws = [1.0] * len(names)
    nseg = -(-len(names) // mf)

    def pack(cap):   # the longest prefixes under both limits; the fewest segments for this cap (greedy is optimal here)
        segs, cur, cw = [], [], 0.0
        for x, w in zip(names, ws):
            if cur and (len(cur) >= mf or cw + w > cap + 1e-9):
                segs.append(cur)
                cur, cw = [], 0.0
            cur.append(x)
            cw += w
        segs.append(cur)
        return segs

    lo, hi = max(ws), sum(ws)
    best = pack(hi)   # by count alone: exactly nseg segments
    for _ in range(64):   # the least cap that still packs into nseg segments
        if hi - lo <= 1e-6 * max(1.0, hi):
            break
        mid = (lo + hi) / 2.0
        s = pack(mid)
        if len(s) <= nseg:
            best, hi = s, mid
        else:
            lo = mid
    if len(pack(lo)) <= nseg:
        best = pack(lo)
    return best


def chunk_weights(parts, wmap, max_files=None):
    """GATE-BACKEND-RECYCLE: per shard of plan_backend_shards() the weight of its largest segment (None: it runs as one process)."""
    out = []
    for names, _, alone in parts:
        segs = [] if alone else backend_segments(names, wmap, max_files)
        out.append(max(sum(float(wmap.get(f) or 0.0) for f in s) for s in segs) if len(segs) > 1 else None)
    return out


def recycle_state_path(logd, k):
    return Path(logd) / f"backend_s{k}.recycle.json"


def recycle_state(logd, k):
    """The driver's record of recycled shard k (None: none written - it did not start, or died before its first segment ended)."""
    try:
        return json.loads(recycle_state_path(logd, k).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def recycle_command(k, segs, logd, base, progress, log):
    """GATE-BACKEND-RECYCLE: the driver command of shard k - its segments' pytest commands (backend_cmd, each its own basetemp and junit
    XML) in a plan next to the logs - or None when the driver or the plan cannot be written (the shard then runs as one process)."""
    try:
        d = Path(logd) / "_gate_plugins"
        d.mkdir(exist_ok=True)
        drv = d / f"{RECYCLE_MODULE}.py"
        if not drv.exists() or drv.read_text(encoding="utf-8") != RECYCLE_DRIVER:
            drv.write_text(RECYCLE_DRIVER, encoding="utf-8")
        segments = [{"files": ["tests/" + x for x in s], "weight": round(sum(FILE_WEIGHT.get(x, 0.0) for x in s), 1),
                     "cmd": [str(c) for c in backend_cmd(s, logd, k, Path(base) / f"tmp_b{k}_r{i}", True, progress=progress,
                                                         junit=Path(logd) / f"backend_s{k}_r{i}.xml")]}
                    for i, s in enumerate(segs, 1)]
        pp = Path(logd) / f"backend_s{k}.recycle_plan.json"
        pp.write_text(json.dumps({"shard": k, "log": str(log), "state": str(recycle_state_path(logd, k)), "max_files": recycle_files(),
                                  "segments": segments}), encoding="utf-8")
        with contextlib.suppress(OSError):
            recycle_state_path(logd, k).unlink()
    except OSError:
        return None
    RECYCLED[k] = {"plan": str(pp), "state": str(recycle_state_path(logd, k)), "segments": len(segs)}
    return [PY, str(drv), str(pp)]


def recycle_done(text):
    """True when the last pytest summary line of a recycled shard's log is the driver's total (printed only after its last segment)."""
    for line in reversed(text.splitlines()):
        if re.search(r"\bin [\d.]+s", line) and (re.search(r"\b(passed|failed|errors?|skipped|deselected|xfailed|xpassed)\b", line)
                                                 or "no tests ran" in line):
            return RECYCLE_MARK in line
    return False


def shard_counts(k, text):
    """parse_pytest() of shard k's log; GATE-BACKEND-RECYCLE: a recycled shard whose log does not end with the driver's total has no
    summary ({}: it died - a segment's own summary is never the shard's)."""
    c, fails = parse_pytest(text)
    if k in RECYCLED and not recycle_done(text):
        c = {}
    return c, fails


def attach_recycle_records(shards, logd):
    """GATE-BACKEND-RECYCLE / GATE-MEM-RECAL: each recycled shard's driver record into the report's shard plan - per segment its files,
    weight, pid, rc, wall and peak resident memory (`ran` False for a segment that never started) - the next gates' calibration."""
    for x in shards or []:
        k = x.get("shard")
        if k not in RECYCLED:
            continue
        st = recycle_state(logd, k) or {}
        done = st.get("segments") or []
        segs = x.setdefault("segments", [])
        for i, row in enumerate(segs):
            s = done[i] if i < len(done) else None
            if s is None:
                row["ran"] = False
                continue
            row.update(ran=True, pid=s.get("pid"), rc=s.get("rc"), wall_s=s.get("wall_s"), maxrss_mb=s.get("maxrss_mb"),
                       peak_mb=s.get("maxrss_mb"), counts=s.get("counts") or {})
        x["recycle"] = {"complete": bool(st.get("complete")), "rc": st.get("rc"), "died_in_segment": st.get("died"),
                        "wall_s": st.get("wall_s")}


def backend_start_v2(wt, logd, n, shm=None, only=None):
    """The v2 shards: the same pytest command as v1 (plus junit XML and the tmp_path retention), n shards balanced by time.
    With `shm` the basetemp and TMPDIR of every shard live there (one filesystem, as /tmp and the home are on the runner).
    GATE-BACKEND-RECYCLE: a balanced shard of more than GATE_BACKEND_RECYCLE_FILES files runs as the recycle driver (its segments one
    after the other, each a fresh pytest process with this same command); its plan row lists the segments and its largest one."""
    bd = wt / "smplwise_vms" / "backend"
    files = [(os.path.basename(f), os.path.getsize(f)) for f in sorted(glob.glob(str(bd / "tests" / "test_*.py")))]
    costs = backend_prior_costs()
    BACKEND_FULL_WEIGHT[0] = sum(backend_weights(files, costs).values())   # GATE-MEM-2630: a shard's memory share is of the WHOLE suite
    if only is not None:
        files = [(f, s) for f, s in files if f in only]
    parts = plan_backend_shards(files, n, costs)   # GATE-ENGINE-2580: the heavy files each in a process of their own
    FILE_WEIGHT.update(backend_weights(files, costs))   # GATE-OOM-2590: a killed shard's re-run time estimate
    rmax = recycle_files()
    procs, plan = [], []
    for k, (names, w, alone) in enumerate(parts, 1):
        if not names:
            continue
        pargs, env = progress_args(logd, f"s{k}")   # GATE-OOM-2590: a killed shard says which files it finished
        base = logd
        if shm:
            base = shm / f"s{k}"
            (base / "tmp").mkdir(parents=True, exist_ok=True)
            env["TMPDIR"] = str(base / "tmp")
        log = logd / f"backend_s{k}.log"
        SHARD_FILES[k] = list(names)   # FIX-GATE-2570 (CD2-01): a crashed / timed-out shard names its files
        row = {"shard": k, "files": len(names), "weight": round(w, 1), **({"alone": names[0]} if alone else {})}
        segs = [list(names)] if alone else backend_segments(names, FILE_WEIGHT, rmax)
        cmd = recycle_command(k, segs, logd, base, pargs, log) if len(segs) > 1 else None
        if cmd is None:
            cmd = backend_cmd(names, logd, k, base / f"tmp_b{k}", True, progress=pargs)
        else:
            sw = [round(sum(FILE_WEIGHT.get(x, 0.0) for x in s), 1) for s in segs]
            row.update(segments=[{"files": len(s), "weight": x} for s, x in zip(segs, sw)], chunk_weight=max(sw), recycle_files=rmax)
        p = spawn(cmd, bd, log, env=env)
        SHARD_PROCS[k] = (p, log)
        procs.append((k, p, log))
        plan.append(row)
    return procs, len(files), plan


def last_backend_seconds():
    """Summed pytest wall seconds of the newest gate's shards ('in 9051.15s'), else the seed's backend_shard_seconds_total."""
    dirs = sorted((d for d in RES.glob("gate_*.logs") if d.is_dir() and list(d.glob("backend_s*.log"))) if RES.is_dir() else [],
                  key=lambda d: d.stat().st_mtime, reverse=True)
    for d in dirs[:1]:
        tot = 0.0
        for lg in d.glob("backend_s*.log"):
            m = re.findall(r" in ([\d.]+)s", lg.read_text(errors="replace"))
            tot += float(m[-1]) if m else 0.0
        if tot:
            return tot, d.name
    v = _seed().get("backend_shard_seconds_total")
    return (float(v), "gate_durations.json") if isinstance(v, (int, float)) else (0.0, "")


# ---------------------------------------------------------------- spec classification
DEV_HDR = re.compile(r"needs? the vite dev|on the vite dev|drives the app on the vite dev", re.I)
SRC_IMPORT = re.compile(r"""['"`]/src['"`/]""")
ALL_PROJECTS = ["desktop", "tablet", "mobile"]
TABLET_ALLOWLIST_NAME = "gate_tablet_allowlist.json"   # in frontend/tests of the tested branch (E4): evidence specs reviewed as not needing 1024
TABLET_FULL = os.environ.get("GATE_TABLET_FULL") == "1"   # nightly: every project for every spec, the allowlist is ignored


def tablet_skip_set(fe):
    """Names of evidence specs reviewed as 'desktop + mobile is enough' (E4). Empty when the file is missing/invalid or in a
    GATE_TABLET_FULL run (the nightly): then nothing changes, every spec keeps the tablet project."""
    if TABLET_FULL:
        return set()
    try:
        d = json.loads((fe / "tests" / TABLET_ALLOWLIST_NAME).read_text(encoding="utf-8"))
        keep = set(d.get("tablet", []))
        return {n for n in d.get("desktop_mobile", []) if n.startswith("evidence-") and n not in keep}
    except (OSError, ValueError, AttributeError):
        return set()


def header_comments(header):
    """Only the comment text of a spec header: // lines and /* ... */ blocks (code lines are ignored).
    GATE-ONEPROJECT-2480: a skip message in code ('one project runs the whole sweep') must not count as the marker."""
    out, inblock = [], False
    for ln in header.splitlines():
        s = ln.strip()
        if inblock:
            out.append(s.split("*/")[0] if "*/" in s else s)
            inblock = "*/" not in s
        elif s.startswith("//"):
            out.append(s)
        elif s.startswith("/*"):
            out.append(s.split("*/")[0] if "*/" in s[2:] else s)
            inblock = "*/" not in s[2:]
    return "\n".join(out)


SCAN_READ = re.compile(r"readdirSync|ls-files")                               # reads the source tree (gate2_select.TREE_SCAN_FE_RE)
SCAN_NAMED = re.compile(r"readFileSync")                                       # reads source files by their names
SCAN_PAGE = re.compile(r"\(\s*\{[^}]*\b(?:page|browser|context)\b")            # a test with a browser fixture


def scans_source(name, text):
    """GATE-SHORTER-2780: a unit spec that only reads the source (a lint written as a test: a missing English text, a browser dialog).
    It costs seconds and needs no page. 2 = it reads the whole tree, any change can turn it red; 1 = it reads files by name; 0 = neither."""
    if not name.startswith("unit-") or SCAN_PAGE.search(text):
        return 0
    return 2 if SCAN_READ.search(text) else 1 if SCAN_NAMED.search(text) else 0


def classify(fe, tier):
    out = {"rest": {}, "dev": {}, "fixture": {}, "pixel": [], "fixture_other": {}, "tablet_dropped": [], "fixture_groups": {}}
    no_tablet = tablet_skip_set(fe)
    fx_groups = fixture_groups(fe) if tier == "L" else {}
    fx_gate = {n for g in fx_groups.values() for n in g["specs"]}
    # top level only: tests/archive/ (retired specs, GATELANES-297) and tests/helpers/ are never classified
    for f in sorted((fe / "tests").glob("*.spec.ts")):
        if tier == "S" and not f.name.startswith("unit-"):
            continue
        text = f.read_text(errors="replace")
        if LANE and LANE_TAG not in text:   # the timing lane: only the files with a tagged test
            continue
        header = "\n".join(text.splitlines()[:70])
        flags = list(dict.fromkeys(re.findall(r"--project=(desktop|tablet|mobile)", header)))
        # comments only (GATE-ONEPROJECT-2480), whole words (GATE-REDS-2660: "the phone project" is not "one project")
        one = re.search(r"\bone project\b", header_comments(header), re.I) is not None
        workers1 = "--workers=1" in header
        fixtures = re.findall(r"fixtures/(\w+)\.py", header)
        dev = bool(DEV_HDR.search(header) and "fresh build" not in header) or bool(SRC_IMPORT.search(text))
        if f.name in fx_gate:
            kind, projs = "fixture", (flags or ALL_PROJECTS)
        elif dev:
            kind, projs = "dev", (flags or ["desktop"])
            if one:
                projs = projs[:1]
        else:
            kind = "rest"
            projs = (flags[:1] or ["desktop"]) if one else ALL_PROJECTS
            if f.name in no_tablet and not flags and not one:   # E4: reviewed, desktop + mobile is enough (a header --project= wins)
                projs = [p for p in ALL_PROJECTS if p != "tablet"]
                out["tablet_dropped"].append(f.name)
        if fixtures and f.name not in fx_gate:
            out["fixture_other"][f.name] = fixtures[0]
        if "toHaveScreenshot(" in text and not LANE and not (VISUAL and f.name == "visual-matrix.spec.ts"):  # the visual step owns that spec
            out["pixel"].append(f.name)
        out[kind][f.name] = {"projects": projs, "workers1": workers1, "one": one}
        if kind == "rest" and scans_source(f.name, text):
            out[kind][f.name]["scan"] = scans_source(f.name, text)   # GATE-SHORTER-2780: the static round
    # the fixture lane: per group, its specs that exist here with the group's projects (the JSON's list wins, else the header's)
    for gname, g in fx_groups.items():
        runs = {n: list(s.get("projects") or out["fixture"][n]["projects"]) for n, s in g["specs"].items() if n in out["fixture"]}
        if runs:
            out["fixture_groups"][gname] = runs
    out["fixture_defs"] = fx_groups
    return out


def collect_pw(json_path):
    """Parse the Playwright JSON report into [{file,line,project,title,status,error}]; None when there is no report."""
    try:
        d = json.loads(Path(json_path).read_text())
    except Exception:
        return None
    rows = []

    def walk(suite, path):
        t = path + ([suite["title"]] if suite.get("title") and not suite["title"].endswith((".ts", ".js")) else [])
        for sp in suite.get("specs", []):
            for tst in sp.get("tests", []):
                res = tst.get("results") or [{}]
                last = res[-1]
                st = tst.get("status")
                err = ""
                if st == "unexpected":
                    e = (last.get("error") or {}).get("message", "") or ((last.get("errors") or [{}])[0].get("message", ""))
                    e = re.sub(r"\x1b\[[0-9;]*m", "", e).strip()
                    err = e.splitlines()[0][:200] if e else str(last.get("status") or "failed")
                ann = [a.get("type") for a in tst.get("annotations", [])]
                rows.append({"file": os.path.basename(sp.get("file", "")), "line": sp.get("line"), "project": tst.get("projectName"),
                             "title": " > ".join(x for x in t + [sp.get("title", "")] if x), "status": st, "error": err,
                             "norun": st == "skipped" and "skip" not in ann and "fixme" not in ann})
        for s in suite.get("suites", []):
            walk(s, t)

    for s in d.get("suites", []):
        walk(s, [])
    return rows


def pw_load_errors(json_path):
    """Top-level errors of a Playwright JSON report (load/transpile failures, global setup errors): a list of one-line messages."""
    try:
        d = json.loads(Path(json_path).read_text())
    except Exception:
        return []
    out = []
    for e in d.get("errors") or []:
        m = re.sub(r"\x1b\[[0-9;]*m", "", (e or {}).get("message", "") or str(e)).strip()
        out.append(m.splitlines()[0][:160] if m else "unknown error")
    return out


def file_arg(name, line=None):
    return "tests/" + name.replace(".", "\\.") + (f":{line}" if line else "$")


def run_pw(fe, specs, projects, base_url, logd, label, env=None, workers=None, grep=None, grep_invert=None, line_args=None, timeout=None, until=None):
    jp = logd / f"pw_{label}.json"
    if specs is not None and line_args is None:   # FIX-GATE-2570 (CD2-01): a failed process names the specs it owned (union per label)
        with _LOCK:
            PROC_FILES.setdefault(label, set()).update(os.path.basename(str(x)) for x in specs)
    if jp.exists():
        jp.unlink()
    grep, grep_invert = lane_grep(grep, grep_invert)   # GATELANES-297: every run of a gate leaves the timing lane out
    e = {"SW_BASE_URL": base_url, "PLAYWRIGHT_JSON_OUTPUT_NAME": str(jp),
         # GATE-BUILD-RESIDENT: this run's residents' bundle; "" (not built) also hides a value inherited from the shell
         "SW_RESIDENT_BUNDLE": RESIDENT_BUNDLE["dir"] or ""}
    e.update(env or {})
    cmd = ["npx", "playwright", "test"] + (line_args if line_args is not None else [file_arg(s) for s in specs])
    cmd += [f"--project={p}" for p in projects] + [f"--workers={workers or PW_WORKERS}", "--reporter=list,json"]
    if grep:
        cmd += ["-g", grep]
    if grep_invert:
        cmd += ["--grep-invert", grep_invert]
    rc, to = run(cmd, fe, logd / f"pw_{label}.log", env=e, timeout=timeout, until=until)
    return collect_pw(jp), rc, to


def ident_of(r):
    return f"{r['file']}:{r['line']} [{r['project']}] {r['title']}"


def setup_flake_self_skip(r, r2, rows, rows2):
    """GATE-SETUP-FLAKE-2560: a beforeAll/setup failure is pinned by Playwright to the first test of its group, which may be a test that
    skips itself on this project (a desktop-only test failing on mobile). The alone-rerun then passes the setup and that test skips.
    True only when the pinned test's rerun is a self-skip (not a "did not run") AND every other test of the same file/project is
    positively green (its rerun result when it was rerun, else its first-run result) with at least one real pass: a skip is never
    counted as a pass, the case is FLAKY with a note. A failing or unverified neighbour keeps it a failure."""
    if r2 is None or r2["status"] != "skipped" or r2.get("norun"):
        return False
    again = {(x["file"], x["line"], x["title"]): x for x in (rows2 or []) if x["project"] == r["project"]}
    others, passed = 0, 0
    for x in rows:
        if x["file"] != r["file"] or x["project"] != r["project"] or (x["line"], x["title"]) == (r["line"], r["title"]):
            continue
        y = again.get((x["file"], x["line"], x["title"]), x)
        if y["status"] in ("expected", "flaky"):
            passed += 1
        elif y["status"] == "skipped" and not y.get("norun"):
            pass
        else:
            return False
        others += 1
    return others > 0 and passed > 0


def job_files(j):
    """FIX-GATE-2570 (CD2-01): the spec files of a pool job (None when it has none: the --after re-run then takes the full side)."""
    return list(j["names"]) if j.get("names") else None


def settle(cat, rows, rc, to, fe, logd, base_url, retry_env, label):
    """Count a Playwright result set: known / retry once alone / flaky / fail. A test that "did not run" because an earlier test
    of its serial group failed is never counted as skipped: its file is re-run alone with the failed one."""
    own = sorted(PROC_FILES[label]) if PROC_FILES.get(label) else None   # FIX-GATE-2570 (CD2-01): None -> full side on --after
    if rows is None:
        count(cat, "fail")
        item(cat, f"{label}: no report", "FAIL", "Playwright produced no JSON report" + (" (timeout)" if to else f" (rc={rc})") + f"; see pw_{label}.log", files=own)
        return
    # FALSE-GREEN GUARDS: an empty or error-carrying report is never "nothing failed"
    lerrs = pw_load_errors(logd / f"pw_{label}.json")
    if lerrs:
        count(cat, "fail")
        item(cat, f"{label}: load error", "FAIL", f"{len(lerrs)} load/transpile error(s) in the Playwright report, first: {lerrs[0]}; see pw_{label}.log", files=own)
    if to:
        count(cat, "fail")
        item(cat, f"{label}: timeout", "FAIL", f"Playwright hit the time limit (rc={rc}); the report is incomplete; see pw_{label}.log", files=own)
    elif not rows:
        count(cat, "fail")
        item(cat, f"{label}: zero tests", "FAIL", f"Playwright reported 0 tests (rc={rc}); a process that runs nothing is not a pass; see pw_{label}.log", files=own)
    elif rc not in (0, 1):
        count(cat, "fail")
        item(cat, f"{label}: exit code", "FAIL", f"Playwright exited with rc={rc} (not 0/1); see pw_{label}.log", files=own)
    elif rc == 1 and not lerrs and not any(r["status"] == "unexpected" for r in rows):
        count(cat, "fail")
        item(cat, f"{label}: exit code", "FAIL", "Playwright exited with rc=1 but reported no failed test; see pw_{label}.log", files=own)
    elif all(r["status"] == "skipped" and not r.get("norun") for r in rows):
        # FIX-GATE-2570 (CD2-03): every test skipped itself - the process ran nothing. A fixture / pixel process exists to run its
        # tests with its environment (a wrong pw_env makes the specs skip on SW_LIVE !== '1'): a FAIL, like zero tests.
        if cat in ALL_SKIPPED_FAIL_CATS:
            count(cat, "fail")
            item(cat, f"{label}: all skipped", "FAIL", f"all {len(rows)} test(s) skipped (rc={rc}): zero tests ran, a process that runs "
                 f"nothing is not a pass (check the group's pw_env / fixture env); see pw_{label}.log", files=own)
        else:
            item(cat, f"{label}: all skipped", "SKIPPED_ALL", f"all {len(rows)} test(s) of this process skipped themselves (rc={rc}); "
                 f"allowed in {cat} (environment-gated specs); see pw_{label}.log")
    failed, norun, known_files = [], [], set()
    for r in rows:
        if r["status"] == "skipped":
            if r.get("norun"):
                norun.append(r)
            else:
                count(cat, "skipped")
        elif r["status"] == "expected":
            count(cat, "pass")
        elif r["status"] == "flaky":
            count(cat, "flaky"); item(cat, ident_of(r), "FLAKY", "Playwright's own retry passed")
        else:
            kr = known_reason("playwright", file=r["file"], line=r["line"], project=r["project"], title=r["title"])
            if kr:
                count(cat, "known"); item(cat, ident_of(r), "KNOWN", kr)
                known_files.add((r["file"], r["project"]))
            else:
                failed.append(r)
    pend = []
    for r in norun:
        if (r["file"], r["project"]) in known_files:
            count(cat, "skipped"); item(cat, ident_of(r), "SKIPPED_NOT_RUN", "an earlier test of its serial group failed (known issue)")
        else:
            pend.append(r)
    if not failed and not pend:
        return
    if left() < 180:
        for r in failed:
            count(cat, "fail"); item(cat, ident_of(r), "FAIL", r["error"] + " (no time left to retry)")
        for r in pend:
            count(cat, "fail"); item(cat, ident_of(r), "FAIL", "did not run (no time left to retry)")
        return
    whole = {(r["file"], r["project"]) for r in pend}
    byproj = {}
    for r in failed + pend:
        byproj.setdefault(r["project"], []).append(r)
    for proj, lst in byproj.items():
        args = sorted({file_arg(r["file"]) if (r["file"], proj) in whole else file_arg(r["file"], r["line"]) for r in lst})
        rows2, rc2, to2 = run_pw(fe, None, [proj], base_url, logd, f"{label}_retry_{proj}", env=retry_env, workers=1, line_args=args, timeout=min(1500, left()))
        # keyed by title too: parametrized tests (one test() in a loop: four skins, three screens) share file:line, and a
        # (file, line) key let the last sibling's result (usually a pass) stand for all of them - a real failure became "flaky"
        res2 = {(r2["file"], r2["line"], r2["title"]): r2 for r2 in (rows2 or [])}
        for r in lst:
            r2 = res2.get((r["file"], r["line"], r["title"]))
            good = r2 is not None and r2["status"] in ("expected", "flaky")
            if r in pend:
                if good:
                    count(cat, "pass")
                elif r2 is not None and r2["status"] == "skipped" and not r2.get("norun"):
                    count(cat, "skipped")
                else:
                    count(cat, "fail"); item(cat, ident_of(r), "FAIL", "did not run in the full run (a serial group stopped) and not verified alone: " + (r2["error"] if r2 and r2["error"] else "no result"))
            elif setup_flake_self_skip(r, r2, rows, rows2):
                count(cat, "flaky"); item(cat, ident_of(r), "FLAKY", "setup failure (" + r["error"][:120] + "), rerun green, test self-skips on this project")
            elif good:
                count(cat, "flaky"); item(cat, ident_of(r), "FLAKY", "failed in the full run (" + r["error"][:120] + "), passed alone")
            elif r2 is None and (to2 or rows2 is None):
                # the retry process was stopped (time budget) or wrote no report: nothing was verified, say so (0.1.162 gate said "failed again")
                count(cat, "fail"); item(cat, ident_of(r), "FAIL", r["error"] + " (retry alone not completed: " + ("time limit" if to2 else f"no report, rc={rc2}") + ")")
            else:
                count(cat, "fail"); item(cat, ident_of(r), "FAIL", r["error"] + " (failed again alone)")


def group_by_run(table):
    g = {}
    for name, v in table.items():
        key = (tuple(sorted(v["projects"], key=ALL_PROJECTS.index)), v["workers1"])
        g.setdefault(key, []).append(name)
    return g


_COSTS = None
_PCOSTS = None    # GATE-SPEED-2550: {spec file: {project: seconds}} from the same reports (the heavy-unit split of plan_pw_jobs)
_PXWALL = None    # GATE-SPEED-2550: {pixel spec file: wall seconds of its own Playwright process} (pw_pixel_*.json stats.duration)


def pw_report_costs(rep):
    """({file: seconds}, {file: {project: seconds}}) of one Playwright JSON report: every result's duration (retries of the same
    report included, as prior_costs() always counted them), summed per spec file and per spec file and project."""
    costs, pcosts = {}, {}

    def walk(s):
        for sp in s.get("specs", []):
            f = os.path.basename(sp.get("file", ""))
            for t in sp.get("tests", []):
                v = sum((r.get("duration") or 0) for r in t.get("results", [])) / 1000.0
                costs[f] = costs.get(f, 0.0) + v
                p = t.get("projectName") or ""
                if p:
                    pp = pcosts.setdefault(f, {})
                    pp[p] = pp.get(p, 0.0) + v
        for c in s.get("suites", []):
            walk(c)
    for s in rep.get("suites", []):
        walk(s)
    return costs, pcosts


def pixel_report_wall(rep):
    """(spec file, wall seconds) of a pixel job's report (one Playwright process per pixel spec file): stats.duration, the process
    wall time including its start-up, which is what the pixel job really spends per file. (None, 0.0) when the report has neither."""
    files = set()

    def walk(s):
        for sp in s.get("specs", []):
            if sp.get("file"):
                files.add(os.path.basename(sp["file"]))
        for c in s.get("suites", []):
            walk(c)
    for s in rep.get("suites", []):
        if s.get("file"):
            files.add(os.path.basename(s["file"]))
        walk(s)
    try:
        wall = float((rep.get("stats") or {}).get("duration") or 0) / 1000.0
    except (TypeError, ValueError):
        wall = 0.0
    return (next(iter(files)) if len(files) == 1 else None), wall


def prior_costs():
    """Seconds per spec file from the earlier gates' Playwright reports (summed over tests and projects, the retry reports
    excluded; per file the newest gate that ran it wins, the last 10 gates are read): the weights the `--workers=1` chunks are
    balanced by. Files no gate has timed fall back to gate_durations.json next to this script (a committed seed, refreshed after
    each release). {} when there is neither. GATE-SPEED-2550: the same pass fills _PCOSTS (per project) and _PXWALL (the wall of
    each pixel spec file's own process, pw_pixel_*.json; seed fallback `pixel_seconds`)."""
    global _COSTS, _PCOSTS, _PXWALL
    if _COSTS is not None:
        if _PCOSTS is None:
            _PCOSTS = {}
        if _PXWALL is None:
            _PXWALL = {}
        return _COSTS
    _COSTS, _PCOSTS, _PXWALL = {}, {}, {}
    mine = f"gate_{TAG}_{STATE['sha']}.logs"
    roots = [RES] + ([Path(COSTS_DIR)] if COSTS_DIR and Path(COSTS_DIR).resolve() != RES.resolve() else [])
    dirs = sorted((d for r in roots for d in r.glob("gate_*.logs") if d.is_dir() and not (r == RES and d.name == mine)),
                  key=lambda d: d.stat().st_mtime, reverse=True)
    for d in dirs[:10]:
        costs, pcosts, pxwall = {}, {}, {}
        for jp in d.glob("pw_*.json"):
            if "_retry_" in jp.name:
                continue
            try:
                rep = json.loads(jp.read_text())
            except Exception:
                continue
            c1, p1 = pw_report_costs(rep)
            for f, v in c1.items():
                costs[f] = costs.get(f, 0.0) + v
            for f, pp in p1.items():
                dst = pcosts.setdefault(f, {})
                for p, v in pp.items():
                    dst[p] = dst.get(p, 0.0) + v
            if jp.name.startswith("pw_pixel_"):
                f, wall = pixel_report_wall(rep)
                if f and wall > 0:
                    pxwall[f] = pxwall.get(f, 0.0) + wall
        for f, v in costs.items():
            _COSTS.setdefault(f, v)
        for f, v in pcosts.items():
            _PCOSTS.setdefault(f, v)
        for f, v in pxwall.items():
            _PXWALL.setdefault(f, v)
    try:        # the tracked seed (gate_durations.json next to this script): only for files no earlier gate on this runner has timed
        seed = json.loads((HERE / DURATIONS_NAME).read_text(encoding="utf-8"))
        for f, v in (seed.get("seconds") or {}).items():
            if isinstance(v, (int, float)) and v > 0:
                _COSTS.setdefault(f, float(v))
        for f, v in (seed.get("pixel_seconds") or {}).items():
            if isinstance(v, (int, float)) and v > 0:
                _PXWALL.setdefault(f, float(v))
    except Exception:
        pass
    return _COSTS


def project_costs():
    """{spec file: {project: seconds}} of the earlier gates (filled by prior_costs()); {} when nothing was recorded."""
    prior_costs()
    return _PCOSTS or {}


def pixel_walls():
    """{pixel spec file: wall seconds of its own process} of the earlier gates, else the seed's pixel_seconds (prior_costs())."""
    prior_costs()
    return _PXWALL or {}


def balance(names, n):
    """Split spec files into n chunks of about equal expected time (longest first onto the lightest chunk). A file without a
    recorded time weighs the median of the known ones. 0.1.162 gate: round-robin put the heaviest layout sweeps into one chunk
    (46 min against 16 and 27) and the run ran out of its budget."""
    costs = prior_costs()
    known = sorted(costs[x] for x in names if x in costs)
    dflt = known[len(known) // 2] if known else 60.0
    bins = [[0.0, i, []] for i in range(n)]
    for name in sorted(names, key=lambda x: (-costs.get(x, dflt), x)):
        b = min(bins, key=lambda b: (b[0], b[1]))
        b[0] += costs.get(name, dflt)
        b[2].append(name)
    return [sorted(b[2]) for b in bins]


def run_groups(cat, table, fe, logd, base_url, grep_invert=None):
    """Run the spec groups of one server side by side (a `--workers=1` group does not hold the others back; every group is
    its own Playwright process on the same server), then settle each: known / retry alone / flaky / fail."""
    groups = []
    for (projs, w1), names in group_by_run(table).items():
        # a "--workers=1" header keeps ONE worker per Playwright process; a big such group is split into up to 3 processes
        # (files are independent in demo mode) so it does not serialise the whole run, balanced by the previous gate's times
        n = min(3, max(1, len(names) // 4)) if w1 else 1
        chunks = balance(names, n) if n > 1 else [names]
        for i, part in enumerate(chunks):
            if part:
                groups.append(((projs, w1, i if n > 1 else None), part))
    status("running", f"Playwright {cat}: {len(groups)} process(es), {len(table)} files")

    def one(g):
        (projs, w1, chunk), names = g
        lab = f"{cat}_{'-'.join(projs)}{'_w1' if w1 else ''}{'' if chunk is None else '_c%d' % chunk}"
        rows, rc, to = run_pw(fe, names, projs, base_url, logd, lab, workers=1 if w1 else None, grep_invert=grep_invert, timeout=left())
        return lab, rows, rc, to

    with cf.ThreadPoolExecutor(max_workers=max(1, len(groups))) as ex:
        futs = [ex.submit(one, g) for g in groups]
        results = [fu.result() for fu in futs]     # wait for ALL groups: the retries below then really run alone
    for lab, rows, rc, to in results:
        settle(cat, rows, rc, to, fe, logd, base_url, {}, lab)


def start_vite(fe, mode, port, logd, api_port):
    args = ["npx", "vite"] + (["preview"] if mode == "preview" else []) + ["--host", "127.0.0.1", "--port", str(port), "--strictPort"]
    p = spawn(args, fe, logd / f"vite_{mode}_{port}.log", env={"SW_API_PORT": str(api_port)})
    ok = wait_http(f"http://127.0.0.1:{port}/", 90)
    return p, ok


def fixture_block(wt, fe, logd, cls, gname=None):
    """One fixture group (GATE-FIXTURE-LANE-2530; gname None = every group, one after the other): its throwaway backend (own data
    dir, own free ports; none for "script": null), a vite preview proxying to it, its specs with the group's env per project set,
    settled in place; then each `then` stage on the same data dir (the backend restarted on the same port with the stage's env).
    v1 runs the groups in its fixture phase, v2 runs each group as one job of the pool."""
    if gname is None:
        for g in cls.get("fixture_groups", {}):
            fixture_block(wt, fe, logd, cls, g)
        return
    g = cls["fixture_defs"][gname]
    runs = cls["fixture_groups"][gname]
    api = free_port_range(max(1, int(g.get("extra_ports", 1))))
    data = Path(tempfile.mkdtemp(prefix=f"gate_data_{gname}_", dir=str(logd)))
    out = logd / f"fixture_{gname}_out"
    out.mkdir(exist_ok=True)
    blog = logd / f"fixture_{gname}.log"
    fx, vp, base_url = None, None, ""
    by_projs = {}
    for name, projs in runs.items():
        by_projs.setdefault(tuple(sorted(projs, key=ALL_PROJECTS.index)), []).append(name)
    gfiles = sorted(runs)   # FIX-GATE-2570 (CD2-01): a group that never reached Playwright names its specs
    try:
        for si, (benv, penv) in enumerate(fixture_stages(g)):
            if g.get("script"):
                if fx is not None:
                    reap_wait(fx)
                env = {"SW_PORT": str(api), "SW_DATA_DIR": str(data), "SW_DEV_USER": "joni", "SW_BOOTSTRAP_ADMIN": "joni"}
                env.update({k: fixture_expand(v, api, out) for k, v in benv.items()})
                fx = spawn([PY, g["script"]], wt, blog, env=env)
                up = wait_http(f"http://127.0.0.1:{api}/healthz", 240)  # 2.40.6 gate: the fake backend took >90 s to start under load 48
                if not up:
                    count("fixture", "fail"); item("fixture", f"fixture {gname}: fake backend", "FAIL", f"did not start (stage {si}); see {blog.name}", files=gfiles)
                    return
                if si == 0 and g.get("seed"):
                    rc, to = run([PY, g["seed"], str(api), str(api + 1)], wt, logd / f"fixture_{gname}_seed.log", timeout=180)
                    if rc != 0:
                        count("fixture", "fail"); item("fixture", f"fixture {gname}: seed", "FAIL", f"rc={rc}; see fixture_{gname}_seed.log", files=gfiles)
                        return
            if vp is None:
                port = free_port()
                vp, ok = start_vite(fe, "preview", port, logd, api)
                if not ok:
                    count("fixture", "fail"); item("fixture", f"fixture {gname}: preview", "FAIL", "vite preview did not start", files=gfiles)
                    return
                base_url = f"http://127.0.0.1:{port}/"
            fenv = {k: fixture_expand(v, api, out) for k, v in penv.items()}
            fenv["SW_API_PORT"] = str(api)
            for projs, names in by_projs.items():
                stage = f"_s{si}" if si else ""
                lab = f"fixture_{gname}{stage}_{'-'.join(projs)}"
                status("running", f"Playwright fixture group {gname}{f' stage {si}' if si else ''}: {', '.join(names)}")
                rows, rc, to = run_pw(fe, names, list(projs), base_url, logd, lab, env=fenv, workers=1, timeout=left())
                settle("fixture", rows, rc, to, fe, logd, base_url, fenv, lab)
    finally:
        if vp:
            reap(vp)
        if fx:
            reap(fx)


def visual_block(wt, fe, logd, dead):
    """The M074 visual step on its own preview server (warn by default)."""
    port = free_port()
    vp, ok = start_vite(fe, "preview", port, logd, dead)
    if not ok:
        VISUAL_INFO.update(mode=VISUAL, error="vite preview did not start for the visual step")
        if VISUAL == "block":   # T074: a blocking step that could not run is not a pass
            count(VISUAL_RUN_CAT, "fail"); item(VISUAL_RUN_CAT, "visual matrix: vite preview", "FAIL", VISUAL_INFO["error"])
    else:
        status("running", f"visual matrix ({VISUAL})")
        run_visual(wt, fe, f"http://127.0.0.1:{port}/", logd)
    reap(vp)


# ---------------------------------------------------------------- v2 schedule: one Playwright pool under a worker budget
def plan_pw_jobs(cat, table, costs, target, max_chunks, max_workers, base_workers, chunk_workers=None):
    """The Playwright jobs of one server kind. Same groups as v1 (group_by_run: projects + the --workers=1 header); a
    --workers=1 group is split into ceil(total/target) chunks (at most max_chunks, balanced by recorded time), a parallel group
    gets ceil(total/target) workers (at least base_workers, at most max_workers). est = expected wall seconds.
    GATE-POOL-CHUNKS: chunk_workers (None = the GATE_PW_CHUNK_WORKERS knob: 2 on v2, 0 on v1) > 0 plans every group in chunks
    (chunk_group): a parallel group becomes chunks of at most chunk_workers workers instead of one wide job; 0 = the plan above."""
    known = sorted(costs[x] for x in table if x in costs)
    dflt = known[len(known) // 2] if known else 60.0
    cw = knob("GATE_PW_CHUNK_WORKERS", 0, 2) if chunk_workers is None else int(chunk_workers)
    jobs = []
    for (projs, w1), names in group_by_run(table).items():
        tag = f"{cat}_{'-'.join(projs)}{'_w1' if w1 else ''}"
        total = sum(costs.get(x, dflt) for x in names)
        if cw > 0:
            jobs += chunk_group(cat, tag, names, projs, w1, costs, dflt, target, max_chunks, max_workers, base_workers, cw)
            continue
        if w1:
            n = max(1, min(max_chunks, len(names), math.ceil(total / max(target, 1))))
            chunks = balance(names, n) if n > 1 else [sorted(names)]
            for i, part in enumerate(chunks):
                if part:
                    jobs.append({"kind": "pw", "cat": cat, "label": tag + (f"_c{i}" if n > 1 else ""), "names": part,
                                 "projects": list(projs), "workers": 1, "est": sum(costs.get(x, dflt) for x in part)})
        else:
            w = max(int(base_workers), min(max_workers, math.ceil(total / max(target, 1))))
            heavy = heavy_units(names, projs, costs, project_costs(), max(total / w, 0.0))
            for k, (f, hp, sec) in enumerate(heavy):   # GATE-SPEED-2550: a heavy (file, project) unit runs as its own 1-worker job
                jobs.append({"kind": "pw", "cat": cat, "label": f"{tag}_h{k}", "names": [f], "projects": hp, "workers": 1, "est": sec,
                             "heavy": True})
            gone = {f for f, _, _ in heavy}
            names = [x for x in names if x not in gone]
            if not names:
                continue
            total = sum(costs.get(x, dflt) for x in names)
            w = max(int(base_workers), min(max_workers, math.ceil(total / max(target, 1))))
            unit = max((costs.get(x, dflt) / max(1, len(projs)) for x in names), default=0.0)
            jobs.append({"kind": "pw", "cat": cat, "label": tag, "names": sorted(names), "projects": list(projs), "workers": w,
                         "est": max(total / w, unit)})
    return jobs


def lpt_bins(names, n, cost):
    """[(seconds, [names sorted])] of n bins: the files longest first, each onto the lightest bin so far (a tie: the lower index).
    The same rule as balance(), with the cost function of the plan (GATE-POOL-CHUNKS)."""
    bins = [[0.0, i, []] for i in range(max(1, int(n)))]
    for name in sorted(names, key=lambda x: (-cost(x), x)):
        b = min(bins, key=lambda b: (b[0], b[1]))
        b[0] += cost(name)
        b[2].append(name)
    return [(b[0], sorted(b[2])) for b in bins]


def heavy_files(names, costs, thr, cap):
    """GATE-POOL-CHUNKS: the files of a --workers=1 group that run as jobs of their own: a recorded cost of at least thr seconds
    (an untimed file never moves), heaviest first, at most cap of them, none when the group has one file. A --workers=1 file is
    never split by project (its header keeps one worker for the whole file)."""
    if thr <= 0 or cap <= 0 or len(names) < 2:
        return []
    cands = sorted((x for x in names if x in costs and float(costs[x]) >= thr), key=lambda x: (-float(costs[x]), x))
    return cands[:cap]


def chunk_group(cat, tag, names, projs, w1, costs, dflt, target, max_chunks, max_workers, base_workers, cw):
    """GATE-POOL-CHUNKS: the jobs of ONE group (same projects, same --workers=1 header) in chunk mode.

    1. Heavy work first. A unit is heavy at max(GATE_HEAVY_SPLIT_SECS, GATE_HEAVY_SPLIT_FRAC x target) recorded seconds (375 s on v2):
       in a parallel group a (file, project) unit (heavy_units, measured against one chunk's wall, not the whole group's), in a
       --workers=1 group a whole file (heavy_files). Each runs as a one-worker job `<tag>_h<k>` with "heavy" and "first": every start
       order of the pool puts these jobs before the others (_order, pool_order), so a long indivisible file never ends the run.
    2. The rest in chunks balanced by recorded seconds (lpt_bins):
       --workers=1: ceil(rest / target) chunks (at most max_chunks), one worker each, labels `<tag>_c<i>` (the old rule);
       parallel: n = max(ceil(width / cw), ceil(rest / (target x cw))) chunks, at most GATE_PW_MAX_CHUNKS and the file count, where
       width is the old width rule on the rest (at least base_workers, at most max_workers) - a small selection never runs narrower
       than before. Each chunk has min(cw, its (file, project) units) workers, labels `<tag>_p<i>` (the bare tag for one chunk).
    Every (file, project) of the group is in exactly one job, with the group's projects (a heavy unit: a subset of its file's)."""
    projs = list(projs)
    names = list(names)
    jobs = []

    def cost(x):
        return float(costs.get(x, dflt))

    floor = knob("GATE_HEAVY_SPLIT_SECS", 0, 300, float)
    thr = max(floor, knob("GATE_HEAVY_SPLIT_FRAC", 0.25, 0.25, float) * float(target)) if floor > 0 else 0.0
    cap = knob("GATE_HEAVY_MAX_JOBS", 6, 6)
    if w1:
        heavy = [(f, projs, cost(f)) for f in heavy_files(names, costs, thr, cap)]
    else:
        heavy = heavy_units(names, projs, costs, project_costs(), float(target)) if thr > 0 else []
    for k, (f, hp, sec) in enumerate(heavy):
        jobs.append({"kind": "pw", "cat": cat, "label": f"{tag}_h{k}", "names": [f], "projects": list(hp), "workers": 1, "est": sec,
                     "heavy": True, "first": True})
    gone = {f for f, _, _ in heavy}
    rest = [x for x in names if x not in gone]
    if not rest:
        return jobs
    total = sum(cost(x) for x in rest)
    if w1:
        n = max(1, min(max_chunks, len(rest), math.ceil(total / max(target, 1))))
        for i, (sec, part) in enumerate(lpt_bins(rest, n, cost)):
            if part:
                jobs.append({"kind": "pw", "cat": cat, "label": tag + (f"_c{i}" if n > 1 else ""), "names": part, "projects": projs,
                             "workers": 1, "est": sec})
        return jobs
    width = max(int(base_workers), min(max_workers, math.ceil(total / max(target, 1))))
    n = max(math.ceil(width / cw), math.ceil(total / (max(target, 1) * cw)))
    n = max(1, min(n, knob("GATE_PW_MAX_CHUNKS", 16, 16), len(rest)))
    for i, (sec, part) in enumerate(lpt_bins(rest, n, cost)):
        if not part:
            continue
        w = max(1, min(cw, len(part) * len(projs)))
        unit = max(cost(x) / max(1, len(projs)) for x in part)
        jobs.append({"kind": "pw", "cat": cat, "label": tag + (f"_p{i}" if n > 1 else ""), "names": part, "projects": projs,
                     "workers": w, "est": max(sec / w, unit)})
    return jobs


def heavy_units(names, projs, costs, pcosts, group_wall):
    """GATE-SPEED-2550: the (file, projects, seconds) jobs to take out of ONE parallel group so the group does not hold all its
    worker slots while one worker finishes a long file (measured: dev_desktop held 4 slots for ~500 s while layout-electricity
    (1008 s, desktop) ran alone, ~1190 idle slot-seconds per full gate). A (file, project) unit is heavy when its recorded seconds
    reach max(GATE_HEAVY_SPLIT_SECS, GATE_HEAVY_SPLIT_FRAC x the group's expected wall). A heavy file leaves the group whole: one job
    per heavy project, plus one job with its other projects of the group (so every (file, project) of the group still runs exactly
    once, with the same server, grep and project set as before). Only recorded costs count (an untimed file never moves); at most
    GATE_HEAVY_MAX_JOBS jobs per group, heaviest first. GATE_HEAVY_SPLIT_SECS=0 (the v1 default) switches it off."""
    floor = knob("GATE_HEAVY_SPLIT_SECS", 0, 300, float)
    if floor <= 0 or len(names) < 2:
        return []
    frac = knob("GATE_HEAVY_SPLIT_FRAC", 0.25, 0.25, float)
    cap = knob("GATE_HEAVY_MAX_JOBS", 6, 6)
    thr = max(floor, frac * float(group_wall or 0.0))
    projs = list(projs)

    def unit(f, p):
        pp = pcosts.get(f) or {}
        if p in pp:
            return float(pp[p])
        return float(costs[f]) / max(1, len(projs)) if (f in costs and not pp) else 0.0

    cands = []
    for f in sorted(names):
        hp = [p for p in projs if unit(f, p) >= thr]
        if hp:
            cands.append((max(unit(f, p) for p in hp), f, hp))
    out = []
    for _, f, hp in sorted(cands, key=lambda c: (-c[0], c[1])):
        rest = [p for p in projs if p not in hp]
        need = len(hp) + (1 if rest else 0)
        if len(out) + need > cap:
            continue
        out += [(f, [p], unit(f, p)) for p in hp]
        if rest:
            out.append((f, rest, sum(unit(f, p) for p in rest)))
    return out


def _fits(cost, free, slots):
    """A job starts when its workers fit in the free slots, or when the pool is empty (a job wider than the budget runs alone)."""
    return cost <= free or free >= slots


def _order(jobs):
    """Largest area (expected seconds x workers) first: on the 2.9.2 costs it packs 12 slots in ~75 min against ~84 min for
    plain longest-first (the lower bound, work / slots, is ~72 min). GATE-POOL-CHUNKS: a job marked "first" (a heavy unit of the
    chunk mode) goes before every other job; without such jobs the order is the old one."""
    return sorted(jobs, key=lambda j: (not j.get("first"), -j["est"] * j["workers"], -j["est"], j["label"]))


def mem_available_mb():
    """MemAvailable from /proc/meminfo in MB; None where there is no /proc (the guard is then off)."""
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) // 1024
    except (OSError, ValueError, IndexError):
        pass
    return None


def load1():
    try:
        return os.getloadavg()[0]
    except (OSError, AttributeError):
        return None


RESOURCES = {"samples": 0, "max_load1": None, "min_mem_available_mb": None}
_CPU_LAST = {}   # the previous /proc/stat sample {"busy", "idle", "t"} (GATE-SPEED-2550)


def parse_proc_stat(text):
    """(busy jiffies, idle jiffies, cpu count) from /proc/stat text: idle = idle + iowait, busy = the other columns of the `cpu` line
    except guest / guest_nice (already inside user / nice). None when the text has no `cpu` line."""
    busy = idle = None
    ncpu = 0
    for ln in (text or "").splitlines():
        parts = ln.split()
        if not parts:
            continue
        if parts[0] == "cpu":
            try:
                v = [int(x) for x in parts[1:]]
            except ValueError:
                return None
            v += [0] * (8 - len(v))
            idle = v[3] + v[4]
            busy = v[0] + v[1] + v[2] + v[5] + v[6] + v[7]
        elif parts[0].startswith("cpu") and parts[0][3:].isdigit():
            ncpu += 1
    return None if busy is None else (busy, idle, max(1, ncpu))


def cpu_sample(text=None, t=None, last=None, res=None):
    """GATE-SPEED-2550: one CPU sample. Adds the idle core-seconds since the previous sample to res["idle_core_s"] and appends the
    busy percentage to res["cpu_busy_pct"] (one int per heartbeat), so a report shows whether the run was CPU-bound and how much of
    the machine stood idle (the measured 2.53 / 2.54 gates had no such record: the idle tail had to be inferred). No /proc: nothing."""
    last = _CPU_LAST if last is None else last
    res = RESOURCES if res is None else res
    if text is None:
        try:
            text = Path("/proc/stat").read_text()
        except OSError:
            return None
    p = parse_proc_stat(text)
    if p is None:
        return None
    busy, idle, ncpu = p
    t = time.time() if t is None else t
    pct = None
    if last:
        db, di, dt = busy - last["busy"], idle - last["idle"], t - last["t"]
        if db + di > 0 and dt > 0:
            frac_idle = di / (db + di)
            pct = int(round(100 * (1 - frac_idle)))
            res["idle_core_s"] = round(res.get("idle_core_s", 0.0) + frac_idle * ncpu * dt, 1)
            res.setdefault("cpu_busy_pct", []).append(pct)
            res["cpus"] = ncpu
    last.update(busy=busy, idle=idle, t=t)
    return pct


def cpu_summary(res=None):
    """'' or a short text: average busy %, idle core-minutes, and the busy % of the last tenth of the run (the tail)."""
    res = RESOURCES if res is None else res
    s = res.get("cpu_busy_pct") or []
    if not s:
        return ""
    tail = s[-max(1, len(s) // 10):]
    return (f"CPU {res.get('cpus', '?')} cores: busy {sum(s) / len(s):.0f} % on average, idle {res.get('idle_core_s', 0) / 60:.0f} core-min, "
            f"last tenth of the run busy {sum(tail) / len(tail):.0f} %")


def sample_resources():
    """One heartbeat sample (every 30 s): the report's resources line, for tuning GATE_PW_SLOTS / GATE_BACKEND_SHARDS."""
    l, m = load1(), mem_available_mb()
    h = cgroup_headroom_mb()   # GATE-OOM-2590: the unit's MemoryMax can bind before the machine's MemAvailable does
    with _LOCK:
        RESOURCES["samples"] += 1
        if h is not None:
            RESOURCES["min_cgroup_headroom_mb"] = h if RESOURCES.get("min_cgroup_headroom_mb") is None else min(h, RESOURCES["min_cgroup_headroom_mb"])
        if l is not None:
            RESOURCES["max_load1"] = round(max(l, RESOURCES["max_load1"] or 0.0), 1)
        if m is not None:
            RESOURCES["min_mem_available_mb"] = m if RESOURCES["min_mem_available_mb"] is None else min(m, RESOURCES["min_mem_available_mb"])
        try:
            cpu_sample()
        except Exception:
            pass


def simulate_pool(jobs, slots, cap=None, order=None):
    """Expected makespan of run_pool(): the same greedy list scheduling (first job of the order whose workers fit), with est as the
    duration. GATE-PLAN-MEM-2600: `cap` = a cap_profile() step function [(t, slots)] lowers the slot budget over the pool's time as
    run_pool()'s memory cap does (pool_cap_fn: the live shards' reservation), `order` = the start order (default _order()). Without
    either it is the old simulation, step for step. Returns (makespan_seconds, {label: start_seconds}).
    GATE-MEM-2630: under a cap, a job wider than the binding cap does not start alone while the cap can still rise (the engine's pool
    holds it while backend shards run, run_pool); once the cap has reached its last step the old "alone when the pool is empty" rule
    applies."""
    pending, running, t, used, starts = (list(order) if order is not None else _order(jobs)), [], 0.0, 0, {}
    changes = [x for x, _ in cap[1:]] if cap else []
    last_change = changes[-1] if changes else 0.0

    def lim(at):
        return max(1, min(slots, cap_at(cap, at))) if cap else slots

    def ok(j, L):
        if not _fits(j["workers"], L - used, L):
            return False
        return not (cap and j["workers"] > L and L < slots and t < last_change)

    while pending or running:
        L = lim(t)
        pick = next((j for j in pending if ok(j, L)), None)
        if pick is not None:
            pending.remove(pick)
            used += pick["workers"]
            starts[pick["label"]] = t
            running.append((t + pick["est"], pick["workers"]))
            continue
        running.sort()
        nc = next((x for x in changes if x > t), None)
        if nc is not None and (not running or nc < running[0][0]):
            t = nc          # the cap moves before the next job ends: try again with the new budget
            continue
        end, w = running.pop(0)
        t, used = end, used - w
    return t, starts


# ---------------------------------------------------------------- GATE-PLAN-MEM-2600: the plan sees the memory cap over time
# GATE-OOM-2590 caps the Playwright slots by the memory left after the live backend shards' reservation, and the cap rises as shards
# end. The planners (gate2_select.py plan, --plan) and the pool's start order assumed the full slot count, so a run whose cap bound
# for long needed more wall time than planned and the deadline cut the retries. cap_profile() is the cap over the pool's time from
# the shard schedule and the memory model (slot_cap), simulate_pool() runs the pool under it, pool_order() picks the start order.
PIXEL_FIRST = (os.environ.get("GATE_PIXEL_FIRST") or "1").strip() != "0"   # GATE-SHORTER-2780: the pixel jobs start first in the pool
PLAN_SHARD_HEAD_S = float(os.environ.get("GATE_PLAN_SHARD_HEAD_SECS") or "180")   # shards start this long before the pool (tsc, build, checks)


def plan_mem_budget():
    """The memory budget a plan uses: GATE_PLAN_MEM_BUDGET_MB (a plan made elsewhere for the runner, or a test), else the budget of
    this machine now (mem_budget_mb(): MemAvailable / the cgroup's headroom; None without /proc = no memory model)."""
    v = (os.environ.get("GATE_PLAN_MEM_BUDGET_MB") or "").strip()
    if v:
        with contextlib.suppress(ValueError):
            return int(v) if int(v) > 0 else None
    return mem_budget_mb()


def cap_profile(budget0, shard_walls, req, head_s=0.0, shard_mb=None, joint=None):
    """The Playwright slot cap over the pool's time as a step function [(t, cap), ...], t = seconds from the pool's start (the first
    t is 0, the caps only rise). shard_walls = the expected seconds of every backend shard of the run (the balanced ones and the heavy
    ones alone - they all start together, head_s seconds before the pool); cap(t) = slot_cap(budget0, the shards still running at t,
    req). [(0, req)] without a memory model (budget0 None, GATE_MEM_SIZING=0). GATE-MEM-2630: shard_mb = each shard's reservation
    (aligned with shard_walls; default shard_reservations(shard_walls)), so a shard that ends frees its own share. GATE-SHORTER-2780:
    joint = joint_plan() (flags aligned with shard_walls): the live recycled shards count together (pool_reserve_mb)."""
    walls = list(shard_walls or [])
    mbs = list(shard_mb) if shard_mb is not None and len(shard_mb) == len(walls) else shard_reservations(walls)
    flags, table = ((joint or {}).get("flags") or [False] * len(walls)), (joint or {}).get("table")
    left = sorted((round(float(w) - head_s), mb, f) for w, mb, f in zip(walls, mbs, flags) if w and round(float(w) - head_s) > 0)   # whole seconds: equal ends merge

    def cap_of(rest):
        return slot_cap(budget0, [pool_reserve_mb([mb for _, mb, _ in rest], [f for _, _, f in rest], table)], req)
    prof = [(0.0, cap_of(left))]
    for i, (e, _, _) in enumerate(left):
        c = cap_of(left[i + 1:])
        if prof[-1][0] == e:
            prof[-1] = (e, c)
        elif c != prof[-1][1]:
            prof.append((e, c))
    return prof


def shards_fit(budget0, n):
    """True when n backend shards' reservation, the reserve and GATE_PW_MIN_SLOTS workers fit in budget0 (no memory model: True).
    The engine's cap only lowers the Playwright slots; more shards than this would put the shards themselves at OOM risk.
    GATE-MEM-2630: n equal shards of a full run (equal_shard_mb), /dev/shm and the floor are in the sum."""
    if budget0 is None or not MEM_SIZING:
        return True
    return (MEM_RESERVE_MB + MEM_SHM_MB + MEM_FLOOR_MB + sum(equal_shard_mb(n)) + PW_MIN_SLOTS * MEM_PER_PW_WORKER_MB) <= budget0


def cap_at(prof, t):
    """The cap of a cap_profile() at pool time t."""
    c = prof[0][1]
    for x, v in prof:
        if x > t:
            break
        c = v
    return c


def cap_binds(prof, slots):
    return bool(prof) and any(c < slots for _, c in prof)


def mean_slots(prof, slots, horizon):
    """Time-weighted mean of the slot budget over [0, horizon] (the 'effective slots' a plan prints)."""
    if not prof or horizon <= 0:
        return float(slots)
    tot = 0.0
    for i, (x, c) in enumerate(prof):
        nxt = prof[i + 1][0] if i + 1 < len(prof) else horizon
        if x >= horizon:
            break
        tot += (min(nxt, horizon) - x) * max(1, min(slots, c))
    return tot / horizon


def profile_text(prof, slots):
    """'7 of 10 slots at the start, 8 after ~95 min, 10 after ~150 min' (minutes of the pool's time)."""
    if not prof:
        return f"{slots} slots"
    parts = [f"{min(slots, prof[0][1])} of {slots} slots at the start"]
    parts += [f"{min(slots, c)} after ~{x / 60:.0f} min" for x, c in prof[1:]]
    return ", ".join(parts)


ORDER_NAMES = ("area", "longest", "longest-narrow")


def pool_order(jobs, slots, prof=None):
    """(order, name): the start order of the pool. A cap that never binds (or none): _order() - largest area first, as before.
    A binding cap (it starts low and rises as shards end): the order with the shortest simulated pool under that cap of
      area            largest area (est x workers) first - a wide job takes the few early slots and the long one-worker jobs wait;
      longest         longest expected time first - the long chains start at once, the short and the wide ones fill in as the cap
                      rises (a wide job that does not fit waits; the pool admits a job wider than the budget only when it is empty);
      longest-narrow  the jobs that fit the starting cap longest first, then the wider ones longest first.
    A tie keeps "area" (the old behaviour). GATE-POOL-CHUNKS: in every candidate the jobs marked "first" come before the rest."""
    base = _order(jobs)
    if not cap_binds(prof, slots):
        return base, "area"
    c0 = max(1, min(slots, prof[0][1]))
    cands = {"area": base,
             "longest": sorted(jobs, key=lambda j: (not j.get("first"), -j["est"], -j["workers"], j["label"])),
             "longest-narrow": sorted(jobs, key=lambda j: (not j.get("first"), j["workers"] > c0, -j["est"], -j["workers"], j["label"]))}
    scored = [(simulate_pool(jobs, slots, prof, o)[0], ORDER_NAMES.index(n), n) for n, o in cands.items()]
    _, _, name = min(scored)
    return cands[name], name


def planned_pool(jobs, slots, prof=None):
    """{makespan_s, makespan_nomem_s, order, profile, mean_slots, binds}: the pool under the memory cap and without it."""
    order, name = pool_order(jobs, slots, prof)
    mk, starts = simulate_pool(jobs, slots, prof if cap_binds(prof, slots) else None, order)
    mk0 = simulate_pool(jobs, slots)[0]
    return {"makespan_s": mk, "makespan_nomem_s": mk0, "order": name, "profile": prof or [(0.0, slots)], "starts": starts,
            "mean_slots": round(mean_slots(prof, slots, mk), 1), "binds": cap_binds(prof, slots)}


def wall_warning(expected_s, total_s, label="expected wall"):
    """None, or the plan's warning when `expected_s` exceeds the time limit minus the retry reserve (settle_reserve_for): the pool
    would run into the deadline and the retries / a shard re-run would be cut ("no time left")."""
    if not expected_s or not total_s:
        return None
    reserve = settle_reserve_for(total_s)
    room = total_s - reserve
    if expected_s <= room:
        return None
    return (f"time WARNING: {label} ~{expected_s / 60:.0f} min > the limit {total_s / 60:.0f} min minus the retry reserve "
            f"{reserve / 60:.0f} min (= {room / 60:.0f} min): the deadline can cut the retries - raise GATE_TOTAL_SECS, run fewer "
            f"GATE_BACKEND_SHARDS, or tune GATE_MEM_* from the last run's peaks")


def run_pool(jobs, slots, runner, min_free_mb=None, mem=None, cap=None, order=None, need=None, shards_live=None):
    """Run every job (runner(job) in a thread) in _order() while the workers of the running jobs fit in `slots`. Memory guard:
    while the free memory is under min_free_mb (GATE_MIN_FREE_MB; 1500 before GATE-MEM-2630) no further job starts unless the pool is empty.
    GATE-OOM-2590: the free memory (default pool_free_mb) is the smaller of MemAvailable and the gate cgroup's headroom, minus what the
    live backend shards may still grow by; `cap` (a callable) lowers the slot budget below `slots` while it says so (slot_cap()).
    GATE-PLAN-MEM-2600: `order` (pool_order()) replaces the default start order when it holds exactly these jobs.
    GATE-MEM-2630 (the live guard): a job starts only while free - the jobs started in the last GATE_MEM_RAMP_SECS (not yet in
    MemAvailable) - its own need (need(job), default job_mem_mb: workers x GATE_MEM_PER_PW_WORKER_MB) >= min_free_mb (GATE_MIN_FREE_MB,
    default GATE_MEM_FLOOR_MB = 2000); with the default `mem` the shards' growth counts only over the job's window (job_window_s).
    Otherwise it WAITS and the pool tries the next job of the order that fits; when memory recovers it starts (logged both ways);
    running work is never stopped. An empty pool starts its first job anyway when no backend shard runs (shards_live(), default
    live_shards: memory will not improve) or after GATE_MEM_EMPTY_WAIT_SECS (1800) of waiting. With `cap`, a job wider than a
    binding cap waits while shards run (it would take the memory the cap keeps for them) instead of starting alone.
    Returns {label: (result, start_offset_s, wall_s)}; an exception of a job is its result."""
    same = order is not None and len(order) == len(jobs) and {id(j) for j in order} == {id(j) for j in jobs}
    pending, threads, out = (list(order) if same else _order(jobs)), [], {}
    cond = threading.Condition()
    state = {"used": 0}
    t0 = time.time()
    min_free_mb = knob("GATE_MIN_FREE_MB", MEM_FLOOR_MB, MEM_FLOOR_MB) if min_free_mb is None else min_free_mb
    default_mem = mem is None
    mem = pool_free_mb if mem is None else mem
    need = job_mem_mb if need is None else need
    shards_live = live_shards if shards_live is None else shards_live
    started = {}     # label -> (start time, need) of the running jobs: a job's memory shows in MemAvailable after the ramp
    g = {"held_since": None, "held_label": None, "empty_since": None, "wide": set()}

    def limit():
        if cap is None:
            return slots
        try:
            c = cap()
        except Exception:   # noqa: BLE001 - a broken cap never stops the pool
            return slots
        return max(1, min(slots, int(c))) if c is not None else slots

    def n_shards():
        try:
            return int(shards_live() or 0)
        except Exception:   # noqa: BLE001
            return 0

    def free_for(j, now):
        """None (no measurement: the guard is off) or the MB left after this job and the jobs still ramping up."""
        try:
            m = mem(window_s=job_window_s(j)) if default_mem else mem()
        except Exception:   # noqa: BLE001 - a broken measurement never stops the pool
            return None
        if m is None:
            return None
        ramp = sum(n for (st, n) in started.values() if now - st < MEM_RAMP_SECS)
        return m - ramp - need(j)

    def mem_ok(j, now):
        f = free_for(j, now)
        if f is None or f >= min_free_mb:
            return True, f
        if state["used"] == 0:   # the pool is empty: it must move once memory cannot improve, or after the longest wait
            if not n_shards():
                return True, f
            if g["empty_since"] is not None and now - g["empty_since"] >= MEM_EMPTY_WAIT_SECS:
                return True, f
        return False, f

    def slot_ok(j, lim):
        if not _fits(j["workers"], lim - state["used"], lim):
            return False
        if cap is not None and j["workers"] > lim and lim < slots and n_shards():
            if j["label"] not in g["wide"]:
                g["wide"].add(j["label"])
                with _LOCK:
                    MEM_GUARD["wide_waits"] += 1
                print(f"memory guard: {j['label']} ({j['workers']} workers) is wider than the memory cap {lim}: it waits until the "
                      f"backend shards have ended (the cap keeps their memory)", flush=True)
            return False
        return True

    def wrap(j, st):
        try:
            r = runner(j)
        except BaseException as e:   # recorded, the pool goes on; the caller turns it into a FAIL
            r = e
        with cond:
            state["used"] -= j["workers"]
            started.pop(j["label"], None)
            out[j["label"]] = (r, round(st - t0), round(time.time() - st))
            cond.notify_all()

    with cond:
        while pending:
            lim = limit()
            now = time.time()
            if state["used"] == 0:
                g["empty_since"] = g["empty_since"] or now
            else:
                g["empty_since"] = None
            pick, first_free, held = None, None, None
            for j in pending:
                if not slot_ok(j, lim):
                    continue
                ok, f = mem_ok(j, now)
                if ok:
                    pick, first_free = j, f
                    break
                if held is None:
                    held, first_free = j, f
            if pick is None:
                if held is not None and g["held_since"] is None:   # the guard starts holding: say so once
                    g["held_since"], g["held_label"] = now, held["label"]
                    with _LOCK:
                        MEM_GUARD["holds"] += 1
                        MEM_GUARD["min_free_mb"] = first_free if MEM_GUARD["min_free_mb"] is None else min(MEM_GUARD["min_free_mb"], first_free)
                        if len(MEM_GUARD["events"]) < 40:
                            MEM_GUARD["events"].append({"at_s": int(now - T0), "hold": held["label"], "free_after_mb": first_free})
                    print(f"memory guard: holding {held['label']} ({held['workers']} worker(s), ~{need(held)} MB): {first_free} MB would be "
                          f"left, under the {min_free_mb} MB floor - no new Playwright job starts until memory recovers (running work "
                          f"is not stopped; {state['used']} slot(s) busy, {n_shards()} backend shard(s) running)", flush=True)
                cond.wait(timeout=POOL_RECHECK_SECS)
                continue
            if g["held_since"] is not None and (held is None or pick["label"] == g["held_label"]):
                waited = now - g["held_since"]
                with _LOCK:
                    MEM_GUARD["held_s"] = round(MEM_GUARD["held_s"] + waited, 1)
                    if len(MEM_GUARD["events"]) < 40:
                        MEM_GUARD["events"].append({"at_s": int(now - T0), "resume": pick["label"], "waited_s": int(waited), "free_after_mb": first_free})
                print(f"memory guard: memory recovered after {waited:.0f} s ({first_free if first_free is not None else '?'} MB left after "
                      f"the job) - starting {pick['label']}", flush=True)
                g["held_since"], g["held_label"] = None, None
            pending.remove(pick)
            state["used"] += pick["workers"]
            started[pick["label"]] = (now, need(pick))
            th = threading.Thread(target=wrap, args=(pick, time.time()), daemon=True)
            th.start()
            threads.append(th)
    for th in threads:
        th.join()
    return out


def v2_jobs(cls, costs, tier, skip_dev):
    """Every Playwright job of a v2 gate (the plan only, nothing runs). The same classification as v1."""
    target = knob("GATE_CHUNK_TARGET_SECS", 1500, 1500)
    max_chunks = knob("GATE_W1_MAX_CHUNKS", 3, 8)
    max_workers = knob("GATE_PW_MAX_WORKERS", int(PW_WORKERS), 6)
    jobs = plan_pw_jobs("preview", cls["rest"], costs, target, max_chunks, max_workers, int(PW_WORKERS))
    if cls["dev"] and not skip_dev:
        jobs += plan_pw_jobs("dev", cls["dev"], costs, target, max_chunks, max_workers, int(PW_WORKERS))
    if tier == "L" and cls["pixel"]:
        jobs += pixel_jobs(list(cls["pixel"]), target)
    for gname, runs in (cls.get("fixture_groups") or {}).items():   # GATE-FIXTURE-LANE-2530: one job per fixture group (own backend)
        jobs.append({"kind": "fixture", "cat": "fixture", "label": f"fixture_{gname}", "group": gname, "names": list(runs), "projects": [],
                     "workers": 2 if (cls.get("fixture_defs") or {}).get(gname, {}).get("script") else 1,   # a backend + a browser
                     "est": fixture_group_estimate(cls, gname, costs)})
    if VISUAL:
        jobs.append({"kind": "visual", "cat": "visual", "label": "visual", "names": [], "projects": [], "workers": 4, "est": 90.0})
    return jobs


def fixture_group_estimate(cls, gname, costs):
    """Seconds of one fixture group: its specs' recorded costs (per stage: a `then` stage runs them again) + ~45 s backend start."""
    g = (cls.get("fixture_defs") or {}).get(gname, {})
    return 45.0 + (1 + len(g.get("then") or [])) * sum(costs.get(x, 75.0) for x in cls["fixture_groups"][gname])


def pixel_estimate(nspecs, names=None):
    """The pixel specs run one Playwright process per file, one worker. GATE-SPEED-2550: with `names`, the sum of each file's
    measured process wall (pixel_walls(): the earlier gates' pw_pixel_*.json stats.duration, else the seed's pixel_seconds; a file
    nobody timed weighs the median of the timed ones) - the old seed value (710 s) was 2.4-3.4 x too low in the 2.53 / 2.54 gates
    (1728-2386 s measured), so the job started last and ran alone at the end. Without names, or with no timed file: the seed's
    pixel_phase_seconds (the last gate's pixel stretch), else 4 s per spec file (at least a minute)."""
    walls = pixel_walls() if names else {}
    known = sorted(walls[n] for n in (names or []) if n in walls)
    if known:
        med = known[len(known) // 2]
        return float(sum(walls.get(n, med) for n in names))
    v = _seed().get("pixel_phase_seconds")
    return float(v) if isinstance(v, (int, float)) and v > 0 else max(60.0, 4.0 * nspecs)


def pixel_jobs(names, target):
    """GATE-SPEED-2550: the pixel job(s). One job ("pixel") as before, or - when the measured pixel stretch is longer than the chunk
    target - GATE_PIXEL_CHUNKS jobs ("pixel_c<i>", one worker each, files balanced by measured wall), so the pixel files no longer run
    one after another in a single slot at the end of the pool. Every job keeps the global file index (`pixel_index`), so the log
    names pw_pixel_<i>.json stay unique and stable. GATE_PIXEL_CHUNKS: 1 = one job (the v1 default), 0 = auto (v2 default:
    ceil(estimate / target), at most GATE_PIXEL_MAX_CHUNKS, 3), N = N jobs."""
    names = list(names)
    index = {n: i for i, n in enumerate(names)}
    first = {"first": True} if PIXEL_FIRST else {}   # GATE-SHORTER-2780: a changed picture is known in half an hour, not after two
    est = pixel_estimate(len(names), names)
    want = knob("GATE_PIXEL_CHUNKS", 1, 0)
    if want <= 0:
        want = math.ceil(est / max(float(target), 1.0))
        want = min(want, knob("GATE_PIXEL_MAX_CHUNKS", 3, 3))
    n = max(1, min(int(want), len(names)))
    walls = pixel_walls()
    known = sorted(walls[x] for x in names if x in walls)
    dflt = known[len(known) // 2] if known else est / max(1, len(names))
    if n == 1:
        return [{"kind": "pixel", "cat": "pixel", "label": "pixel", "names": names, "projects": ["desktop", "mobile"], "workers": 1,
                 "est": est, "pixel_index": index, **first}]
    bins = [[0.0, i, []] for i in range(n)]
    for x in sorted(names, key=lambda x: (-walls.get(x, dflt), index[x])):
        b = min(bins, key=lambda b: (b[0], b[1]))
        b[0] += walls.get(x, dflt)
        b[2].append(x)
    return [{"kind": "pixel", "cat": "pixel", "label": f"pixel_c{i}", "names": sorted(part, key=index.get), "projects": ["desktop", "mobile"],
             "workers": 1, "est": w, "pixel_index": index, **first} for w, i, part in bins if part]


def v1_estimate(cls, costs, tier, skip_dev, pixel_est):
    """The v1 Playwright wall time from the same costs: preview groups side by side, then pixel, fixture, visual, then dev."""
    def phase(cat, table):
        if not table:
            return 0.0
        js = []
        for (projs, w1), names in group_by_run(table).items():
            n = min(3, max(1, len(names) // 4)) if w1 else 1
            for part in (balance(names, n) if n > 1 else [names]):
                tot = sum(costs.get(x, 60.0) for x in part)
                js.append(tot if w1 else tot / int(PW_WORKERS))
        return max(js or [0.0])
    fx = sum(fixture_group_estimate(cls, g, costs) for g in (cls.get("fixture_groups") or {}))
    return phase("preview", cls["rest"]) + (pixel_est if tier == "L" else 0) + fx + (90.0 if VISUAL else 0) + (0.0 if skip_dev else phase("dev", cls["dev"]))


def live_cap_profile(slots, now=None):
    """GATE-PLAN-MEM-2600: cap_profile() from now on - the run's shard walls (MEM_PLAN shard_walls) minus the seconds they have
    already run. Without a recorded shard schedule: the cap for no shard (the budget alone)."""
    now = time.time() if now is None else now
    head = max(0.0, now - T0 - float(MEM_PLAN.get("shards_at_s") or 0))
    flags = SHARD_JOINT.get("flags") or {}   # in the order of the shards, as shard_walls / shard_mb_all
    joint = {"flags": list(flags.values()), "table": SHARD_JOINT.get("table")} if flags and not MEM_PLAN.get("joint_off") else None
    return cap_profile(MEM_PLAN.get("budget_mb"), MEM_PLAN.get("shard_walls") or [], slots, head, MEM_PLAN.get("shard_mb_all"), joint=joint)


def joint_now(keys):
    """GATE-SHORTER-2780: the joint table the live cap may use now ({} = the plain sum). When the live recycled shards hold more together
    than any recorded run did (the record without its margin), the record does not describe this tree: the plain sum for the rest of the run."""
    table = SHARD_JOINT.get("table") or {}
    if not table or MEM_PLAN.get("joint_off"):
        return {}
    flags = SHARD_JOINT.get("flags") or {}
    rec = [k for k in keys if flags.get(k)]
    try:
        rss = shard_rss_mb()
        held = sum(rss.get(k, 0) for k in rec)
    except Exception:   # noqa: BLE001 - a broken measurement: the careful number
        return {}
    if len(rec) in table and held * MEM_JOINT_MARGIN > table[len(rec)]:
        with _LOCK:
            MEM_PLAN["joint_off"] = {"at_s": int(time.time() - T0), "live_shards": len(rec), "held_mb": int(held), "recorded_mb": int(table[len(rec)] / MEM_JOINT_MARGIN)}
        print(f"memory plan: {len(rec)} backend shard(s) hold {int(held)} MB together, more than any recorded run "
              f"({int(table[len(rec)] / MEM_JOINT_MARGIN)} MB): the cap goes back to the sum of their own peaks", flush=True)
        return {}
    return table


def pool_cap_fn(slots):
    """GATE-OOM-2590: the pool's slot cap - slot_cap() for the shards still running, logged (and kept for the report) when it moves.
    None without a memory plan (no backend shards / no /proc): the pool uses `slots`."""
    if not MEM_PLAN or MEM_PLAN.get("budget_mb") is None or not MEM_SIZING:
        return None
    last = {"cap": None}

    def cap():
        keys = live_shard_keys()   # GATE-MEM-2630: each live shard frees its own reservation when it ends
        res = [SHARD_MB.get(k, MEM_PER_SHARD_MB) for k in keys]
        live = len(keys)
        table = joint_now(keys)
        keep = pool_reserve_mb(res, [(SHARD_JOINT.get("flags") or {}).get(k) for k in keys], table)   # GATE-SHORTER-2780
        c = slot_cap(MEM_PLAN["budget_mb"], [keep], slots)
        if c != last["cap"]:
            last["cap"] = c
            with _LOCK:
                MEM_PLAN.setdefault("cap_changes", []).append({"at_s": int(time.time() - T0), "live_shards": live, "slots": c,
                                                               "reserved_mb": keep, **({"own_peaks_mb": sum(res)} if keep < sum(res) else {})})
            print(f"memory plan: {live} backend shard(s) running ({keep} MB reserved"
                  + (f"; {sum(res)} MB if all were at their own peaks at once" if keep < sum(res) else "") + f") -> Playwright slot cap {c} of {slots}", flush=True)
        return c
    return cap


def list_tests(fe, names, logd, cat):
    """GATE-ANCHOR-CHAIN-2760: ({spec file: {project: tests}}, "") by `playwright test <files> --list` with the filters the gate runs them with,
    over every project of the config; (None, why) when the list could not be read - then the planner drops nothing."""
    jp = Path(logd) / f"unit_list_{cat}.json"      # not pw_*.json: the cost history reads those
    if jp.exists():
        jp.unlink()
    grep, inv = lane_grep(None, "pixel-stable" if cat == "preview" else None)
    cmd = ["npx", "playwright", "test"] + [file_arg(n) for n in sorted(names)] + ["--list", "--reporter=json"]
    cmd += (["-g", grep] if grep else []) + (["--grep-invert", inv] if inv else [])
    rc, to = run(cmd, fe, Path(logd) / f"unit_list_{cat}.log", env={"PLAYWRIGHT_JSON_OUTPUT_NAME": str(jp)}, timeout=min(300, max(30, left())))
    rows = collect_pw(jp)
    errs = pw_load_errors(jp)
    if to or rc != 0 or rows is None or errs:
        return None, (errs[0] if errs else f"rc={rc}{', timeout' if to else ''}, {'no report' if rows is None else 'report'}")
    out = {}
    for r in rows:
        by = out.setdefault(r["file"], {})
        by[r["project"]] = by.get(r["project"], 0) + 1
    return out, ""


def drop_empty_units(jobs, lister):
    """GATE-ANCHOR-CHAIN-2760: take out the Playwright jobs that hold no test. (21.12, `b23a74c6c`: the heavy split made a job of one spec file
    with --project=tablet --project=mobile; the config ignores that file there, so Playwright said "No tests found" and the gate was red.)
    A job is dropped only when `playwright --list` shows 0 tests for every (file, project) pair of it AND shows each of its files with tests
    that another job of the plan runs. So a file whose list was not read is never dropped (`not_read` names it), and a file that would
    run nowhere keeps its job: a process that ran nothing stays a failure. Only files split between jobs are listed.
    Returns (jobs in the same order, {"omitted": [...], "not_read": [...], "listed": n})."""
    rec = {"omitted": [], "not_read": [], "listed": 0}
    drop = set()
    for cat in sorted({j["cat"] for j in jobs if j["kind"] == "pw"}):
        mine = [j for j in jobs if j["kind"] == "pw" and j["cat"] == cat]
        times = {}
        for j in mine:
            for n in set(j["names"]):
                times[n] = times.get(n, 0) + 1
        cands = [j for j in mine if j["names"] and all(times[n] > 1 for n in j["names"])]
        names = sorted({n for j in cands for n in j["names"]})
        if not names:
            continue
        try:
            listed, why = lister(cat, names)
        except Exception as e:   # noqa: BLE001 - no list = the plan as it is, said in the report
            listed, why = None, f"{type(e).__name__}: {str(e)[:120]}"
        if listed is None:
            rec["not_read"].append(f"{cat}: the list of {len(names)} file(s) was not read ({why})")
            continue
        rec["listed"] += len(names)
        rec["not_read"] += [f"{cat}: {n} is not in the list" for n in names if not sum((listed.get(n) or {}).values())]

        def tests(n, projs, listed=listed):
            return sum((listed.get(n) or {}).get(p, 0) for p in projs)

        for j in cands:
            if all(tests(n, j["projects"]) == 0 and any(k is not j and n in k["names"] and tests(n, k["projects"]) > 0 for k in mine) for n in j["names"]):
                drop.add(id(j))
                rec["omitted"].append({"label": j["label"], "category": cat, "files": sorted(j["names"]), "projects": list(j["projects"]),
                                       "reason": "0 tests in these projects by playwright --list; "
                                       + "; ".join(f"{n}: {', '.join(f'{p} {c}' for p, c in sorted(listed[n].items()))}" for n in sorted(j["names"]))})
    return [j for j in jobs if id(j) not in drop], rec


def run_frontend_v2(wt, fe, logd, cls, dead):
    """v2: preview and dev servers up together, every job in one pool, then every failure settled (retried alone) in order."""
    slots = knob("GATE_PW_SLOTS", 12, 12)
    cap = pool_cap_fn(slots)   # GATE-OOM-2590: memory-aware slot budget (the live shards' reservation first)
    costs = prior_costs()
    static = pick_static(cls, costs)               # GATE-SHORTER-2780: the source checks first of all
    early = pick_early(dict(cls, rest={k: v for k, v in cls["rest"].items() if k not in static}), costs)   # GATE-FAST-2291: the early layout stage, then the main pool without both
    units = pick_units(cls, costs, set(static) | set(early))   # GATE-SHORTER-2780: the third early round
    first_specs = {**static, **early, **units}
    left_out = early_left_out(cls, costs, static, early, units)
    if first_specs:
        print(f"early stage: {len(first_specs)} specs; left to the pool by their recorded time: {len(left_out)}"
              + "".join(f"{', ' if i else ': '}{n} ({sec} s)" for i, (n, sec) in enumerate(left_out)), flush=True)
    cls_main = dict(cls, rest={k: v for k, v in cls["rest"].items() if k not in first_specs}) if first_specs else cls
    jobs = v2_jobs(cls_main, costs, TIER, SKIP_DEV)
    early_jobs = plan_early_jobs(cls, static, costs, "early_static_") + plan_early_jobs(cls, early, costs) + plan_early_jobs(cls, units, costs, "early_units_")
    jobs, unit_list = drop_empty_units(jobs, lambda cat, names: list_tests(fe, names, logd, cat))
    early_jobs, early_list = drop_empty_units(early_jobs, lambda cat, names: list_tests(fe, names, logd, cat))
    unit_list = {k: unit_list[k] + early_list[k] for k in unit_list}
    for o in unit_list["omitted"]:
        print(f"plan: no job for {o['label']} ({', '.join(o['files'])}): {o['reason']}", flush=True)
    for x in unit_list["not_read"]:
        print(f"plan: nothing dropped - {x}", flush=True)
    urls, servers = {}, []
    if early_jobs or any(j["cat"] in ("preview", "pixel") for j in jobs):
        port = free_port()
        vp, ok = start_vite(fe, "preview", port, logd, dead)
        servers.append(vp)
        if ok:
            urls["preview"] = urls["pixel"] = f"http://127.0.0.1:{port}/"
        else:
            item("preview", "vite preview", "FAIL", "did not start"); count("preview", "fail")
    if any(j["cat"] == "dev" for j in jobs):
        port = free_port()
        vp, ok = start_vite(fe, "dev", port, logd, dead)
        servers.append(vp)
        if ok:
            urls["dev"] = f"http://127.0.0.1:{port}/"
        else:
            item("dev", "vite dev server", "FAIL", "did not start"); count("dev", "fail")
    jobs = [j for j in jobs if j["kind"] in ("fixture", "visual") or j["cat"] in urls]

    def runner(j):
        if j["kind"] == "pw":
            rows, rc, to = run_pw(fe, j["names"], j["projects"], urls[j["cat"]], logd, j["label"], workers=j["workers"],
                                  grep_invert="pixel-stable" if j["cat"] == "preview" else None, timeout=left(),
                                  until=pool_deadline)   # GATE-OOM-2590: the retry / shard re-run reserve
            with Recording(j["label"], job_sig(j)):   # GATE-FAST-2291: settled at once = a finished, checkpointed unit (resume skips it)
                settle(j["cat"], rows, rc, to, fe, logd, urls[j["cat"]], {}, j["label"])
            return []
        if j["kind"] == "pixel":
            out = []
            index = j.get("pixel_index") or {}
            for i, name in enumerate(j["names"]):
                snap = fe / "tests" / f"{name}-snapshots"
                if not (snap.is_dir() and any(snap.glob("*-linux.png"))):
                    count("pixel", "skipped"); item("pixel", name, "SKIPPED_NO_BASELINE", "no *-linux.png baseline in " + snap.name)
                    continue
                lab = f"pixel_{index.get(name, i)}"   # GATE-SPEED-2550: the global index, unique across the pixel chunks
                rows, rc, to = run_pw(fe, [name], ["desktop", "mobile"], urls["pixel"], logd, lab, workers=1, grep="pixel-stable", timeout=left(),
                                      until=pool_deadline)
                pixel_note(rows)
                out.append(("pixel", rows, rc, to, lab))
            return out
        if j["kind"] == "fixture":
            fixture_block(wt, fe, logd, cls, j.get("group"))
            return []
        visual_block(wt, fe, logd, dead)
        return []

    def settle_jobs(jl, res_):
        for j in _order(jl):
            r = res_.get(j["label"], (None, 0, 0))[0]
            if isinstance(r, BaseException):
                # FIX-GATE-2570 (CD2-01): the crashed job names its files; a crashed visual step is a visual-run failure (the step did
                # not run - hard, never quarantined), not a "visual case" called "visual" that a re-run would re-check as nothing
                jcat = VISUAL_RUN_CAT if j["kind"] == "visual" else j["cat"]
                count(jcat, "fail"); item(jcat, j["label"], "FAIL", f"job crashed: {type(r).__name__}: {str(r)[:150]}", files=job_files(j))
                continue
            for cat, rows, rc, to, lab in r or []:
                settle(cat, rows, rc, to, fe, logd, urls[cat], {}, lab)

    def take_resumed(jl):
        """--resume: jobs finished in an earlier run of the same sha are merged from the checkpoint and not run again."""
        keep = []
        for j in jl:
            if j["kind"] == "pw" and ckpt_reusable(j["label"], job_sig(j)):
                ckpt_apply(j["label"])
            else:
                keep.append(j)
        return keep

    try:
        early_all = [j for j in early_jobs if j["cat"] in urls]
        nearly, first0 = 0, len(ITEMS)
        # the early rounds: first in the queue, in parallel with the backend shards already running. GATE-SHORTER-2780: the static round
        # (about two minutes, no browser), the layout stage, then the other unit specs and the tabs. A red one is written to the early
        # report when its round is settled; the rounds left still run, so that one stop gives the whole list; the pool does not start.
        for stage, what, picked in (("static", "source checks", static), ("layout", "early layout stage", early), ("units", "unit and tab specs", units)):
            mine = [j for j in early_all if early_stage_of(j["label"]) == stage]
            if not mine:
                continue
            first, t0 = len(ITEMS), time.time()
            early_jobs = take_resumed(mine)
            nearly += len(early_jobs)
            specs, facts = sorted(picked), {"jobs": [j["label"] for j in early_jobs]}
            EARLY.update(failfast=EARLY_FAILFAST, stopped=False, left_out=[list(x) for x in left_out])
            status("running", f"{what}: {len(specs)} specs, {len(early_jobs)} jobs")
            phase = f"early-{stage}"
            with Phase(phase, f"{what} (Playwright, dist preview)"):
                # GATE-MEM-2630: the early jobs are short (minutes) and the shards have only started - the live guard with each job's
                # window alone keeps the floor; the shards' peak reservation (the cap) would squeeze the fail-fast stage for nothing
                early_cap = None if MEM_EARLY_LIVE else cap
                if stage == "units":   # GATE-SHORTER-2780: about ten minutes, and the shards have grown: the pool's cap
                    early_cap = cap
                res_e = run_pool(early_jobs, slots, runner, cap=early_cap)
            with Phase(phase + "-settle", f"{what}: retry failures alone"):
                settle_jobs(early_jobs, res_e)
            new = [i for i in ITEMS[first:] if i["status"] == "FAIL"]
            facts.update(specs=specs, failures=len(new), seconds=int(time.time() - (T0 if stage == "layout" else t0)),
                         jobs_detail=[{"label": j["label"], "workers": j["workers"], "files": len(j["names"]),
                                       "wall_s": res_e.get(j["label"], (0, None, None))[2]} for j in _order(early_jobs)])
            EARLY.update(facts if stage == "layout" else {stage: facts})
            if new:
                files = {i["id"].split(":")[0] for i in new}
                write_early_report(early_bad(ITEMS, first0), sorted(first_specs), stopped=False)
                print(f"{what}: {len(files)} red spec file(s) after one retry alone, see gate_{TAG}_{STATE['sha']}.early.md: {', '.join(sorted(files))[:600]}", flush=True)
                if len(files) > EARLY_STOP_FILES and EARLY_FAILFAST == "stop":   # the build or the page itself is broken: every further round would only wait for time-outs
                    break
        bad = early_bad(ITEMS, first0) if early_all else []
        if bad and EARLY_FAILFAST == "stop":
            EARLY["stopped"] = True
            write_early_report(bad, sorted(first_specs))
            raise SystemExit(f"early layout stage failed ({len(bad)} failing test(s) after one retry alone): the gate stopped before the pool, "
                             f"see gate_{TAG}_{STATE['sha']}.early.md")
        jobs = take_resumed(jobs)
        order, order_name, prof = None, "area", None
        if cap is not None:   # GATE-PLAN-MEM-2600: the cap over the pool's time from the shards still to run; long jobs first when it binds
            prof = live_cap_profile(slots)
            order, order_name = pool_order(jobs, slots, prof)
            pp = planned_pool(jobs, slots, prof)
            MEM_PLAN["pool_plan"] = {"order": order_name, "profile": [[round(x), c] for x, c in prof], "binds": pp["binds"],
                                     "makespan_s": round(pp["makespan_s"]), "makespan_nomem_s": round(pp["makespan_nomem_s"]),
                                     "mean_slots": pp["mean_slots"]}
            print(f"memory plan: pool cap {profile_text(prof, slots)}; start order {order_name}; planned pool ~{pp['makespan_s'] / 60:.0f} min "
                  f"(~{pp['makespan_nomem_s'] / 60:.0f} min without the cap, {pp['mean_slots']} effective slots)", flush=True)
            w = wall_warning(time.time() - T0 + pp["makespan_s"], TOTAL, "elapsed + planned pool")
            if w:
                print("memory plan: " + w, flush=True)
                MEM_PLAN["pool_plan"]["warning"] = w
        status("running", f"Playwright pool: {len(jobs)} jobs, {slots} worker slots" + (f" (memory cap {cap()} now)" if cap else ""))
        with Phase("playwright-pool", "Playwright pool (v2)"):
            res = run_pool(jobs, slots, runner, cap=cap, order=order)
        if MEM_PLAN:   # GATE-MEM-2630: what the live guard held back (the report's pool / environment sections)
            with _LOCK:
                MEM_PLAN["guard"] = dict(MEM_GUARD, events=list(MEM_GUARD["events"]))
        with Phase("playwright-settle", "Playwright: retry failures alone"):
            settle_jobs(jobs, res)
    finally:
        for vp in servers:
            reap(vp)
    return {"slots": slots, "early": nearly, "memory": dict(MEM_PLAN) if MEM_PLAN else None, "unit_list": unit_list,
            "deadline_reserve_s": {"settle": settle_reserve_secs(), "shard_rerun": rerun_reserve_secs()},
            "jobs": [{"label": j["label"], "cat": j["cat"], "workers": j["workers"], "files": len(j["names"]),
                      "est_s": round(j["est"]), "start_s": res.get(j["label"], (0, None, None))[1],
                      "wall_s": res.get(j["label"], (0, None, None))[2]} for j in _order(jobs)]}


EARLY_FAILFAST = (os.environ.get("GATE_EARLY_FAILFAST") or "stop").strip().lower()   # stop (owner answer 1A) | continue
EARLY_STOP_FILES = int(os.environ.get("GATE_EARLY_STOP_FILES") or "8")   # GATE-SHORTER-2780: more red files than this in one round = no further round


def early_stage_of(label):
    """static | units | layout: the early round of a job, by its label (plan_early_jobs)."""
    return "static" if label.startswith("early_static_") else "units" if label.startswith("early_units_") else "layout"


def early_bad(items, first):
    """The reasons for an early stop: what failed since the early rounds began, and the findings of the spec wait lint (it ran before them)."""
    return [i for i in items[:first] if i["status"] == "FAIL" and i["category"] == "lint"] + [i for i in items[first:] if i["status"] == "FAIL"]


def pick_early(cls, costs):
    """{spec file: classification entry} of the early layout stage: the dist-preview specs matching gate_early_layout.json, in the
    pattern order, until max_worker_seconds of recorded cost (60 s for a spec nobody timed). {} when the stage is off or the file is
    missing. Pure: reads the JSON next to the engine only."""
    import fnmatch
    if os.environ.get("GATE_EARLY_LAYOUT", "1") == "0" or LANE or TIER == "S":
        return {}
    try:
        cfg = json.loads((HERE / EARLY_FILE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    cap, used, out = float(cfg.get("max_worker_seconds", 3300)), 0.0, {}
    for pat in cfg.get("include", []):
        for name in sorted(cls["rest"]):
            if name in out or not fnmatch.fnmatch(name, pat):
                continue
            c = costs.get(name, 60.0)
            if used + c > cap:
                continue
            out[name] = cls["rest"][name]
            used += c
    return out


def pick_static(cls, costs):
    """GATE-SHORTER-2780: {spec file: classification entry} of the static round: the specs scans_source() marked, each under
    `max_file_seconds` of recorded cost (10 s for one nobody timed), the readers of the whole tree before the readers of named files,
    the cheapest first, until `max_worker_seconds` ("static" in
    gate_early_layout.json; no such entry = no round). GATE_EARLY_STATIC=0: they run in the pool as before."""
    if os.environ.get("GATE_EARLY_LAYOUT", "1") == "0" or os.environ.get("GATE_EARLY_STATIC", "1") == "0" or LANE or TIER == "S":
        return {}
    try:
        cfg = json.loads((HERE / EARLY_FILE).read_text(encoding="utf-8"))["static"]
        per_file, room = float(cfg["max_file_seconds"]), float(cfg["max_worker_seconds"])
    except (OSError, ValueError, KeyError, TypeError):
        return {}
    out = {}
    for _, sec, name in sorted((-v["scan"], float(costs.get(n, 10.0)), n) for n, v in cls["rest"].items() if v.get("scan")):
        if sec > per_file or sec > room:
            continue
        out[name] = cls["rest"][name]
        room -= sec
    return out


def pick_units(cls, costs, taken):
    """GATE-SHORTER-2780: {spec file: classification entry} of the third early round: the dist-preview specs matching "units" in
    gate_early_layout.json that no round before took: those of `named` (the tabs, the page access screen) whatever they cost, then those of
    `include` (the other unit specs), each under `max_file_seconds` of recorded cost (nobody timed it: 10 s for a unit spec, 60 s for
    another); in the pattern order and the cheapest first until `max_worker_seconds`. No such entry, or GATE_EARLY_UNITS=0: they run in the pool as before."""
    import fnmatch
    if os.environ.get("GATE_EARLY_LAYOUT", "1") == "0" or os.environ.get("GATE_EARLY_UNITS", "1") == "0" or LANE or TIER == "S":
        return {}
    try:
        cfg = json.loads((HERE / EARLY_FILE).read_text(encoding="utf-8"))["units"]
        per_file, room = float(cfg["max_file_seconds"]), float(cfg["max_worker_seconds"])
        pats = [(p, room) for p in cfg.get("named", [])] + [(p, per_file) for p in cfg["include"]]   # a named spec never falls out by its time
    except (OSError, ValueError, KeyError, TypeError):
        return {}
    out = {}
    for pat, limit in pats:
        for sec, name in sorted((float(costs.get(n, 10.0 if n.startswith("unit-") else 60.0)), n) for n in cls["rest"] if fnmatch.fnmatch(n, pat)):
            if name in out or name in taken or sec > limit or sec > room:
                continue
            out[name] = cls["rest"][name]
            room -= sec
    return out


def early_left_out(cls, costs, static, early, units):
    """GATE-SHORTER-2780: [(spec file, recorded seconds)] that a round of the early stage names or marks but no round took: its recorded
    time is over a limit of gate_early_layout.json. They run in the pool; the log and the report name each of them, because a spec
    that gets slower would leave the stage without a word. The longest first. A round that is switched off names nothing."""
    import fnmatch
    try:
        cfg = json.loads((HERE / EARLY_FILE).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    u = cfg.get("units") or {}
    pats = (list(cfg.get("include", [])) if early else []) + (list(u.get("named", [])) + list(u.get("include", [])) if units else [])
    left = [n for n, v in cls["rest"].items() if n not in static and n not in early and n not in units
            and ((static and v.get("scan")) or any(fnmatch.fnmatch(n, p) for p in pats))]
    return sorted(((n, round(float(costs.get(n, 0.0)))) for n in left), key=lambda x: (-x[1], x[0]))


def early_md(e):
    """The lines of the early stage in the gate's report."""
    md = ["", "## שלב פריסה מוקדם", "", f"- {len(e.get('specs', []))} קבצים, כשלים אחרי ריצה חוזרת: {e.get('failures', 0)}, מדיניות כשל: {e.get('failfast')}"
          + (", **השער נעצר בשלב זה**" if e.get("stopped") else "")]
    if e.get("static"):   # GATE-SHORTER-2780: the round before it
        md += [f"- לפניו, בדיקות שקוראות את הקוד בלבד: {len(e['static']['specs'])} קבצים ב־{e['static']['seconds']} שניות, כשלים: {e['static']['failures']}"]
    if e.get("units"):    # ... and the one after it
        md += [f"- אחריו, בדיקות יחידה, לשוניות וגישת הדף: {len(e['units']['specs'])} קבצים ב־{e['units']['seconds']} שניות, כשלים: {e['units']['failures']}"]
    if e.get("left_out") is not None:
        md += [f"- נשארו להרצה הגדולה בגלל הזמן שנרשם להם: {len(e['left_out'])} קבצים"
               + "".join(f"{', ' if i else ': '}{n} ({sec} שניות)" for i, (n, sec) in enumerate(e["left_out"]))]
    return md


def pixel_note(rows):
    """GATE-SHORTER-2780: the pictures of one pixel file that differ, said when the file ends: a log line and
    gate_<tag>_<sha>.early_pixel.md. No verdict: every one of them is still retried alone at the end of the pool."""
    bad = [r for r in rows or [] if r["status"] == "unexpected"]
    if not bad:
        return
    p = RES / f"gate_{TAG}_{STATE['sha']}.early_pixel.md"
    lines = [f"- {ident_of(r)} - {r.get('error') or ''}" for r in bad]
    print("\n".join([f"pixel: {len(bad)} picture test(s) differ on the first run (retried alone at the end), see {p.name}", *lines]), flush=True)
    with _LOCK:
        head = "" if p.is_file() else (f"# {BR} @ {STATE['sha']}: pictures that differ, first run\n\nNot the verdict: each is retried alone at the end of the "
                                       "pool. A change that is meant: refresh these baselines on the runner now, the targeted run after the gate needs them.\n\n")
        with p.open("a", encoding="utf-8") as fh:
            fh.write(head + "\n".join(lines) + "\n")


def plan_early_jobs(cls, early, costs, prefix="early_"):
    """Playwright jobs of the early stage (labels early_*): the same grouping as the main pool, but a short chunk target so
    the stage runs wide and ends in minutes. GATE-POOL-CHUNKS: never in chunk mode (chunk_workers=0) - the stage is a few minutes
    on the live guard, not the pool's tail. GATE-SHORTER-2780: the static round (early_static_) is two minutes, four workers at most; the
    third round (early_units_) is planned as the pool is, but in one-worker jobs, so that they fill a low memory cap (three slots)."""
    if not early:
        return []
    stage = early_stage_of(prefix)
    target = 60 if stage == "static" else 150 if stage == "units" else knob("GATE_EARLY_TARGET_SECS", 240, 240)
    widest = 4 if stage == "static" else knob("GATE_PW_MAX_WORKERS", int(PW_WORKERS), 6)
    jobs = plan_pw_jobs("preview", early, costs, target, knob("GATE_W1_MAX_CHUNKS", 3, 8), widest, min(widest, int(PW_WORKERS)),
                        chunk_workers=1 if stage == "units" else 0)
    for j in jobs:
        j["label"] = prefix + j["label"]
    return jobs


def write_early_report(bad, specs=None, stopped=True):
    """The immediate report of a failed early layout stage: gate_<tag>_<sha>.early.md/.json. NOT a gate verdict file (no verdict key).
    GATE-SHORTER-2780: written after each early round with a red spec (stopped=False: the gate is still in its early rounds)."""
    sha = STATE["sha"]
    specs = EARLY.get("specs", []) if specs is None else specs
    base = RES / f"gate_{TAG}_{sha}.early"
    elapsed = int(time.time() - T0)
    doc = {"early_layout_report": True, "branch": BR, "sha": sha, "elapsed_s": elapsed, "failfast": EARLY_FAILFAST,
           "stopped": stopped, "specs": specs, "failures": [{"category": i["category"], "id": i["id"], "reason": i.get("reason", "")} for i in bad],
           "resources": dict(RESOURCES), "started": STARTED, "written": now()}
    write_json(Path(str(base) + ".json"), doc)
    md = [f"# שלב פריסה מוקדם נכשל: {BR} @ {sha}", "",
          (f"- השער נעצר מיד (fail-fast, החלטת הבעלים 1א)." if stopped else "- השער עוד רץ: הסבבים המוקדמים שנותרו משלימים את הרשימה"
           + (", ואז הוא נעצר." if EARLY_FAILFAST == "stop" else ", והוא ממשיך (GATE_EARLY_FAILFAST=continue)."))
          + f" זמן מתחילת השער: {elapsed // 60} דקות {elapsed % 60} שניות.",
          f"- {len(bad)} כשלים אחרי ריצה חוזרת אחת לבד, מתוך {len(specs)} קבצים בשלב.",
          f"- עומס מרבי {RESOURCES.get('max_load1')}, זיכרון פנוי מינימלי {RESOURCES.get('min_mem_available_mb')} MB "
          f"(עומס מעל 30 עם פסק זמן טעינה = כנראה תקלת ריצה, לא באג).", "",
          "## הכשלים", ""] + [f"- [{i['category']}] {i['id']}" + (f" - {i.get('reason', '')}" if i.get("reason") else "") for i in bad] + \
         ["", "בדיקות השרת והדפדפן המלא לא הושלמו. אחרי התיקון: הרצה חוזרת ממוקדת (--after) או שער מחדש.",
          "To keep collecting failures instead of stopping: GATE_EARLY_FAILFAST=continue."]
    Path(str(base) + ".md").write_text("\n".join(md) + "\n", encoding="utf-8")


def visual_case_id(r):
    """The report id of one visual case (also the quarantine `match` target): `screen / state / scheme / project`."""
    return f"{r.get('screen')} / {r.get('state')} / {r.get('scheme')} / {r.get('project')}"


def parse_visual_case(ident):
    """`screen / state / scheme / project` -> dict, or None for anything else (e.g. the `visual matrix: ...` run failures)."""
    parts = [x.strip() for x in str(ident).split(" / ")]
    if len(parts) != 4 or not all(parts):
        return None
    return dict(zip(("screen", "state", "scheme", "project"), parts))


def summarize_visual(rows):
    """rows = visual.mjs results.json. Returns {pass, diff, error, nobase, diffs:[label,...]}."""
    c = {"pass": 0, "diff": 0, "error": 0, "nobase": 0, "diffs": []}
    for r in rows:
        st = r.get("status")
        if st == "pass":
            c["pass"] += 1
        elif st == "no-baseline":
            c["nobase"] += 1
        else:
            c["error" if st == "error" else "diff"] += 1
            c["diffs"].append(visual_case_id(r))
    return c


def judge_visual(first, retry):
    """T074 flaky-render policy. `first` = the rows of the run, `retry` = the rows of the re-capture of the differing cases alone
    (None when the retry produced no results). Per case: pass -> pass; no-baseline -> nobase (never a pass); differs or errors on the
    first run -> FLAKY when the retry matches the baseline, FAIL when the retry differs again, errors, misses the case or did not run.
    Returns {"pass": n, "nobase": [ids], "flaky": [ids], "fail": [(id, reason)]}."""
    out = {"pass": 0, "nobase": [], "flaky": [], "fail": []}
    again = {visual_case_id(r): r.get("status") for r in (retry or [])}
    for r in first:
        cid, st = visual_case_id(r), r.get("status")
        if st == "pass":
            out["pass"] += 1
        elif st == "no-baseline":
            out["nobase"].append(cid)
        elif retry is None:
            out["fail"].append((cid, f"{st} on the first run; the retry alone produced no results (see visual-retry.log)"))
        elif again.get(cid) == "pass":
            out["flaky"].append(cid)
        else:
            out["fail"].append((cid, f"{st} on the first run and {again.get(cid) or 'missing'} on the retry alone "
                                     "(see visual/index.html and visual-retry/index.html)"))
    return out


def visual_selection_args(cases):
    """visual.mjs arguments that capture at least `cases` (ids): their screens on their projects (other states / schemes of those
    screens are captured too and ignored by the caller)."""
    parsed = [x for x in (parse_visual_case(c) for c in cases) if x]
    return ["--screens", ",".join(sorted({x["screen"] for x in parsed})), "--projects", ",".join(sorted({x["project"] for x in parsed}))]


def rerun_visual_cases(report_path):
    """Gate-2 quarantine re-run: the visual FAIL case ids of the first report (only those are re-checked)."""
    try:
        d = json.loads(Path(report_path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return []
    return sorted({i["id"] for i in d.get("items", []) if i.get("category") == "visual" and i.get("status") == "FAIL" and parse_visual_case(i.get("id"))})


def _visual_rows(fe, logd, sel_args, name, base_url):
    """One visual.mjs run into logd/<name>/. Returns (rows or None, rc, timed_out, log text)."""
    out = logd / name
    rc, to = run(["node", "scripts/visual.mjs", "run", *sel_args, "--out", str(out)], fe, logd / f"{name}.log",
                 env={"SW_BASE_URL": base_url}, timeout=min(1500, left()))
    rj = out / "results.json"
    txt = (logd / f"{name}.log").read_text(errors="replace") if (logd / f"{name}.log").exists() else ""
    if not rj.exists():
        return None, rc, to, txt
    try:
        return json.loads(rj.read_text()), rc, to, txt
    except ValueError:
        return None, rc, to, txt


def run_visual(wt, fe, base_url, logd):
    """The M074 visual matrix for the screens this branch touches (vs VISUAL_BASE) against the committed linux baselines.
    Warn mode never changes the verdict (differences are a report section only). Block mode (the default since T074) applies
    judge_visual(): one re-capture of the differing cases alone, FLAKY when it matches, FAIL when it differs again."""
    out = logd / "visual"
    rerun = VISUAL_RERUN_CASES is not None
    if rerun:
        if not VISUAL_RERUN_CASES:
            return
        sel = visual_selection_args(VISUAL_RERUN_CASES)
    elif VISUAL_SCOPE == "all":
        sel = ["--all"]
    else:
        sel = ["--touched", "--base", VISUAL_BASE]
    rows, rc, to, txt = _visual_rows(fe, logd, sel, "visual", base_url)
    if rows is None:
        if not rerun and "no screen is touched" in txt:
            VISUAL_INFO.update(mode=VISUAL, touched=0, summary="no screen touched by this change")
            return
        VISUAL_INFO.update(mode=VISUAL, error=f"visual.mjs produced no results (rc={rc}, timeout={to}); see visual.log")
        if VISUAL == "block":
            count(VISUAL_RUN_CAT, "fail"); item(VISUAL_RUN_CAT, "visual matrix: no results", "FAIL", VISUAL_INFO["error"])
        return
    if rerun:   # only the quarantined cases count; one the run did not produce is an error, never a pass
        want = set(VISUAL_RERUN_CASES)
        have = {visual_case_id(r): r for r in rows}
        rows = [have.get(cid) or dict(parse_visual_case(cid), status="error") for cid in sorted(want)]
    c = summarize_visual(rows)
    VISUAL_INFO.update(mode=VISUAL, scope=VISUAL_SCOPE, base=VISUAL_BASE, counts={k: v for k, v in c.items() if k != "diffs"}, diffs=c["diffs"], report=str(out / "summary.md"),
                       html=str(out / "index.html"), rerun_only=sorted(VISUAL_RERUN_CASES) if rerun else None)
    if VISUAL != "block":
        return
    retry = None
    if c["diffs"]:
        status("running", f"visual matrix: re-capturing {len(c['diffs'])} differing case(s) alone")
        retry, rrc, rto, _ = _visual_rows(fe, logd, visual_selection_args(c["diffs"]), "visual-retry", base_url)
        VISUAL_INFO.update(retry={"cases": len(c["diffs"]), "rc": rrc, "timeout": rto, "results": retry is not None,
                                  "report": str(logd / "visual-retry" / "summary.md")})
    j = judge_visual(rows, retry)
    VISUAL_INFO.update(flaky=j["flaky"], failed=[cid for cid, _ in j["fail"]], nobase=j["nobase"])
    count("visual", "pass", j["pass"])
    count("visual", "skipped", len(j["nobase"]))
    for cid in j["nobase"]:
        item("visual", cid, "SKIPPED_NO_BASELINE", "no linux baseline: not compared (node scripts/visual.mjs accept --screens <id> on the runner)")
    for cid in j["flaky"]:
        count("visual", "flaky"); item("visual", cid, "FLAKY", "differed on the first run, matched the baseline on the retry alone")
    for cid, why in j["fail"]:
        count("visual", "fail"); item("visual", cid, "FAIL", why)


def load_baseline(wt=None):
    """gate_baselines.json of the branch under test (scripts/gate/), else the copy next to this script. Returns (dict, source)."""
    cands = ([Path(wt) / "scripts" / "gate" / BASELINE_NAME] if wt else []) + [HERE / BASELINE_NAME]
    for c in cands:
        try:
            return json.loads(c.read_text()), str(c)
        except Exception:
            continue
    return {}, ""


def passed_of(cat):
    v = COUNTS.get(cat) or {}
    return v.get("pass", 0) + v.get("flaky", 0)       # flaky = failed once, passed alone: it did run and pass


def drop_threshold(cat, baseline=None):
    """The count-drop threshold of one category: GATE_DROP_THRESHOLD_<CAT> > GATE_DROP_THRESHOLD (all categories) > "thresholds" of
    the baseline file > DEFAULT_DROP_THRESHOLDS > DROP_THRESHOLD (0.70)."""
    env = os.environ.get("GATE_DROP_THRESHOLD_" + re.sub(r"[^A-Za-z0-9]", "_", cat).upper())
    for v in (env, os.environ.get("GATE_DROP_THRESHOLD"), ((baseline or {}).get("thresholds") or {}).get(cat)):
        try:
            if v is not None and str(v).strip() != "":
                return float(v)
        except (TypeError, ValueError):
            continue
    return DEFAULT_DROP_THRESHOLDS.get(cat, DROP_THRESHOLD)


def _parse_finished(s):
    """A report's "finished" (now() format, or without the zone = UTC) as an epoch, or None."""
    import datetime as _dt
    for fmt in ("%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%dT%H:%M:%S"):
        try:
            d = _dt.datetime.strptime(str(s), fmt)
        except (TypeError, ValueError):
            continue
        return (d if d.tzinfo else d.replace(tzinfo=_dt.timezone.utc)).timestamp()
    return None


def baseline_ref_dirs():
    """Where the green full runs are: GATE_BASELINE_REF_DIRS (os.pathsep list), else RES and RES/nightly (and RES's parent when RES is the
    nightly's own directory). The timing and fixture lanes keep their own directories and never contribute."""
    env = os.environ.get("GATE_BASELINE_REF_DIRS")
    if env:
        return [Path(x) for x in env.split(os.pathsep) if x.strip()]
    dirs = [RES, RES / "nightly"]
    if RES.name == "nightly":
        dirs.append(RES.parent)
    return dirs


def reference_baseline(tier, dirs=None, now_ts=None, max_days=None):
    """GATE-TRUST-2540 (TR-07): {category: {"value", "report", "finished", "age_days"}} - per category, the passed count of the newest
    GREEN FULL run of this tier that really checked that category (its baseline_check row is "ok" or "waived": not a selection, not a
    skipped category, not a lane). A waived row is the lead's accepted new count, so it is a valid reference."""
    now_ts = now_ts or time.time()
    max_days = BASELINE_REF_DAYS if max_days is None else max_days
    ref = {}
    seen = set()
    for d in (dirs if dirs is not None else baseline_ref_dirs()):
        try:
            files = sorted(Path(d).glob("gate_*.json"))
        except OSError:
            continue
        for p in files:
            if any(m in p.name for m in BASELINE_REF_SKIP) or p.resolve() in seen:
                continue
            seen.add(p.resolve())
            try:
                doc = json.loads(p.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if not isinstance(doc, dict) or doc.get("verdict") != "pass" or doc.get("tier") != tier:
                continue
            if (doc.get("selection") or {}).get("reduced"):
                continue
            fin = _parse_finished(doc.get("finished"))
            if fin is None or fin > now_ts or (now_ts - fin) / 86400 > max_days:
                continue
            cand, rows = doc.get("baseline_candidate") or {}, doc.get("baseline_check") or {}
            for cat, row in rows.items():
                if not isinstance(row, dict) or row.get("state") not in ("ok", "waived") or not isinstance(cand.get(cat), int):
                    continue
                if cat not in ref or fin > ref[cat]["_ts"]:
                    ref[cat] = {"value": cand[cat], "report": p.name, "finished": doc.get("finished"),
                                "age_days": round((now_ts - fin) / 86400, 1), "_ts": fin}
    for v in ref.values():
        v.pop("_ts", None)
    return ref


def effective_baseline(baseline, tier, ref):
    """The tracked file as a floor, raised per category by the reference run. Returns (baseline doc, warnings); the doc carries
    "sources" {category: where its value came from}."""
    baseline = dict(baseline or {})
    floor = dict(((baseline.get("tiers") or {}).get(tier)) or {})
    if not floor:
        return baseline, []
    eff, src, warns = dict(floor), {c: "gate_baselines.json (floor)" for c in floor}, []
    for cat, r in (ref or {}).items():
        if cat in floor and r["value"] > floor[cat]:
            eff[cat], src[cat] = r["value"], f"{r['report']} ({str(r['finished'])[:10]}, green full run)"
    used = sorted({r["report"] for c, r in (ref or {}).items() if c in floor and src.get(c, "").startswith(r["report"])})
    if not ref:
        warns.append(f"no green full tier-{tier} run in the last {BASELINE_REF_DAYS:g} days: the count-drop check used the tracked floor only "
                     "(gate_baselines.json), which may be far below today's suite")
    old = [c for c, r in (ref or {}).items() if c in floor and r["age_days"] > BASELINE_REF_WARN_DAYS]
    if old:
        warns.append(f"the newest green full run is more than {BASELINE_REF_WARN_DAYS} days old for {', '.join(sorted(old))}: the baseline may be stale")
    tiers = dict(baseline.get("tiers") or {})
    tiers[tier] = eff
    baseline.update({"tiers": tiers, "sources": src, "reference_reports": used})
    return baseline, warns


def check_baselines(baseline, tier):
    """Compare every baselined category's passed count with its baseline (effective_baseline(): the tracked floor raised by the newest
    green full run) and the category's threshold (drop_threshold()). Returns warnings (strings)."""
    BASELINE_ROWS.clear()
    warns = []
    base = (baseline or {}).get("tiers", {}).get(tier)
    if not base:
        warns.append(f"no baseline for tier {tier}: the count-drop check was NOT applied")
        return warns
    sources = (baseline or {}).get("sources") or {}
    for cat, exp in base.items():
        thr = drop_threshold(cat, baseline)
        if cat in SKIPPED_CATS:
            warns.append(f"category {cat} was not run in this partial run (GATE_SKIP_*): its baseline was NOT checked")
            continue
        if cat in REDUCED_CATS:   # --select-base: fewer files on purpose; the per-process zero-test / crash guards still apply
            warns.append(f"category {cat} ran a diff selection ({REDUCED_CATS[cat]}): its baseline ratio was NOT checked")
            BASELINE_ROWS[cat] = {"baseline": exp, "actual": passed_of(cat), "ratio": round(passed_of(cat) / exp, 3) if exp else 1.0, "state": "selection",
                                  "threshold": thr, "source": sources.get(cat, "gate_baselines.json")}
            continue
        act = passed_of(cat)
        ratio = (act / exp) if exp else 1.0
        low = act < thr * exp
        state = "ok"
        if low and ALLOW_DROP:
            state = "waived"
            item("baseline", cat, "WAIVED", f"{act} passed vs baseline {exp} ({ratio:.0%}) - waived by --allow-count-drop: {ALLOW_DROP}")
        elif low:
            state = "low"
            count("baseline", "fail")
            item("baseline", cat, "FAIL", f"{act} passed vs baseline {exp} ({ratio:.0%}, from {sources.get(cat, 'gate_baselines.json')}), below the {cat} "
                 f"threshold {thr:.0%}: a suite that lost tests is not a pass (re-run with --allow-count-drop \"<reason>\" only when the drop is intended)")
        BASELINE_ROWS[cat] = {"baseline": exp, "actual": act, "ratio": round(ratio, 3), "state": state, "threshold": thr,
                              "source": sources.get(cat, "gate_baselines.json")}
    for cat in COUNTS:
        if cat not in base and cat != "baseline" and cat not in OPTIONAL_CATS:
            warns.append(f"category {cat} has no baseline entry")
    return warns


def partial_categories():
    """FIX-GATE3-2571 (CD3-08, CD4-02): every test category or BLOCKING stage an operator switch left out of this run - such a run is
    never "full" (no tag nightly, no selection nightly, no coverage anchor). GATE_SKIP_BACKEND / GATE_SKIP_DEV, the visual step off
    or warn-only (GATE_VISUAL=off|warn, --no-visual, --visual; nightly SW_NIGHTLY_VISUAL=off|warn), GATE_ADDON_BUILD=off,
    GATE_FE_STATIC=off and GATE_SPEC_LINT=0. A diff selection's --no-visual is a selection run anyway (mode select)."""
    out = set(SKIPPED_CATS)
    if VISUAL != "block":
        out.add("visual")
    if addon_build_mode() == "off":
        out.add(ADDON_BUILD_CAT)
    if fe_static_mode() == "off":
        out.add(FE_STATIC_CAT)
    if not LATE_LINT_ENABLED:
        out.add("lint")
    return sorted(out)


def environment_md(env):
    """GATE-OOM-2590: the report's environment section - the machine's side of the run, never a product result."""
    md = ["", "## סביבה (זיכרון, OOM, shards שנהרגו) - GATE-OOM-2590", ""]
    mp = env.get("memory_plan") or {}
    mc = env.get("memory_calibration") or {}
    if mc:   # GATE-MEM-RECAL
        md.append(f"- memory calibration: {mc.get('source')} ({mc.get('reports')} report(s), {mc.get('chunks')} backend processes); "
                  "envelope (s -> MB): " + ", ".join(f"{w:.0f} -> {mb}" for w, mb in (mc.get("envelope") or [])))
    if mp:
        md.append(f"- memory plan: {mp.get('note')}")
        if mp.get("cap_changes"):
            md.append("- slot cap over the run (s: live shards -> slots): "
                      + ", ".join(f"{c['at_s']}: {c['live_shards']} -> {c['slots']}" for c in mp["cap_changes"][:30]))
        mg = mp.get("guard") or {}
        if mg:   # GATE-MEM-2630
            md.append(f"- live memory guard: held a job {mg.get('holds', 0)} time(s), {mg.get('held_s', 0):.0f} s in all"
                      + (f", lowest 'left after the job' {mg['min_free_mb']} MB" if mg.get("min_free_mb") is not None else "")
                      + f"; {mg.get('wide_waits', 0)} job(s) wider than the memory cap waited for the shards")
    g = env.get("guard") or {}
    if g:
        md.append(f"- guard: {g.get('renderers_raised', 0)} headless Chrome renderer(s) raised to oom_score_adj {g.get('renderer_oom_score_adj')}; "
                  f"peak resident memory: shards together {g.get('shards_rss_sum_max_mb')} MB (per shard "
                  + ", ".join(f"{k}: {v}" for k, v in sorted((g.get("shard_rss_max_mb") or {}).items(), key=lambda kv: kv[0])) + f"), the rest {g.get('rest_rss_max_mb')} MB")
        if g.get("rest_by_kind_max_mb") or g.get("shmem_max_mb") is not None:   # GATE-MEM-2630: the numbers to recalibrate GATE_MEM_* with
            md.append("- peaks by kind (RSS, MB): " + ", ".join(f"{k} {v}" for k, v in sorted((g.get("rest_by_kind_max_mb") or {}).items()))
                      + (f"; /dev/shm (Shmem) peak {g['shmem_max_mb']} MB" if g.get("shmem_max_mb") is not None else "")
                      + (f"; lowest MemAvailable {g['mem_available_min_mb']} MB at {g.get('mem_available_min_at_s')} s"
                         if g.get("mem_available_min_mb") is not None else ""))
    if "kernel_log" in env:
        md.append(f"- kernel log: {env['kernel_log']}; OOM kills since the start: {len(env.get('oom_events') or [])}"
                  + (f"; the gate cgroup's oom_kill counter: +{env['cgroup_oom_kills']}" if env.get("cgroup_oom_kills") is not None else ""))
        md += [f"  - {e.get('time') or '?'} pid {e['pid']} ({e['name']}, {e['kind']}" + (f", anon-rss {e['anon_rss_mb']} MB" if e.get("anon_rss_mb") is not None else "")
               + (f", oom_score_adj {e['oom_score_adj']}" if e.get("oom_score_adj") is not None else "") + ")" for e in (env.get("oom_events") or [])[:20]]
    for r in env.get("shard_deaths") or []:
        md.append(f"- shard {r['shard']}: {'killed' if r['environment'] in ('oom', 'signal') else 'died'} ({r['cause']}) -> {r['outcome']} ({r['finished']} of {r['files']} files had finished, "
                  f"{r['rerun_files']} re-run) [environment: {r['environment']}, not a product result]")
    return md


def write_reports(sha, verdict, extra):
    fin = now()
    dur = int(time.time() - T0)
    base = RES / f"gate_{TAG}_{sha}"
    doc = {"branch": BR, "sha": sha, "tier": TIER, "verdict": verdict, "time_dependent_known": len(TIMEDEP), "known_refused": KNOWN_REFUSED,
           "engine_sha256": ENGINE_SHA256, "started": STARTED, "finished": fin, "wall_seconds": dur,
           "counts": COUNTS, "baseline_check": BASELINE_ROWS, "drop_threshold": DROP_THRESHOLD, "count_drop_waiver": ALLOW_DROP,
           "drop_thresholds": {k: v.get("threshold") for k, v in BASELINE_ROWS.items() if "threshold" in v},
           "baseline_candidate": {k: passed_of(k) for k in COUNTS if k != "baseline"},
           # FIX-GATE3-2571 (CD3-08): the categories this partial run left out (GATE_SKIP_BACKEND / GATE_SKIP_DEV): never "full"
           "skipped_categories": partial_categories(),
           "phases": PHASES, "items": ITEMS, **extra}
    write_json(Path(str(base) + ".json"), doc)
    heb = "עבר" if verdict == "pass" else "נכשל"
    title = "מסלול התזמון (לא חוסם, GATELANES-297)" if LANE else "מסלול הפיקסצ'רים (GATE-FIXTURE-LANE-2530)" if FIXTURE_LANE else "שער שחרור"
    md = [f"# {title}: {BR} @ {sha}", "", f"## פסק דין: **{heb}**", "",
          f"- דרגה: {TIER} | התחלה: {STARTED} | סיום: {fin} | משך: {dur // 60} דקות {dur % 60} שניות", ""]
    if TIER_FALLBACK:   # GATE-ANCHOR-CHAIN-2760
        md += [f"> ביקשו ריצה ממוקדת (--after {TIER_FALLBACK.get('after') or '?'}) ורצה ריצה מלאה: {TIER_FALLBACK.get('why')}", ""]
    if GS:   # item 9: real defects versus run problems, with the likely cause
        try:
            md += GS.to_markdown(GS.summarize(doc))
        except Exception:   # noqa: BLE001 - a summary helper never changes the verdict
            pass
    if extra.get("checkpoint", {}).get("reused_units"):
        md += [f"> המשך (resume): {len(extra['checkpoint']['reused_units'])} יחידות מריצה קודמת על אותו sha לא הורצו שוב.", ""]
    if TIMEDEP:
        md += [f"> **אזהרה:** {len(TIMEDEP)} בדיקות תלויות-שעה (שעות שקט) נכשלו בגלל שעת ההרצה ולכן סומנו KNOWN ולא נבדקו באמת. להריץ את השער שוב בשעות היום לפני שחרור.", ""]
    if KNOWN_REFUSED:   # TR-06: ~/known_issues.json entries without ticket + expiry explain nothing; their failures count as FAIL
        md += [f"> **אזהרה:** {len(KNOWN_REFUSED)} רשומות ב-`~/known_issues.json` נדחו (חסרים כרטיס ותאריך תפוגה של עד {KNOWN_MAX_DAYS} ימים) ולא הסתירו אף כישלון: "
               + "; ".join(f"`{r['id']}` ({r['why']})" for r in KNOWN_REFUSED[:10]), ""]
    if ALLOW_DROP:
        md += [f"> **אזהרה:** בדיקת ירידת הספירה נוטרלה ב-`--allow-count-drop`: {ALLOW_DROP}", ""]
    md += ["## ספירה לפי קטגוריה", "", "| קטגוריה | עבר | נכשל | FLAKY | KNOWN | דולג | בסיס (ריצה מלאה ירוקה אחרונה / רצפה) | יחס (סף) |", "|---|---|---|---|---|---|---|---|"]
    zero = {"pass": 0, "fail": 0, "flaky": 0, "known": 0, "skipped": 0}
    for k in list(COUNTS) + [c for c in BASELINE_ROWS if c not in COUNTS]:
        v = COUNTS.get(k, zero)
        b = BASELINE_ROWS.get(k)
        bcols = (f"{b['baseline']} | {b['ratio']:.0%} ({b['state']}" + (f", סף {b['threshold']:.0%}" if "threshold" in b else "") + ")") if b else "- | -"
        md.append(f"| {k} | {v['pass']} | {v['fail']} | {v['flaky']} | {v['known']} | {v['skipped']} | {bcols} |")
    for w in extra.get("baseline_warnings", []):
        md += ["", f"> אזהרה: {w}"]
    if extra.get("baseline_sources"):   # GATE-TRUST-2540 (TR-07): where each baseline came from
        md += ["", "מקור הבסיס: " + "; ".join(f"{k} = {v}" for k, v in extra["baseline_sources"].items())]
    md += ["", "## שלבים", ""] + [f"- {p['name']}: {p['seconds']} שניות" + (f" (תקציב {p['budget_s']}" + (f", איחור {p['late_s']}" if p.get("late_s") else "") + ")" if p.get("budget_s") else "")
                                 for p in PHASES]
    if LATE:
        md += ["", f"## איחורים לעומת התקציב: {len(LATE)}", ""] + [f"- {n['he']}" for n in LATE]
        if extra.get("budgets"):
            b = extra["budgets"]
            md += [f"- תקרה כוללת בשימוש: {b.get('used_cap_s')} שניות; תקרה נגזרת מסכום התקציבים: {b.get('total_cap_s')} שניות"]
    if extra.get("early_layout"):
        md += early_md(extra["early_layout"])
    if extra.get("selection"):
        s = extra["selection"]
        md += ["", "## בחירת בדיקות לפי השינוי (selection)", ""]
        if s.get("error"):
            md += [f"> אזהרה: הבחירה נכשלה ({s['error']}), השער רץ במלואו"]
        else:
            md += [f"- base: {s['base']} | full backend: {', '.join(s['full'].get('backend', [])[:3]) or 'no'} | full frontend: {', '.join(s['full'].get('frontend', [])[:3]) or 'no'}",
                   f"- reduced: {s['reduced'] or 'nothing (full tier)'} | the dropped files: {s['file']}",
                   "> the nightly full run on main is the safety net (select_tests.py audit)"]
    if extra.get("quarantine"):
        q = extra["quarantine"]
        md += ["", f"## הסגר (quarantine): {len(q)} - failed on the first run in two consecutive gates; a fix ticket each, never skipped", ""]
        md += [f"- [{e['category']}] {e['id'][:180]} ({', '.join(e['gates'][-3:])})" for e in q]
    md += ["", f"- תזמון (schedule): {extra.get('schedule', 'v1')}"]
    if extra.get("resources"):
        r = extra["resources"]
        md += [f"- resources (every 30 s, {r['samples']} samples): max load1 {r['max_load1']}, min MemAvailable {r['min_mem_available_mb']} MB"
               + (f", min cgroup headroom {r['min_cgroup_headroom_mb']} MB" if r.get("min_cgroup_headroom_mb") is not None else "")
               + (f"; {cpu_summary(r)}" if cpu_summary(r) else "")]
    if extra.get("environment"):   # GATE-OOM-2590
        md += environment_md(extra["environment"])
    if extra.get("product_requirements"):   # FIX-GATE-2570 (SA2-05 a)
        pr = extra["product_requirements"]
        md += [f"- product requirements in the test interpreter: {pr.get('state')}"
               + (f"; missing: {', '.join(pr['missing'])}" if pr.get("missing") else "")
               + (f"; not importable: {len(pr['broken'])}" if pr.get("broken") else "")
               + (f"; version differs from the pin (FAIL): {', '.join(pr['version_differs'])}" if pr.get("version_differs") else "")]
    if extra.get("backend_shards"):
        md += [f"- backend: {len(extra['backend_shards'])} shards"
               + (f" ({', '.join(x['alone'] for x in extra['backend_shards'] if x.get('alone'))} each alone)"
                  if any(x.get("alone") for x in extra["backend_shards"]) else "")
               + f", scratch: {extra.get('backend_scratch', 'disk')}"
               # GATE-BACKEND-RECYCLE: the recycled shards and their segments
               + ("".join(f"; shard {x['shard']} in {len(x['segments'])} processes (largest ~{x.get('chunk_weight', 0):.0f} s"
                          + (f", peaks {'/'.join(str(s.get('peak_mb') or '?') for s in x['segments'])} MB" if any(s.get('peak_mb') for s in x['segments']) else "")
                          + ")" for x in extra["backend_shards"] if x.get("segments")))]
    if extra.get("pool"):
        p = extra["pool"]
        md += [f"- Playwright pool: {p['slots']} worker slots, {len(p['jobs'])} jobs (label / workers / files / est s / start s / wall s):"]
        md += [f"  - {j['label']} / {j['workers']} / {j['files']} / {j['est_s']} / {j['start_s']} / {j['wall_s']}" for j in p["jobs"]]
        ul = p.get("unit_list") or {}   # GATE-ANCHOR-CHAIN-2760: the jobs that were not made, and the lists that could not be read
        md += [f"- not run, no test there: {o['label']} ({', '.join(o['files'])}) - {o['reason']}" for o in ul.get("omitted") or []]
        md += [f"- nothing dropped from the plan: {x}" for x in ul.get("not_read") or []]
    for st, title in (("FAIL", "נכשלו"), ("WAIVED", "ויתור מפורש"),("FLAKY", "FLAKY (נכשל ועבר בהרצה חוזרת בודדת)"),
                      ("RECOVERED", "RECOVERED (shard נהרג - כנראה OOM - והורץ שוב לבד; לא כישלון)"), ("KNOWN", "KNOWN (ברשימת הבעיות המוכרות)"), ("SKIPPED", "דולגו")):
        lst = [i for i in ITEMS if i["status"].startswith(st)]
        md += ["", f"## {title}: {len(lst)}", ""]
        md += [f"- [{i['category']}] {i['id']}" + (f" - {i['reason']}" if i["reason"] else "") for i in lst] or ["- (אין)"]
    if VISUAL_INFO:
        v = VISUAL_INFO
        blocking = v.get("mode") == "block"
        md += ["", f"## ויזואלי (M074, מצב {v.get('mode')}{' - חוסם (T074)' if blocking else ' - לא חוסם'})", ""]
        if v.get("error"):
            md += [f"> {'כשל' if blocking else 'אזהרה'}: {v['error']}"]
        elif "counts" in v:
            c = v["counts"]
            md += [f"- ריצה ראשונה: עבר {c['pass']} | שונה {c['diff']} | שגיאה {c['error']} | בלי baseline {c['nobase']} | מול {v.get('base')}",
                   f"- דוח: {v.get('report')} (index.html לצידו)"]
            if v.get("rerun_only") is not None:
                md += [f"- הרצה חוזרת של הסגר (gate 2): נבדקו רק {len(v['rerun_only'])} המקרים שנכשלו בריצה הראשונה"]
            if blocking:
                if v.get("retry"):
                    r = v["retry"]
                    md += [f"- צילום חוזר בודד של {r['cases']} המקרים השונים: {'יש תוצאות' if r['results'] else 'אין תוצאות'} (rc={r['rc']}); דוח: {r['report']}"]
                md += [f"- FLAKY (שונה בריצה הראשונה, תואם בצילום החוזר; לא נכשל): {len(v.get('flaky', []))}",
                       f"- נכשל (שונה פעמיים; ניתן להסגר עם כרטיס, עד 7 ימים): {len(v.get('failed', []))}"]
                md += [f"> כשל ויזואלי: {d}" for d in v.get("failed", [])]
                md += [f"> FLAKY ויזואלי: {d}" for d in v.get("flaky", [])]
                md += [f"> אזהרה: בלי baseline של linux (לא הושווה): {d}" for d in v.get("nobase", [])]
            else:
                md += [f"> אזהרה: הבדל ויזואלי: {d}" for d in v.get("diffs", [])]
        else:
            md += [f"- {v.get('summary')}"]
    if extra.get("addon_build"):
        a = extra["addon_build"]
        md += ["", f"## בניית האימג' כמו ה-Supervisor (addon_build): {a['result']}", "", f"- {a['reason']}",
               f"- מצב {a.get('mode')}, {a.get('seconds', 0)} שניות" + (f", מנוע {a['engine']} ({a.get('builder')})" if a.get("engine") else "")]
        md += [f"- {st_.get('name')}: {st_.get('result')} ({st_.get('seconds')} s)" for st_ in a.get("steps", [])]
        if a["result"] == "FAIL" and a.get("log_tail"):
            md += ["", "```", "\n".join(a["log_tail"])[-3000:], "```"]
    if extra.get("fe_static"):   # CR-FE-GATES-ENFORCE-2442
        fs_ = extra["fe_static"]
        md += ["", "## בדיקות סטטיות של הממשק (fe_static): ESLint (src), ESLint (tests), תקציב קובץ הכניסה, exports לא בשימוש", ""]
        if fs_.get("not_run"):
            md += [f"- NOT_RUN: {fs_['not_run']}"]
        md += [f"- {k}: {v['result']} ({v.get('seconds', 0)} s)" + (f" - {v['reason']}" if v.get("reason") else "") for k, v in fs_.items() if isinstance(v, dict)]
    if "release_check_output" in extra:
        md += ["", "## release_check", "", "```", extra["release_check_output"][-4000:], "```"]
    if "classification" in extra:
        md += ["", "## סיווג אוטומטי של ה-specs", ""] + [f"- {a}: {b}" for a, b in extra["classification"].items()]
    Path(str(base) + ".md").write_text("\n".join(md) + "\n")
    return fin, base


class FixtureLaneDone(Exception):
    """GATE_LANE=fixture: the lane ran (build + the fixture groups); main() goes straight to the report."""


def fixture_lane_run(wt, fe, logd, extra, hard_fail):
    """GATE-FIXTURE-LANE-2530, GATE_LANE=fixture (scripts/gate/fixture_lane.sh): node modules, vite build, then ONLY the fixture
    groups with a "gate": true spec - the same fixture_block() a tier-L gate runs - GATE_FIXTURE_SLOTS (default 2) groups at a
    time, GATE_FIXTURE_GROUPS=a,b to run only some groups. No backend suite, tsc, static checks, preview / dev / pixel / visual."""
    with Phase("modules", "node modules"):
        if not need_modules(wt, logd / "npm.log"):
            hard_fail.append("npm ci failed")
            return
    with Phase("build", "vite build"):
        rc, to = run(["npx", "vite", "build"], fe, logd / "build.log", timeout=900)
        count("build", "pass" if rc == 0 else "fail")
        if rc != 0:
            item("build", "vite build", "FAIL", f"rc={rc} (see build.log)")
            hard_fail.append("build failed: the fixture lane did not run")
            return
    cls = classify(fe, "L")
    if fixture_json_failure(lane=True):   # FIX-GATE-2570 (CD2-03): the lane never runs the built-in fallback as if it were the branch's groups
        return
    only = [x.strip() for x in (os.environ.get("GATE_FIXTURE_GROUPS") or "").split(",") if x.strip()]
    if only:
        cls["fixture_groups"] = {g: r for g, r in cls["fixture_groups"].items() if g in only}
    extra["lane"] = {"name": "fixture", "blocking": False, "groups": {g: {n: p for n, p in r.items()} for g, r in cls["fixture_groups"].items()},
                     "only": only, "json": "frontend/tests/fixtures/fixture_specs.json"}
    extra["classification"] = {"fixture": f"{len(cls['fixture'])}: " + ", ".join(cls["fixture"]),
                               "fixture groups": ", ".join(f"{g}({len(r)})" for g, r in cls["fixture_groups"].items()) or "-"}
    if not cls["fixture_groups"]:
        count("fixture", "fail"); item("fixture", "fixture lane", "FAIL", "no fixture group with a \"gate\": true spec (fixture_specs.json)")
        return
    slots = max(1, knob("GATE_FIXTURE_SLOTS", 2, 2))
    costs = prior_costs()
    jobs = [{"kind": "fixture", "cat": "fixture", "label": f"fixture_{g}", "group": g, "names": list(r), "projects": [], "workers": 1,
             "est": fixture_group_estimate(cls, g, costs)} for g, r in cls["fixture_groups"].items()]
    with Phase("playwright-fixture", f"the fixture lane: {len(jobs)} groups, {slots} at a time"):
        res = run_pool(jobs, slots, lambda j: fixture_block(wt, fe, logd, cls, j["group"]))
    extra["pool"] = {"slots": slots, "early": 0,   # the v2 pool's shape (the report reads it)
                     "jobs": [{"label": j["label"], "cat": j["cat"], "workers": j["workers"], "files": len(j["names"]), "est_s": round(j["est"]),
                               "start_s": res.get(j["label"], (0, None, None))[1], "wall_s": res.get(j["label"], (0, None, None))[2]}
                              for j in _order(jobs)]}
    for lab, (r, _st, _w) in res.items():
        if isinstance(r, BaseException):
            count("fixture", "fail"); item("fixture", lab, "FAIL", f"job crashed: {type(r).__name__}: {str(r)[:150]}",
                                           files=next((job_files(j) for j in jobs if j["label"] == lab), None))


def release_check_record(rc, timed_out, path):
    """GATE-ANCHOR-RELCHECK: the facts of this run's release_check, for the coverage-anchor rule of a targeted --after re-run
    (gate2/gate_entry.py release_check_known; the engine judges nothing here): its exit code, whether it timed out, and every check its
    own --json checklist reports as failed (name + detail). A checklist that cannot be read, has no checks or holds something that is
    not a check is recorded as `checklist_error` - the rule then refuses the run as an anchor (fail closed)."""
    rec = {"rc": rc, "timed_out": bool(timed_out), "checklist": Path(path).name, "failed": []}
    try:
        doc = json.loads(Path(path).read_text(encoding="utf-8"))
        checks = doc.get("checks") if isinstance(doc, dict) else None
        if not isinstance(checks, list) or not checks:
            raise ValueError("the checklist has no checks")
        if not all(isinstance(c, dict) and isinstance(c.get("name"), str) for c in checks):
            raise ValueError("the checklist holds an entry that is not a named check")
        rec["checks"] = len(checks)
        rec["failed"] = [{"name": c["name"], "detail": str(c.get("detail", ""))[:300]} for c in checks if c.get("ok") is not True]
    except (OSError, ValueError, RecursionError) as exc:      # RecursionError: a checklist nested too deep (review F5)
        rec["checklist_error"] = f"{exc.__class__.__name__}: {str(exc)[:160]}"
    return rec


def after_recheck(logd):
    """GATE-ANCHOR-CHAIN-2760: what this targeted run did with every test failure of its --after report (GATE2_AFTER_REPORT), read from the
    finished logs: "passed" (an expected / flaky Playwright result, a clean junit case, a visual case that matched; also a failure that
    passed on its retry alone), "failed", "skipped" or "not seen". The coverage anchor of a LATER run needs it: a file that was selected
    is not yet a test that passed. Keys carry no line number (gate_entry.failure_key). None without an --after report."""
    rep = os.environ.get("GATE2_AFTER_REPORT") or ""
    if not rep:
        return None
    if str(HERE) not in sys.path:
        sys.path.insert(0, str(HERE))
    import gate_entry as GE
    d = json.loads(Path(rep).read_text(encoding="utf-8"))
    want = {GE.failure_key(i) for i in d.get("items", []) if i.get("status") == "FAIL" and i.get("category") in GE.TEST_CATS}
    names = {k for _, k in want}
    seen = {}
    rank = {"passed": 2, "skipped": 1, "failed": 1}

    def see(key, st):
        if key in names and rank.get(st, 0) > rank.get(seen.get(key), 0):
            seen[key] = st

    logd = Path(logd)
    for jp in logd.glob("pw_*.json"):
        for r in collect_pw(jp) or []:
            see(GE.failure_key({"category": "preview", "id": ident_of(r)})[1],
                "passed" if r["status"] in ("expected", "flaky") else "skipped" if r["status"] == "skipped" else "failed")
    ids = {}   # (junit classname, name) -> node id
    for k in names:
        if k.startswith("tests/") and "::" in k:
            head, br, param = k.partition("[")
            parts = head.split("::")
            ids[(".".join([parts[0][:-3].replace("/", "."), *parts[1:-1]]), parts[-1] + br + param)] = k
    for xp in logd.glob("backend_s*.xml") if ids else []:
        try:
            for _, el in ET.iterparse(str(xp)):
                if el.tag == "testcase":
                    k = ids.get((el.get("classname", ""), el.get("name", "")))
                    if k:
                        kinds = {c.tag for c in el}
                        see(k, "failed" if kinds & {"failure", "error"} else "skipped" if "skipped" in kinds else "passed")
                    el.clear()
        except (OSError, ET.ParseError):
            continue
    for name in ("visual", "visual-retry"):
        try:
            for r in json.loads((logd / name / "results.json").read_text(encoding="utf-8")):
                if r.get("status") == "pass":
                    see(visual_case_id(r), "passed")
        except (OSError, ValueError, AttributeError):
            continue
    here = {GE.failure_key(i): i.get("status") for i in ITEMS}
    out = []
    for cat, key in sorted(want):
        st = seen.get(key, "not seen")
        own = here.get((cat, key))
        if own == "FLAKY":
            st = "passed"
        elif own:                      # FAIL, KNOWN, SKIPPED...: the engine's verdict of this run wins over a raw result
            st = "failed" if own == "FAIL" else str(own).lower()
        out.append({"category": cat, "key": key, "status": st})
    return {"report": Path(rep).name, "sha": d.get("sha"), "results": out}


def compute_verdict(hard_fail):
    return "pass" if sum(v["fail"] for v in COUNTS.values()) == 0 and not hard_fail else "fail"


def main():
    RES.mkdir(exist_ok=True)
    STATE["sha"] = "?"
    status("running", "starting")

    def heartbeat():  # the dashboard calls a run "stuck" when gate_status.json is not rewritten for 15 minutes
        while not HB_STOP.wait(30):
            try:
                status("running")
                sample_resources()
                check_running_phase_late()
            except Exception:
                pass

    threading.Thread(target=heartbeat, daemon=True).start()
    # GATE-OOM-2590: the memory the run starts with (MemAvailable / the unit's cgroup headroom), the cgroup's OOM counter before any
    # test, and the guard thread (renderers' oom_score_adj, shard deaths -> the pool's deadline, resident-memory peaks)
    budget0 = mem_budget_mb()
    ENVIRONMENT.update(budget_at_start_mb=budget0, mem_available_at_start_mb=mem_available_mb(), cgroup_headroom_at_start_mb=cgroup_headroom_mb(),
                       cgroup_oom_kills_start=cgroup_oom_kills())

    def oom_guard():
        while not HB_STOP.wait(GUARD_SECS):
            try:
                oom_guard_tick()
            except Exception:   # noqa: BLE001 - the guard never stops the gate
                pass

    if Path("/proc").is_dir():
        threading.Thread(target=oom_guard, daemon=True).start()
    wt, sha = setup_worktree()
    STATE["sha"] = sha
    if GB:   # GATE-FAST-2291: budgets = the last passed report of this mode x 1.25, else the seed (estimates); lateness is reported, never fatal
        try:
            BUDGETS.update(GB.derive_budgets(RES, "select" if SELECT_BASE else "full", HERE / GB.SEED_NAME))
        except Exception as e:   # noqa: BLE001
            BUDGETS.clear()
            print(f"phase budgets unavailable: {type(e).__name__}: {e}")
    logd = RES / f"gate_{TAG}_{sha}.logs"
    logd.mkdir(exist_ok=True)
    for old in logd.glob("*"):
        if old.is_file():
            old.unlink()
    fe = wt / "frontend"
    extra = {"schedule": SCHEDULE}
    procs = None
    nbackend = 0
    hard_fail = []
    shm = None
    only = None
    abuild = None
    felint = None
    felint_tests = None
    if SELECT_BASE:
        with Phase("select", f"diff selection against {SELECT_BASE}"):
            try:
                SELECTION.update(compute_selection(wt, SELECT_BASE))
            except Exception as e:   # no selection = the full tier, said in the report
                SELECTION.update(error=f"{type(e).__name__}: {str(e)[:200]}")
            write_json(RES / f"gate_{TAG}_{sha}.selection.json", SELECTION)
            only = backend_only(SELECTION)
    if LANE:   # the timing lane: only the backend files with a timing_lane test (pytest -m timing_lane inside them)
        only = lane_backend_files(wt / "smplwise_vms" / "backend")
        extra["lane"] = {"name": "timing", "backend_files": sorted(only), "tag": LANE_TAG, "mark": LANE_MARK, "blocking": False}
    ckpt_init(subprocess.run(["git", "-C", str(wt), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip() or sha)
    bsig, backend_resumed, req_failed = "backend|unplanned", False, False
    try:
        # FIX-GATE3-2571 (CD3-01): the requirements check runs before the resume decision, on every run that counts the backend
        bsig, backend_resumed, req_failed = backend_unit_plan(wt, logd, extra, only)
        if backend_resumed:
            ckpt_apply("backend")
            extra["backend_resumed"] = True
        if FIXTURE_LANE:   # GATE-FIXTURE-LANE-2530: build + the fixture groups only, then straight to the report
            fixture_lane_run(wt, fe, logd, extra, hard_fail)
            raise FixtureLaneDone
        if req_failed and REQ_STOP:   # FIX-GATE3-2571 (CD3-07): no test runs on the wrong environment ("red at once")
            extra["requirements_stopped"] = True
            raise SystemExit("product requirements check failed (see the requirements items and requirements_check.log): the gate "
                             "stopped before any test - install the pinned set (pip install -r requirements.txt -c constraints.txt) "
                             "and run the gate again (GATE_REQUIREMENTS_STOP=0 runs on anyway, still red)")
        if LATE_LINT_ENABLED or after_lint_failures():   # FIX-GATE3-2571 (CD4-05): an --after run with lint failures always lints
            spec_lint_phase(wt, logd)
        with Phase("modules", "node modules"):
            if not need_modules(wt, logd / "npm.log"):
                hard_fail.append("npm ci failed")
        if TIER in ("M", "L") and not SKIP_BACKEND and not backend_resumed:
            if SCHEDULE == "v2":
                n = max(1, knob("GATE_BACKEND_SHARDS", 3, 6))
                with Phase("backend-start", f"backend: {n} shards started (v2)"):
                    if knob("GATE_BACKEND_TMPFS", 0, 1):
                        shm = tmpfs_root(TAG)
                        extra["backend_scratch"] = str(shm) if shm else "disk (tmpfs unavailable or under GATE_TMPFS_MIN_GB free)"
                    else:
                        extra["backend_scratch"] = "disk"
                    shards_at = time.time()
                    procs, nbackend, extra["backend_shards"] = backend_start_v2(wt, logd, n, shm, only=only)
                    balanced = sum(1 for x in extra["backend_shards"] if not x.get("alone"))   # the heavy ones live about a minute
                    # GATE-MEM-2630: every shard's own reservation (its share of the suite's growth; a heavy one-file shard its own)
                    bsh = extra["backend_shards"]
                    # GATE-MEM-RECAL / GATE-BACKEND-RECYCLE: calibrated from the recorded runs; a recycled shard by its largest segment,
                    # a heavy one-file shard by its file
                    res_all = shard_reservations([x["weight"] for x in bsh], [x.get("alone") or False for x in bsh], BACKEND_FULL_WEIGHT[0] or None,
                                                 chunks=[x.get("chunk_weight") for x in bsh])
                    for x, mb in zip(bsh, res_all):
                        # the live guard's growth rate: a recycled shard grows at most over one segment, then starts afresh
                        SHARD_MB[x["shard"]], SHARD_WALL[x["shard"]] = mb, float(x.get("chunk_weight") or x["weight"] or 0.0)
                        x["reserve_mb"] = mb
                    SHARD_JOINT.update(joint_of(bsh))   # GATE-SHORTER-2780: what the slot cap keeps for them together (SHARD_MB stays the guard's)
                    bal_mb = [mb for x, mb in zip(bsh, res_all) if not x.get("alone")]
                    MEM_PLAN.update(mem_plan(budget0, balanced, knob("GATE_PW_SLOTS", 12, 12), shard_mb=bal_mb,
                                             pool_mb=pool_reserve_mb(bal_mb, [SHARD_JOINT["flags"][x["shard"]] for x in bsh if not x.get("alone")],
                                                                     SHARD_JOINT["table"])))
                    # GATE-PLAN-MEM-2600: the shard schedule, for the pool's cap profile and start order
                    MEM_PLAN.update(shard_walls=[x["weight"] for x in extra["backend_shards"]], shards_at_s=round(shards_at - T0))
                    MEM_PLAN.update(shard_mb_all=res_all)   # GATE-MEM-2630: aligned with shard_walls
                    print("memory plan: " + MEM_PLAN["note"], flush=True)
            else:
                with Phase("backend-start", "backend: 3 shards started"):
                    procs, nbackend = backend_start(wt, logd, only=only)
        with Phase("tsc", "tsc --noEmit"):
            # CR-TSCONFIG-SPLIT-2443: every type-check program of the tree, one after the other into the same tsc.log; one count,
            # the first failing config is named in the reason
            bad = []
            for cmd in tsc_commands(fe):
                rc, to = run(cmd, fe, logd / "tsc.log", timeout=900)
                if rc != 0:
                    bad.append(f"{cmd[-1] if '-p' in cmd else 'tsconfig.json'} rc={rc}")
            count("tsc", "pass" if not bad else "fail")
            if bad:
                item("tsc", "tsc --noEmit", "FAIL", f"{'; '.join(bad)} (see tsc.log)")
        with Phase("build", "vite build"):
            rc, to = run(["npx", "vite", "build"], fe, logd / "build.log", timeout=900)
            count("build", "pass" if rc == 0 else "fail")
            if rc != 0:
                item("build", "vite build", "FAIL", f"rc={rc} (see build.log)")
        # GATE-BUILD-RESIDENT: the residents' page bundle of THIS tree, before any Playwright run (run_pw passes its folder)
        with Phase("build-resident", "vite build of the residents' page (npm run build:resident)"):
            build_resident(fe, logd)
        # CR-FE-GATES-ENFORCE-2442: the entry budget (reads dist) and the unused-export baseline - seconds, blocking
        with Phase("fe-static", "frontend static checks: entry budget, unused exports"):
            fe_static_sync(wt, fe, logd, extra, built=COUNTS.get("build", {}).get("pass", 0) == 1)
        # 0.1.162 gate: release_check (seconds, reads the tree only) runs right after the build, before any Playwright run -
        # at the end it was starved by the budget (rc=124 without running) and it saw the docs the evidence specs rewrite
        if not LANE:   # the timing lane checks no release (GATELANES-297)
            with Phase("release_check", "release_check.py"):
                rlog = logd / "release_check.log"
                rjson = logd / "release_check.json"
                rjson.unlink(missing_ok=True)   # GATE-ANCHOR-RELCHECK: an earlier run's checklist (resume, same sha) never speaks for this one
                rc, to = run([PY, "scripts/release_check.py", "--root", ".", "--json", str(rjson)], wt, rlog, timeout=300)
                txt = rlog.read_text(errors="replace") if rlog.exists() else ""
                extra["release_check_output"] = txt
                extra["release_check_rc"] = rc
                # GATE-ANCHOR-RELCHECK: the exit code + the failed checks of its own checklist, for the coverage-anchor rule (gate_entry.py)
                extra["release_check"] = release_check_record(rc, to, rjson)
                count("release_check", "pass" if rc == 0 else "fail")
                if rc != 0:
                    item("release_check", "scripts/release_check.py", "FAIL", f"rc={rc}; " + " | ".join(l.strip() for l in txt.splitlines() if re.search(r"fail|missing|differ", l, re.I))[:220])
        # SUPERVISOR-BUILD-GATE-2341: the real Supervisor-style image build runs in the background next to Playwright
        with Phase("addon-build-start", "Supervisor build check started (background)"):
            abuild = addon_build_start(wt, logd)
        with Phase("fe-lint-start", "ESLint started (background)"):   # CR-FE-GATES-ENFORCE-2442: collected after Playwright
            felint = fe_lint_start(wt, fe, logd)
        with Phase("fe-lint-tests-start", "ESLint tests started (background)"):   # GATE-ESLINT-TESTS-2750: beside the src lint when memory fits
            felint_tests = fe_lint_tests_start(wt, fe, logd)
        cls = classify(fe, TIER)
        fixture_json_failure()   # FIX-GATE-2570 (CD2-03): an unreadable fixture_specs.json is a FAIL, never a silent fallback
        if SELECTION:
            cls = filter_classification(cls, SELECTION)
            extra["selection"] = {"base": SELECT_BASE, "error": SELECTION.get("error"), "full": SELECTION.get("full"),
                                  "reduced": dict(REDUCED_CATS), "file": f"gate_{TAG}_{sha}.selection.json"}
        extra["classification"] = {
            "rest": f"{len(cls['rest'])} spec files on the dist preview",
            "dev": f"{len(cls['dev'])} on the Vite dev server: " + ", ".join(f"{k}({'/'.join(v['projects'])})" for k, v in cls["dev"].items()),
            "fixture": f"{len(cls['fixture'])}: " + ", ".join(cls["fixture"]),
            "pixel": ", ".join(cls["pixel"]) or "-",
            "evidence specs without the tablet project (E4, gate_tablet_allowlist.json; the nightly runs them on tablet too)": str(len(cls["tablet_dropped"])),
            "fixture needed but not in the gate routine (self-skip in the preview run)": ", ".join(f"{k}->{v}" for k, v in cls["fixture_other"].items()) or "-",
        }
        dead = free_port()   # nothing listens here: the app falls back to demo mode, as the specs' headers require
        if COUNTS.get("build", {}).get("pass", 0) == 1 and SCHEDULE == "v2":
            if not MEM_PLAN:   # GATE-OOM-2590: no shard of this run (skipped / resumed / none selected): the memory still caps the slots
                MEM_PLAN.update(mem_plan(budget0, 0, knob("GATE_PW_SLOTS", 12, 12)))
                print("memory plan: " + MEM_PLAN["note"], flush=True)
            extra["pool"] = run_frontend_v2(wt, fe, logd, cls, dead)
        elif COUNTS.get("build", {}).get("pass", 0) == 1:
            if cls["rest"] or cls["pixel"]:
                with Phase("playwright-preview", "Playwright on the dist preview"):
                    port = free_port()
                    vp, ok = start_vite(fe, "preview", port, logd, dead)
                    base_url = f"http://127.0.0.1:{port}/"
                    if not ok:
                        item("preview", "vite preview", "FAIL", "did not start"); count("preview", "fail")
                    else:
                        run_groups("preview", cls["rest"], fe, logd, base_url, grep_invert="pixel-stable")
                        if TIER == "L":
                            for name in cls["pixel"]:
                                snap = fe / "tests" / f"{name}-snapshots"
                                has = snap.is_dir() and any(snap.glob("*-linux.png"))
                                if not has:
                                    count("pixel", "skipped"); item("pixel", name, "SKIPPED_NO_BASELINE", "no *-linux.png baseline in " + snap.name)
                                else:
                                    status("running", f"pixel baselines: {name}")
                                    rows, rc, to = run_pw(fe, [name], ["desktop", "mobile"], base_url, logd, "pixel", workers=1, grep="pixel-stable", timeout=left())
                                    settle("pixel", rows, rc, to, fe, logd, base_url, {}, "pixel")
                    reap(vp)
            # 0.1.162 gate: the fixture spec (about a minute) runs BEFORE the long dev-server sweep, so a slow sweep can no longer
            # starve it of the budget (it used to run last and got 3 s)
            if cls.get("fixture_groups"):
                with Phase("playwright-fixture", "Playwright with the fake-backend fixture groups (the fixture lane)"):
                    fixture_block(wt, fe, logd, cls)
            if VISUAL:
                with Phase("visual-matrix", "M074 visual matrix (--touched)"):
                    visual_block(wt, fe, logd, dead)
            if cls["dev"] and not SKIP_DEV:
                with Phase("playwright-dev", "Playwright on the Vite dev server"):
                    port = free_port()
                    vp, ok = start_vite(fe, "dev", port, logd, dead)
                    base_url = f"http://127.0.0.1:{port}/"
                    if not ok:
                        item("dev", "vite dev server", "FAIL", "did not start"); count("dev", "fail")
                    else:
                        run_groups("dev", cls["dev"], fe, logd, base_url)
                    reap(vp)
        else:
            hard_fail.append("build failed: Playwright not run")
        if felint is not None:
            with Phase("fe-lint-wait", "ESLint: collecting"):
                fe_lint_finish(felint, extra)
                felint = None
        if felint_tests is not None:
            with Phase("fe-lint-tests-wait", "ESLint tests: collecting"):
                fe_lint_tests_finish(felint_tests, extra)
                felint_tests = None
        if abuild is not None:
            with Phase("addon-build-wait", "Supervisor build check: collecting"):
                addon_build_finish(abuild, extra)
                abuild = None
        if procs:
            with Phase("backend-wait", "backend: collecting"), Recording("backend", bsig):
                backend_finish(procs, wt, logd)
                procs = None
                extra["backend_files"] = nbackend
                attach_recycle_records(extra.get("backend_shards"), logd)   # GATE-MEM-RECAL: the segments' peaks for the next gates
    except FixtureLaneDone:
        pass
    except SystemExit as e:
        hard_fail.append(str(e))
    except BaseException as e:  # incl. the SIGTERM that `timeout` sends (turned into KeyboardInterrupt)
        hard_fail.append(("terminated (time budget)" if isinstance(e, KeyboardInterrupt) else type(e).__name__) + ": " + str(e)[:150])
    finally:
        ABORT.set()
        kill_all()
        if shm:   # v2 tmpfs scratch: RAM, never left behind (a failed test's dir goes with it; its log line stays in backend_sN.log)
            shutil.rmtree(shm, ignore_errors=True)
    if left() < 0:
        # the budget is GATE_TOTAL_SECS (90 min for a gate, ~225 min for the nightly): say the real one (GATEAUDIT-297)
        hard_fail.append(f"{TOTAL // 60}-minute budget exhausted: the run is incomplete")
    extra["resources"] = dict(RESOURCES)
    if MEM_PLAN and "memory_plan" not in ENVIRONMENT:
        ENVIRONMENT["memory_plan"] = dict(MEM_PLAN)
    if _MEMCAL[0] is not None and "memory_calibration" not in ENVIRONMENT:   # GATE-MEM-RECAL: what the shard estimates came from
        ENVIRONMENT["memory_calibration"] = {k: _MEMCAL[0].get(k) for k in ("source", "reports", "report_names", "chunks", "wmax", "margin",
                                                                            "heavy", "full_weight", "full_files")}
        ENVIRONMENT["memory_calibration"]["envelope"] = [[round(w, 1), int(round(mb))] for w, mb in _MEMCAL[0]["hull"]]
    if ENVIRONMENT:   # GATE-OOM-2590: the machine's side of the run (memory plan, OOM kills, killed shards and their re-runs)
        with _LOCK:
            extra["environment"] = json.loads(json.dumps(ENVIRONMENT, default=str))
    if EARLY:
        extra["early_layout"] = dict(EARLY)
    extra["checkpoint"] = {"resume_requested": RESUME, "reused_units": list(CKPT["resumed"]), "units_run": len(CKPT["ran"]), "file": ckpt_path().name}
    if BUDGETS:
        extra["budgets"] = {"mode": "select" if SELECT_BASE else "full", "phases": BUDGETS,
                            "total_cap_s": GB.total_cap(BUDGETS) if GB else None, "used_cap_s": TOTAL, "late": list(LATE)}
    try:   # the fix-ticket queue: first-run failures in two consecutive gates (report section + ~/smplwise-results/quarantine.json)
        extra["quarantine"] = quarantine(gate_history(f"{BR}@{sha}", ITEMS))
        write_json(RES / "quarantine.json", {"updated": now(), "gate": f"{BR}@{sha}", "entries": extra["quarantine"]})
    except Exception as e:  # noqa: BLE001 - a report helper never changes the verdict
        extra["quarantine_error"] = f"{type(e).__name__}: {e}"[:200]
    baseline, bsrc = (None, "") if (LANE or FIXTURE_LANE) else load_baseline(wt)
    extra["baseline_file"] = bsrc or "(none found)"
    if LANE:   # a handful of tagged tests: the release counts do not apply (GATELANES-297)
        extra["baseline_warnings"] = ["timing lane: no count-baseline check (non-blocking lane, docs/testing/GATE_LANES.md)"]
    elif FIXTURE_LANE:
        extra["baseline_warnings"] = ["fixture lane: no count-baseline check (the fixture groups only, docs/testing/GATE_LANES.md section 5)"]
    else:
        if EARLY.get("stopped"):   # the early stage stopped the gate: the other categories never ran, a count drop would only be noise
            extra["baseline_warnings"] = ["early layout stage failed (fail-fast): the gate stopped early, the count-drop check was NOT applied"]
        elif extra.get("requirements_stopped"):   # FIX-GATE3-2571 (CD3-07): no test ran at all
            extra["baseline_warnings"] = ["product requirements check failed: the gate stopped before any test, the count-drop check was NOT applied"]
        else:
            if baseline:   # GATE-TRUST-2540 (TR-07): the tracked file is the floor; the newest green full run raises it per category
                try:
                    baseline, rwarns = effective_baseline(baseline, TIER, reference_baseline(TIER))
                except Exception as e:  # noqa: BLE001 - a reference problem leaves the tracked floor in force, said in the report
                    rwarns = [f"the green-full-run reference could not be read ({type(e).__name__}: {str(e)[:120]}): the tracked floor only"]
                extra["baseline_sources"] = baseline.get("sources", {})
                extra["baseline_reference_reports"] = baseline.get("reference_reports", [])
                extra["baseline_warnings"] = rwarns + check_baselines(baseline, TIER)
            else:
                extra["baseline_warnings"] = ["no gate_baselines.json found: the count-drop check was NOT applied"]
    if VISUAL_INFO:   # T074: the visual section in the JSON too (the nightly summary and gate2 read it)
        extra["visual"] = dict(VISUAL_INFO)
    if TIER_FALLBACK:   # GATE-ANCHOR-CHAIN-2760: a targeted run was asked for and a full one ran
        extra["tier_fallback"] = TIER_FALLBACK
    try:   # GATE-ANCHOR-CHAIN-2760: what became of every failure of the --after report (the next run's coverage anchor reads it)
        rec = after_recheck(logd)
        if rec is not None:
            extra["after_recheck"] = rec
    except Exception as e:  # noqa: BLE001 - a record that could not be made proves nothing: an empty one (no later anchor through this run)
        extra["after_recheck"] = {"error": f"{type(e).__name__}: {str(e)[:200]}", "results": []}
    verdict = compute_verdict(hard_fail)
    for h in hard_fail:
        item("gate", h, "FAIL", "")
    parts = [f"{k} {v['pass']}p/{v['fail']}f/{v['flaky']}flaky/{v['known']}known"
             + (f"/{BASELINE_ROWS[k]['ratio']:.0%}of-baseline" if k in BASELINE_ROWS else "") for k, v in COUNTS.items()]
    if ALLOW_DROP:
        parts.append("count-drop check WAIVED")
    dur = int(time.time() - T0)
    summary = f"{'PASS' if verdict == 'pass' else 'FAIL'} in {dur // 60}m: " + "; ".join(parts)
    if GS:
        try:
            summary += " | " + GS.summarize({"verdict": verdict, "items": ITEMS, "resources": dict(RESOURCES)})["line"]
        except Exception:   # noqa: BLE001
            pass
    if VISUAL_INFO.get("diffs") and VISUAL != "block":
        summary += f" | WARNING (non-blocking): {len(VISUAL_INFO['diffs'])} visual difference(s), see the report's visual section"
    if VISUAL == "block" and (VISUAL_INFO.get("flaky") or VISUAL_INFO.get("nobase")):
        summary += (f" | WARNING: visual {len(VISUAL_INFO.get('flaky', []))} flaky render(s), {len(VISUAL_INFO.get('nobase', []))} case(s) without a "
                    "linux baseline (not compared), see the report's visual section")
    rec = [i for i in ITEMS if i["status"] == "RECOVERED"]
    if rec:   # GATE-OOM-2590
        summary += f" | {len(rec)} backend shard(s) killed (environment: OOM?) and re-run alone, see the report's environment section"
    if KNOWN_REFUSED:
        summary += f" | WARNING: {len(KNOWN_REFUSED)} known_issues.json entr(y/ies) refused (no ticket + expiry), see the report"
    if TIMEDEP:
        summary += f" | WARNING: {len(TIMEDEP)} time-of-day (quiet hours) tests not really verified, re-run in daytime"
    if hard_fail:
        summary += " | " + "; ".join(hard_fail)[:160]
    fin, base = write_reports(sha, verdict, extra)
    HB_STOP.set()
    STATE["phase"] = "done"
    status("pass" if verdict == "pass" else "fail", summary, finished=fin)
    print(summary)
    print(f"report: {base}.md")
    return 0 if verdict == "pass" else 1


def on_term(sig, frm):
    raise KeyboardInterrupt(f"signal {sig}")


def plan(root, tier):
    """--plan: what v1 and v2 would run on the checkout `root`, with time estimates from the recorded costs. Runs nothing,
    starts no process, writes nothing. Costs: the gate logs under GATE_RESULTS_DIR (+ GATE_COSTS_DIR), then gate_durations.json."""
    global SCHEDULE
    root = Path(root).resolve()
    fe, bd = root / "frontend", root / "smplwise_vms" / "backend"
    cls = classify(fe, tier)
    costs = prior_costs()
    lines = [f"plan for {root} (tier {tier}); {len(costs)} spec files timed; schedule knobs from the environment",
             f"classification: rest {len(cls['rest'])}, dev {len(cls['dev'])}, fixture {len(cls['fixture'])}, pixel {len(cls['pixel'])}, "
             f"tablet dropped (E4) {len(cls['tablet_dropped'])}"]
    pix = pixel_estimate(len(cls["pixel"]), cls["pixel"])
    v1_fe = v1_estimate(cls, costs, tier, SKIP_DEV, pix)
    btot, bsrc = last_backend_seconds()
    files = [(os.path.basename(f), os.path.getsize(f)) for f in sorted(glob.glob(str(bd / "tests" / "test_*.py")))]
    bcosts = backend_prior_costs()
    if not bcosts and btot and files:   # no per-file times yet: scale the sizes to the last gate's total
        tsize = sum(s for _, s in files) or 1
        bcosts = {f: btot * s / tsize for f, s in files}
    out = {}
    for sched, nsh in (("v1", 3), ("v2", None)):
        keep, SCHEDULE = SCHEDULE, sched
        try:
            n = nsh or max(1, knob("GATE_BACKEND_SHARDS", 3, 6))
            # GATE-ENGINE-2580: v2 runs the heavy files in processes of their own (plan_backend_shards); v1 is the 2.9.2 split
            shards = ([(a, b) for a, b, _ in plan_backend_shards(files, n, bcosts)] if sched == "v2" else split_backend(files, n, bcosts)) if files else []
            b_est = max((w for _, w in shards), default=0.0)
            fe_nomem, mem_lines = None, []
            if sched == "v1":
                fe_est, extra_lines = v1_fe, []
            else:
                slots = knob("GATE_PW_SLOTS", 12, 12)
                jobs = v2_jobs(cls, costs, tier, SKIP_DEV)
                # GATE-PLAN-MEM-2600: the pool under the memory cap of this machine (or GATE_PLAN_MEM_BUDGET_MB) and the v2 shard schedule
                budget = plan_mem_budget()
                pl = [x for x in plan_backend_shards(files, n, bcosts) if x[0]] if files else []
                parts = [(w, alone) for _, w, alone in pl]
                walls = [w for w, _ in parts]
                # GATE-MEM-2630 / GATE-MEM-RECAL: each shard's own reservation (calibrated; a recycled shard by its largest segment of
                # backend_segments(), a heavy one-file shard by its file)
                bw = backend_weights(files, bcosts)
                smb = shard_reservations(walls, [names[0] if a else False for names, _, a in pl], sum(bw.values()) or None,
                                         chunks=chunk_weights(pl, bw))
                chw = chunk_weights(pl, bw)
                joint = joint_plan([a for _, a in parts], [bool(c) for c in chw], sum(len(names) for names, _, a in pl if not a))   # GATE-SHORTER-2780
                prof = cap_profile(budget, walls, slots, PLAN_SHARD_HEAD_S, smb, joint=joint) if budget is not None else None
                pp = planned_pool(jobs, slots, prof)
                fe_est, fe_nomem, starts, order = pp["makespan_s"], pp["makespan_nomem_s"], pp["starts"], pool_order(jobs, slots, prof)[0]
                work = sum(j["est"] * j["workers"] for j in jobs)
                extra_lines = [f"  pool: {slots} slots, {len(jobs)} jobs, {work / 3600:.1f} worker-hours, longest job {max((j['est'] for j in jobs), default=0) / 60:.0f} min"]
                if budget is None:
                    mem_lines = ["  memory: no budget known (no /proc, GATE_PLAN_MEM_BUDGET_MB unset): the pool is planned on the full slot count"]
                else:
                    bal = [mb for (_, a), mb in zip(parts, smb) if not a]
                    mem_lines = [f"  memory: budget {budget} MB, {len(walls)} shard(s) ({len(bal)} balanced x ~{max(bal, default=0)} MB) + "
                                 f"{MEM_RESERVE_MB} MB reserve + {MEM_SHM_MB} MB /dev/shm + {MEM_FLOOR_MB} MB kept free, "
                                 f"{MEM_PER_PW_WORKER_MB} MB per worker -> {profile_text(prof, slots)}; {pp['mean_slots']} effective slots; "
                                 f"start order {pp['order']}; pool ~{fe_est / 60:.0f} min with the cap vs ~{fe_nomem / 60:.0f} min without"]
                extra_lines += mem_lines
                extra_lines += [f"    {j['label']:<44} w={j['workers']} files={len(j['names']):>3} est={j['est'] / 60:5.1f} min start={starts.get(j['label'], 0) / 60:5.1f}"
                                for j in order]
            out[sched] = {"frontend_s": fe_est, "backend_s": b_est, **({"frontend_nomem_s": fe_nomem} if fe_nomem is not None else {})}
            if sched == "v2" and os.environ.get("GATE_TOTAL_SECS"):
                w = wall_warning(max(fe_est, b_est) + PLAN_SHARD_HEAD_S, TOTAL, "critical path")
                if w:
                    extra_lines.append("  " + w)
                    out[sched]["warning"] = w
            lines += [f"{sched}: Playwright ~{fe_est / 60:.0f} min, backend {len(shards)} shards ~{b_est / 60:.0f} min (largest shard; "
                      f"backend total {btot / 60:.0f} shard-min from {bsrc or 'sizes only'}), critical path ~{max(fe_est, b_est) / 60:.0f} min"
                      " + ~1 min tsc/build/release_check + retries"] + extra_lines
        finally:
            SCHEDULE = keep
    lines.append("estimates use the recorded per-file times of earlier gates as they ran then (under that gate's load); v2 runs more at once,"
                 " so expect individual tests to be slower; the backend estimate assumes the shards scale (disk); tmpfs is not counted")
    print("\n".join(lines))
    return out


def seed_from(logs_dir, source):
    """--seed-from <gate_*.logs> ["<source line>"]: the refreshed gate_durations.json (stdout) from one gate's logs: Playwright
    seconds per spec file (pw_*.json, retries excluded, as prior_costs()), backend seconds per test file (backend_s*.xml, v2
    gates), the shards' summed pytest seconds; GATE-SPEED-2550: pixel_seconds (each pixel file's process wall) and pixel_phase_seconds (their sum) from pw_pixel_*.json, else kept."""
    d = Path(logs_dir)
    sec = {}
    for jp in sorted(d.glob("pw_*.json")):
        if "_retry_" in jp.name:
            continue
        try:
            rep = json.loads(jp.read_text(encoding="utf-8"))
        except Exception:
            continue

        def walk(s):
            for sp in s.get("specs", []):
                f = os.path.basename(sp.get("file", ""))
                for t in sp.get("tests", []):
                    sec[f] = sec.get(f, 0.0) + sum((r.get("duration") or 0) for r in t.get("results", [])) / 1000.0
            for c in s.get("suites", []):
                walk(c)
        for s in rep.get("suites", []):
            walk(s)
    bsec = {}
    for xp in sorted(d.glob("backend_s*.xml")):
        for f, v in junit_costs(xp).items():
            bsec[f] = bsec.get(f, 0.0) + v
    tot = 0.0
    for lg in d.glob("backend_s*.log"):
        m = re.findall(r" in ([\d.]+)s", lg.read_text(encoding="utf-8", errors="replace"))
        tot += float(m[-1]) if m else 0.0
    cur = _seed()
    doc = dict(cur)
    doc["source"] = source or f"gate logs {d.name}"
    doc["seconds"] = {k: round(v, 1) for k, v in sorted(sec.items()) if round(v, 1) > 0}
    if bsec:
        doc["backend_seconds"] = {k: round(v, 1) for k, v in sorted(bsec.items()) if round(v, 1) > 0}
    if tot:
        doc["backend_shard_seconds_total"] = round(tot, 1)
    pxs = {}     # GATE-SPEED-2550: each pixel spec file's own process wall (pw_pixel_*.json stats.duration) and their sum
    for jp in sorted(d.glob("pw_pixel_*.json")):
        if "_retry_" in jp.name:
            continue
        try:
            f, wall = pixel_report_wall(json.loads(jp.read_text(encoding="utf-8")))
        except Exception:
            continue
        if f and wall > 0:
            pxs[f] = pxs.get(f, 0.0) + wall
    if pxs:
        doc["pixel_seconds"] = {k: round(v, 1) for k, v in sorted(pxs.items())}
        doc["pixel_phase_seconds"] = round(sum(pxs.values()))
    print(json.dumps(doc, indent=2, ensure_ascii=False))
    return 0


def main_cli(argv):
    if argv[:1] == ["--seed-from"] and len(argv) >= 2:
        return seed_from(argv[1], argv[2] if len(argv) > 2 else "")
    global BR, TIER, TAG, ALLOW_DROP, VISUAL, VISUAL_BASE, VISUAL_RERUN_CASES, SCHEDULE, SELECT_BASE, RESUME
    args = list(argv)
    plan_root = None
    while args:
        a = args.pop(0)
        if a == "--schedule":
            SCHEDULE = (args.pop(0) if args else "").strip().lower()
            continue
        if a == "--select-base":
            SELECT_BASE = (args.pop(0) if args else "").strip()
            if not SELECT_BASE:
                print("--select-base needs a ref (the previous release, e.g. main or v2.9.2)")
                return 2
            continue
        if a == "--plan":
            plan_root = plan_root or "."
            continue
        if a == "--root":
            plan_root = args.pop(0) if args else "."
            continue
        if a == "--tier":
            TIER = args.pop(0) if args else "L"
        elif a == "--allow-count-drop":
            ALLOW_DROP = (args.pop(0) if args else "").strip()
            if not ALLOW_DROP:
                print('--allow-count-drop needs a reason, e.g. --allow-count-drop "removed the legacy specs on purpose"')
                return 2
        elif a == "--resume":
            RESUME = True
        elif a == "--visual":
            VISUAL = "warn"
        elif a == "--no-visual":
            VISUAL = ""
        elif a == "--visual-block":
            VISUAL = "block"
        elif a == "--visual-base":
            VISUAL_BASE = args.pop(0) if args else VISUAL_BASE
        elif a in ("-h", "--help"):
            print(__doc__)
            return 0
        else:
            BR = a
    if os.environ.get("GATE2_RERUN_ONLY") == "1" and os.environ.get("GATE2_AFTER_REPORT"):
        # T074: the gate-2 quarantine re-run re-checks EVERY first-run failure, the visual ones included, whatever release_gate2.sh
        # passed (it always passed --no-visual): exactly those cases, blocking; no visual step when the first run had none
        VISUAL_RERUN_CASES = rerun_visual_cases(os.environ["GATE2_AFTER_REPORT"])
        VISUAL = "block" if VISUAL_RERUN_CASES else ""
    if LANE or FIXTURE_LANE:   # GATELANES-297 / GATE-FIXTURE-LANE-2530: a lane runs no visual step and no diff selection
        VISUAL, SELECT_BASE = "", ""
    if SCHEDULE not in ("v1", "v2"):
        print("--schedule must be v1 (the 2.9.2 gate, default) or v2 (GATESPEED: more shards, one Playwright pool)")
        return 2
    if TIER not in ("S", "M", "L"):
        print("tier must be S, M or L")
        return 2
    if plan_root is not None:
        plan(plan_root, TIER)
        return 0
    if SELECT_BASE and os.environ.get("GATE_SELECT_ENABLE") != "1":
        # lead 2026-10-20: selection stays OFF for release gates until the full nightly on main finishes reliably (its safety
        # net); a run that really wants it sets GATE_SELECT_ENABLE=1 on purpose (docs/release/GATE_SPEED.md 5.2)
        print("--select-base is disabled for release gates (set GATE_SELECT_ENABLE=1 only after the nightly safety net is proven)")
        return 2
    if not BR:
        print('usage: release_gate.sh <branch> [--tier S|M|L] [--schedule v1|v2] [--select-base <ref>] [--allow-count-drop "<reason>"] [--visual | --visual-block | --no-visual] [--visual-base <ref>]\n'
              '       release_gate.py --plan --root <checkout> [--tier L]   (estimates only, runs nothing)')
        return 2
    TAG = re.sub(r"[^A-Za-z0-9._-]", "-", BR)
    signal.signal(signal.SIGTERM, on_term)
    try:
        return main()
    except SystemExit:
        raise
    except BaseException as e:
        HB_STOP.set()
        kill_all()
        status("fail", "gate crashed: " + (type(e).__name__ + " " + str(e))[:200], finished=now())
        raise


if __name__ == "__main__":
    sys.exit(main_cli(sys.argv[1:]))
