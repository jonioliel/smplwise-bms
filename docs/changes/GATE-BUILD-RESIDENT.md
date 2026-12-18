# GATE-BUILD-RESIDENT - the release gate builds the residents' page it tests (2.71)

## State and next step

- Branch `pilot/GATE-HARDEN-2710`, cut from `origin/release/2700-all` @ `219f0d797`. Gate tooling and tests only; no product code.
- Done: the engine builds `frontend/dist-resident` and hands it to every Playwright run; tests in
  `smplwise_vms/backend/tests/test_gate_build_resident.py`.
- Next: the lead merges it into the 2.71 train; then the runner's engine is re-installed from that train's commit (section 4)
  BEFORE the 2.71 gate, while no gate runs. Nothing was installed or changed on the runner by this change.

## 1. The problem

The residents' page is a separate Vite build (`frontend/vite.resident.config.ts`; `npm run build:resident` writes
`frontend/dist-resident`, `npm run build:resident:addon` writes the add-on copy `smplwise_vms/www-resident`, part of
`build:addon`). The gate engine (`scripts/gate/release_gate.py`) built only the operator UI (`npx vite build` -> `frontend/dist`).

Every residents' spec picks its bundle as the first folder of
`[process.env.SW_RESIDENT_BUNDLE, frontend/dist-resident, smplwise_vms/www-resident]` that has an `index.html`
(`unit-resident-2690.spec.ts` checks `www-resident` before `dist-resident`). On the runner neither the variable nor `dist-resident`
existed, so the specs read the COMMITTED `www-resident`, which is only as new as the last `build:addon`. In tr2700r1
`evidence-resident-multi-unit-2700.spec.ts` failed on all three sizes (the header did not list both units; the inquiry test timed
out) and failed again alone: the committed bundle predated the multi-unit sources - a false red, not a product defect.

## 2. The change (`scripts/gate/release_gate.py`)

- New phase `build-resident`, right after the `build` phase and before the static checks and any Playwright run (v1 and v2
  schedules): `build_resident(fe, logd)` removes a previous run's `frontend/dist-resident`, runs `npm run build:resident`
  (log `build_resident.log`, budget `GATE_RESIDENT_BUILD_SECS`, default 600 s) and keeps the absolute path of the new bundle in
  `RESIDENT_BUNDLE`.
- `run_pw()` (it starts every `npx playwright test` of the engine: the preview and dev-server groups, pixel, the fixture groups,
  the retries alone; the visual step's `visual.mjs` captures operator screens only) puts `SW_RESIDENT_BUNDLE=<that folder>` into
  the process environment. Without a build it sets an empty value, which the specs skip
  and which also hides a value inherited from the operator's shell.
- New category `build_resident`: a pass, or a FAIL item when the command exits non-zero, times out or leaves no `index.html`. It
  has no count baseline (`OPTIONAL_CATS`). A FAIL is a hard failure for gate-2 (`gate2_verdict.py` treats every non-test category
  as hard: a targeted re-run cannot prove a build) and "real (deterministic)" in the Hebrew summary (`gate_summary.py`
  `DETERMINISTIC`). A branch whose `frontend/package.json` has no `build:resident` script (older than 2.69) gets a SKIPPED item and
  no process.
- Not changed: the fixture lane (`GATE_LANE=fixture`) runs no residents' spec; `release_check.py` still checks that the committed
  `www-resident` exists and the release still rebuilds it with `build:addon`.

Cost: one small Vite build (the bundle is about 40 KB gzip; seconds).

## 3. Tests

`smplwise_vms/backend/tests/test_gate_build_resident.py` (loads the engine like `test_gate_addon_build.py`):

| Test | Proves |
|---|---|
| `test_a_passing_build_runs_the_npm_script_into_a_fresh_dist_resident` | the command, folder, log and budget; a stale `dist-resident` is gone before the build; the bundle path is recorded |
| `test_a_failed_empty_or_timed_out_build_is_a_hard_fail_and_leaves_no_bundle` (4 cases) | rc=1, rc=2, timeout, rc=0 without `index.html`: one FAIL item, verdict fail, no bundle, no stale folder left for the fallback |
| `test_a_branch_without_the_script_is_skipped_without_a_process` | no script = SKIPPED, nothing run, verdict unaffected |
| `test_every_playwright_run_gets_this_runs_bundle_and_never_an_inherited_one` | `run_pw` passes the folder; empty value without a build, even when the shell has one |
| `test_the_category_has_no_count_baseline_and_is_a_hard_deterministic_failure` | no baseline warning; not in `gate_baselines.json`; gate-2 hard; summary "real" |
| `test_main_builds_the_residents_page_before_any_playwright_run` | the phase sits after the operator build and before every Playwright entry point of `main()` |
| `test_every_residents_spec_reads_the_variable_first` | each of the 7 residents' specs lists `SW_RESIDENT_BUNDLE` first |
| `test_real_process_with_a_fake_npm` (2 cases, POSIX) | the real `run()` with a fake `npm`: pass, and a failing build with its log |

Results on the workstation (Windows, 2026-12-17): 10 passed, 2 skipped (the POSIX process cases: NOT_RUN here; they run on the
runner's backend suite). Gate self-tests run on the workstation, all passed: `selftest_engine_sync.py`, `selftest_gate_fast.py`,
`selftest_gate_trust.py`, `selftest_gate_speed_2550.py`, `selftest_gate_mem_2630.py`, `selftest_entry_check.py`,
`selftest_gate_plan_mem_2600.py`, `test_selftest_hermetic.py`. NOT_RUN (POSIX only: process groups and fake executables):
`selftest_gate.py`, `selftest_gate_engine_2580.py`, `selftest_gate_oom_2590.py`, `selftest_fe_static.py`. The existing gate
tests with the new engine, in one run with the database files of DOOR-AUTOMATION-SHARD-DB-FLAKE (`test_gate_addon_build`,
`test_gate_engine_2580`, `test_gate_hygiene`, `test_gate_speed`, `test_gate_trust_2570`, `test_gate_trust_2571`,
`test_gate_always_run`, `test_gate_tablet_allowlist`, `test_gate_visual_block_t074`, `test_gate2_select`, `test_release_check`
and 7 database / app files): 530 passed, 15 skipped, 3 failed - the 3 are `test_gate_trust_2570` process tests that call
`os.killpg`, which Windows lacks; they fail the same way with the engine of `219f0d797` (checked) and run on the runner.
ruff (pyflakes, the backend configuration): the changed files are clean.

## 4. How it reaches the runner (engine_sync)

`release_gate.py` is a STRICT engine file: `release_gate2.sh` compares the sha256 of `~/release_gate.py` and
`~/gate2/release_gate.py` with `scripts/gate/release_gate.py` of `origin/<branch under test>` and REFUSES the gate on a difference
(`engine_sync.py check`, exit 4). So:

1. Until this change is merged, nothing changes: every gate of a tree without it runs the installed engine, and the drift check
   is green for those trees.
2. After the merge into the 2.71 train, and only while the runner is idle (no gate, entry check or nightly running - the installer
   refuses otherwise), the lead installs the engine from a checkout of that train commit:
   ```
   python3 <checkout>/scripts/gate/engine_sync.py install --src <checkout>                        # dry run
   python3 <checkout>/scripts/gate/engine_sync.py install --src <checkout> --apply --suffix .bak_DDMM
   python3 <checkout>/scripts/gate/engine_sync.py install --src <checkout> --files gate_summary.py --apply --suffix .bak_DDMM
   ```
   The default set copies `release_gate.py` to `~/`, `~/gate2/` and `~/nightly-gate/` (with the rest of the strict set). The
   third line installs `gate_summary.py` (reported, never refused, so a forgotten copy only leaves a `build_resident` FAIL
   classified "unclear" in the Hebrew summary line).
3. From then on a gate of an OLDER tree (for example a re-run of `release/2700-all`) sees drift and is refused unless run with
   `--engine-drift-ok "<reason>"`; that is the documented engine pin rule, not a new one.

## 5. Rollback

Revert the commit (engine, summary, test, this note) and re-install the engine from the reverted commit the same way. The specs
keep working without the variable (they fall back as before).
