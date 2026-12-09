# GATE-OOM-2590 - a shard the OOM killer takes is re-run alone, not a 229-minute FAIL

Branch `pilot/GATE-OOM-2590`, base `origin/release/2580-train` @ `5f38a480f` (there is no `release/2590-train` yet, and `origin/main`
is still at 2.56.0, older than the installed engine - a branch from main would have rolled back GATE-ENGINE-2580 and the 2.57 gate
fixes). Gate tooling only (`scripts/gate/`), no product code, no UI. Nothing was installed on the runner: the 2.58.0 gate run 3 was
running (`gate2580-run3`) during this work and was not touched.

## The incident (2.58.0 gate run 2, 08.12)

The owner's complaint: "we must stop wasting precious time on tests that fail for no reason". Run 2 lost 229 minutes:

- the runner (16 cores, 15 GB RAM, 4 GB swap) ran out of memory; the kernel's OOM killer took three backend pytest shard processes
  (rss 1.9-2.6 GB each, oom_score_adj 300 inherited from the systemd unit `gate2580-run2`; kernel log 13:27, 13:56, 15:07 UTC) while
  8-10 Playwright worker slots ran next to them;
- the engine reported each as `shard N - no pytest summary (crash or timeout)`, a FAIL, and the tests the dead shards never ran also
  tripped the hard "backend passed vs baseline below 90 %" check. The 33 flaky Playwright tests were already non-blocking.

Earlier evidence of the same pressure: `docs/changes/GATE-RUN1-FIX-2571.md` (2.57 shard 5, 2.4 GB, six shards 9.8 GB together) and
`docs/changes/RELEASE-2580-TRAIN.md` section 7.1 (run 1: two OOM kills inside the unit under `MemoryMax=13G`).

## The change (`scripts/gate/release_gate.py`, section "GATE-OOM-2590")

### 1. A killed shard is re-run alone; only a re-run that dies too is a FAIL

- Every backend shard (v1 and v2) is started with `-p gate_shard_progress`: a 70-line pytest plugin the engine writes into
  `<logs>/_gate_plugins/` (nothing installed, stdlib only, every hook wrapped so it can never break a shard). It appends to
  `backend_s<k>.progress`, line-buffered: the per-file test count after collection (`C`), "collection complete" (`D`), module-level
  skips (`S`) and one line per finished test with its outcome and first error line (`T`).
- `backend_finish()`: a shard whose pytest printed no summary, or that a signal ended (rc < 0, 137, 143), is no longer a FAIL on the
  spot when the engine started it (its files are known) and `GATE_SHARD_RERUN` is not 0. After every other shard has been collected
  (the Playwright pool is over by then), `settle_dead_shards()`:
  - reads the progress record: a file is FINISHED when all its collected tests reported an outcome. The finished files keep their
    results (passed / skipped counted; their failures join the normal alone-retry with node id and message; their import-time skips
    still go through the SA2-05 product-requirement check). No record, or killed during collection: every file is unfinished;
  - re-runs ONLY the unfinished files in one pytest process per dead shard (`backend_rerun_s<k>.log`, its own progress record,
    junit `backend_rerun_s<k>.xml` - neither matches `backend_s*.log/.xml`, so the next gate's cost split and the seconds estimate are
    not skewed), side by side as far as the memory allows (`MemAvailable` / cgroup headroom / `GATE_MEM_PER_SHARD_MB`), with the
    time that is left minus 150 s for the alone-retry;
  - a re-run with a summary, rc 0/1 and tests run -> item `RECOVERED` (not a failure, not counted as fail):
    `shard killed (OOM: kernel OOM killer at <time>, anon-rss <MB>, pid <pid>), re-run alone: pass (<n> unfinished file(s), <p>
    passed; <m> finished file(s) kept from the first run (<r> test result(s))); see backend_rerun_s<k>.log`. Its counts are added
    BEFORE the count-drop check, which therefore sees the full backend count; its failures are retried alone as usual;
  - a re-run that dies / times out / ran nothing / rc not 0-1, or less than 120 s left for it -> FAIL `shard <k>` naming the
    unfinished files (`files`, so a targeted `--after` re-selects them) with the cause;
  - killed after its last test (e.g. while writing the summary): every file finished -> `RECOVERED`, "no re-run needed".
- The report: a `RECOVERED` list in the md, an environment section (below), the summary line says
  `N backend shard(s) killed (environment: OOM?) and re-run alone`.

### 2. OOM kills are detected and called "environment"

- `kernel_oom_events()`: `journalctl -k --since @<start>` (short-iso), else `dmesg --time-format iso` (filtered to the run); never
  `sudo`. `parse_oom_lines()` reads `Killed process <pid> (<name>) ... anon-rss ... oom_score_adj` (global and `Memory cgroup out of
  memory`, and the old two-line form). A journal without access to kernel messages (the "not seeing messages" hint) falls through to
  dmesg; both unreadable -> `unreadable: <why>`.
- `cgroup_oom_kills()`: the `oom_kill` counter of the gate's cgroup `memory.events` (cgroup v2; counts every OOM kill of a process in
  the unit, global or by `MemoryMax`), read at the start and at the end.
- `death_cause()`: the kernel line for the shard's pid -> `OOM: ...` (environment `oom`); SIGKILL + the cgroup counter moved ->
  `OOM?: SIGKILL, N OOM kill(s) counted in the gate's cgroup` (`oom`); SIGKILL alone -> `OOM?: SIGKILL, the kernel log did not name
  pid N` (`signal`); another signal (`signal`); no summary and no signal (`crash`).
- Items carry `"environment": "oom" | "signal" | "crash"`. `gate_summary.py` classifies them (and any reason naming OOM) as a run
  problem of the environment, not the product; `gate2_verdict.py` adds an "Environment (memory / OOM; not product results)" section
  (memory plan, OOM kills, RECOVERED shards) and tags such FAILs `[environment: oom]`.

### 3. Memory-aware concurrency and the renderer guard

- Budget at the start = min(`MemAvailable`, the cgroup's headroom = `memory.max` - (`memory.current` - `inactive_file`), the tightest
  of the unit and its ancestors). The gate's unit runs with `MemoryMax` (13-14.5 GB in 2.58): the machine's MemAvailable alone missed
  the limit the unit hits first.
- `mem_plan()` / `slot_cap()`: Playwright worker slots = (budget - `GATE_MEM_RESERVE_MB` - live shards x `GATE_MEM_PER_SHARD_MB`) /
  `GATE_MEM_PER_PW_WORKER_MB`, at least `GATE_PW_MIN_SLOTS`, at most `GATE_PW_SLOTS` (the planner's value). Logged at the start
  (`memory plan: ...`) and in the report; the pool's cap follows the live shard count (`pool_cap_fn`, every change logged with its
  time), so it rises as shards end. The heavy one-file shards (GATE-ENGINE-2580, about a minute each) are not in the static plan; the
  live count includes them while they run.
- `run_pool()`: a `cap` callable lowers the slot budget; the memory guard (`GATE_MIN_FREE_MB`, 1500) now reads `pool_free_mb()` =
  the budget now minus what the live shards may still grow by (their reservation minus their current resident memory): a shard's
  memory only rises over its hour, so a job admitted early must leave room for that growth.
- The guard thread (`oom_guard_tick`, every `GATE_OOM_GUARD_SECS` = 5 s; Linux only) raises every headless Chrome renderer below the
  engine (`--type=renderer` in its command line, found through the ppid tree, never another user's browser) to `oom_score_adj`
  `GATE_RENDERER_OOM_SCORE_ADJ` (1000). Raising needs no privilege; the shards keep the unit's 300. The OOM killer then takes a
  renderer first (one page crashes, its test fails and is retried alone - the existing rule) instead of a shard's hour. The same
  thread records the peak resident memory per shard, of all shards together and of everything else below the engine (report:
  environment section) - the numbers to tune the three `GATE_MEM_*` knobs with.
- This is the permanent form of the live mitigation `~/work/oomguard_2580.sh` used for run 3; the two can run side by side (both
  only raise to 1000).

Defaults and why: `GATE_MEM_PER_SHARD_MB=2000`, `GATE_MEM_PER_PW_WORKER_MB=650`, `GATE_MEM_RESERVE_MB=1200`, `GATE_PW_MIN_SLOTS=2`.
The task suggested ~2.8 GB per shard; that is the PEAK at the end of an hour-long shard (run 2 kills 1.9-2.6 GB, 2.76 GB for the
2.57 shard 5 run alone), while the shards' SUM is what competes with Playwright (six 2.57 shards held 9.8 GB together = 1.6 GB each
at the moment of the kill). With 2.8 GB per shard a 4-shard full run on a ~14 GB budget gets 2 slots for about three hours (the
backend is 42,677 shard-seconds, ~178 min per shard at 4 shards) - the pool would not finish inside the limit. With 2000 MB the same
run starts at 7 slots (instead of the 8-10 that ran into the OOM) and rises to 10 as shards end; the renderer guard and the shard
re-run cover the tail. The first full run's environment section gives the real peaks; set the knobs from them.

### 4. Time reserve

- `run(..., until=...)`: a callable deadline checked every <= 5 s that may move EARLIER while the process runs. The pool's Playwright
  processes (preview / dev / pixel jobs, also the early layout stage) run with `until=pool_deadline` = the global deadline minus
  `settle_reserve_secs()` (`GATE_SETTLE_RESERVE_SECS`, default 6 % of the limit, 300..1200 s and at most a tenth of it: 972 s at
  16,200 s, 324 s at 5,400 s) minus `rerun_reserve_secs()` (the longest re-run estimate of the shards that already died + 150 s, at
  most a quarter of the limit). The guard sets the estimate the moment it sees a shard end without a summary (its unfinished files'
  recorded seconds + 60 s), so the reserve moves earlier during the pool, not after it. The settle step keeps its existing rule
  (`left() < 180` -> "no time left"), which this reserve now makes rare.
- The report's pool section carries the memory plan, the cap changes and both reserves.

## Knobs (engine environment)

| Knob | Default | Meaning |
|---|---|---|
| `GATE_SHARD_RERUN` | 1 | 0 = a killed shard is a FAIL at once (the old behaviour) |
| `GATE_MEM_SIZING` | 1 | 0 = the Playwright slots as requested (no memory cap) |
| `GATE_MEM_PER_SHARD_MB` | 2000 | reservation per live backend shard |
| `GATE_MEM_PER_PW_WORKER_MB` | 650 | per Playwright worker slot |
| `GATE_MEM_RESERVE_MB` | 1200 | vite servers, the engine, tsc / ESLint / the image build |
| `GATE_PW_MIN_SLOTS` | 2 | the cap never goes lower |
| `GATE_MIN_FREE_MB` | 1500 | (existing) the pool's admission floor, now minus the shards' remaining growth |
| `GATE_RENDERER_OOM_SCORE_ADJ` | 1000 | `off` = the guard leaves the renderers alone |
| `GATE_OOM_GUARD_SECS` | 5 | guard period |
| `GATE_SETTLE_RESERVE_SECS` | derived | seconds the pool leaves for the retry-alone |

## Tests (real results, Windows PC, `C:\cloude\smplwisebms\.venv\Scripts\python.exe`, Python 3.12.10, pytest 9.1.1)

- `scripts/gate/selftest_gate_oom_2590.py` (new): **71 OK, 0 BROKEN, SELFTEST PASSED**. Parts A-B use tiny REAL pytest runs (a shard
  killed with `os._exit(137)` in the middle of a file; the re-run; a re-run that dies again; no time left; `GATE_SHARD_RERUN=0`;
  killed after its last test; a shard the engine did not start), C kernel-log parsing and the journalctl -> dmesg -> unreadable
  fallback, D cgroup v2 headroom / counter on a fake cgroup tree, `slot_cap` / `mem_plan` on the run-2 numbers, `run_pool` under a
  moving cap and under the memory guard, E the renderer guard on a fake /proc and the guard tick moving the pool deadline, F the
  reserves, `run(until=...)` ending a real process when the deadline moves, the reports (md, `gate2_verdict`, `gate_summary`) and the
  wiring (pool, main, install map, README).
- A smoke of the plugin on three real backend test files of this tree with the real `conftest.py`: 3 passed, the record named all
  three files finished; the pytest summary unchanged.
- Unchanged self-tests, all PASSED on the PC after the change: `selftest_gate_engine_2580.py` (32 OK), `selftest_gate_speed_2550.py`
  (62 OK), `selftest_gate_trust.py` (48 OK), `selftest_engine_sync.py` (36 OK), `selftest_gate_fast.py` (58 OK),
  `selftest_entry_check.py` (45 OK), `selftest_fe_static.py` (26 OK).
- NOT_RUN: `selftest_gate.py` (POSIX only: process groups, a fake `npx`; it fails on Windows before and after this change, there is
  no WSL on the PC) - to be run on the runner at install time. NOT_RUN: a real gate with a real OOM kill (the guard, the kernel log
  as user `sw`, the cgroup paths of the systemd unit, the real peaks) - the first gate after the install shows them in its
  environment section.

## Install on the runner (the lead, AFTER the 2.58.0 gate has finished - never while `gate2580-run*` runs)

The installed engine must equal the tree of the release branch the next gate runs on (`engine_sync.py check` refuses drift), so merge
this branch into the 2.59 train first (or install from the exact tree the next gate will check out).

```
# 0. idle runner: gate_status.json finished, no gate2580-run* unit active, no entry check running
systemctl list-units 'gate2580-run*' --no-legend          # nothing active
# 1. a clean checkout of the tree to install (the 2.59 train head once this row is merged)
git -C ~/smplwisebms fetch origin
git -C ~/smplwisebms worktree add --detach ~/work/install-2590 origin/release/2590-train   # or origin/pilot/GATE-OOM-2590
# 2. dry run, then the default (strict) set + the non-strict files this row changes
python3 ~/work/install-2590/scripts/gate/engine_sync.py install --src ~/work/install-2590
python3 ~/work/install-2590/scripts/gate/engine_sync.py install --src ~/work/install-2590 --apply --suffix .bak_2590
python3 ~/work/install-2590/scripts/gate/engine_sync.py install --src ~/work/install-2590 --apply --suffix .bak_2590 \
    --files gate_summary.py,selftest_gate_oom_2590.py
# 3. self-tests on the runner
cd ~/gate2 && python3 selftest_gate_oom_2590.py && python3 selftest_gate_engine_2580.py && python3 selftest_engine_sync.py
python3 ~/selftest_gate.py
# 4. drift check against the branch the next gate runs
python3 ~/gate2/engine_sync.py check --repo ~/smplwisebms --ref origin/release/2590-train
# 5. can the gate's user read the kernel messages? (else the report says "unreadable" and falls back to the cgroup counter)
sudo -u sw journalctl -k -n 1 --no-pager; sudo -u sw dmesg | tail -1
```

Keep the gate start helper as it is (`systemd-run --unit=gate<ver>-run<n> --uid=sw -p OOMPolicy=continue -p OOMScoreAdjust=300 -p
MemoryMax=<cap>`): `OOMPolicy=continue` keeps the gate alive after a kill, `MemoryMax` is read by the new budget. The live
`~/work/oomguard_2580.sh` is no longer needed for the next gate (harmless if it still runs). Adding `sw` to `systemd-journal` (step 5
if unreadable) is a system change - only with the owner's approval; without it the cause comes from the cgroup counter and the signal.

## Not done / risks

- When the memory cap binds for long (a small budget, many shards), the pool runs with fewer slots than the planner (`gate2_select.py`)
  assumed and can need more wall time than the derived limit. The cap and its changes are in the log and the report; set
  `GATE_MEM_*` (or `GATE_MEM_SIZING=0`) from the first run's peaks. The planner itself is not memory-aware in this row
  (follow-up: GATE-PLAN-MEM-2600, `docs/changes/GATE-PLAN-MEM-2600.md` - the plan, the derived limit and the pool's start order use
  the cap over time).
- A re-run happens after the pool, so a shard killed early still costs its re-run time at the end (reserved in advance, at most a
  quarter of the limit). Running it during the pool when memory frees up was left out on purpose (a second kill is a FAIL).
- `pytest-xdist` inside a shard is not used by the gate; the plugin's "finished file" rule assumes a shard runs its files in order.
