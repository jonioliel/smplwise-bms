# TEST-APP-TIMER-LEAK - a finished test's mirror timer fired later on a deleted test database (2.72)

## State and next step

- Branch `pilot/TEST-APP-TIMER-LEAK-2720`, cut from `origin/release/2710-all` @ `6e65fd33c`.
- Root cause found: the two process-wide mirrors (`automations.MIRROR`, `schedules.MIRROR`) keep their `threading.Timer`s and their
  database binding from one test to the next; conftest's per-test reset did not cover them, and the app's shutdown did not stop
  the timers either.
- Fixed: the per-test reset now covers both mirrors (test seam, registered in the two modules), and the app's shutdown cancels their
  timers before the database pool closes (two shutdown steps in `main.py`). Proof: `tests/test_app_timer_leak.py`.
- Checked on the workstation: the new test red first (3 failed, 1 passed) and green after (4 passed, five runs); the automations,
  schedules and mirror-fixture neighbour files green (84 files: 10354 + 2017 + 600 passed, 1 skipped); the leak traced to
  `test_device_activity.py` timers firing on a finished `test_automations_api.py` database (section 4).
- Next: the full backend suite of the 2.72 gate is the real check (no `PytestUnhandledThreadExceptionWarning` from a mirror timer
  in any shard). NOT_RUN here: the runner was busy with the 2.71 gate. Open product question in section 6 (start-up binding).

## 1. What was seen

Gate 2.70 run 1 (`tr2700r1`), backend shard 2: two warnings with the same message from `automations._timer_fire` - a timer
thread of a finished test's app opened a database whose test directory was already removed (recorded in
`docs/changes/DOOR-AUTOMATION-SHARD-DB-FLAKE.md` section 2 as related but separate). The runner was not read for this row (busy
with the 2.71 gate): the shard 2 log itself was not seen again; the mechanism below is reproduced on the workstation.

## 2. Mechanism

1. `automations.MIRROR` and `schedules.MIRROR` are process-wide objects. A request to an automations / schedules route binds them to
   that app's database (`MIRROR.bind(request.app.state.db, ...)`); nothing ever unbinds them. In a test process the binding
   therefore points at whichever test app made the last such request - usually a test that has ended, whose `tmp_path` the gate
   removes (`tmp_path_retention_policy=failed`).
2. Deferred work runs on `threading.Timer`s: a state frame of an `automation.*` / `script.*` / `scene.*` entity the item cache does
   not know yet, an `automation_reloaded`, a schedule switch or a scheduler component event queue a refresh behind a debounce
   (automations 0.5 s, schedules 1.0 s); a new run queues a run check (1 s, then up to 600 s). Only the automations / schedules
   fixtures switch the mirrors to their synchronous test mode (`debounce_s = 0`); every other test that feeds such a frame (for
   example `tests/test_device_activity.py`, which pushes `automation.evening` states through `ha_sync.handle_state_event`) starts a
   real timer.
3. The timer reads the mirror's CURRENT binding when it fires: `_drain` calls `feature_on(self.db)` outside its `try`, so on a
   deleted database it raises `sqlite3.OperationalError: unable to open database file` in the timer thread, which pytest reports as
   a `PytestUnhandledThreadExceptionWarning` of whatever test runs at that moment. A run check catches the error and logs it; on a
   database that still exists it reads (and settles runs in) another test's database.
4. conftest's per-test reset (`_process_state_is_per_test`, `smplwise.test_reset`) did not cover the mirrors: both were on the
   to-do list `tests/singletons_unregistered.txt`; `automations` registered only its `_STORM_AUDITED` table. A pending timer also
   swallowed the next test's deferred work (`_queue` starts no new timer while one is pending).
5. The app's lifespan shutdown stops every worker but not these timers (no step in `main.py`). That is not what the tests hit (a
   test app built with `TestClient(app)` without `with` never runs its shutdown - `tests/support/db_pools.py`), but in production a
   timer still pending at shutdown could open a connection behind `close_pool`.

## 3. The fix

Test layer (what the gate needs):
- `services/automations.py` `_reset_for_tests` (the registered test seam, never called by product code) now also stops the mirror
  (`MIRROR.stop()`: pending work dropped, debounce and run-check timers cancelled) and puts it back to a fresh process: no database,
  no settings, the production debounce, the real clock. It is registered for `("_STORM_AUDITED", "MIRROR")`.
- `services/schedules.py` registers the same seam for its `MIRROR` (`from ..test_reset import register_reset`).
- `tests/singletons_unregistered.txt`: the two `MIRROR` lines leave the to-do list (the inventory test fails on a stale entry).
- `tests/conftest.py`: the docstring of `_process_state_is_per_test` lists the new reset.

Product (minimal, shutdown only):
- `Mirror.stop()` in both modules (the timer part of the old `reset()`; `reset()` calls it; the schedules `reset()` still clears its
  follow-ups, `stop()` does not).
- `main.py` shutdown: `automations mirror timers` and `schedules mirror timer` steps after the workers and ha sync stopped and
  before the plan-detect pool / `close_pool`. Each runs through `_shutdown_step` (a failure is logged, the later steps still run).
  A dropped refresh comes back with the full pull of the next session start; a dropped run check is what the ending process lost
  before too (daemon timers).

Not done, on purpose: catching the error inside `_drain` (it would hide the next leak instead of removing it); binding the mirrors
at start-up (see section 6).

## 4. Tests

`smplwise_vms/backend/tests/test_app_timer_leak.py`:

| Test | Proves |
|---|---|
| `test_per_test_reset_a_leaves_mirror_timers_and_bindings` | a test app's traffic leaves three mirror timers (automations debounce, a run check, schedules debounce) and both bindings |
| `test_per_test_reset_b_finds_no_timer_and_no_binding_of_the_previous_test` | the conftest reset that ran after test a cancelled the three timers, unbound both mirrors and restored their debounce |
| `test_a_timer_of_the_next_tests_app_never_opens_the_previous_tests_database` | the gate's warning reproduced (both mirrors' timer threads raise `unable to open database file` on a removed test database); after `test_reset.reset_all()` the same traffic raises nothing |
| `test_the_apps_shutdown_cancels_the_mirrors_timers_before_the_pool_closes` | `with TestClient(app)`: no mirror timer is pending when `close_pool` runs |

Results (Windows workstation, 2026-12-18, `C:\cloude\smplwisebms\.venv` Python 3.12.10, pytest 9.1.1; every run with
`-o tmp_path_retention_policy=failed -o tmp_path_retention_count=1`; more than one file through `run_heavy.sh`):

| Run | Result |
|---|---|
| `tests/test_app_timer_leak.py` WITHOUT the fix (red first) | **3 failed, 1 passed** (test a passes by design): b - "3 timer(s) of the finished test still pending"; the reproduction - its first half reproduced the gate's message in both timer threads, its second half (after `reset_all()`) failed with 2 x `unable to open database file`; shutdown - 3 timers still pending when `close_pool` ran |
| `tests/test_app_timer_leak.py` with the fix | **4 passed** |
| `tests/test_singletons_registered.py` with the fix (the two `MIRROR` lines removed from the to-do list) | 4 passed |
| Diagnostic plugin (scratch, not committed), `test_automations_api.py` + `test_device_activity.py` + `test_ha_sync_1000.py`, the OLD per-test reset put back | 39 passed; **4 tests of `test_device_activity.py` left an automations debounce timer pending after their teardown; 4 timers fired during later tests on the database of `test_automations_api.py::test_every_bridge_message_carries_only_the_keys_of_its_op`**, a finished test of the previous file. On Windows its directory was still there, so the pull ran silently on another test's database; on the runner the directory is removed, which is the gate's error |
| The same three files, with the fix | 39 passed; 0 timers left after any teardown, 0 fired |
| Diagnostic plugin, 13 automations / schedules / door files before the fix (281 tests) | 280 passed, 1 skipped; `test_door_automation_295.py::test_the_mirror_hook_fires_and_never_raises` left a run-check timer (1 s) still pending after the NEXT test, the mirror bound to the database of `test_fix_automation3_2571.py::test_r6ad_09_a_generic_turn_on`, a finished test of another file |
| ruff 0.17.5 (`py -3.12 -m ruff check`) on the five changed Python files | All checks passed |

With the fix, one `run_heavy.sh` slot, sequential, 84 test files. (After the red run the reproduction joins every mirror timer
thread, also one that already fired and is still running, so a busy machine cannot miss an exception; the runs below include that.)

| Run | Files | Result |
|---|---|---|
| `tests/test_app_timer_leak.py`, five times (runs 1-3 before, 4-5 after the three below) | 1 | 4 passed, five times out of five |
| A: automations - `test_automation*`, `test_automations_*`, `test_fix_automation*`, `test_door_automation_295`, `test_device_activity`, `test_db_pools_closed`, `test_app_timer_leak`, `test_shutdown_safely`, `test_ha_sync_1000`, `test_ha_state_reconcile_2550`, `test_ha_state_shapes` | 30 | **10354 passed, 1 skipped** (not itemised; `test_db_pools_closed` has a Linux-only test that skips on Windows), 1 warning (httpx deprecation) |
| B: schedules - `test_schedules_*`, `test_schedule_policy_char_2450`, `test_scheduler_*`, `test_sched_nested_2580`, `test_notify_schedule_hook`, `test_wiskey_schedule_*`, `test_schedimpact_295_*` | 23 | **2017 passed** |
| C: every other test file that uses `automations_fixture` / `schedules_fixture` or touches a mirror (bridge, i18n, door, WisKey door, service identity, ...) | 31 | **600 passed** |

No `PytestUnhandledThreadExceptionWarning` in any of these runs (the only warning is the httpx deprecation).

## 5. NOT_RUN

- The full backend suite (the 2.72 gate) and any run on the runner: the runner was busy with the 2.71 gate; this row did not touch it.
- The gate's shard 2 log of `tr2700r1` was not read again (runner).

## 6. Open questions

1. **Product, found by reading the code (not run):** the two mirrors are bound to the database only by a request to an automations /
   schedules route (`routers/automations.py`, `routers/automation_ext.py`, `routers/schedules.py`); nothing binds them at start-up.
   After a restart, until such a request arrives, the session-start full pulls run with no database (`pull` answers
   `skipped`), deferred refreshes are dropped, and an `automation_triggered` reaches the door-automation and door-window hooks with
   `db=None`, which return without acting. Recommendation (a): a separate product row binds both mirrors when the app starts, with
   a test that an armed door automation acts right after a restart with no page opened. (b): leave it.
2. Keep the two shutdown steps in `main.py` in this row? Recommendation (a): keep them - two `_shutdown_step` lines, tested; (b) move
   them to a product row and keep only the test seam here.
3. Registry (not edited here, `management/*.json`): there was no task card `management/tasks/TEST-APP-TIMER-LEAK.md` in
   `origin/release/2710-all`. Lines for the lead: task `TEST-APP-TIMER-LEAK` (2.72, test infrastructure + minimal product
   shutdown step, this note); test catalog item `AT-TEST-APP-TIMER-LEAK-1`, kind `unit/integration`, task_ids
   `["TEST-APP-TIMER-LEAK"]`, procedure `pytest tests/test_app_timer_leak.py` (4 tests) and `tests/test_singletons_registered.py`.

## 7. Rollback

Revert the two commits of this branch: the two mirrors go back to the to-do list, the reset registrations and the two shutdown steps go,
`tests/test_app_timer_leak.py` goes. Behaviour returns to "a mirror timer of one test may fire in a later one".
