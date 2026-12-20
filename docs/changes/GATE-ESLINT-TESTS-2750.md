# GATE-ESLINT-TESTS-2750 - the release gate also lints `frontend/tests`

Row: `GATE-ESLINT-TESTS-2750` (QA, P3, 2.75). Branch `pilot/GATE-ESLINT-TESTS-2750`, based on `pilot/ESLINT-TESTS-2730`
(`babe9ba22`, which added `npm run lint:tests`) with `origin/pilot/TRAIN-2750` merged in as the first commit.

## What changed

`scripts/gate/release_gate.py` runs `lint:tests` as a **second background process** next to the src lint (`fe_lint_start`). Same
shape as the src step, with its own knobs:

| Item | Value |
|---|---|
| Command | `timeout -k 10 <secs> nice -n 10 node --max-old-space-size=<heap> node_modules/eslint/bin/eslint.js tests --pass-on-unpruned-suppressions` (the flags of the npm script; no npm in between, so the budget and the cap are this step's) |
| Time budget | `GATE_FE_LINT_TESTS_SECS`, default 900 s (separate from `GATE_FE_LINT_SECS`, 1800, of src) |
| Heap cap | `GATE_FE_LINT_TESTS_HEAP_MB`, default 6144 (= `lint:tests`); measured use is about 3.7 to 5 GB |
| Memory plan | `GATE_MEM_LINT_TESTS_MB`, default 5000. `mem_plan()` records `lint_tests_mb` and a note. The step starts beside the backend shards and Playwright **only when** `MemAvailable >= 5000 + floor (2000) + GATE_PW_MIN_SLOTS x 1000` (`lint_tests_fits`); otherwise it is *deferred* and started at the collection point, after Playwright, when the pool has freed its memory. The `MEM_RESERVE_MB` reserve (1200) is unchanged and does not cover it |
| Report line | `fe_static.eslint_tests` (result, seconds, reason) in the JSON and in the Hebrew md section "fe_static", item id `ESLint tests (frontend: npm run lint:tests ...)`; phases `fe-lint-tests-start` and `fe-lint-tests-wait` |
| Failure | exit 1 or 2 = FAIL, category `fe_static`, the log tail in the reason: the gate is red, like src |
| Timeout | over its budget (+20 s grace) the process group is killed (TERM, then KILL) and the step is `NOT_RUN` (skipped item, never a pass); `GATE_FE_STATIC=require` turns that into a FAIL, exactly as for src |
| Skips | `GATE_FE_STATIC=off`, the timing lane, a branch without `frontend/scripts/gates-baseline.json`, or without a `lint:tests` script in `package.json` (older than ESLINT-TESTS-2730) run nothing; eslint not in `node_modules` is `NOT_RUN` |

`engine_sync.py` also maps the new selftest (`gate2/selftest_gate_eslint_tests_2750.py`); `INSTALL_ON_RUNNER.md` has its row.

## Tests

- New selftest `scripts/gate/selftest_gate_eslint_tests_2750.py`: command and heap cap, own budget, skip rules, the memory decision
  and the deferred start, pass / finding / timeout with fake process handles (any OS), and real processes with a fake `eslint.js`
  (POSIX + node only).
- Red at `ee3bbc007` (the selftest alone, on the base: `AttributeError: lint_tests_cmd`).

## Results

All runs on the workstation, through `run_heavy.sh` (Windows, Python 3.12; no node on PATH, no process groups).

- Red: `selftest_gate_eslint_tests_2750.py` at `ee3bbc007` on the base: `AttributeError: lint_tests_cmd` (not one case ran).
- Run 1 of the green code (before the fix below): 27 cases `OK` (command, heap cap, budget, knobs, 4 skip rules, 3 NOT_RUN / require
  cases, memory fit / deferred / spawned, deferred start at the collection point, pass, finding x2, independence from the src lint),
  then the **test harness** crashed on Windows in the timeout case: `signal.SIGKILL` does not exist there. The engine is POSIX-only
  and unchanged; the selftest now defines the constant for its fake process handle on Windows.
- Run 2 (after the fix; the timeout cases, require, report text, wiring): queued behind other agents' jobs for hours and had not started
  when this note was written - **NOT_RUN on the workstation**. Run it on the runner after 2.74 (list below).
- Real-process cases (pass / finding / hang with a fake `eslint.js`): **NOT_RUN** here (POSIX + node needed); they run on the runner.
- Neighbour selftests (`selftest_fe_static.py`, `selftest_gate_mem_2630.py`, `selftest_gate_plan_mem_2600.py`, `selftest_engine_sync.py`):
  **NOT_RUN** (queued behind run 2). The engine change is additive; `mem_plan()` gained two keys, so these must run on the runner.

## Merge check with the other two gate-engine branches

`git merge-tree --write-tree` of this branch against `pilot/GATE-BACKEND-RECYCLE` (`cbd34c6ed`) and against `pilot/GATE-POOL-CHUNKS`
(`ce860e006`): **clean with each**. A first version of this row conflicted with both in two places (both are one-line additions at the
same spot): the selftest row at the end of `INSTALL_MAP` in `engine_sync.py`, and the `mem_plan()` dict next to the `"model"` line
that RECYCLE rewrote (`mem_model_text()`). The row now puts its `INSTALL_MAP` entry after the `selftest_gate_plan_mem_2600.py`
line and sets `plan["lint_tests_mb"]` / `plan["lint_tests_note"]` in separate statements before the floor warning, so neither
touches a line the other two edit.

Note for the lead: `pilot/GATE-BACKEND-RECYCLE` and `pilot/GATE-POOL-CHUNKS` conflict with **each other**
(`scripts/gate/README_GATE_FAST.md` and the end of `INSTALL_MAP` in `engine_sync.py`); that is not caused by this row.
The merge of all three was therefore not simulated end to end; resolve the two-branch conflict first, then this row merges on top.

## On the runner after the 2.74 gate (lead)

Install with `engine_sync`, after the 2.74 gate has ended and no gate runs:

- Files: `release_gate.py` (to `~/release_gate.py`, `~/gate2/release_gate.py`, `~/nightly-gate/release_gate.py`), `engine_sync.py`
  (to `~/engine_sync.py`, `~/gate2/engine_sync.py`) and the new `selftest_gate_eslint_tests_2750.py` (to
  `~/gate2/selftest_gate_eslint_tests_2750.py`). `gate_summary.py` is not changed.
- Install command (idle runner, from the checkout of the train that contains this row; add `--apply` after reading the dry run):
  `python3 scripts/gate/engine_sync.py install --src <checkout> --files release_gate.py,engine_sync.py,selftest_gate_eslint_tests_2750.py`
  (without `--files` the default engine group is installed, which also holds `release_gate.py` and `engine_sync.py`).
- Engine tests to run on the runner **before** installing (from `~/smplwisebms` on the branch, with `~/smplwisebms/.venv/bin/python`
  or system python3, nothing else running):
  1. `python3 scripts/gate/selftest_gate_eslint_tests_2750.py` (the real-process cases need `node`; they run on the runner)
  2. `python3 scripts/gate/selftest_fe_static.py`
  3. `python3 scripts/gate/selftest_gate_mem_2630.py` and `python3 scripts/gate/selftest_gate_plan_mem_2600.py` (they call `mem_plan`)
  4. `python3 scripts/gate/selftest_gate_speed_2550.py`, `python3 scripts/gate/selftest_engine_sync.py`, `python3 scripts/gate/selftest_gate.py`
- The first gate after the install shows how long the tests lint takes (`fe_static.eslint_tests.seconds`) and whether it was deferred
  (log line "lint:tests deferred"). If 900 s is short, raise `GATE_FE_LINT_TESTS_SECS` rather than the heap cap.

## Rollback

Revert the commits of this row; the engine then lints `src` only, as before. No product file and no frontend file is touched.

## Registry lines for the lead

- `GATE-ESLINT-TESTS-2750` (2.75, P3) -> **REVIEW**: the release gate runs `lint:tests` as a second background step with its own
  budget (900 s), heap cap (6144 MB), a place in the memory plan (starts beside other work only when 5000 MB + floor + minimum
  slots fit, else after Playwright), its own report line `fe_static.eslint_tests`; a finding fails the gate; a timeout is NOT_RUN
  (FAIL under `GATE_FE_STATIC=require`). Files: `scripts/gate/release_gate.py`, `scripts/gate/engine_sync.py`,
  `scripts/gate/INSTALL_ON_RUNNER.md`, `scripts/gate/selftest_gate_eslint_tests_2750.py`, this note.
- test_catalog: `AT-GATE-ESLINT-TESTS-2750-1` - `python3 scripts/gate/selftest_gate_eslint_tests_2750.py` exits 0 (red at
  `ee3bbc007`), runner for the real-process cases; plus `selftest_fe_static.py` unchanged-green.
