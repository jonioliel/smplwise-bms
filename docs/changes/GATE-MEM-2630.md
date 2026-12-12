# GATE-MEM-2630 + RUNNER-QUEUE-2630 - a memory plan that matches the runner, a live pool guard, one heavy job at a time

Branch `pilot/GATE-MEM-2630`, base `origin/release/2620-all` @ `006b32f5b`. Gate tooling only (`scripts/gate/`), no product code,
no UI. The runner was only read (logs, `/proc`, the 2620 gates' reports); nothing was installed, copied, started or stopped there.
The WisKey acceptance driver `private/wiskey-accept/run_one.sh` (gitignored) was changed in place on the PC (section 5).

## 1. The incident (2.62 gates, 10.-11.12)

The GATE-OOM-2590 model (shard 2000 MB, worker 650 MB, reserve 1200 MB, nothing for /dev/shm, nothing kept free) said 3 backend
shards + 6 Playwright slots fit: the 2620r2 log line "need 11100 MB of 14698 available". They did not.

| Gate | Knobs | What happened |
|---|---|---|
| 2620r1 (10.12 20:24-23:44 UTC, wall 199 min) | 3 shards, 6 slots, budget at start 11975 MB | the guard's peaks: balanced shards 2466 / 2859 / 3592 MB RSS (each 4151 weight units), heavy one-file shards 788 / 1063 / 1197 MB, the shards' simultaneous sum 8312 MB; lowest MemAvailable 102 MB, load1 up to 128. MemAvailable < 3 GB from 20:27 to 21:25, < 1 GB from 20:49 to 21:12 (a WisKey HA acceptance run was OOM-killed beside a gate that day). The pool opened with ONE 6-worker job (`preview_desktop-tablet-mobile`, 6763 s) started alone; pool phase 11609 s |
| 2620r2 (11.12 from 10:17 UTC, nothing else on the runner) | 3 shards, 6 slots, budget 14698 MB, plan "cap 6 of 6", limit 19275 s | MemAvailable < 3 GB from 10:33 to 11:43; <= 500 MB at 10:52-54, 11:09-10, 11:21-31; 79 MB at 11:42; swap (4 GB) 100 % full. Back to 10-13.7 GB at 11:44-11:48, when the shards (~85 min) ended |

Measured per component (2620r2, 12:00 UTC, pool only: 6 workers busy, 4 jobs; PSS from `smaps_rollup`, so shared pages count once):

| Component | PSS | Per unit |
|---|---|---|
| 6 Playwright workers (node) | 2457 MB | RSS 380-646 MB each |
| 4 Chrome renderers | 1226 MB | RSS 257-480 MB each |
| 36 other Chrome processes (browser, GPU, utility, zygote) | 923 MB | |
| 8 Playwright runner node processes | 832 MB (RSS 1226) | ~208 MB per job |
| vite preview + esbuild | 522 MB | once |
| engine | 107 MB | once |

= ~768 MB per worker (worker + renderers + browser share) + ~208 MB per job (its runner) -> ~900 MB per slot. The gate's /dev/shm
scratch held 149 MB after the shards ended (Chrome's own shared memory comes on top). Backend: the 2620r1 junit sums are 18297 s over
1226 files (shards 6090-6398 s wall), but the committed cost seed still had the 2.54.0 values (42018 s), so the planner expected a
3-shard backend of ~249 min.

Why the shards: a balanced shard starts at ~500 MB and grows through its run (the suite's memory is not returned between test files);
what the three shards grow by together is about the same whatever the shard count, so one shard of n holds ~500 + 7500 / n MB at its
end: 3 -> 3000, 4 -> 2375, 6 -> 1750 MB - in line with 2.57 (six shards, 1.6 GB at the kill), 2.58 (four, 1.9-2.6 GB) and 2.62
(three, 2.5-3.6 GB, mean 2972 MB). On the new model 2620r2 needed 1200 + 400 + 3 x ~3000 + 6 x 1000 + 2000 = ~18.6 GB of 14.7 GB:
~3.9 GB over, which is the 4 GB of swap that filled.

## 2. The model (GATE-MEM-2630, `release_gate.py`)

- `shard_reservations(walls, alone, total)`: a balanced shard reserves `GATE_MEM_SHARD_BASE_MB` + `GATE_MEM_BACKEND_GROWTH_MB` x its
  share of the WHOLE suite's weight (a selection's small shards reserve little; `BACKEND_FULL_WEIGHT` is taken before `--only`
  filters); a heavy one-file shard (GATE-ENGINE-2580) reserves `GATE_MEM_HEAVY_SHARD_MB`. `GATE_MEM_PER_SHARD_MB` set = the old flat
  value for every shard (the old self-tests pin it).
- Slot cap (`slot_cap`, `mem_plan`, `pool_cap_fn`, `cap_profile`, `shards_fit`): (budget - reserve - `GATE_MEM_SHM_MB` -
  `GATE_MEM_FLOOR_MB` - the live shards' OWN reservations) / `GATE_MEM_PER_PW_WORKER_MB`, at least `GATE_PW_MIN_SLOTS`, at most the
  request. Each shard frees its own reservation when it ends. When the shards alone leave less than the floor even at the minimum
  slots, the plan line carries a `WARNING ... run fewer GATE_BACKEND_SHARDS`.
- Planner (`gate2_select.py`): the same reservations, the shard search starts at 3 with a budget (none fits -> 3; without a budget the
  old 4..10), the memory line names /dev/shm, the floor and the one-file shards. `gate2_costs.json`: `backend_seconds` refreshed from
  2620r1 (only that key; `seconds` / `pixel_seconds` / `defer_seconds` and CALIB stay the 2.54.0 ones).
- What the runner gets on 14698 MB (planner on this tree, `GATE_PLAN_MEM_BUDGET_MB=14698`, planner minutes before the factor k):

| Knobs | Slot cap | Pool (capped / uncapped) | Backend |
|---|---|---|---|
| 3 shards, 6 slots | 2 until the shards end (~100 min), then 6 | 295 / 228 min | 103 min |
| 3 shards, 10 slots | 2, then 10 | 217 / 137 min | 103 min |
| 4 shards, 10 slots | 2 (floor WARNING), then 10 | 197 / 137 min | 77 min |
| old model, 3 shards, 6 slots | 6 throughout ("fits") | 228 min | 103 min |

  Recommendation for the next full gate: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10` (after the shards 10 x 1000 + 1600 MB leave ~3 GB
  free). The longer planned pool is what the runner really has: 2620r1's pool (6 slots beside 3 shards, swapping) took 193 min anyway.

## 3. The live guard (`run_pool`)

The cap is a plan; the guard looks at the machine before every start:

- A job starts only while `free - ramp - need(job) >= GATE_MIN_FREE_MB` (default the floor, 2000; was 1500). `free` = min(MemAvailable,
  the cgroup's headroom) minus what the live shards may still grow by INSIDE the job's window (estimate x `GATE_MEM_EST_FACTOR` 1.5 +
  ramp) at each shard's own rate ((reservation - base) / its expected wall; past its reservation it may still grow
  `GATE_MEM_SHARD_MIN_GROWTH_MB` 300). `ramp` = the need of jobs started in the last `GATE_MEM_RAMP_SECS` (90; not yet in MemAvailable).
  `need` = workers x `GATE_MEM_PER_PW_WORKER_MB`.
- Otherwise it WAITS: the next job of the order that fits (a narrower one) starts instead; nothing running is ever stopped. Logged once
  "memory guard: holding <job> (...): N MB would be left, under the 2000 MB floor - ... (running work is not stopped ...)" and
  "memory guard: memory recovered after N s ... - starting <job>". Re-checked every 10 s and whenever a job ends.
- An empty pool starts its job anyway when no backend shard runs (waiting cannot help) or after `GATE_MEM_EMPTY_WAIT_SECS` (1800).
- With a cap, a job WIDER than a binding cap waits while shards run (logged once) instead of starting alone - the 2620r1 opening
  (a 6-worker job alone beside 3 shards) cannot happen again. `simulate_pool` mirrors this rule (the planner sees it).
- The early layout stage runs on the live guard instead of the static cap (`GATE_MEM_EARLY_LIVE`, 1): the shards are young then and
  the guard measures them; 0 = the GATE-OOM-2590 behaviour (the cap).
- Record for the next calibration (report environment section): the guard's holds / time held / lowest "left" / wide waits, the rest's
  peaks by process kind (worker, renderer, other Chrome, runner, vite, lint/tsc, other pytest), the Shmem peak, the lowest MemAvailable
  and when, and each shard's RSS every `GATE_MEM_SERIES_SECS` (60 s) - the growth curve the model assumes linear.

## 4. Knobs (engine environment)

| Knob | Default (was) | Basis |
|---|---|---|
| `GATE_MEM_SHARD_BASE_MB` | 500 (new) | a fresh shard |
| `GATE_MEM_BACKEND_GROWTH_MB` | 7500 (new) | 3 x (2972 mean peak - 500) |
| `GATE_MEM_HEAVY_SHARD_MB` | 1200 (new) | heavy shards 788-1197 MB |
| `GATE_MEM_PER_SHARD_MB` | unset (2000) | set = one flat value for every shard |
| `GATE_MEM_PER_PW_WORKER_MB` | 1000 (650) | ~900 MB PSS per slot measured |
| `GATE_MEM_RESERVE_MB` | 1200 (1200) | engine, vite, OS |
| `GATE_MEM_SHM_MB` | 400 (new; 0) | /dev/shm scratch + Chrome shm |
| `GATE_MEM_FLOOR_MB` | 2000 (new; 0) | MemAvailable kept free |
| `GATE_MIN_FREE_MB` | the floor (1500) | the live guard's floor |
| `GATE_MEM_SHARD_MIN_GROWTH_MB` | 300 | a shard past its reservation |
| `GATE_MEM_EST_FACTOR`, `GATE_MEM_RAMP_SECS` | 1.5, 90 | the job's window, the ramp |
| `GATE_MEM_EMPTY_WAIT_SECS` | 1800 | an empty pool's longest wait |
| `GATE_MEM_SERIES_SECS` | 60 | RSS series step |
| `GATE_MEM_EARLY_LIVE` | 1 | early stage on the live guard |
| `GATE_MEM_SIZING` | 1 | 0 = no memory sizing at all (unchanged) |

## 5. The runner queue (RUNNER-QUEUE-2630)

On 10.12 a WisKey HA acceptance run was OOM-killed next to a gate. Two holes: the harness's own busy check
(`run_vendor_acceptance.py`) looks for `gate*` systemd units and Playwright only, so a nohup gate during lint / tsc / build is
invisible; and `run_one.sh` added `--allow-busy` BY ITSELF whenever a gate or Playwright was active.

`scripts/gate/runner_queue.py` (stdlib, Python 3.8+): one exclusive flock on `~/.smplwise-runner-queue.lock`
(`RUNNER_QUEUE_LOCK`), released when the holder's file closes (a crashed holder never blocks), plus a record
`~/.smplwise-runner-queue.json` (kind, who, pid, unit, since; messages only - `/proc/locks` names the holder without it). A heavy job
of the other kind that runs WITHOUT the lock (an old wrapper, a hand start) counts as busy too: a gate waits for
`bin/run_vendor_acceptance.py`; an acceptance run waits for any `release_gate.py` / `release_gate2?.sh` (gate, entry check, nightly;
a gate WAITING in the queue too, so gates go first). Commands: `acquire --fd N` (the wrappers: the lock stays with their open fd 7),
`run -- CMD` (the acceptance unit), `status [--json]` (exit 0 free / 3 busy), `release --pid P`. Exit 3 = busy (the wrappers' and the
harness's busy code).

| Side | Default | Refuse at once | Explicit override |
|---|---|---|---|
| `release_gate2.sh` (gate-2) | waits up to `--queue-wait SECS` / `GATE_QUEUE_WAIT_SECS` = 21600 | `--queue-wait 0` -> exit 3 | `--allow-busy` / `GATE_ALLOW_BUSY=1` |
| `release_gate.sh` (v1) | `GATE_QUEUE_WAIT_SECS` = 21600 | `GATE_QUEUE_WAIT_SECS=0` | `GATE_ALLOW_BUSY=1` |
| `run_one.sh` (WisKey acceptance) | `QUEUE_WAIT` = 21600 | `QUEUE_WAIT=0` | `ALLOW_BUSY=1` (queue AND harness) |

Messages: `runner queue: busy - release gate "release/2620-all" (pid ..., since ..., N min) holds the runner. ... Waiting in the queue
up to 360 min`; `still waiting (...)` every 5 min; `REFUSED - ... Nothing was started (...). Wait in the queue: ...; run beside it
knowing the OOM risk: --allow-busy (run_one.sh: ALLOW_BUSY=1)`; `WARNING - --allow-busy (explicit): starting ... BESIDE the other
job ...`. Order in `release_gate2.sh`: gate lock (`flock -n` 9) -> `~/.gate-pending` -> queue (fd 7, may wait) -> tests lock
(`flock -n` 8) -> holder claim; the engine and the quarantine re-run get `7>&-`; the EXIT trap removes the record. Without
`runner_queue.py` next to the wrapper it warns and goes on (an old install keeps working).

`private/wiskey-accept/run_one.sh` (gitignored, changed in place; old copy `run_one.sh.bak_2630`; the runbook
`RUN_WISKEY_HA_ACCEPTANCE_ON_RUNNER.md` section 7 says so): never adds `--allow-busy` by itself; prints `runner_queue.py status`;
the outer unit runs `~/gate2/runner_queue.py run --kind wiskey-accept --who <delivery>:<tag> --unit wkha-<tag>-outer --wait
$QUEUE_WAIT [--allow-busy] -- /usr/bin/python3 bin/run_vendor_acceptance.py ...` (a refusal = the unit ends with exit 3, the reason is
printed from its journal). Until `~/gate2/runner_queue.py` exists on the runner it refuses (exit 3) while a gate / Playwright / `gate*`
unit runs unless `ALLOW_BUSY=1`, and starts without the queue (said so) on a free runner.

## 6. Tests (real results, Windows PC, `C:\cloude\smplwisebms\.venv\Scripts\python.exe`, Python 3.12)

| Test | Result |
|---|---|
| `scripts/gate/selftest_gate_mem_2630.py` (new: parts M model, G growth, P live guard, S simulation + planner, E record, Q queue, W wiring) | 65 OK, 0 BROKEN, 2 SKIP (POSIX only: `/proc/locks` parsing; a real flock held by another process / a waiting run / status) - SELFTEST PASSED |
| `selftest_gate_oom_2590.py` (legacy model pinned by env) | 71 OK - PASSED |
| `selftest_gate_plan_mem_2600.py` (legacy model pinned; the constructed case's wide job now fits the starting cap; shard search from 3) | 62 OK - PASSED |
| `selftest_gate_engine_2580.py` | 32 OK - PASSED |
| `selftest_gate_speed_2550.py` (the refreshed seed) | 62 OK - OK |
| `selftest_gate_trust.py` | 48 OK - PASSED |
| `selftest_engine_sync.py` (fixture now holds every release-check file) | 36 OK - PASSED |
| `selftest_gate_fast.py` | 58 OK - PASSED |
| `selftest_entry_check.py` | 45 OK - PASSED (alone; one run beside 9 other self-tests timed out its 300 s `branch_check.sh` step under load) |
| `selftest_fe_static.py` | 26 OK, 1 SKIP - OK |
| `test_selftest_hermetic.py` | HERMETIC (clean and polluted: PASSED) |
| backend pytest: `test_gate2_select`, `test_gate_speed`, `test_gate_engine_2580`, `test_gate_hygiene`, `test_gate_trust_2570`, `test_gate_trust_2571`, `test_gate_always_run`, `test_select_tests`, `test_gate_visual_block_t074`, `test_gate_tablet_allowlist`, `test_gate_addon_build` | 317 passed, 15 skipped, 3 failed: the three `test_gate_trust_2570` product-requirement tests call `os.killpg` (POSIX only) - they fail the same way on the base tree (`006b32f5b`) on Windows; not caused by this row |
| `bash -n` release_gate.sh, release_gate2.sh, run_one.sh; `py_compile` of every changed Python file | OK |
| `selftest_gate.py` | NOT_RUN (POSIX only; step 3 below) |

## 7. Deploy on the runner (the lead, AFTER the running gate, on an idle runner)

The installed engine must equal the tree of the branch the next gate runs (`engine_sync.py check` refuses drift on the strict files
`release_gate.py`, `release_gate2.sh`, `gate2_select.py`), so merge this branch into the 2.63 train first and install from that tree.

```
# 0. idle runner: no gate / entry check / acceptance run
systemctl list-units 'gate*' --no-legend; systemctl --user list-units 'wkha-*' --no-legend; pgrep -af 'release_gate|run_vendor_acceptance'
# 1. a clean checkout of the tree to install (the 2.63 train head once this row is merged)
git -C ~/smplwisebms fetch origin
git -C ~/smplwisebms worktree add --detach ~/work/install-2630 origin/release/2630-<train>      # or origin/pilot/GATE-MEM-2630
# 2. dry run, then the default (strict) set + the non-strict files this row changes
python3 ~/work/install-2630/scripts/gate/engine_sync.py install --src ~/work/install-2630
python3 ~/work/install-2630/scripts/gate/engine_sync.py install --src ~/work/install-2630 --apply --suffix .bak_2630
python3 ~/work/install-2630/scripts/gate/engine_sync.py install --src ~/work/install-2630 --apply --suffix .bak_2630 \
    --files runner_queue.py,release_gate.sh,gate2_costs.json,selftest_gate_mem_2630.py,selftest_gate_oom_2590.py,selftest_gate_plan_mem_2600.py
# 3. self-tests on the runner (part Q's flock cases run only there). Two run from the checkout, not from ~/gate2 (SMALL-FIXES-2631,
#    found at the 2.63.0 deploy, RELEASE-2630-ALL section 6.1): selftest_gate_mem_2630.py part W reads release_gate.sh next to itself
#    (the installer puts release_gate.sh in ~, not in ~/gate2), and selftest_engine_sync.py is in neither --files set above
cd ~/gate2 && python3 selftest_gate_oom_2590.py && python3 selftest_gate_plan_mem_2600.py && python3 selftest_gate_engine_2580.py
cd ~/work/install-2630/scripts/gate && python3 selftest_gate_mem_2630.py && python3 selftest_engine_sync.py
python3 ~/selftest_gate.py
# 4. the queue: free, and the drift check against the branch the next gate runs
python3 ~/gate2/runner_queue.py status
python3 ~/gate2/engine_sync.py check --repo ~/smplwisebms --ref origin/release/2630-<train>
```

Then: the next full gate with `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10`; its log shows `memory plan: ... 2 of 10 ...`, possibly
`memory guard: holding ...` / `memory recovered ...`; afterwards read the report's environment section (`guard.shard_rss_series`,
`rest_by_kind_max_mb`, `mem_available_min_mb`) to check the numbers. WisKey acceptance runs: `run_one.sh` as before (now queued);
`QUEUE_WAIT=0` to refuse instead of waiting. `release_gate.sh` is now mode 755 in git (the installer copies the mode).

## 8. Not done / risks

- The model is linear between a shard's base and its reservation; the first gate with this engine records the real curve
  (`shard_rss_series`). The growth is likely a leak across test files; fixing that (e.g. restarting a shard's process every N files)
  would cut the reservation and give the pool its slots back - not in this row.
- 2 slots during the ~100-min shard phase lengthen the planned pool (3 shards + 10 slots: 217 vs 137 min planner minutes); the derived
  time limit (`gate_budget.py`) follows the plan. The plan does not simulate the live guard (only the cap).
- On the Windows PC there is no flock: part Q's real-lock cases and the `/proc/locks` parsing SKIP there (NOT_RUN until step 3 on the
  runner). `selftest_gate.py` is POSIX-only (NOT_RUN here).
- Not covered by the queue as lock takers: the nightly and the entry check (`branch_check.sh`) - they keep their own gate / tests locks
  with the gates; an acceptance run still waits for them through the `release_gate.py` pattern. `asgi_wiskey_run.sh` (the WisKey ASGI
  run) keeps its non-blocking gate + tests locks, unchanged.
- `run_one.sh` starts its telemetry unit before the queue wait, so a queued run's telemetry log also covers the wait.
