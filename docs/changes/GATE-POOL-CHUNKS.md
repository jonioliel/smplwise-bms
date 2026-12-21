# GATE-POOL-CHUNKS - the wide Playwright jobs in chunks of 1-2 workers (target 2.75)

Branch `pilot/GATE-POOL-CHUNKS` (base `origin/pilot/TRAIN-2740` @ `80716b1b7`). Repository copies under `scripts/gate/` plus one backend
test. **Nothing was installed on the runner and no gate was started.** The runner was used read only for the 2.73 full run's report and
logs (`gate_release-2730-all_935d17395.json` and `.logs/pw_*.json`: the pool's job table, the cap changes, the CPU series and the
test-seconds of every (spec file, project)), and through `~/work/slotb.sh` for the checks of section 6. Background: proposals 2 and 4 of
`docs/changes/GATE-SPEED-ANALYSIS-2720.md` (branch `pilot/GATE-SPEED-ANALYSIS-2720`).

## 1. The problem (measured: the 2.73 full run `935d17395`, 19.12, 194 min, 10 slots)

| what | measured |
|---|---|
| memory cap | 2 slots while the 3 backend shards run (pool time 0-3,530 s), then 5 / 8 / 10 by 3,612 s |
| the one parallel preview job `preview_desktop-tablet-mobile` | 6 workers, 1,129 spec files, 25,641 test-seconds, est 4,530 s |
| when it started | **6,854 s** (it waited 6,854 s) |
| how it ran | **alone for its 4,483 s**: 4 of 10 slots idle, CPU 67 % busy (91 % in the stretch before) |
| the pool | 11,336 s (the engine had planned 9,245 s under the cap) |
| the `--workers=1` preview chunks | 8 chunks of an equal estimate (1,856 s); measured 1,239-2,836 s: 0.67-0.79 of the estimate on the quiet machine (2 slots), 1.15-1.53 on the saturated one |

Why the wide job waited: the pool starts the first job of its order that fits the free slots, and the live cap rose in three steps
as the backend shards ended (5 slots at 3,530 s, 8 at 3,590 s, 10 at 3,612 s). At each step only 2-3 slots were free, so the 6-worker job
did not fit and the next narrow job took them; every slot freed afterwards went to a narrow job again (backfill), and six free slots came
only when every other job had started (6,854 s). The engine's own plan did not see it: it models the cap as one step (2 slots, then 10 at
3,309 s), where the 6-worker job fits at once (planned pool 9,245 s). (The 3-worker `dev_desktop` job, wider than the cap of 2, waited
for the cap until 3,530 s.) The `--workers=1` chunks are balanced by recorded seconds; their spread comes from the CPU stretch
(the same test-seconds take about twice as long on the saturated machine), not from the balance.

## 2. Changes

| # | file | change | knob (v2 / v1) |
|---|---|---|---|
| 2.1 | `release_gate.py` `plan_pw_jobs` | new argument `chunk_workers` (None = the knob). Above 0 every group of the main pool is planned by `chunk_group()`; 0 = the old code path, unchanged. | `GATE_PW_CHUNK_WORKERS` 2 / 0 |
| 2.2 | `release_gate.py` `chunk_group` | **Parallel group**: `n = max(ceil(old width / 2), ceil(rest / (GATE_CHUNK_TARGET_SECS x 2)))` chunks `<group>_p<i>` (the bare group label for one chunk), at most `GATE_PW_MAX_CHUNKS` and never more than the files; each has min(2, its (file, project) units) workers. "old width" is the old rule on the same files (at least `GATE_PW_WORKERS`, at most `GATE_PW_MAX_WORKERS`), so a small selection never runs narrower than before. **`--workers=1` group**: the old rule (`ceil(rest / target)` one-worker chunks, at most `GATE_W1_MAX_CHUNKS`) on what is left after the heavy files. | `GATE_PW_MAX_CHUNKS` 16 / 16; `GATE_CHUNK_TARGET_SECS` 1500; `GATE_W1_MAX_CHUNKS` 8 |
| 2.3 | `release_gate.py` `lpt_bins` | Chunks are balanced by **recorded seconds**: the files longest first, each onto the lightest chunk (the rule of `balance()`, with the plan's own costs). An untimed file weighs the median. | - |
| 2.4 | `release_gate.py` heavy work | A unit of at least max(`GATE_HEAVY_SPLIT_SECS`, `GATE_HEAVY_SPLIT_FRAC` x the chunk target) = **375 s** recorded becomes a one-worker job `<group>_h<k>` of its own: in a parallel group a (file, project) unit (`heavy_units`, now measured against one chunk's wall, not the whole group's; the file's other projects one more job), in a `--workers=1` group a whole file (`heavy_files`; a `--workers=1` file is never split by project). At most `GATE_HEAVY_MAX_JOBS` per group, heaviest first; untimed files never move. These jobs are marked `"first"`. | `GATE_HEAVY_SPLIT_SECS` 300 / 0, `GATE_HEAVY_SPLIT_FRAC` 0.25, `GATE_HEAVY_MAX_JOBS` 6 |
| 2.5 | `release_gate.py` `_order`, `pool_order` | The jobs marked `first` start before every other job, in `_order()` and in all three candidates of `pool_order()` (area, longest, longest-narrow). Without such jobs the key is the old one. | - |
| 2.6 | `release_gate.py` `plan_early_jobs` | The early layout stage passes `chunk_workers=0`: it stays exactly as it was (a few minutes on the live guard, not the tail). | - |
| 2.7 | `engine_sync.py` | The install map has the new self-test (`~/gate2/selftest_gate_pool_chunks.py`). | - |
| 2.8 | `README_GATE_FAST.md` | A section on the chunk mode, its knobs and the rollback. | - |
| 2.9 | `selftest_gate_pool_chunks.py` | New self-test, fake data, Windows and Linux (section 6). | - |
| 2.10 | `smplwise_vms/backend/tests/test_gate_pool_chunks.py` | 6 backend tests (inside every gate): the union of the jobs = the group's (spec, project) pairs, each once; at most 2 workers; heavy units alone and first; `--workers=1` files never split by project; knob 0 = the old wide job; this tree's v2 jobs. | - |
| 2.11 | `selftest_gate_speed_2550.py`, `selftest_gate_plan_mem_2600.py` | Their cases that pin the plan **without** chunks (the GATE-SPEED-2550 heavy split of a wide group; the GATE-PLAN-MEM-2600 tiny-tree makespans 2,490 / 4,020 s) now set `GATE_PW_CHUNK_WORKERS=0`. On the base the knob does not exist and they pass unchanged; the chunk mode has its own self-test. | - |

**Coverage is unchanged.** The same (spec, project) pairs run, each in exactly one Playwright process, on the same server, with the
same grep (`pixel-stable` inverted on preview) and the same `--workers=1` rule; only the process boundaries move. The self-test (parts A,
B, E) and the backend test assert "the union of all jobs = the original pairs, no duplicate, no omission" on fake groups and on this
tree. Not changed: the memory model, the cap and the live guard, the pixel / fixture / visual jobs, the backend, the selection, every
verdict, retry, quarantine and baseline rule.

**The 2.73 tree in the chunk mode** (the plan rebuilt from the run's own reports: its classification and its test-seconds; scratch replay,
section 3.2): 47 jobs -> 72. `preview_desktop-tablet-mobile` (6 workers) -> 5 heavy one-worker jobs (`evidence-wall-retry-2660` tablet 490 s,
desktop 456 s, mobile 407 s; `evidence-wall-perf-2640` desktop 480 s and its other projects) + 8 chunks of 2 workers of ~1,488 s each. The
preview `--workers=1` group -> its 6 files over 375 s alone (`evidence-automations-list` 779 s, `evidence-menu-opaque` 526 s,
`layout-tickets` 514 s, `evidence-automations-builder` 452 s, `evidence-system-multimedia` 448 s, `evidence-schedules-list` 421 s) + 8
chunks of ~1,554 s. `dev_desktop` (3 workers) -> 3 heavy jobs + 2 chunks of 2 workers. The widest Playwright job of the main pool is 2
workers (the visual step keeps 4, the fixture groups 2).

## 3. Expected saving (estimates; the measurement is the 2.75 gate, section 4)

### 3.1 The engine's slot model (an upper bound)
Self-test part D replays the 2.73 pool with the measured walls in the engine's own `simulate_pool` under the measured cap: the old plan
ends at **11,326 s** (measured 11,336 s) and the 6-worker job starts last, at ~6,700-6,900 s (measured 6,854 s). With the same work in
chunks (the 6-worker job's 26,898 slot-seconds re-planned by `chunk_group`, every other job as measured) the pool ends at **9,679 s:
-27 min**, 2 % above the lower bound of 9,500 s (2 slots until the cap rises, then the remaining slot-seconds / 10). This model keeps the
measured durations, so it ignores that the moved work now runs on a saturated machine: an upper bound.

### 3.2 A CPU model calibrated on the run (the estimate)
A scratch replay (not committed) on the copied data: every running worker gets min(D, (S - the shards' cores) / busy workers) cores, with
D = 1.86 cores (the median per worker while the cap held 2 slots) and S = 14.6 cores (91 %, the mean of the saturated stretch); a job's
CPU work is what it received in the run (from the 30-s CPU series and the job table), spread over its (file, project) units by their
test-seconds. The same CPU work, the same cap timeline, the engine's own order:

| plan | pool (model) | note |
|---|---|---|
| old, replayed | 11,195 s | measured 11,336 s (-1.3 %) |
| chunk mode | **10,215 s** | **-980 s, -16 min**; about the CPU floor of the model (the work left when the cap rises, at 14.6 cores: ~10,200 s) |

With S between 13.6 and 15.7 cores the saving is 13-20 min. Marking the heavy jobs `first` changes the model's result by less than 20 s
(it protects the tail when a heavy file runs longer than recorded); a chunk target of 1,000 s gives the same pool, 2,000 s is 4 min worse.

### 3.3 The engine's own `--plan` on this tree (runner, the recorded costs of the last gates, 1,620 spec files timed)
`release_gate.py --plan --schedule v2` with 10 slots, 3 shards and the 2.73 memory budget, `GATE_PW_CHUNK_WORKERS=0` against the
default (section 6):

| | old plan | chunk plan |
|---|---|---|
| jobs | 47 | 72 |
| worker-hours | 18.5 | 18.4 |
| longest Playwright job | 77 min (`preview_desktop-tablet-mobile`, 6 workers) | 26 min (one `--workers=1` chunk) |
| widest Playwright job (main pool, besides the 4-worker visual step) | 6 | 2 |
| pool in the planner's model | ~157 min | ~157 min |

Both plans sit at the floor of the planner's model (2 slots for 57 min, then the remaining 990 worker-minutes on 10 slots: ~156 min),
because that model raises the cap in one step and the 6-worker job fits at once. The run did not behave like that (section 1); the
chunk plan does not depend on how the cap rises, since no job needs more than two free slots. So the planner shows no loss, and the
saving is the one of sections 3.1-3.2, which use the measured cap steps and load.

### 3.4 Expected
**About 16 min per full gate (range 12-20 min, at most 27): 194 -> about 178 min (-8 %).** GATE-SPEED-ANALYSIS-2720 estimated 18-27 min for
proposal 2 and 5-10 min for proposal 4, overlapping. Not counted: about 25 more Playwright processes (each starts node and its browsers,
~10-20 s: 0.5-1 min of pool), and the visual step (4 workers, ~65 s) that now tends to start last. Targeted (`--after`) runs: a parallel
group runs at least as wide as before and heavy files leave their chunk, so a small selection should not get slower; not estimated
(NOT_RUN).

Not done from proposal 4: re-scaling a chunk's estimate by the CPU load of the period it runs in. The pool is dynamic: with chunks of
~1,500 s and the indivisible files first, a stretch of one chunk only moves its slot's next start; a load-aware planner would change the
estimate, not what runs where.

## 4. How the 2.75 gate measures it
From the 2.75 full gate's report (`gate_<train>_<sha>.json`), against the 2.73 run above:
* `phases` `playwright-pool` (2.73: 11,336 s) and `wall_seconds` (11,618 s);
* `pool.jobs`: the `<group>_p<i>` chunks and `<group>_h<k>` heavy jobs (start, wall); no Playwright job wider than 2 workers; the start of
  the last chunk against the end of the pool;
* `resources.cpu_busy_pct` over the last tenth of the run (2.73: 67 % from 7,135 s), the report's CPU line.
Expected: a pool of about 10,200 s (range 10,000-10,600 s). A pool above 11,000 s means the saving did not come; then the rollback below
and the job table go to a follow-up row.

## 5. Risks, install and rollback
* Memory: a job still needs workers x `GATE_MEM_PER_PW_WORKER_MB`; the cap and the live guard are unchanged. A 2-worker chunk is one
  Playwright runner per 2 workers (the old wide job: one per 6); with 10 slots there are at most 10 runners, as in the 2.73 middle stretch.
* A 2-worker chunk can still wait for two free slots at once; with 10 slots and one-worker jobs ending often that wait is short.
* New labels: a `--resume` of a run planned by the old engine re-runs those jobs (resume works on the same sha only).
* The nightly (`nightly_tests.sh`, v2 by default) gets the same plan; it caps `GATE_PW_MAX_WORKERS` at 4, so its chunks start from 2.
* Install (the lead, a quiet window, not done): `engine_sync.py` from the tree - `release_gate.py` to `~/`, `~/gate2/` and
  `~/nightly-gate/`, `engine_sync.py`, the new self-test; then `python3 ~/gate2/selftest_gate_pool_chunks.py`.
* Rollback: `GATE_PW_CHUNK_WORKERS=0` in the wrapper's environment gives exactly the old plan (self-test part B); or the previous
  `release_gate.py`.

## 6. Tests

On the runner (through `~/work/slotb.sh`, in detached worktrees of the pushed commits, removed afterwards) unless marked PC. No gate.

**Red: the tests on the base engine** (the engine files of `80716b1b7`):

| tests at | `selftest_gate_pool_chunks.py` | `test_gate_pool_chunks.py` | old-mode pins |
|---|---|---|---|
| `787e9eb46` (tests commit) | 20 OK, 19 BROKEN, exit 1 | 4 failed, 2 passed | `selftest_gate_speed_2550.py` 62 OK, `selftest_gate_plan_mem_2600.py` 62 OK (the pins change nothing on the base) |
| `893d28609` (the defaults case fixed; engine, install map, README and note of the base) | 19 OK, 20 BROKEN, exit 1 | 5 failed, 1 passed | - |

The 19 OK cases on the base are the old-plan and coverage cases (part B: knob 0 and v1 = the frozen old plan; the 2.73 old-plan replay);
they must stay green. The one backend test green on the base is the rollback guard (`test_knob_zero_restores_the_old_wide_job`). The
defaults test was green on the base in `787e9eb46` (it only called `knob()`); `893d28609` makes it plan a group.

**Green: the branch engine**

| check | at | result |
|---|---|---|
| `selftest_gate_pool_chunks.py` | `0340636d1`, `893d28609` | 39 OK, 0 BROKEN (both) |
| `selftest_gate_speed_2550.py` | `0340636d1` | 62 OK |
| `selftest_gate_plan_mem_2600.py` | `0340636d1` | 62 OK, PASSED |
| `selftest_gate_mem_2630.py` | `0340636d1` | 69 OK, PASSED |
| `selftest_gate.py` | `0340636d1` | 91 OK, 1 SKIP, PASSED (193 s) |
| `selftest_gate_engine_2580.py` | `0340636d1` | 32 OK, PASSED |
| `selftest_gate_oom_2590.py` | `0340636d1` | 71 OK, PASSED |
| `selftest_gate_fast.py` | `0340636d1` | 58 OK, PASSED |
| `selftest_gate_trust.py` | `0340636d1` | 53 OK, PASSED |
| `selftest_engine_sync.py` | `0340636d1` | 38 OK, PASSED |
| `selftest_entry_check.py` | `0340636d1` | 45 OK, PASSED |
| `selftest_fe_static.py` | `0340636d1` | 30 OK |
| `test_selftest_hermetic.py` | `0340636d1` | exit 0 |
| pytest, the 14 engine test files (`test_gate_pool_chunks`, `test_gate_speed`, `test_fixture_job`, `test_gate_addon_build`, `test_gate_anchor_relcheck`, `test_gate_build_resident`, `test_gate_engine_2580`, `test_gate_tablet_allowlist`, `test_gate_trust_2570`, `test_gate_trust_2571`, `test_gate_visual_block_t074`, `test_nightly_lightening_2560`, `test_select_tests`, `test_targeted_plan`) | `0340636d1` | 226 passed |
| pytest `test_gate_pool_chunks.py` | `893d28609` | 6 passed |
| `release_gate.py --plan --schedule v2`, knob 0 and default | `0340636d1` | exit 0 both; section 3.3 |
| PC: `selftest_gate_pool_chunks.py`, `selftest_gate_speed_2550.py`, `selftest_gate_plan_mem_2600.py` (Windows, Python 3.12) | working tree of `893d28609` | SELFTEST OK / OK / PASSED |

BLOCKED on the PC: the backend test (the PC's Python has no `fastapi` for the conftest); it ran on the runner instead.

NOT_RUN:
* a gate (forbidden for this row) and so the measured before/after: the 2.75 full gate (section 4);
* the full backend suite and the Playwright suites: no product or frontend file changed (`scripts/gate/` and one new backend test
  file); the pixel baselines are not touched; the next gate runs them all with the new plan;
* a targeted (`--after`) run with the new plan.

## 7. Open points (built with the recommendation)
1. Chunk width. (a) 2 workers (built: one runner per 2 workers, the pool still packs); (b) 1 worker (finest packing, twice the runners).
2. The nightly. (a) the same chunk plan as the gate (built: the nightly checks the plan the gate runs); (b) `GATE_PW_CHUNK_WORKERS=0` there.

## 8. Registry lines (for the lead; `management/*.json` not edited here)
- `tasks.json`, row GATE-POOL-CHUNKS: status REVIEW; branch `pilot/GATE-POOL-CHUNKS`; evidence `docs/changes/GATE-POOL-CHUNKS.md`; target the
  2.75 train (not 2.74); commit: the head of the branch.
- `test_catalog.json`, row AT-GATE-POOL-CHUNKS-1: PASS on the runner for the plan properties - `selftest_gate_pool_chunks.py` 39 OK and
  `test_gate_pool_chunks.py` 6 passed at `893d28609` (red on the base: 20 BROKEN, 5 failed); the gate self-tests and the 14 engine test
  files green at `0340636d1` (section 6). The timing comparison is an estimate (section 3) until the 2.75 full gate measures it
  (section 4): NOT_RUN as a measurement.
