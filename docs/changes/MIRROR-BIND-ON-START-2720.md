# MIRROR-BIND-ON-START-2720 - the automations and schedules mirrors are bound to the database at start-up (2.72)

## State and next step

- Branch `pilot/MIRROR-BIND-ON-START-2720`, cut from `origin/pilot/TEST-APP-TIMER-LEAK-2720` @ `1340fbd1f` (that row added
  `Mirror.stop()` and the per-test reset of both mirrors; this row needs both). It therefore carries the two TEST-APP-TIMER-LEAK
  commits: merge that row first, or with this one.
- The suspicion of TEST-APP-TIMER-LEAK (its note, section 6 question 1) is CONFIRMED by a red test: after a restart, until a request
  to an automations / schedules route arrived, the session-start full pulls were skipped, deferred refreshes were dropped and an
  armed door automation ignored `automation_triggered`.
- Added on the lead's request (security review 2.72, F4): `stop()` of both mirrors is final until the next `bind()` (section 2a).
- Fixed: `main.py` start-up binds `automations.MIRROR` and `schedules.MIRROR` to the app's database (and the start-up settings)
  right before `ha_sync.SYNC.start`. Proof: `tests/test_mirror_bind_on_start.py` (4 tests for the binding, 3 for F4).
- Next: the row's 97 files at `1d1af19fc` or later on the runner (the lead), then the 2.72 gate - NOT_RUN here (section 5).

## 1. The defect

`automations.MIRROR` and `schedules.MIRROR` are process-wide. Their database binding (`MIRROR.bind(request.app.state.db, ...)`) was made
only by requests: the automations routes (`routers/automations.py`, `automation_ext.py`, `automation_blueprints.py`) and the schedules
routes (`routers/schedules.py`, the family home's `/home/schedules`). Nothing bound them at start-up. In a new process, until the first
such request (an automations / schedules screen, a device's activity panel, an area's quick sheet, a scene / script run from the
launcher):

1. `HaSync._automations_start` / `_schedules_start` (every connect) and the periodic pulls of the session (every 10 min) call
   `MIRROR.pull(None, reason)`; with no database it answers `{"skipped": "feature_disabled"}`. Both caches kept what they held before
   the restart: an automation, script, scene or schedule changed in Home Assistant while the add-on was down stayed stale.
2. Deferred work was dropped: `_drain` returns when `self.db is None` - an automation / script / scene the cache does not know yet, an
   `automation_reloaded` / `scene_reloaded`, a scheduler component event. A run check of an automation run (CR-018: a failed run is
   announced) returned at `self.db is None` too.
3. `Mirror.on_ha_event` hands `automation_triggered` to `door_automation.on_event(self.db, self.settings, frame)` and
   `door_window_triggers.on_automation_event(self.db, ...)`; both return at once when `db is None`. An ARMED door automation ignored its
   automation's run (no door opened, no refusal row - nothing recorded), an event-triggered door window naming that automation did not
   start, and the run itself was not noted (`note_run_for_entity` is behind `self.db is not None`).

Once one request bound them, everything worked until the next restart. The binding came from the code's first version of both mirrors
(v2.7.2); it was never made at start-up in any published version (checked in v2.7.2, v2.10.0, v2.37.1, v2.50.0, v2.60.0, v2.71.0).

## 2. The fix

`smplwise/main.py`, `_start_janitor` (the lifespan start-up), right before `ha_sync.SYNC.start(app.state.db, settings)`:

```python
_automations_mirror.MIRROR.bind(app.state.db, settings)
_schedules_mirror.MIRROR.bind(app.state.db, settings)
```

- Before the HA session thread starts, so its first connect already pulls with the database (the thread start orders the writes).
- The settings are the start-up settings, the same copy `ha_sync.SYNC` and every other worker holds; the routes still bind on every
  request, so a value changed in Settings reaches the mirrors with the next request, as before.
- Nothing else changes: the routes' binding stays (harmless, idempotent), the shutdown steps of TEST-APP-TIMER-LEAK stay
  (`MIRROR.stop()` before the pool closes).
- Test apps: an app built with `TestClient(app)` without `with` never runs its start-up, so it binds nothing (as before); an app run
  with `with TestClient(app)` is bound to its own database from the start, and conftest's per-test reset (TEST-APP-TIMER-LEAK)
  unbinds both mirrors after the test.

No migration, no setting, no new route, no UI change.

### 2a. Added on the lead's request: `stop()` is final (security review 2.72, finding F4)

`private/review/REVIEW_2720_TRAIN_SECURITY_2026-12-18.md` F4 (Low): `Mirror.stop()` (TEST-APP-TIMER-LEAK) cancelled the timers but set no
mark, and `Timer.cancel()` cannot stop a callback that has already started. A run check running while the shutdown stopped the mirror
armed a new timer (up to 600 s); a debounce callback waiting on the lock opened a read connection (`feature_on`) after `stop()`; the HA
session thread, if its bounded join timed out, could still queue work.

Both mirrors (`services/automations.py`, `services/schedules.py`):
- `_stopped`, set by `stop()` and cleared by `bind()` (the start-up binding of this row, a route) and by the test reset / `reset()`
  (tests: "drop the work, keep working"). While stopped: `_queue` and `queue_run_check` queue nothing and arm no timer; `_drain`,
  `_check_run`, `pull(None)` (also again after the read from Home Assistant, before the write), the event paths of `on_ha_event` /
  `on_component_event` and `_maybe_clear_authoring_block(None)` open no connection of the mirror's own.
- `_epoch`, moved by every `stop()`: every timer carries the epoch it was armed in; a callback of an earlier epoch returns at once and
  a run check re-arms only in its own epoch. So a callback already running at the stop does nothing even after a new bind (the next
  test, the next start) - the flag alone would let it through once the flag is cleared.
- `automations._drain` returns when nothing is pending before it opens the `feature_on` connection (the review's scenario C).
- Not done: joining a callback that is inside a read at the moment of the stop (it may still finish its current step; every later
  step checks again). Requests (`pull(conn)` with the request's connection) are never refused.

## 3. Tests

`smplwise_vms/backend/tests/test_mirror_bind_on_start.py` (fakes only: a fake Home Assistant session - `ha_client.ws_session`
replaced, as in `tests/test_ha_structure_refresh.py`; read-only fake automations / scheduler transports; the fake WisKey copy; a
recording door sender. Nothing is sent anywhere):

| Test | Proves |
|---|---|
| `test_start_up_binds_both_mirrors_before_the_home_session_starts` | when the start-up calls `ha_sync.SYNC.start`, both mirrors are already bound to the app's database and settings |
| `test_after_a_restart_the_session_start_pulls_both_mirrors` | after a restart with no automations / schedules page opened, the session start reads every automation config and the scheduler list; both mirror states have `last_sync_at` and no error |
| `test_after_a_restart_an_armed_door_automation_acts_on_automation_triggered` | an armed door automation (armed before the restart) opens its door once, as the automation operator, on `automation_triggered` from the session; the fire is `sent`; the run is noted and its run check queued |
| `test_after_a_restart_a_refresh_deferred_before_any_page_was_opened_is_not_dropped` | a state frame of an automation the cache does not know yet (created in Home Assistant during the restart) leads to a pull that adds it |
| `test_a_run_check_running_while_the_mirror_stops_arms_no_new_timer` | F4 scenario A: the check answers `running` after the stop - no new timer |
| `test_a_callback_already_started_when_the_mirror_stops_opens_no_connection_even_after_a_new_bind` | F4 scenarios B/C: the started debounce callbacks of both mirrors open no connection after the stop, and still none after a new bind (epoch) |
| `test_a_stopped_mirror_queues_nothing_until_the_next_bind_or_the_test_reset` | F4: after the stop a state frame, a run, a scheduler event queue nothing and arm no timer; a bind, and the per-test reset, make both mirrors work again |

The "restart": one app arms the block through the door-automation routes (they do not bind the mirrors), its pool is closed, then a
NEW app on the same data directory runs its start-up (`with TestClient(app)`) and receives no automations / schedules request.

Results: see section 4.

## 4. Results

Windows workstation, 2026-12-18, `C:\cloude\smplwisebms\.venv` Python 3.12, pytest 9.1.1; every run with
`-o tmp_path_retention_policy=failed -o tmp_path_retention_count=1`. Single files ran directly; the many-file run through `run_heavy.sh`.

| Run | Code | Result |
|---|---|---|
| `tests/test_mirror_bind_on_start.py` (the first 4 tests) WITHOUT the start-up binding (red first) | `1340fbd1f` + the test | **4 failed**, each for the defect: "the automations mirror was not bound when the Home Assistant session started"; "the automations full pull of the session start did not run" (no config read); "the armed door automation ignored its automation's run after the restart" (0 doors sent); "the deferred refresh was dropped" |
| the same file with the binding | `fc56e794f` | **4 passed** (twice) |
| the three F4 tests WITHOUT the stop flag (red first) | `fc56e794f` + the tests | **3 failed**: "a run check armed a new timer after the mirror stopped"; "a stopped mirror opened a connection"; "a stopped mirror armed a timer" (3 timers) |
| `tests/test_mirror_bind_on_start.py` with both fixes | `1d1af19fc` | **7 passed** |
| `tests/test_app_timer_leak.py` with both fixes (its `stop()` / reset semantics changed here) | `1d1af19fc` | **4 passed** |
| The row's 97 files (list in section 5), one `run_heavy.sh` run, `-W always::pytest.PytestUnhandledThreadExceptionWarning` | `fc56e794f` (the binding, BEFORE the F4 change) | **stopped by me at 92% on the lead's request** (the runner was free, the train waiting): **12236 passed, 1 skipped, 0 failed, 0 errors** up to that point. The quiet output does not say which of the last files were reached; no summary (so no warning list) was printed |
| ruff 0.17.5 on `main.py`, `automations.py`, `schedules.py`, the test file | `1d1af19fc` | All checks passed |

The first app start-up (`with TestClient(app)`) in a pytest process takes about 90 s on this workstation (later ones about 2 s); it is
the same for the existing `test_app_timer_leak.py` shutdown test and is not caused by this row.

## 5. NOT_RUN

- The row's 97 files with BOTH fixes (`1d1af19fc`): not run on the workstation (the one run was at `fc56e794f` and was stopped at
  92%, section 4). The lead runs them on the runner (exactly these 97 files, one run):
  `tests/test_app_timer_leak.py` `tests/test_automation_blueprints_80.py` `tests/test_automation_blueprints_char_2450.py`
  `tests/test_automation_ha2612_2590.py` `tests/test_automation_model.py` `tests/test_automation_parse_action_char_2480.py`
  `tests/test_automation_parse_condition_char_2480.py` `tests/test_automation_policy.py` `tests/test_automation_text.py`
  `tests/test_automation_validate_draft_char_2450.py` `tests/test_automations_access.py` `tests/test_automations_api.py`
  `tests/test_automations_draft.py` `tests/test_automations_extra.py` `tests/test_automations_mirror.py`
  `tests/test_automations_notify.py` `tests/test_automations_preview.py` `tests/test_automations_probe.py`
  `tests/test_automations_scope.py` `tests/test_automations_writes.py` `tests/test_bugs_1018.py` `tests/test_db_pools_closed.py`
  `tests/test_default_names_i18n_2490b.py` `tests/test_device_activity.py` `tests/test_door_automation_295.py`
  `tests/test_door_bridge_block_2404.py` `tests/test_door_emergency.py` `tests/test_door_emergency_retry_open_295.py`
  `tests/test_door_emergency_roles_emrole_295.py` `tests/test_door_engine_live_2310.py` `tests/test_door_result_2630.py`
  `tests/test_doorwin2_announce.py` `tests/test_doorwin2_calendar.py` `tests/test_doorwin2_events.py`
  `tests/test_doorwin2_foreign.py` `tests/test_doorwin2_review2.py` `tests/test_doorwin2_roles.py` `tests/test_doorwin_api.py`
  `tests/test_doorwin_compile.py` `tests/test_doorwin_watch.py` `tests/test_doorwrite_297.py` `tests/test_fix_automation2_2570.py`
  `tests/test_fix_automation3_2571.py` `tests/test_fix_automation_2570.py` `tests/test_fix_cd5_2573.py`
  `tests/test_fix_fe4_2572.py` `tests/test_fix_video2_2570.py` `tests/test_followups_2610.py` `tests/test_ha2610_compat.py`
  `tests/test_ha2701_ready_2640.py` `tests/test_ha_state_reconcile_2550.py` `tests/test_ha_state_shapes.py`
  `tests/test_ha_sync_1000.py` `tests/test_home_scene_manage_2500.py` `tests/test_home_screen.py`
  `tests/test_i18n_backend_2490b.py` `tests/test_i18n_backend_2490c.py` `tests/test_kav079_api.py` `tests/test_kavdevtest_295.py`
  `tests/test_mb_next_2500.py` `tests/test_mirror_bind_on_start.py` `tests/test_mirror_deep_compare_2550.py`
  `tests/test_notify_schedule_hook.py` `tests/test_sched_nested_2580.py` `tests/test_schedimpact_295_addon.py`
  `tests/test_schedimpact_295_bridge.py` `tests/test_schedule_policy_char_2450.py` `tests/test_scheduler_exclusions.py`
  `tests/test_scheduler_probe.py` `tests/test_schedules_api.py` `tests/test_schedules_conditions.py`
  `tests/test_schedules_followup.py` `tests/test_schedules_mirror.py` `tests/test_schedules_model.py`
  `tests/test_schedules_more_actions.py` `tests/test_schedules_p0.py` `tests/test_schedules_review.py`
  `tests/test_schedules_review2.py` `tests/test_schedules_scope.py` `tests/test_schedules_settings.py`
  `tests/test_schedules_state.py` `tests/test_schedules_trash_runs.py` `tests/test_security_review_wxd_fixes.py`
  `tests/test_service_identity.py` `tests/test_service_identity_extended.py` `tests/test_shutdown_safely.py`
  `tests/test_singletons_registered.py` `tests/test_smallfix_safety_2580.py` `tests/test_wiskey_d6_d8.py`
  `tests/test_wiskey_door_enable.py` `tests/test_wiskey_door_inventory.py` `tests/test_wiskey_door_overrides.py`
  `tests/test_wiskey_schedule_execution_2530.py` `tests/test_wiskey_schedule_reads_2520.py` `tests/test_wiskey_schedule_writes.py`
  `tests/test_wxd10_door_jobs.py` `tests/test_wxd11_t19_fake_ha_context.py`
- The full backend suite (the 2.72 gate) and the Playwright lanes: the runner was not touched by this row (agent brief). Worth a look
  in the gate: the Playwright fixture backends run the real start-up, so the mirrors are now bound there from the start, as in
  production (frontend/tests/fixtures/devhist_fixture_backend.py already binds the schedules mirror by hand).
- The automatic entry check on the runner after the push (push_watch) - its result is the lead's.
- A real add-on restart on a lab or customer system: not done (no device or site access in this row).

## 6. Impact on sites running published versions

- Every published version since v2.7.2 (the first with the automations and schedules mirrors), on every add-on start (restart,
  update, host reboot), until the first request to an automations / schedules route.
- Caches: automations, scripts, scenes and schedules changed in Home Assistant while the add-on was down stayed stale through that
  window; their periodic pulls and the reload / scheduler events of the window did nothing. Opening the automations screen did not
  pull either when the cache had synced once before (`ensure` pulls only a never-synced cache); the next periodic pull (at most 10
  minutes after the first request) did.
- Notifications: a failed automation run in that window was not announced (CR-018 run check).
- Doors (physical): since v2.37.1 (door automations live: `GO_LIVE_PERMITTED = True`, DOORLIVE-2310) an armed door automation ignored
  its automation's runs in that window, silently. Only on a site where an administrator switched `doors.automation_open` on (off by
  default) and armed a block. Since v2.11.0 an event-triggered door window whose trigger names an automation did not start in that
  window (only where `door_windows.enabled` is on and such a rule exists; both off / absent by default). From v2.10.0 to v2.37.0 the
  door-automation hook existed but the build refused every fire anyway.
- Whether any running site has an armed door automation or an automation-triggered door window is not known to this row (no site
  access). If one does, it needs 2.72; until then, opening the automations screen once after every add-on start is the workaround.

## 7. Open questions

1. Registry (not edited here, `management/*.json`). Lines for the lead: task `MIRROR-BIND-ON-START-2720` (2.72, product fix, high,
   this note; depends on `TEST-APP-TIMER-LEAK`); test catalog item `AT-MIRROR-BIND-ON-START-1`, kind `integration`, task_ids
   `["MIRROR-BIND-ON-START-2720"]`, procedure `pytest tests/test_mirror_bind_on_start.py` (7 tests: the start-up binding and the final `stop()` of review F4).
2. TEST-APP-TIMER-LEAK's note, section 6 question 1, is answered by this row (a). That note is the other row's file and was not
   edited here.

## 8. Rollback

Revert this row's commit: the two `bind` lines leave `main.py` and the test file goes. Behaviour returns to "the mirrors are bound
by the first automations / schedules request after a start". No data to undo.
