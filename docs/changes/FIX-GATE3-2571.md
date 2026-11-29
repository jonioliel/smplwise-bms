# FIX-GATE3-2571 - release-gate trust fixes (third deep review of 2.57: CD3-01 .. CD3-10)

Branch `pilot/FIX-GATE3-2571`, base `origin/release/2570-train` (`831da0898`, contains FIX-GATE-2570).
Findings: `docs/review/DEEP-REVIEW-2571-CORE-DATA-RELEASE.md` on `origin/review/DEEP3-2571-CORE-DATA-RELEASE`.
Each finding was confirmed at the base by the "before" test run below (the new tests copied onto the base tree).

## CD3-01 (high) - `--resume` skipped the product requirements check and reused backend results

Before: `main()` decided `backend_resumed` from the checkpoint first and ran `product_requirements_check` only when the backend
unit was NOT reused; the unit's signature was the file list only (`backend|all`). A run red only through `requirements` turned
green on `--resume`, with backend results measured on another environment.

After (`release_gate.py`):
- `REQ_CHECK_SCRIPT` also prints the test environment's fingerprint: sha256 of the interpreter (`sys.version`, executable,
  prefix) and EVERY installed distribution `name==version` (`environment_fingerprint`, `distributions` in
  `extra.product_requirements`).
- `backend_unit_plan(wt, logd, extra, only)` runs the check on every run that counts the backend (tier M / L, backend not skipped,
  not the fixture lane) - resumed or not - BEFORE the resume decision. The backend unit's signature is
  `backend|<files>|env=<fingerprint>`: a `--resume` after any venv change (the pinned install) runs the backend again. The unit is
  never reused when the fingerprint is unknown (the check did not run) or the requirements failed; the report says why
  (`backend_resume_refused`). A checkpoint of the engine before this fix (`backend|all`) is never reused.

## CD3-07 (low) - a requirements failure did not stop the gate

After: a `requirements` failure stops the gate right after the check, before the spec lint, node modules, tsc, build, the shards
and Playwright: a `gate` item "product requirements check failed ... the gate stopped before any test", `requirements_stopped`
in the report, the count-drop check not applied (said in `baseline_warnings`, like the early-stage stop). `GATE_REQUIREMENTS_STOP=0`
runs on as before (still red).

## CD3-02 (medium) - the `--after` anchor accepted hard failures the targeted run dropped

After:
- `gate2_select.failed_files`: a `visual-run` FAIL (the blocking visual step did not run) is `after["visual_run"]`; a `lint` FAIL is
  `after["lint"]` (its spec is selected, as before). `visual_decision` answers `run: the visual step of the --after report did not
  run (...)` first, so `release_gate2.sh` never passes `--no-visual` for it (the engine's visual base stays `origin/main`, the release
  base: the touched screens of the whole release are checked).
- `release_gate.spec_lint_base()`: an `--after` run (`GATE2_AFTER_REPORT`) lints the added specs against the release base
  (`VISUAL_BASE`, `origin/main`), not against the red report's sha - the spec that failed the lint is "added" again.
- The red run stays a valid anchor (when it is the `--after` report): the targeted run now re-runs both steps.

## CD3-03 (medium) - a nightly with a hard failure and a quarantined test was "explained"

After: `gate_entry.judge_nightly` - every FAIL whose category is not a test category (`gate`, `baseline`, `requirements`, `tsc`,
`build`, `release_check`, `addon_build`, `fe_static`, `visual-run`, `lint`, ...) is hard: the nightly is `broken` (selection off,
no "nightly explained" anchor), with the category named in the reason. The rule text (`gate_entry.py rule`) says so.

## CD3-04 (medium) - a partial engine install left CD2-01 open with a warning

After: `engine_sync.CHECK_RELEASE` makes `gate2/release_gate2.sh`, `gate2/gate2_select.py`, `gate2/gate2_verdict.py`,
`gate2/gate_entry.py` and `gate2/select_tests.py` STRICT, like the engine: a difference refuses the gate (exit 4 -> `release_gate2.sh`
exit 2) unless `--engine-drift-ok "<reason>"`. The nightly set is unchanged (warn only).

## CD3-05 (medium) - the gate no longer built what a current Supervisor builds

After (`addon_build_check.sh`, run from the branch's own tree - not an installed file):
1. `base_platforms` (BLOCKING): the Dockerfile's default base (first `FROM` with the `ARG` defaults filled in, read with
   `release_check.py`'s Dockerfile parser) must list `linux/amd64` AND `linux/arm64` in its registry manifest
   (`docker buildx imagetools inspect`, nothing pulled). An unreadable manifest is a FAIL too (unproven). Podman (opt-in) records
   NOT_RUN for this step. A Dockerfile whose first `FROM` has no default is a FAIL.
2. `build`: the image the way a CURRENT Supervisor builds it - NO `--build-arg BUILD_FROM` (`BUILD_VERSION`, `BUILD_ARCH=amd64`
   as before); the smoke tests (import, create_app, /healthz, tools, constraints, run.sh) run in THIS image.
3. `build_yaml_base` + `import_yaml_base`: the build of an older Supervisor (`BUILD_FROM` = build.yaml amd64), tagged
   `...:gate-buildyaml`, and its package imports at the right version (the layer cache makes it cheap when both bases are the same
   amd64 image).
The JSON adds `default_base`; the header no longer says the two strings are the same. The nightly's report-only arm64 line stays.

## CD3-06 (low) - the full-tier fallback of the quarantine re-run could not finish

After: `gate2_select.py rerun --root <wt> --after <first report>` prints `{"mode": "targeted"|"full", "why"}` (full when a side is
full, when `NothingToRerun` would be raised, or the report is unreadable). `release_gate2.sh` gives a full re-run the full-tier
limit (`effective_limit full 12000` on the plan's full estimate) and a targeted one `GATE2_RERUN_SECS` (1800); the engine gets its
real limit as `GATE_TOTAL_SECS` (it used to plan with the first run's budget under a fixed 1800 s time-out). An older selector
without `rerun` -> treated as full (more time, never less).

## CD3-08 (low) - `--no-dev` runs counted as full

After: the report carries `skipped_categories` (the engine's `SKIPPED_CATS`: `dev` for `GATE_SKIP_DEV=1` / `nightly_tests.sh
--no-dev`, `backend` for `GATE_SKIP_BACKEND=1`). `gate_entry.tag_ok` (tagcheck), `judge_nightly` (decide and the anchor) and
`full_run_completed` (the anchor) reject such a run ("a partial run / nightly"); `gate2_select.nightly_health` (the wrapper's own
safety-net check) is not ok (`state: partial`). Limit: a report written by an older engine has no `skipped_categories`.

## CD3-09 (low) - the fixture lane's "NOT RUN" was exit 0

After: `fixture_lane.sh` exits 3 when it did not run (gate lock or tests lock busy); the header says so.

## CD3-10 (low) - `--after` on the head's own sha

After: `release_gate2.sh` (`same_sha_after`): right after the engine drift check, before the anchor check, an `--after` report
whose sha IS the head prints "gate2: --after <report> is a report of the head itself (<sha>): no fix to re-check -> FULL tier
instead of the targeted selection" and runs the full tier with the default base (use `--resume` to reuse its finished units). The
dry run says the same. Belt and braces: if the `--after` report is the file renamed to `.pre-gate2.json`, `GATE2_AFTER_REPORT`
follows the kept copy.

## Fourth review lows (lead 29.11; `docs/review/DEEP-REVIEW-2572-CORE-DATA-RELEASE.md` on `origin/review/DEEP4-2572-CORE-DATA-RELEASE`)

- **CD4-02** (`release_gate.partial_categories`): `skipped_categories` also names every BLOCKING stage an operator switch left out:
  `visual` (GATE_VISUAL=off|warn, `--no-visual`, `--visual`; nightly SW_NIGHTLY_VISUAL=off|warn), `addon_build`
  (GATE_ADDON_BUILD=off), `fe_static` (GATE_FE_STATIC=off), `lint` (GATE_SPEC_LINT=0). Such a run is no tag nightly, no
  selection nightly and no anchor (the CD3-08 rules). An addon build that is NOT_RUN for lack of docker is not a switch (unchanged).
- **CD4-03** (`gate_entry.judge_nightly`): a process-level failure (`process_failures`: a shard / Playwright process that did not
  run) is hard - the nightly is `broken` even when a quarantine entry matches it.
- **CD4-05**: in an `--after` run whose report has `lint` failures (`after_lint_failures`), the spec lint always runs (also under
  GATE_SPEC_LINT=0) and a lint that could not run (helper missing, any exception) is `FAIL lint: spec lint did not run`; a lint that
  ran is counted (`lint` pass). `lint_spec_waits.py` (`~/gate2/lint_spec_waits.py`) is strict in the drift check.
- **CD4-08** (`select_tests.audit`, `nightly_tests.sh`): a nightly FAIL that names no file (process-level or a visual case) cannot be
  attributed and counts as missed whenever a selection is compared; with `--repo` only selections whose head (the sha in the file
  name) is an ancestor of the nightly's sha are compared; `--mark-report` writes `selection_audit` {missed, unattributed, compared,
  skipped_not_ancestor, file} into the nightly report, and `judge_nightly` makes a nightly with `missed > 0` broken. The nightly
  passes both flags when the installed `select_tests.py` knows them.
- **CD4-09** (`gate2_verdict.match_problem`, `load_quarantine_full`, `gate_quarantine.add_entry`): a quarantine `match` must be at
  least 8 characters and name a test - a test file (`test_*.py` / `*.spec.ts`) or a visual case `screen / state[ / ...]`. Otherwise
  the entry is ignored and listed as a problem (an expired one stays "expired"), and `add` refuses it. (The history entry
  `[mobile] pixel: CR-036 S12` would be refused today; the active list is empty.)
- **CD4-10** (`release_gate2.sh`): an engine drift check that could not run (rc other than 0 / 4) or a missing `engine_sync.py`
  REFUSES the gate (exit 2) unless `--engine-drift-ok "<reason>"` (then a warning with the reason).
- Not changed: CD4-01, CD4-06, CD4-07, CD4-11 (product code, other rows); the CD4-09 "check reports entries that match more than N
  items" option.

## Installed engine files that change (the lead installs AFTER the running 2.57 gate finishes, BEFORE the `--after` run)

| repo file (`scripts/gate/`) | installed as | change |
|---|---|---|
| `release_gate.py` | `~/release_gate.py`, `~/gate2/release_gate.py`, `~/nightly-gate/release_gate.py` | CD3-01, CD3-02 (lint base), CD3-07, CD3-08 (`skipped_categories`) |
| `release_gate2.sh` | `~/gate2/release_gate2.sh` | CD3-06, CD3-10 |
| `gate2_select.py` | `~/gate2/gate2_select.py` | CD3-02, CD3-06 (`rerun`), CD3-08 (`nightly_health`) |
| `gate_entry.py` | `~/gate2/gate_entry.py` | CD3-03, CD3-08 |
| `engine_sync.py` | `~/gate2/engine_sync.py`, `~/engine_sync.py` | CD3-04 (strict list) |
| `fixture_lane.sh` | `~/fixture_lane.sh` | CD3-09 |
| `gate2_verdict.py` | `~/gate2/gate2_verdict.py` | CD4-09 (quarantine match rule) |
| `gate_quarantine.py` | `~/gate2/gate_quarantine.py` | CD4-09 (`add` refuses) |
| `select_tests.py` | `~/select_tests.py`, `~/gate2/select_tests_v1.py`, `~/nightly-gate/select_tests.py` | CD4-08 (audit) |
| `nightly_tests.sh` | `~/nightly_tests.sh` | CD4-08 (audit flags) |
| `selftest_gate.py` | `~/selftest_gate.py` | its fake docker answers `imagetools inspect` (+ an amd64-only base case) |
| `selftest_engine_sync.py`, `selftest_entry_check.py` | not installed (run from the checkout) | CD3-04 / CD4-05 cases; CD4-09 test data |

Unchanged and NOT to be reinstalled for this row: `gate2/select_tests.py` (the shim), `lint_spec_waits.py`, `gate_budget.py`,
`selftest_gate_trust.py`. `addon_build_check.sh` is run from the branch under test (no install).

**Order matters (CD3-04, CD4-05):** after this install, `gate2/select_tests.py` and `gate2/lint_spec_waits.py` are strict too - run
`engine_sync.py check --repo ~/smplwisebms --ref origin/release/2570-train --home ~` after the install and make sure it reports no
drift (install any listed file from the same checkout) before starting the `--after` run; otherwise the gate refuses (exit 2).

```
python3 <checkout>/scripts/gate/engine_sync.py install --src <checkout> --files release_gate.py,release_gate2.sh,gate2_select.py,gate_entry.py,engine_sync.py,fixture_lane.sh,gate2_verdict.py,gate_quarantine.py,select_tests.py,nightly_tests.sh,selftest_gate.py
python3 <checkout>/scripts/gate/engine_sync.py install --src <checkout> --files release_gate.py,release_gate2.sh,gate2_select.py,gate_entry.py,engine_sync.py,fixture_lane.sh,gate2_verdict.py,gate_quarantine.py,select_tests.py,nightly_tests.sh,selftest_gate.py --apply --suffix .bak_2571
python3 ~/gate2/engine_sync.py check --repo ~/smplwisebms --ref origin/release/2570-train --home ~
```

Notes for the `--after` run of 2.57:
- The first run of a new engine with `--resume` does not reuse the backend unit (new signature): expected, fail closed.
- If the running gate is red through `requirements`, no `--resume` saves the backend: the environment fingerprint must match.
- The drift check compares with `origin/<branch under test>`: install from the tree the gate will test (merge this row into the
  train first), or the strict files differ and the gate refuses (exit 2) - review 2572 operational point 2.
- The addon build stage now also needs registry access for `imagetools inspect` (the build pulls the same registry anyway).

## Tests

Every command below ran for real; results as printed. Runner = the Linux test server, through `~/work/slotb.sh` (29.11, after the
2.57 full gate had finished; the job was put on the priority list `~/work/slot.priority` as `p2571_g3_tests` because slot B had
~30 queued jobs). AFTER = `~/work/p2571_g3` (git worktree of this branch). BEFORE = `~/work/p2571_g3_before`: an archive of
`origin/release/2570-train` at `efd6909e6` (the train head without this row; `scripts/` + the add-on build inputs only) with the NEW
test files copied in (`test_gate_trust_2571.py`, `test_gate_addon_build.py`, `selftest_engine_sync.py`, `selftest_gate.py`).

| Run | Tree | Result |
|---|---|---|
| `pytest tests/test_gate_trust_2571.py tests/test_gate_addon_build.py` | BEFORE `efd6909e6` | **36 failed**, 12 passed (every CD3 / CD4 case fails: missing functions, old behaviour, e.g. CD3-01 `backend_unit_plan` missing, CD3-09 rc 0, CD3-05 one build with BUILD_FROM, CD4-10 the WARNING line; the 12 that pass are unchanged behaviour such as the other fake-docker modes and the `GATE_REQUIREMENTS_STOP=0` knob) |
| same | AFTER `fc97a904c` | **48 passed** (0 skipped on Linux; the CD3-01 / CD3-07 `main()` cases, CD3-09 fixture lane and CD3-10 bash cases included) |
| same, first pass | AFTER `36e8d3830` | 47 passed, 1 failed (`noarm64` case: an assertion of the `ok` mode had landed in the wrong branch of the test - fixed in `fc97a904c`) |
| `selftest_engine_sync.py` | BEFORE | **SELFTEST FAILED: 6 case(s)** (drift of gate2_select.py / gate_entry.py / gate2/select_tests.py / release_gate2.sh / gate2_verdict.py / lint_spec_waits.py "REFUSES (rc 4)" -> rc 0) |
| `selftest_engine_sync.py` | AFTER `fc97a904c` | SELFTEST PASSED (also on the workstation) |
| `selftest_gate.py` (`GATE_SELFTEST_REPO` = the tree) | BEFORE | SELFTEST FAILED: 2 - the new "default base without linux/arm64 FAILS" case (PASS before), and the lane case "the shipped backend has timing_lane tests" (the BEFORE archive has no backend: environment of the minimal tree, not a finding) |
| `selftest_gate.py` | AFTER `fc97a904c` | SELFTEST PASSED (first pass at `36e8d3830`: 3 BROKEN - its fake docker had no `imagetools inspect`; fixed) |
| regression: `test_gate_trust_2570`, `test_gate2_select`, `test_gate_speed`, `test_select_tests` | AFTER `36e8d3830` | 79 passed |
| regression: `test_gate_hygiene`, `test_gate_always_run`, `test_gate_tablet_allowlist`, `test_gate_visual_block_t074` | AFTER `36e8d3830` | 206 passed |
| regression: `test_fixture_job`, `test_nightly_lightening_2560`, `test_nightly_local_hour_2550`, `test_release_check`, `test_python_constraints_2407`, `test_coverage_lane_2550`, `test_nightly_coverage_lane_2570`, `test_release_check_green_2560` | AFTER `36e8d3830` | 83 passed |
| `selftest_gate_trust`, `selftest_gate_fast`, `selftest_gate_speed_2550`, `selftest_entry_check`, `selftest_fe_static` | AFTER `36e8d3830` | all PASSED / OK |
| the REAL `addon_build_check.sh --root ~/work/p2571_g3` (docker 27.5.1, registry) | AFTER `fc97a904c` | **PASS in 101 s**: lock_static, lock_wheels 11 s, lock_pip 19 s, **base_platforms PASS 1 s** (`ghcr.io/home-assistant/base-python:3.12-alpine3.22` lists linux/amd64 + linux/arm64), **build (no BUILD_FROM) 14 s**, import_smplwise, import_server, server_healthz, system_tools, constraints_match, run_sh_in_image, run_sh_is_cmd, **build_yaml_base 1 s** (layer cache: the same amd64 image), import_yaml_base 14 s |
| workstation (Windows, `py -3.12`, `--noconftest`): `test_gate_trust_2571.py` | BEFORE (`831da0898` scripts) / AFTER | 17 failed, 1 passed, 2 skipped / all non-POSIX cases passed (POSIX-only ones skipped there; they ran on the runner above) |
| `ruff check --select F,E9` on the changed Python files | AFTER | clean (except `select_tests.py`: `os` imported but unused, already on the base) |

NOT_RUN: a real release gate / nightly with the new engine (needs the install), a real `--resume`, a real `--after` run, the real
quarantine re-run, the real fixture lane with an engine run, `release_gate2.sh` end to end (its new branches are covered by text
checks plus the extracted `same_sha_after` function), Playwright, the lab.
