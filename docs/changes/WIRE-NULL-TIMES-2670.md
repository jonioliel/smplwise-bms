# WIRE-NULL-TIMES-2670 - three answers declared a time a required string where the route answers null while something is pending

## State and next step
- **State:** fixed in the response models, plus one guard in `automation_trace._ms` (section 3); red then green on the PC (section 4).
  Branch `pilot/WIRE-NULL-TIMES-2670`, cut from `origin/release/2670-all` at `5b6464cdf`.
- **Next step:** merged into the 2.67 train with PERSON-VALIDUNTIL-2670 and PROOF-WEAKER-COUNT-2670 (RELEASE-2670-ALL, section 10).

Found by the search of PERSON-VALIDUNTIL-2670 (its change note, section 6); the lead opened this row on 16.12. No site, Home Assistant,
WisKey or device was touched. All data in the tests is invented.

## 1. The three drifts

| Route | Model (wire file) | Field(s) -> nullable | When null (source) |
|---|---|---|---|
| GET `/ha/entities/{entity_id}` | `HaEntity` (ha) | `state`, `state_seen_at` | An entity Home Assistant lists in its registry before any state arrived (a disabled entity): `ha_sync.apply_registry` inserts it with both NULL (migration 0004: both columns nullable). The list model `HaEntitiesEntity`, built by the same `ha_sync.entity_row`, already had `str \| None` for both. |
| GET `/automations/{kind}/{id}/runs` | `AutomationsRunsItem` (automations) | `finished_at` | A run that is still going (a delay, a wait): Home Assistant's trace has `timestamp.finish: null`, `automation_trace.run_result` names it `running`, `summary` passes the end as null. |
| GET `/automations/{kind}/{id}/runs/{run_id}` | `AutomationsRun` (automations) | `finished_at`, `duration_ms` | The same run: `detail` passes both as null. |
| GET `/wiskey/managed` | `WiskeyManagedManagedJob` (wiskey_managed) | `finished_at` | A managed run is stored with `finished_at: None` when it starts (`wiskey_managed_install.start`) and shown while it runs (`running: true`). |
| POST `/wiskey/managed/upgrade` | `WiskeyManagedPostUpgradeJob` (wiskey_managed) | `finished_at`, `core_gate` | `start` answers the public job right after it hands the run to its worker thread: still running, no end, no Core gate yet. |
| POST `/wiskey/managed/rollback` | `WiskeyManagedPostRollbackJob` (wiskey_managed) | `finished_at` | The same for the owner's rollback (`core_gate` was already `Any`). |

Why the models were wrong: they were written from recorded test answers (RESPONSE-MODELS-E-2480), and in those tests every entity had a
state, every run trace was finished, and the managed worker ran inline (`SPAWN = lambda fn: fn()`), so every job was already finished
when the route answered. The client types read every field above as nullable already (`frontend/src/api/ha.ts` `HaEntity`,
`api/automations.ts` `RunTrace`, `api/wiskey-managed.ts` `ManagedJob`), so the compile-time comparison gains no entry.

## 2. Files
- `smplwise_vms/backend/smplwise/wire/ha.py`, `wire/automations.py`, `wire/wiskey_managed.py` - the models.
- `frontend/src/api/generated/wire-ha.ts`, `wire-automations.ts`, `wire-wiskey-managed.ts` - rewritten by `scripts/gen_wire_types.py`.
- `smplwise_vms/backend/smplwise/services/automation_trace.py` - `_ms` (section 3).
- `smplwise_vms/backend/tests/test_wire_null_times_2670.py` - new.

## 3. One change beyond the models (a crash found by the red test)
The red test showed that the trace of a running run never reached its model: `detail` computes each step's duration up to the next step
or the run's end, and for the step that is still going both are missing, so `_ms(start, None)` called `parse_utc(None)`, which raised
`AttributeError` - not one of the `TypeError` / `ValueError` that `_ms` turns into "no duration". The route answered 500 for every run
that was still going. `_ms` now returns None when either end is not a string (what it was written to do: the step model's
`duration_ms` is already nullable, and the client shows no duration). This is the only line outside the models; the row was "models
only", and without it the trace route cannot answer a running run at all.

## 4. Tests (PC, through `run_heavy.sh`)
New `test_wire_null_times_2670.py` (7 tests), under `SW_WIRE_STRICT=1`:
- the route GET `/ha/entities/{id}` for an entity stored by `apply_registry` without a state, and the same entity with a state (guard);
- `automation_trace.summary` / `detail` with Home Assistant's running-trace shape (`state: running`, `script_execution: null`,
  `timestamp.finish: null`, waiting in its second step), and a finished run (guard);
- the managed routes against the fake platform of `test_wiskey_managed_install_2382.py`, with the worker held as the real thread is
  still running when the route answers: POST `/upgrade` and GET `/wiskey/managed` while it runs, then after it ends; the owner's
  POST `/rollback` while it runs. The held worker is always run at the end, so the run lock is freed.

| Run | Result |
|---|---|
| new file, OLD models (red, commit `deef2d867`) | 5 failed, 2 passed (the two guards). The failures: `state` / `state_seen_at` `string_type`; `finished_at` `string_type` (runs list); the trace's `AttributeError` in `_ms` (section 3); `job.finished_at` and `job.core_gate` `string_type` (upgrade); `job.finished_at` `string_type` (rollback) |
| new file, fixed (green) | 7 passed, 0 failed |
| neighbors, one file per process | all exit 0, 255 passed, 0 failed: `test_wiskey_managed_install_2382` 73, `test_fix_wa3_2572` 27, `test_fix_wiskey2_2570` 18, `test_i18n_backend_2490c` 19 (the trace's own sentences), `test_fix_automation_2570` 26, `test_automations_mirror` 13, `test_schedules_trash_runs` 15 (runs of schedules), `test_devices` 64 (entity detail) |
| `python scripts/gen_wire_types.py --check` | exit 0 (after the regeneration in the fix commit) |
| `python scripts/wire_ratchet.py` | exit 0, 892 unmodelled JSON routes = baseline |
| frontend `npx tsc --noEmit -p tsconfig.json` | exit 0, no errors |
| `ruff check` on the four changed Python files and the new test | All checks passed |

Full backend suite, Playwright: NOT_RUN on the PC (the gate runs them). The counts are the `PASSED` lines of `-rA`.

## 5. Open questions
None.
