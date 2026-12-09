# GATE-PLAN-MEM-2600 - the plan and the pool order see the memory cap over time

Branch `pilot/GATE-PLAN-MEM-2600`, base `origin/pilot/GATE-OOM-2590` @ `cf1711086`. Gate tooling only (`scripts/gate/`), no product
code, no UI. Nothing was installed on the runner; no runner job was started.

## The gap

GATE-OOM-2590 caps the Playwright worker slots by the memory left after the live backend shards' reservation
(`slot_cap()`: (budget - `GATE_MEM_RESERVE_MB` - live shards x `GATE_MEM_PER_SHARD_MB`) / `GATE_MEM_PER_PW_WORKER_MB`), and the cap
rises as shards end. The planner (`gate2_select.py plan`, the `ESTIMATE gate2:` line `gate_budget.py limit` turns into the time limit),
`release_gate.py --plan` and the pool's start order still assumed the full slot count. When the cap binds for long, the pool runs
longer than planned and the deadline (minus the retry reserve) cuts the retries.

## The change

### `release_gate.py` (section "GATE-PLAN-MEM-2600", next to `simulate_pool`)

- `cap_profile(budget0, shard_walls, req, head_s)`: the slot cap over the pool's time as a step function `[(t, cap)]` - every shard's
  expected seconds (the balanced ones and the heavy ones alone; all started `head_s` before the pool), `cap(t) = slot_cap(budget0,
  shards still running at t, req)`. Ends in whole seconds (equal ends are one step). No budget / `GATE_MEM_SIZING=0` -> `[(0, req)]`.
- `simulate_pool(jobs, slots, cap=None, order=None)`: the same greedy list scheduling under that profile (a cap change between two job
  ends starts a job at once; a job wider than the budget runs alone when the pool is empty, as `run_pool`). Without `cap` and `order`
  it is the old simulation step for step (self-test: 300 random pools against a frozen copy).
- `pool_order(jobs, slots, prof)`: a cap that never binds keeps `_order()` (largest area first - no change for a run with enough
  memory). A binding cap picks the order with the shortest simulated pool of `area`, `longest` (longest expected time first: the long
  chains start at once, short and wide jobs fill in as the cap rises) and `longest-narrow` (the jobs that fit the starting cap longest
  first, the wider ones once the cap has risen). A tie keeps `area`.
- `planned_pool()`, `mean_slots()` (time-weighted effective slots), `profile_text()`, `shards_fit()`, `plan_mem_budget()`
  (`GATE_PLAN_MEM_BUDGET_MB`, else `mem_budget_mb()` of this machine), `settle_reserve_for(total)` (the retry reserve for any limit;
  `settle_reserve_secs()` now calls it), `wall_warning(expected_s, total_s)`.
- Engine: `main()` records the shard schedule next to the memory plan (`MEM_PLAN` `shard_walls`, `shards_at_s`); before the main pool
  `run_frontend_v2()` builds `live_cap_profile()` (the walls minus the seconds the shards have already run), passes
  `order=pool_order(...)` to `run_pool()` (new optional `order`; an order that is not exactly the pool's jobs falls back to `_order()`),
  logs `memory plan: pool cap 7 of 10 slots at the start, 10 after ~150 min; start order ...; planned pool ~N min (~M min without the
  cap, X effective slots)` and, when elapsed + planned pool exceeds the limit minus the retry reserve, the warning. Kept in the
  report: `pool.memory.pool_plan`. The early layout stage keeps the old order.
- `--plan` (v2): the pool under the memory cap of this machine (or `GATE_PLAN_MEM_BUDGET_MB`), a `memory:` line, the jobs listed in
  the chosen order, and with `GATE_TOTAL_SECS` set the warning when the critical path (+ the head start) exceeds the limit minus the
  retry reserve.

### `gate2_select.py`

- `estimate(..., mem_budget=None)`: with a budget the pool is simulated under `cap_profile()` of the v2 shard plan
  (`plan_backend_shards`, the engine's split), in `pool_order()`; the shard-count search (4..10) only tries counts whose reservation
  fits (`shards_fit`: reserve + n x per-shard + `GATE_PW_MIN_SLOTS` workers <= budget; none -> 4) and weighs that more shards also
  mean fewer slots. `mem_budget=None` is the old estimate (the calibration `full_est` stays uncapped: the 2.54.0 reference ran without
  the cap). The result carries `mem` (budget, model, profile, binds, order, effective slots, the uncapped makespan).
- `plan` CLI: estimates with `plan_mem_budget()`; prints `memory: budget ... -> Playwright 7 of 10 slots at the start, 10 after ~180
  min` and, when it binds, the effective slots, the start order and both makespans. The `ESTIMATE gate2:` line now includes the cap,
  so `gate_budget.py limit` (max(derived cap, estimate high x 1.25 x load factor)) follows it with no change in `gate_budget.py`.
- `time WARNING: expected wall (high) ~N min > the limit L min minus the retry reserve R min (= W min): ...` after the ESTIMATE line,
  when the estimate's high end exceeds the limit the run will get (`GATE_TOTAL_SECS` when set, else `gate_budget.effective_limit()` from
  this plan) minus `settle_reserve_for(limit)`. With a derived limit it cannot fire (limit >= estimate x 1.25 > estimate / 0.94); it is
  the check for an explicit limit. The new lines contain neither `ESTIMATE` nor `full backend/frontend`, so the wrappers' greps and
  `gate_budget.parse_plan` read the plan as before (self-tested).

`gate_budget.py` and `gate_durations.json` are unchanged: the limit is derived from the plan's ESTIMATE line, which is now
memory-aware, and the shard walls come from the same `backend_seconds` the shard split already uses.

### Knobs (new)

| Knob | Default | Meaning |
|---|---|---|
| `GATE_PLAN_MEM_BUDGET_MB` | the machine's | the memory budget a plan uses (a plan for the runner made elsewhere, or a test); unset without `/proc` = the old full-slot plan |
| `GATE_PLAN_SHARD_HEAD_SECS` | 180 | how long the shards run before the pool starts (tsc, vite build, static checks) in the plans' profile |

## What it shows on this tree (planner units, before the calibration factor k)

`estimate(root, None, gate2_costs.json, 10 slots, 4 shards)`, the full tier, PC, budget passed in:

| budget | slot cap over the pool | pool makespan | effective slots |
|---|---|---|---|
| none (old) | 10 | 136 min | 10 |
| 16000 MB | 10 (does not bind) | 136 min | 10 |
| 14000 MB (the 2.58 unit) | 7, 10 after ~180 min | 191 min | 7.2 |
| 12000 MB | 4, 10 after ~180 min | 227 min | 5.2 |
| 10000 MB | 2, 10 after ~180 min | 245 min | 4.1 |

The 14 GB full run is work-bound at 7 slots (worker-seconds / 7 = 193 min), so no start order shortens it (`area` stays); the plan now
says so instead of 136 min, and the derived limit grows with it. With the search (no fixed knobs) and 14000 MB the planner picks 4
shards (5..10 do not fit or are not faster); with 16000 MB it picks 5.

## Tests (real results, Windows PC, `C:\cloude\smplwisebms\.venv\Scripts\python.exe`, Python 3.12.10)

- `scripts/gate/selftest_gate_plan_mem_2600.py` (new): **62 OK, 0 BROKEN, SELFTEST PASSED**. A cap_profile on the 2.58 numbers, head
  start, equal ends, `GATE_MEM_SIZING=0`, `shards_fit`; B the simulation equals the old one on 300 random pools without a cap, follows
  a moving cap; C the order (a constructed case: area 4000 s vs longest first 3000 s; ties keep area); D `run_pool(order=...)` and
  `live_cap_profile`; E the reserve and the warning; F `estimate` with and without a budget (exact makespans 2490 s / 4020 s on a tiny
  tree), the shard search, the plan CLI on a throw-away git repo (memory line, warning, `gate_budget.parse_plan` unchanged, the binding
  cap raises the estimate); G `release_gate.py --plan` and the wiring.
- `selftest_gate_oom_2590.py`: 71 OK, PASSED (one wiring check now accepts `run_pool(jobs, slots, runner, cap=cap, order=order)`).
- Unchanged self-tests, PASSED on the PC after the change: `selftest_gate_engine_2580.py` (32 OK), `selftest_gate_speed_2550.py`
  (62 OK), `selftest_gate_trust.py` (48 OK), `selftest_engine_sync.py` (36 OK), `selftest_gate_fast.py` (58 OK),
  `selftest_entry_check.py` (45 OK), `selftest_fe_static.py` (26 OK).
- NOT_RUN: `selftest_gate.py` (POSIX only, fails on Windows before and after; run on the runner at install). NOT_RUN: a real gate with
  a binding cap (the runner's budget, the planned vs the real pool, the order the engine logs) - the first gate after the install shows
  `memory plan: pool cap ...` in its log and `pool.memory.pool_plan` in its report.

## Install on the runner (the lead, with GATE-OOM-2590, on an idle runner)

Merge this branch into the train with (or after) GATE-OOM-2590, then as in `docs/changes/GATE-OOM-2590.md` "Install on the runner",
plus the new self-test: `engine_sync.py install ... --files gate_summary.py,selftest_gate_oom_2590.py,selftest_gate_plan_mem_2600.py`,
then `cd ~/gate2 && python3 selftest_gate_plan_mem_2600.py`. On the runner the plan reads `/proc/meminfo` and the cgroup, so run the
self-test there too (the part F CLI cases set `GATE_PLAN_MEM_BUDGET_MB` themselves).

## Not done / risks

- The model is the GATE-OOM-2590 model: a shard holds its full reservation until it ends, and its end is its recorded seconds
  (junit sums, in the same units as the Playwright costs; the calibration factor k scales both). The pool's free-memory guard
  (`GATE_MIN_FREE_MB` minus the shards' remaining growth) is not simulated.
- A killed shard's re-run reserve (GATE-OOM-2590) cannot be known in advance and is not in the warning.
- The order candidates are three fixed rules chosen by simulation, not an optimal schedule; on the current costs the full tier is
  work-bound under a 14 GB cap and keeps `area`.
