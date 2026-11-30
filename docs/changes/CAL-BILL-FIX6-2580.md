# CAL-BILL-FIX6-2580 - calendar sync fixes of the sixth deep review (group R258B) on top of CAL-BILL-2580

Row of the NEXT version (2.58). Base: `origin/pilot/CAL-BILL-2580` (`34d167c2c`) with `origin/release/2570-train` merged into it
(merge `2880c792a`, then again at `9f6e4e3a0` as merge `348ad4f69` once the train carried 0228; never re-parented). Findings: `docs/review/DEEP-REVIEW-2574-R258B.md` on `origin/review/DEEP6-2574-R258B` -
R6RB-01, R6RB-02, R6RB-04 (owner decision a), R6RB-05, R6RB-06, R6RB-08. Not in this row: R6RB-07 (tickets outbox, another file
family), R6RB-09 / R6RB-10 (provider listing limits), R6RB-03 / 11 / 12 / 13 (other rows).

## The merge
`git merge origin/release/2570-train` conflicted in three files; all resolved "keep both" as the review describes:
- `calendar_sync/microsoft.py`: `to_ext(item, home_tz)` with the train's `_day` / `home.key` AND this row's `_marker`, `with_markers` and
  `busy=_busy(item)`; the pull calls `to_ext(i, binding.tz or "UTC")` and then `with_markers` on a full listing.
- `calendar_sync/engine.py`: the train's `single` parameter of `_external_delete` next to this row's `_not_busy` / `_relink_import`.
- `calendar_sync_store.py`: `drop_binding` keeps the train's sync-memory delete and this row's `mark_unsynced`.

## What changed

### Migration renumbered: 0228 -> 0229
`0228` belongs to `pilot/FIX-WA3-2572` (`0228_door_emergency_attempt_by.sql`, 2.57 train). This row's `0228_cal_sync_error.sql` is now
`0229_cal_sync_error.sql`, same statement (one nullable column `cal_events.sync_error`, additive, no backfill). Rollback: leave it
(NULL = nothing refused; older code never reads it). No code names the file.

### R6RB-01 (medium) - a refused delete is marked, listed and kept for the operator
- `engine._mark_refused`: a refused `delete` (the entry is cancelled / rejected / withdrawn / expired / displaced in Arx, the outside copy
  is still there) sets `sync_flag = 'delete_failed'` with the refusal record; the audit row names that flag.
- `calendar_sync_store.flagged_events` lists entries gone in Arx when their flag is `delete_failed`; `GET /calendar/sync/flags` sends
  `reason` for it too (the field and its type are unchanged; a new value of the plain-string `flag`, additive).
- Not resent as it is (`_plan_push` skips it) - no retry loop of its own. `resolve_flag` on `delete_failed`: `keep` = "try again" (the
  delete goes out once more on the next sync); `cancel` = "stop trying" (the map row goes; the operator deletes the copy outside by hand).
  A successful delete clears the mark.
- UI: the flagged list shows the line "cancelled in Arx, but the provider refused to delete it: it still shows in the external calendar"
  and the buttons "try again" / "stop trying"; the event drawer has the matching note (he + en).

### R6RB-02 (medium) - unlinking marks only what still matters; decisions first
- `mark_unsynced(conn, binding_id, now)`: only entries that have not ended at `now` (route clock; a series without an end counts as
  running - the same "ended" rule as `calendar.decisions`) and that carry no flag yet (an existing `conflict` is never overwritten).
  Past entries keep no mark; re-linking does not need it (it matches by `source` / `source_ref`).
- `flagged_events`: `ORDER BY` decision flags first (`conflict`, `deleted_external`, `push_failed`, `delete_failed`), then `unsynced`,
  each by start; cap `FLAGGED_CAP` = 500 as before. No bulk action was added (not asked for in this row).

### R6RB-04 (medium, owner decision a) - the free / busy rule for timed entries only
- Google `_busy`: `transparency = transparent` counts only for an entry with `start.dateTime`; Graph `_busy`: `showAs` free /
  workingElsewhere only when `isAllDay` is false; iCal: `TRANSP:TRANSPARENT` only on timed entries. All-day entries are imported as before.
  Declined invitations and the Google event types (working location, out of office, focus time, birthday) keep their rule.
- The cancel audit of an earlier import removed for occupying no time carries `reason = not_busy`.

### R6RB-05 (low) - a Google patch answered "cancelled"
- `GoogleAdapter.push`: a PATCH answered with `status: cancelled` (the event was deleted in Google) falls through to the insert, as a
  404 / 410 does; Arx no longer records a deleted event as published.

### R6RB-06 (low) - the refusal record never outlives a visible flag
- `_refused_as_is` skips an entry only while it is visibly flagged; a record left without its flag is tried once more.
- `_mark_refused` keeps a `conflict` flag (never downgraded to `push_failed`); "keep" clears the refusal record with any flag.

### R6RB-08 (low) - a calendar-wide refusal is the connection's
- `REFUSALS_STOP` = 5: five `provider_error` refusals in one run with nothing accepted fail the run as a connection failure (the visible
  error state and the existing back-off) and mark no entry. Fewer refusals, or any accepted entry, stay per entry as before.
  Limit: five or more genuinely bad entries with nothing else to send keep the connection in error until they change.
- A create the provider accepted without an id is `provider_answer_unreadable` (Google and Graph), not `provider_error`. Deviation from
  the review's suggestion, on purpose: it stays isolated on the entry (a connection failure would retry - and post it again - on every
  run); the flagged list shows its own line ("accepted but no id returned: it may already be in the external calendar, check there before
  keep"). It never counts toward `REFUSALS_STOP`.

## Tests (real results, runner via `~/work/slotb.sh`, job `p2580_calfix6_job.sh`)

New: `smplwise_vms/backend/tests/test_cal_bill_fix6_2580.py` (15).

| Run | Result |
|---|---|
| new tests at the merge `2880c792a` (no fix), runs 1 and 2 | 14 failed, 1 passed (the guard "a live patch is one call") - each failure is the finding (see the `base:` comments in the file) |
| new tests, head `50d28ce28` (run 2) and `30e2e0969` (run 3) | 15 passed / 15 passed |
| `test_cal_bill_2580_calendar.py` + `test_cal_bill_2580_billing.py` | 34 passed (run 2); with the new file 49 passed (run 3) |
| calendar sync shard (`test_calendar_sync*`, `test_calendar_connect*`, `test_calendar_feed*`) | run 2: 1 failed, 126 passed (`test_migration_0193_columns`: the number gap 0228, the train had no 0228 yet); run 3 after the merge of `9f6e4e3a0`: 127 passed |
| other calendar tests (`test_calendar*.py`) | run 2: 1 failed, 1912 passed (`test_migration_0190_tables_constraints_and_sequence`: the same gap); run 3: 1913 passed |
| migrations / wire / db / schema (run 2, 30 files) | 1 failed, 600 passed, 2 skipped - the failure `test_the_release_numbers_are_contiguous_and_final` is the same gap; run 3 (`test_migrations*.py`, `test_migration_downgrade_check.py`): 35 passed |
| ruff (`smplwise`, the new test) | all checks passed |
| generated wire types up to date (`scripts/gen_wire_types.py`) | no diff |
| frontend `tsc --noEmit` | run 2: 1 error (a duplicate English key "try again", fixed in `30e2e0969`); run 3: exit 0 |
| frontend eslint (changed files) | exit 0 |
| frontend unit specs (`unit-i18n-*`, `unit-calendars-*`, `unit-cal-bill-2580`, `unit-calendar-step-saves-2570`, `unit-a11y-polished-lint`) | 179 passed (runs 2 and 3) |

## Not done / limits
- NOT_RUN: the full backend suite, the browser (Playwright e2e) specs, a vite build (the train rebuilds `www/`).
- No compare page and no pixel baselines: no existing look changes (new text lines and two new button labels only for the new
  `delete_failed` state; the list row layout is the same).
- Lab check (a real account, later): Graph / Google answer a DELETE with a 4xx -> the entry shows in the flagged list with "try again";
  a Google all-day "free" entry on a room calendar is imported; delete an exported event in Google, edit it in Arx -> it is back.
- Rollback: revert the commits; migration 0229 is additive.
