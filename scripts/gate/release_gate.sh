#!/usr/bin/env bash
# Release gate for SmplWise Arx: the whole tier-L check on the test machine, one command, one verdict.
#   release_gate.sh <branch> [--tier S|M|L] [--schedule v1|v2] [--allow-count-drop "<reason>"] [--visual-block|--no-visual]
#     (--schedule v2 = GATESPEED-293: 6 backend shards on tmpfs, one Playwright pool; default v1; --select-base <ref> = opt-in
#      diff selection with select_tests.py; docs/release/GATE_SPEED.md)
#     (default tier L; the branch must be pushed: the machine sees origin only)
#     S  tsc + build + the unit-* specs + release_check
#     M  S + the whole backend suite + every Playwright spec on the dist preview (no dev-server / fixture / pixel groups)
#     L  everything (backend in 3 shards, preview, dev-server specs, fixture specs, pixel baselines, release_check)
#   (S and M are the reduced tiers of docs/release/TEST_POLICY.md only in spirit: S/M do not map changed files.)
# What it does (L):
#   1. own git worktree ~/work/gate-<branch> of origin/<branch> (never the nightly clone, never another agent's worktree)
#   2. backend: all tests/test_*.py in 3 parallel shards (size-balanced), running while tsc + build run
#   3. frontend: tsc, vite build, then the specs CLASSIFIED AUTOMATICALLY from their own header / source:
#        dev     specs that import '/src/...' or whose header says they need the Vite DEV server -> dev server, desktop
#                (plus the projects the header lists with --project=, and --workers=1 when the header says so)
#        one     header says "one project only" / "one project (desktop)" -> only that project
#        fixture specs that need a fake backend (FIXTURE_SPECS: evidence-camera-card, evidence-curved-walls, evidence-curve-points = SW_LIVE=1 SW_DEVICES_FIXTURE=1 against
#                tests/fixtures/devices_fake_ha.py on a free port, its own empty data dir, torn down afterwards)
#        pixel   toHaveScreenshot specs: the 'pixel-stable' tests run only when a *-linux.png baseline exists, else SKIPPED_NO_BASELINE
#        rest    dist preview (vite preview on a free port), all three projects; evidence specs reviewed in
#                frontend/tests/gate_tablet_allowlist.json as 'desktop_mobile' skip the tablet project (E4; the nightly runs them all)
#   4. RETRY: every failed test is re-run once alone (workers=1); passes on retry -> FLAKY (not a failure)
#   5. ~/known_issues.json allowlist: listed failures are KNOWN, not FAIL (a known test is not retried)
#   6. scripts/release_check.py from the worktree with the repo venv (right after the build; the fixture specs run before the
#      dev-server sweep; the --workers=1 chunks are balanced by the earlier gates' per-file times - 0.1.162 budget fix)
#   7. FALSE-GREEN GUARDS (see release_gate.py): a Playwright/pytest process that crashed at load time, ran zero tests, timed out or
#      exited non-zero without a failed test is a FAIL; every category's passed count is compared with gate_baselines.json (the
#      previous accepted release) and below 70 percent (GATE_DROP_THRESHOLD) it is a FAIL unless --allow-count-drop "<reason>" is given
#   8. outputs: ~/smplwise-results/gate_<branch>_<sha>.{json,md} (Hebrew verdict header; per-category counts + baseline + ratio) and
#      gate_status.json (dashboard hook, updated at every phase); logs in gate_<branch>_<sha>.logs/
#   9. M074 visual matrix, ON by default in every tier as a warning section (never fails the gate); --visual-block makes failures count,
#      --no-visual switches it off;
#      --visual-base <ref> (default origin/main) selects the touched screens; diff images/summary.md/index.html in the gate's .logs/visual/
#  10. TIMING LANE (GATELANES-297): tests tagged '@timing-lane' (Playwright) / marked timing_lane (pytest) are NOT run by the gate;
#      after the verdict this wrapper starts timing_lane.sh <branch> in the background (non-blocking, waits for a quiet machine,
#      report in ~/smplwise-results/timing-lane/); GATE_TIMING_LANE=off skips it (docs/testing/GATE_LANES.md)
# After a GREEN gate of a release, refresh scripts/gate/gate_baselines.json from "baseline_candidate" in that gate's .json.
# RUNNER-QUEUE-2630: also the runner queue (runner_queue.py next to this script, ~/.smplwise-runner-queue.lock): a WisKey HA acceptance
# run and a gate never run side by side; waits GATE_QUEUE_WAIT_SECS (21600; 0 = refuse, exit 3); GATE_ALLOW_BUSY=1 = explicit override.
# One gate at a time (flock; it also holds the nightly lock, so cron's nightly/watcher skip meanwhile); total timeout 90 min
# (GATE_TOTAL_SECS to change). Never kills by name: only process groups this script started. Free ports only.
# Install: copy release_gate.sh, release_gate.py and gate_baselines.json to the same directory on the runner (~/ is the convention);
# see scripts/gate/INSTALL_ON_RUNNER.md. The self-test is scripts/gate/selftest_gate.py.
set -uo pipefail
export PATH="$HOME/smplwisebms/.venv/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
case "${1:-}" in -h|--help|"") sed -n 2,44p "$0"; exit 0;; esac
DIR="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
[ -f "$DIR/release_gate.py" ] || { echo "release_gate.py must sit next to release_gate.sh ($DIR)"; exit 2; }
mkdir -p "$HOME/smplwise-results" "$HOME/work"
exec 9>"$HOME/.smplwise-gate.lock"
flock -n 9 || { echo "another release gate is running"; exit 3; }
if [ -f "$DIR/runner_queue.py" ]; then   # RUNNER-QUEUE-2630 (fd 7 stays with this wrapper; the engine does not inherit it)
  trap 'python3 "$DIR/runner_queue.py" release --pid $$ >/dev/null 2>&1' EXIT
  exec 7>>"${RUNNER_QUEUE_LOCK:-$HOME/.smplwise-runner-queue.lock}"
  QAB=""; [ "${GATE_ALLOW_BUSY:-0}" = 1 ] && QAB="--allow-busy"
  python3 "$DIR/runner_queue.py" acquire --fd 7 --kind gate --who "${1:-?}" --what "release_gate.sh $*" --pid $$ \
    --wait "${GATE_QUEUE_WAIT_SECS:-21600}" $QAB || { echo "the runner queue is busy (see above); nothing was run"; exit 3; }
fi
exec 8>"$HOME/.smplwise-tests.lock"
flock -n 8 || { echo "the nightly/manual test run holds ~/.smplwise-tests.lock"; exit 3; }
# GATE-FAST-2291 (item 4): without an explicit GATE_TOTAL_SECS the cap is derived (sum of the phase budgets x 1.5, gate_budget.py next to this
# script); the old fixed 5400 is the fallback when the helper or its seed is missing
DERIVED="$(python3 "$DIR/gate_budget.py" cap --results "$HOME/smplwise-results" --mode full 2>/dev/null)"
TOTAL="${GATE_TOTAL_SECS:-${DERIVED:-5400}}"
[ -f "$DIR/gate_holder.py" ] && python3 "$DIR/gate_holder.py" claim --kind gate --who "release gate" --what "release_gate.sh $*" --pid $$ >/dev/null 2>&1   # GATE-FAST-2291 item 8
timeout -k 30 "$TOTAL" python3 "$DIR/release_gate.py" "$@" 7>&-
RC=$?
[ -f "$DIR/gate_holder.py" ] && python3 "$DIR/gate_holder.py" release --pid $$ >/dev/null 2>&1
# GATELANES-297 timing lane (docs/testing/GATE_LANES.md): the '@timing-lane' / timing_lane tests this gate left out run AFTER it, in the
# background, once the machine is quiet (timing_lane.sh waits for that). NON-BLOCKING: the gate's verdict and exit code above are final;
# the lane writes its own report to ~/smplwise-results/timing-lane/. GATE_TIMING_LANE=off skips it. The lane gets no lock fd (nor the queue).
BR=""; skip=0
for a in "$@"; do
  if [ "$skip" -eq 1 ]; then skip=0; continue; fi
  case "$a" in
    --tier|--schedule|--select-base|--allow-count-drop|--visual-base|--root) skip=1;;
    --plan|--seed-from) BR=""; break;;
    -*) ;;
    *) BR="$a";;
  esac
done
if [ -n "$BR" ] && [ "${GATE_TIMING_LANE:-on}" != "off" ] && [ -x "$DIR/timing_lane.sh" ]; then
  mkdir -p "$HOME/smplwise-results/timing-lane"
  nohup setsid "$DIR/timing_lane.sh" "$BR" > "$HOME/smplwise-results/timing-lane/lane_last.log" 2>&1 < /dev/null 7>&- 8>&- 9>&- &
  echo "timing lane queued for $BR (non-blocking; runs when the machine is quiet): ~/smplwise-results/timing-lane/lane_last.log"
fi
exit "$RC"
