# GATE-FAST-2291: fast release gate tooling (install notes)

Branch `pilot/GATE-FAST-2291`, owner-approved plan `private/planning/GATE_OVERHAUL_PLAN_HE_2026-10-29.md` (all answers A), work items 1 to 4.
Nothing here is installed on the runner yet. The lead installs it in a quiet window, never while a gate runs
(`~/smplwise-results/gate_status.json` must show a finished state). All files are tracked in `scripts/gate/`; `private/runner/` is gitignored
and was not touched.

## What is new

| File | Item | Role |
|---|---|---|
| `gate_backcompare.py` | 1 | back-comparison of past gate reports: what the selection would have run, which failing files it would have missed, nightly state when the gate started. Read-only, starts no test |
| `gate_entry.py`, `gate_release.sh` | 2 | THE entry point `gate_release.sh <branch>`; the FULL-or-SELECT rule; fast gate OFF until the flag file exists |
| `gate_early_layout.json`, engine change in `release_gate.py` | 3 | early layout stage, first in the Playwright queue, parallel to the backend shards, fail-fast report `gate_<b>_<sha>.early.md` |
| `gate_budget.py`, `gate_phase_budgets.json`, engine change, `release_gate.sh` / `release_gate2.sh` | 4 | per-phase budgets (previous x 1.25, else seed estimates), total cap = sum x 1.5, lateness in `gate_status.json` and the report |
| `selftest_gate_fast.py` | 1-4 | self-test with fake data only (runs on Windows and POSIX, no runner needed) |

## The rule (also `python3 gate_entry.py rule`)

* Fast (change-based) selection is **OFF by default** (owner answer 2A). The lead switches it on with `touch ~/.gate_fast_enabled` only after the
  Friday 30.10 full run ended green or with explained failures. Flag absent: every gate is the FULL tier on the v2 schedule.
* Flag present, newest full nightly on main: green -> SELECT; red only through quarantined tests (ticket + owner + expiry, `gate2_quarantine.json`)
  -> SELECT and the explained failures are listed; red with any other failure, an engine-level failure, older than 36 h, or missing -> FULL, with the
  reason and the failing test names printed. `--full` forces FULL. `--after <report>` is the unchanged targeted re-run after a red gate.
* Tagging a release needs a FULL green nightly on main at most 7 days old: `python3 gate_entry.py tagcheck` (plan rule 3A, answer 3A).
* Early layout stage failure: the gate stops at once (answer 1A) and writes the early report; `GATE_EARLY_FAILFAST=continue` keeps collecting.
  `GATE_EARLY_LAYOUT=0` switches the stage off. Over-budget phases only produce a lateness report (answer 7A); the cap is the derived total.

## Install (runner, quiet window)

```
# back up what is there, then copy (the convention: engine files in ~/, the gate-2 wrapper files in ~/gate2/)
scp scripts/gate/release_gate.py scripts/gate/release_gate.sh scripts/gate/gate_budget.py scripts/gate/gate_phase_budgets.json \
    scripts/gate/gate_early_layout.json runner:~/
scp scripts/gate/release_gate2.sh scripts/gate/gate_release.sh scripts/gate/gate_entry.py scripts/gate/gate_budget.py \
    scripts/gate/gate_backcompare.py runner:~/gate2/
ssh runner 'chmod +x ~/release_gate.sh ~/gate2/release_gate2.sh ~/gate2/gate_release.sh'
```

`release_gate2.sh` copies the engine and the three aux files from `~/` into `~/gate2/` at each real run, so `~/` stays the source of truth.
`gate_entry.py` imports `gate2_verdict.py` and `gate_budget.py`, which must sit in `~/gate2/` (they do after the copy above and the existing gate-2 install).
Validate with `python3 selftest_gate_fast.py` (copy it too), then `gate_release.sh <branch> --dry-run` (takes no lock, starts no test).

## Back-comparison (item 1), to be run where the result files are

```
python3 gate_backcompare.py --results ~/smplwise-results --repo ~/smplwisebms --last 8 --out /tmp/backcompare.md
```
It needs repository tags and the `nightly/` reports; with `--selection-dir` it reuses stored `gate_<b>_<sha>.selection.json` files. Related earlier
analysis: `docs/release/GATE_V2_REPLAY.md`.

## Not validated on the runner (needs a quiet window)

Real gate run with the early stage and budgets (timings, the real early-list cost against the 8 minute target, `max_worker_seconds` tuning),
fail-fast kill of the backend shards, the derived cap values from real history, `gate_release.sh` end to end (flock paths, `--dry-run`), and the
back-comparison numbers themselves. The seed budgets are estimates, not measurements.

## Items 5 to 9 (added)

| File | Item | Role |
|---|---|---|
| engine: `Recording`, `ckpt_*`, `--resume` / `GATE_RESUME=1` | 5 | checkpoint `gate_<b>_<sha>.checkpoint.json`: the backend (one unit) and every Playwright job (settled at once, one unit each) are saved when finished. `--resume` on the SAME full sha reuses them; a different sha, tier or selection base reuses nothing. `GATE_RESUME_RERUN_FAILED=1` also re-runs units that had failures. Pixel, fixture and visual jobs are not checkpointed (re-run). A killed gate loses the unit in flight and the backend if it had not finished collecting |
| `lint_spec_waits.py` + engine phase `spec-lint` | 6 | heuristic: a click followed within 8 lines by a size/position read with no `settle(page)` / wait. Only spec files ADDED since the base (`--select-base`, else origin/main) fail the gate, as category `lint`, before any test runs. `// lint-wait: ok` suppresses; `GATE_SPEC_LINT=0` switches off; `--all` reports the old debt (104 findings at this commit, informational) |
| `lint_spec_lane.py` (not in the engine; `test_gate_spec_lane_2850.py` runs it on the tree) | - | SPEC-LANE-CHECK-2850: a spec that opens a page of the dev server and does not say so in its first 70 lines (the gate would run it on the build), a changed spec there that names no size, and the two copies of the size budget of the public page. By hand: `python scripts/gate/lint_spec_lane.py --new-since <base>` |
| `gate_quarantine.py` | 7 | ONE list = `gate2_quarantine.json` (reason, owner, ticket, expiry at most **7** days since ENTRY-CHECK-2310); the engine's auto queue is shown as candidates without effect; `list`, `add`, `remove`, `check`, `md`, `prune`. The re-run alone / second red = real logic is the existing `gate2_verdict.py` (rc 10) |
| `gate_holder.py`, `run_guarded.sh`, wrapper edits | 8 | the gate wrappers write `~/.smplwise-machine-holder.json` (who, what, since, pid) and remove it on exit; `run_guarded.sh "<agent>" <cmd>` or `gate_holder.py guard` refuses with a Hebrew message (exit 75) while a gate holds the machine. A raw command that skips the wrapper cannot be stopped |
| `gate_summary.py` + report/status | 9 | Hebrew section at the top of the report and one line in `gate_status.json`: real defects versus run problems, each with a "likely" cause (passed alone, timeout under load above 30, no time left, failed twice, deterministic phases) |

Install (same convention): `scp` `gate_summary.py lint_spec_waits.py gate_holder.py` to `~/` with the engine (`release_gate.py` imports them from its own directory),
and `gate_holder.py gate_quarantine.py run_guarded.sh` to `~/gate2/` (`release_gate2.sh` also copies nothing else new; `release_gate.sh` looks for `gate_holder.py` next to itself, so put it in `~/` too).
`chmod +x ~/gate2/run_guarded.sh`. Then add to the top of `run_remote.sh` / `run_smart.py` (private, not in this repo): `python3 ~/gate2/gate_holder.py guard --who "<agent>" || exit 75`.
Resume example: `gate_release.sh release/2271 --resume` (the wrapper passes `GATE_RESUME=1`; the sha must not have changed).
Quarantine: `python3 ~/gate2/gate_quarantine.py list --known ~/known_issues.json`.

Not validated on the runner: resume after a real kill, the inline settle of pool jobs under load (it replaces the settle step after the pool),
the lint phase inside a real gate, the holder file with real flock and wrapper traps, the thresholds of the Hebrew classification.

## Entry check before a release train (ENTRY-CHECK-2310)

Owner decisions 30.10 night: (1) no branch boards a release train without a GREEN runner entry check = the change-based selection run of
the branch against `origin/main` (~20-40 min, queued); (2) a test that fails only under load and passes alone goes to the gate's ONE
quarantine list with a fix ticket and an expiry of at most 7 days, shown in every report, so the nightly stays green and the fast gate
stays armed.

| File | Role |
|---|---|
| `branch_check.sh` | THE command: `~/gate2/branch_check.sh <branch>` (pushed branch, not main). Exit 0 GREEN, 1 RED / NOT_RUN, 2 usage |
| `branch_check.py` | the verdict: reads the engine report, applies the quarantine, writes `~/smplwise-results/entry_<b>_<sha>.md` (short, Hebrew + English) and `.json` |
| `gate2_verdict.py` | `MAX_QUARANTINE_DAYS = 7`, `load_quarantine_full` (active / expired / invalid), `quarantine_section` (the list every report carries) |
| `gate_quarantine.py` | `add` (validated: match, category, ticket, owner, reason, 1..7 days), `remove --match M --reason R` (to history), `check` (rc 1 on an invalid or expired entry), `md` |
| `gate_holder.py` | holder kind `entry`: agent runs through `run_guarded.sh` are refused while an entry check runs (Hebrew message) |
| `nightly_tests.sh` | appends the quarantine section to every nightly summary (information; the verdict is the engine's) |
| `selftest_entry_check.py` | hermetic self-test: Python parts + `branch_check.sh` end to end on a throw-away git repo with a fake engine and a fake `flock` |

What `branch_check.sh <branch>` does, and does not:
* It is **not** a release gate: no `~/.gate_fast_enabled` needed, the nightly state is printed for information only, the release gates'
  `gate_status.json` is never written (the engine's results go to `~/smplwise-results/entry/`), nothing is tagged.
* **Queue, never fail on busy**: it waits for `~/.smplwise-tests.lock` (the lock the nightly and the gates use), yielding to a pending
  release gate (`~/.gate-pending`) and a pending nightly (`~/.nightly-pending`). `~/smplwise-results/entry_status.json` says
  `queued` / `running` / `done`. Queue limit `--max-wait SECS` (default 12 h, `0` = none) -> NOT_RUN, exit 1. While an entry check runs,
  a release gate started by hand gets "lock busy" (exit 3) - start gates when `entry_status.json` is `done`.
* **FIFO queue (GATE-FIFO-2436)**: `flock -w` alone was a lottery (a check queued at 21:53 waited 10 h while later ones ran first). Each
  check writes a ticket `~/.smplwise-queue/<epoch_ns>-<pid>-<branch>` and only the OLDEST live ticket tries the lock; the others sleep
  `ENTRY_LOCK_SLICE`. The ticket is kept while the check runs (it is position 1) and removed on exit; a ticket whose pid is gone, or whose
  pid now belongs to a process that is not a branch check, is pruned by the next waiter. Pre-FIFO checks (started by the old script, no
  ticket) are found with `ps` (`branch_check.sh` in the command line, the top process of each check, started earlier) and count as ahead,
  so they are not starved; they still pick among themselves by the old lottery. The release gates (`flock -n`, no wait), the nightly
  (`~/.nightly-pending`) and a pending gate (`~/.gate-pending`) keep their place: the queue yields to both pending files exactly as before.
  The "queued" log line and `entry_status.json` carry `position` / `queue_len` / `legacy_ahead` (logged on every change and every 10 min);
  a waiter no longer overwrites a `running` state in the shared `entry_status.json`; `~/smplwise-results/entry_queue.json` lists the
  tickets in order. Env: `ENTRY_QUEUE_DIR`, `ENTRY_PROC_PAT` (ERE for a branch-check command line), `ENTRY_LEGACY_SCAN=0` (no `ps` scan).
  Test: `bash scripts/gate/tests/test_branch_check_fifo.sh` (Linux: flock, ps, /proc; it sources the real queue block of the script).
* **Installing a new `branch_check.sh` while checks wait**: bash reads a script while it runs, so NEVER edit `~/gate2/branch_check.sh`
  in place. Copy to `~/gate2/branch_check.sh.new`, `chmod +x`, then `mv -f ~/gate2/branch_check.sh.new ~/gate2/branch_check.sh`
  (atomic rename; running checks keep the old inode).
* The run is the gate's own engine and selection, unforked: it stages `release_gate.py` + aux files from `~/` into `~/gate2/` exactly
  like `release_gate2.sh`, plans shards/slots with `gate2_select.py plan`, then runs
  `release_gate.py <branch> --tier L --schedule v2 --select-base origin/main` with `GATE_SELECT_ENABLE=1` (T074: the visual step runs and blocks as in the release gate; `--no-visual` is added only when the plan prints `visual: skip`)
  (the diff is `origin/main...<branch>`, i.e. from the merge base; the always-run core is included; heavy unchanged sweeps are deferred
  to the nightly as in a gate). Limit: `ENTRY_TOTAL_SECS`, else the derived select cap, else 5400 s.
* Verdict: **GREEN** = engine pass, or red only through ACTIVE quarantine entries (listed); **RED** = any failure outside the quarantine,
  including a test whose entry EXPIRED, or tsc / build / an engine guard; **NOT_RUN** = no engine report (queue limit, crash) - never green.
* `--dry-run` = `release_gate2.sh <branch> --base origin/main --dry-run` (selection + estimate; no lock, no test).

Quarantine (one list, `~/gate2/gate2_quarantine.json`):
```
python3 ~/gate2/gate_quarantine.py add --match test_x.py --category backend --ticket T-123 --owner lead --reason "fails under load only, passes alone" [--days 7]
python3 ~/gate2/gate_quarantine.py remove --match test_x.py --reason "fixed in T-123"
python3 ~/gate2/gate_quarantine.py check      # rc 1 when an entry is invalid or expired
python3 ~/gate2/gate_quarantine.py list --known ~/known_issues.json
```
Every entry needs match, category, ticket, owner, reason, `added`, `expires` with `expires - added <= 7` days. An invalid entry is ignored;
an expired entry explains nothing (its test counts as a failure again). The list is printed in the gate-2 summary
(`gate_<b>_<sha>.gate2.md`), the nightly summary (`<date>_main.md`) and the entry verdict; `gate_entry.py decide` (the fast-gate rule)
uses the same loader, so an expired entry also makes a red nightly "red" again (FULL tier).

Install (the lead, after train 2 releases, in a quiet window - `gate_status.json` finished, no `entry_status.json` running):
```
scp scripts/gate/{branch_check.sh,branch_check.py,gate2_verdict.py,gate_quarantine.py,gate_holder.py,gate_entry.py,selftest_entry_check.py} runner:~/gate2/
scp scripts/gate/gate_holder.py runner:~/          # release_gate.sh looks for it next to itself
scp scripts/gate/nightly_tests.sh runner:~/nightly_tests.sh
ssh runner 'chmod +x ~/gate2/branch_check.sh ~/nightly_tests.sh; cd ~/gate2 && python3 selftest_entry_check.py && python3 gate_quarantine.py check'
# then a first real check of a small pushed branch:  ~/gate2/branch_check.sh <branch>   (~20-40 min)
```
`gate2_quarantine.json` on the runner is the live list: do NOT overwrite it with the repository copy once entries exist; run
`gate_quarantine.py check` after the copy to see entries that the 7-day rule now marks invalid.

Not validated on the runner (ENTRY-CHECK-2310 text; the FIFO queue was tested on the runner in GATE-FIFO-2436): the real queue with `flock -w`, the real engine under `--select-base origin/main`, wall times, the nightly
quarantine section in a real summary.

## Killed shards, OOM and memory-aware slots (GATE-OOM-2590)

Why: the 2.58.0 gate run 2 (08.12) lost 229 minutes. The runner (16 cores, 15 GB RAM, 4 GB swap) ran out of memory, the kernel OOM-killed
three backend pytest shards (rss 1.9-2.6 GB, oom_score_adj 300 from the gate's systemd unit) while 8-10 Playwright slots ran next to
them, the engine reported each "no pytest summary" as a FAIL and the lost tests also tripped the backend count-drop check. Details and
the measured numbers: `docs/changes/GATE-OOM-2590.md`.

| Part | What the engine (`release_gate.py`) does now |
|---|---|
| killed shard | a shard that ends without a pytest summary (or killed by a signal: rc < 0, 137, 143) is NOT a FAIL at once. Its finished files keep their results (each shard writes a progress record `backend_s<k>.progress` through the `gate_shard_progress` plugin the engine writes next to the logs; nothing is installed) and its unfinished files run again ALONE after the Playwright pool and the other shards (`backend_rerun_s<k>.log`, side by side as the memory allows). Re-run with a summary -> `RECOVERED` item "shard killed (OOM: ...), re-run alone: pass" (not a failure; its failures are retried alone as usual; the count-drop check sees the full count). Re-run dies / times out / runs nothing, or no time left -> FAIL naming the unfinished files (`--after` re-selects them) |
| OOM evidence | `journalctl -k` (else `dmesg`; never sudo) "Killed process <pid>" lines matched to the shard pids, the gate cgroup's `memory.events` `oom_kill` counter, else the signal. Items carry `"environment": "oom" / "signal" / "crash"`; `gate_summary.py` and `gate2_verdict.py` call them environment, not product; the report has an environment section |
| memory-aware slots | budget at start = min(MemAvailable, the cgroup's memory.max headroom). Playwright slot cap = (budget - GATE_MEM_RESERVE_MB - live shards x GATE_MEM_PER_SHARD_MB) / GATE_MEM_PER_PW_WORKER_MB, at least GATE_PW_MIN_SLOTS, at most GATE_PW_SLOTS; it rises as shards end (logged: "memory plan: ..."). The pool admits no job while the free memory minus the live shards' remaining growth is under GATE_MIN_FREE_MB |
| renderer guard | a thread (every GATE_OOM_GUARD_SECS, 5) raises every headless Chrome renderer below the engine (`--type=renderer`) to oom_score_adj GATE_RENDERER_OOM_SCORE_ADJ (1000): the OOM killer takes a renderer (one page crashes, its test is retried alone) before a shard. It also records the shards' and the rest's resident-memory peaks (report: environment section) for tuning the knobs |
| time reserve | the pool's Playwright processes end at the global deadline minus GATE_SETTLE_RESERVE_SECS (default 6 % of the limit, 300..1200 s; 972 s at 16200 s) minus the re-run estimate of every shard that already died (set the moment the guard sees it die; at most a quarter of the limit) |

Knobs (environment of the engine; defaults in brackets, GATE-MEM-2630 values - see below): `GATE_MEM_PER_SHARD_MB` (unset: per-shard
reservations; set = one flat value for every shard), `GATE_MEM_PER_PW_WORKER_MB` (1000; was 650), `GATE_MEM_RESERVE_MB` (1200), `GATE_PW_MIN_SLOTS` (2), `GATE_MEM_SIZING` (1; 0 = slots as requested), `GATE_SHARD_RERUN` (1; 0 = the old
FAIL at once), `GATE_RENDERER_OOM_SCORE_ADJ` (1000; `off`), `GATE_OOM_GUARD_SECS` (5), `GATE_SETTLE_RESERVE_SECS` (derived).
Self-test (Windows PC and runner): `python3 scripts/gate/selftest_gate_oom_2590.py` (installed as `~/gate2/selftest_gate_oom_2590.py`).

### The plan sees the memory cap (GATE-PLAN-MEM-2600)

The slot cap above binds for as long as enough shards run; the planners assumed the full slot count, so such a run took longer than
planned and the deadline could cut the retries (`docs/changes/GATE-PLAN-MEM-2600.md`).

- `gate2_select.py plan` (and `release_gate.py --plan`, v2) simulate the pool under the cap OVER TIME: `cap_profile()` = the cap per
  moment from the v2 shard schedule (each shard's expected seconds, all started `GATE_PLAN_SHARD_HEAD_SECS` = 180 s before the pool)
  and the `GATE_MEM_*` model. The memory budget is the machine's (`MemAvailable` / the cgroup's headroom, as the engine reads it) or
  `GATE_PLAN_MEM_BUDGET_MB`; none (the Windows PC) = the old full-slot plan. The plan prints a `memory:` line (the cap over time,
  effective slots, the pool with and without the cap, the start order). Its `ESTIMATE gate2:` line - which `gate_budget.py limit`
  turns into the time limit - now includes the cap, so the derived limit follows it.
- The shard-count search only tries counts whose reservation fits the budget (`GATE_MEM_RESERVE_MB` + n x `GATE_MEM_PER_SHARD_MB` +
  `GATE_PW_MIN_SLOTS` workers; since GATE-MEM-2630 also /dev/shm + the floor, counts from 3); none fits -> 3 (was 4).
- Start order (`pool_order()`; the engine's main pool uses the same function on the live profile): a cap that never binds keeps
  "largest area first"; a binding cap takes the order with the shortest simulated pool of `area`, `longest` (longest first: the long
  chains start at once, short and wide jobs fill in as the cap rises) and `longest-narrow` (the jobs that fit the starting cap first,
  the wider ones once the cap has risen). The choice and the planned profile are logged (`memory plan: pool cap ...`) and kept in the
  report's pool memory section (`pool_plan`).
- `time WARNING: ...` in the plan when the expected wall (the estimate's high end; `--plan`: the critical path) exceeds the time limit
  (`GATE_TOTAL_SECS` when set, else the limit `gate_budget.py` derives from this plan) minus the retry reserve (`GATE_SETTLE_RESERVE_SECS`,
  default 6 % of the limit, 300..1200 s). With a derived limit (>= estimate x 1.25) it fires only through an explicit `GATE_TOTAL_SECS`;
  the engine logs the same check before its main pool (elapsed + planned pool).

Self-test: `python3 scripts/gate/selftest_gate_plan_mem_2600.py` (installed as `~/gate2/selftest_gate_plan_mem_2600.py`).

### Recalibrated memory model, live guard and runner queue (GATE-MEM-2630, RUNNER-QUEUE-2630)

Why: the 2.62 gates planned "need 11100 MB of 14698 available" for 3 shards + 6 slots; with nothing else on the runner MemAvailable
stayed under 3 GB for most of the first hour, fell to ~80-500 MB and swap filled (4 GB). The guard's own peaks: balanced shards
2466 / 2859 / 3592 MB (not 2000), ~900 MB PSS per Playwright slot (not 650), /dev/shm and nothing kept free were not in the model.
A WisKey HA acceptance run was OOM-killed beside a gate on 10.12. Details and the measured numbers: `docs/changes/GATE-MEM-2630.md`.

- Model: a balanced backend shard reserves `GATE_MEM_SHARD_BASE_MB` (500) + its share of the whole suite's growth
  `GATE_MEM_BACKEND_GROWTH_MB` (7500): 3 shards ~3000 MB each, 4 ~2375, 6 ~1750; a heavy one-file shard `GATE_MEM_HEAVY_SHARD_MB` (1200);
  a Playwright worker `GATE_MEM_PER_PW_WORKER_MB` (1000); plus `GATE_MEM_SHM_MB` (400, /dev/shm) and `GATE_MEM_FLOOR_MB` (2000, kept
  free). Slot cap = (budget - reserve - shm - floor - the live shards' reservations) / per worker. On the 14.7 GB runner with 3 shards
  that is 2 slots until the shards end, then the request (up to 11). 4 shards do not fit the floor: the plan says WARNING and the
  shard search (`gate2_select.py plan` with a budget) starts at 3.
- Live guard (`run_pool`): a job starts only while (free memory - the jobs started in the last `GATE_MEM_RAMP_SECS` (90) - its own
  need) >= `GATE_MIN_FREE_MB` (default the floor, 2000); the shards' growth counts over the job's window (estimate x
  `GATE_MEM_EST_FACTOR` 1.5 + ramp) at each shard's own rate. Otherwise it waits and a narrower job that fits starts; it starts when
  memory recovers. Logged "memory guard: holding ..." / "memory recovered after N s"; running work is never stopped. An empty pool
  starts anyway when no shard runs or after `GATE_MEM_EMPTY_WAIT_SECS` (1800). A job wider than a binding cap waits for the shards
  (no 6-worker job alone beside 3 shards). The early layout stage runs on the live guard (`GATE_MEM_EARLY_LIVE`, 1).
- Record: the report's environment section adds the guard's holds, the peaks by process kind, the Shmem peak, the lowest MemAvailable
  and a per-shard RSS series (`GATE_MEM_SERIES_SECS`, 60) for the next calibration.
- The cost seed `gate2_costs.json` has the 2620r1 backend seconds (18297 s; the 2.54.0 seed's 42018 s made a 3-shard backend look
  ~4 h long, and the capped plan waits for the shards).
- Runner queue (`runner_queue.py`, `~/.smplwise-runner-queue.lock`): `release_gate2.sh` / `release_gate.sh` and the WisKey acceptance
  wrapper take one shared flock; a gate waits up to `--queue-wait SECS` / `GATE_QUEUE_WAIT_SECS` (21600; 0 = refuse, exit 3) and
  `--allow-busy` / `GATE_ALLOW_BUSY=1` is the explicit override; a heavy job of the other kind that runs without the lock counts as
  busy too. `python3 ~/gate2/runner_queue.py status` says who holds the runner.

Self-test: `python3 scripts/gate/selftest_gate_mem_2630.py` (installed as `~/gate2/selftest_gate_mem_2630.py`).

### Recycled backend shards and a memory model calibrated from the recorded runs (GATE-BACKEND-RECYCLE, GATE-MEM-RECAL)

Why: a backend shard was one pytest process over ~460 files; its resident memory is not given back between files (2.73 r2: ~100 MB
-> 2.8-3.3 GB over 65 min; 2.70: up to 5.5 GB) while the model reserved 2983 MB, and the plan held the Playwright pool at 2 of 10
slots for the first ~54 minutes. Details, the measurements and the expected saving: `docs/changes/GATE-BACKEND-RECYCLE.md`.

- Recycling (`GATE_BACKEND_RECYCLE_FILES`, v2 100, v1 / 0 = off): a balanced shard of more files runs as a small driver
  (`_gate_plugins/gate_shard_recycle.py` next to the logs) that starts its segments - consecutive slices of its files, balanced by
  weight, at most that many files each - one after the other, each a fresh pytest process with the engine's own command (own
  `--basetemp`, junit `backend_s<k>_r<i>.xml`). The shard log ends with ONE total line marked `gate-recycle:`; a segment that dies
  ends the driver the same way and prints no total, so the shard is "died" and only its unfinished files (the never-started segments
  included, via the progress record's `B` lines) re-run alone. Shards of at most that many files (targeted runs) are unchanged.
- Memory model (`GATE_MEM_CAL`, 1; 0 = the GATE-MEM-2630 model below): a backend process of weight w (expected seconds) reserves the
  least non-decreasing concave envelope over the measured (weight, peak) of the newest `GATE_MEM_CAL_REPORTS` (12) reports at most
  `GATE_MEM_CAL_DAYS` (30) old, x `GATE_MEM_CAL_MARGIN` (1.0); a recycled shard by its largest segment (each segment's own wait4 peak is
  recorded in `backend_shards[i].segments`), a heavy one-file shard by its file's highest record. No report with a record: the seed of
  the 13 recorded 2.67-2.73 gates. The memory plan line, the report's environment section (`memory_calibration`) name the source.
  `GATE_MEM_PER_SHARD_MB` still overrides everything with one flat value.

Self-test: `python3 scripts/gate/selftest_gate_recycle.py` (installed as `~/gate2/selftest_gate_recycle.py`).

### The slot cap keeps what the shards hold together (GATE-SHORTER-2780)

Why: the cap reserved the sum of the shards' separate peaks, but recycled shards are not at their peaks at the same moment: the four
recorded full runs reserved 6.6-10.0 GB and held 4.3-6.2 GB at their highest moment, and the pool ran on 3-4 of 10 slots for ~75 of 175
minutes. Details, the replay and the expected saving: `docs/changes/GATE-SHORTER-2780.md`.

- `GATE_MEM_JOINT` (1; 0 = the sum, as in 2.76): the cap keeps the highest sum any recorded run held at one moment, per number of live
  recycled shards, x `GATE_MEM_JOINT_MARGIN` (1.25). Source: `environment.guard.shard_rss_series` / `shards_rss_sum_max_mb` of the newest
  `GATE_MEM_CAL_REPORTS` runs whose balanced shards were all recycled.
- Limits: never above the sum; never so low that less than `GATE_MEM_JOINT_HARD_MB` (500) is left with every shard at its own peak at once
  and every slot full; only with `GATE_MEM_JOINT_MIN_RUNS` (3) recorded runs of at least 0.9 of this run's backend files; back to the sum for
  the rest of the run (`joint_off` in the report's memory section) when the shards hold more together than any record.
- Only the cap and its plan use it. The live guard (no job starts under `GATE_MEM_FLOOR_MB`) still counts every shard at its own peak, and
  the shard count is still chosen by the separate peaks.

### The checks that cost seconds run first (GATE-SHORTER-2780)

- **Static round**, before the early layout stage: every `unit-*` spec that reads the source and uses no page: first those that read the whole
  tree (`readdirSync`, `git ls-files`), then those that read named files (`readFileSync`), up to 45 s each and 900 s together (`static` in
  `gate_early_layout.json`; found by their text, no list to keep). A red one stops the gate before the pool, with the same early report. `GATE_EARLY_STATIC=0`: they run in the pool as before.
- **Unit and tab round**, after the early layout stage and under the pool's slot cap: the tab specs and the page access screen whatever
  they cost (`named`), and every other `unit-*` spec up to 120 s (`units` in `gate_early_layout.json`). `GATE_EARLY_UNITS=0`: in the pool as before.
- A red spec of any early round is written at once to `gate_<b>_<sha>.early.md`; the early rounds left still run, then the gate stops with the
  whole list. More than `GATE_EARLY_STOP_FILES` (8) red files in one round: it stops right there.
- **Pixel jobs start first in the pool** (`GATE_PIXEL_FIRST`, 1). A picture that differs is written at once to the log and to
  `gate_<b>_<sha>.early_pixel.md`; the gate goes on, and the verdict is still the retry alone at the end.

Self-test: `python3 scripts/gate/selftest_gate_shorter_2780.py` (installed as `~/gate2/selftest_gate_shorter_2780.py`).

### Wide Playwright jobs in chunks of 1-2 workers (GATE-POOL-CHUNKS)

Why: in the 2.73 full gate (`935d17395`) the one 6-worker preview job (1,129 spec files) could start only when six slots were free at
once; narrow jobs backfilled every freed slot, so it started at 6,854 s of an 11,337 s pool and ran its 4,483 s alone with 4 slots idle
and the CPU at 67 %. Details, the replay and the expected saving: `docs/changes/GATE-POOL-CHUNKS.md`.

- Chunk mode (`GATE_PW_CHUNK_WORKERS`, v2 default 2, v1 0 = off): `plan_pw_jobs()` plans every group of the main pool in chunks.
  A parallel group becomes `n = max(ceil(old width / 2), ceil(rest / (GATE_CHUNK_TARGET_SECS x 2)))` jobs `<group>_p<i>` of at most
  2 workers (at most `GATE_PW_MAX_CHUNKS`, 16, and never more than the files), balanced by recorded seconds (longest file first
  onto the lightest chunk). A small selection is never narrower than the old width rule.
- Heavy work first: a (file, project) unit of a parallel group, or a whole file of a `--workers=1` group, with at least
  max(`GATE_HEAVY_SPLIT_SECS` 300, `GATE_HEAVY_SPLIT_FRAC` 0.25 x the chunk target) = 375 s recorded runs as a one-worker job
  `<group>_h<k>` (at most `GATE_HEAVY_MAX_JOBS`, 6, per group; untimed files never move; a `--workers=1` file is never split by
  project). These jobs are marked `first`: `_order()` and every `pool_order()` candidate start them before the rest.
- The `--workers=1` groups keep their rule (`ceil(rest / target)` one-worker chunks, at most `GATE_W1_MAX_CHUNKS`) on the rest.
- Coverage: the same (spec, project) pairs run, each in exactly one job, on the same server with the same grep; only the process
  boundaries move. The early layout stage is never chunked.
- Rollback: `GATE_PW_CHUNK_WORKERS=0` gives exactly the old plan (one wide job per parallel group, the old order).

Self-test: `python3 scripts/gate/selftest_gate_pool_chunks.py` (installed as `~/gate2/selftest_gate_pool_chunks.py`).
