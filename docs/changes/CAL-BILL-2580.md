# CAL-BILL-2580 - calendar sync, billing, bus times and WhatsApp pacing (fourth deep review of 2.57)

Row of the NEXT version (2.58). Base: `origin/release/2570-train` at `ddefc0543`. Findings: `docs/review/DEEP-REVIEW-2572-COMMS-UTILITIES.md`
(branch `origin/review/DEEP4-2572-COMMS-UTILITIES`, `55116652d`) - CU4-01, 02, 03, 04, 05, 07, 08, 09, 15, 16, 17. Owner decisions =
the recommendations (CU4-01 a, CU4-04 a; provider items a: fixed per the providers' public documentation, fixture tests, a later lab
check with a real account). Every finding was confirmed at the base by reading and by a test that fails there (results below).

`pilot/FIX-CAL3-2571` (`20d8bac88`) and `pilot/FIX-UTIL3-2571` (`39787dd1c`) were not merged into the train when this row was made; their
hunks were avoided (no change to `_apply_pull`, the push loop of `run_connection`, `binding_of`, the module docstring of the engine,
`energy_store.py`, the replacement paths, the frontend files they touch). A trial merge (`git merge-tree`) at the time of writing:
- `pilot/FIX-UTIL3-2571` (`b0f6524ed`): merges cleanly.
- `pilot/FIX-CAL3-2571` (`9226de1c5`, it took CU4-06 / 13 / 14 meanwhile): three small add-add conflicts, all "keep both":
  `engine.py` (their `single` parameter of `_external_delete` next to this row's new `_not_busy` / `_relink_import` above it),
  `microsoft.py` (their `to_ext(item, home_tz)` / `home.key` with this row's `busy=_busy(item)` and `with_markers` after the
  `to_ext(i, binding.tz or "UTC")` line), `calendar_sync_store.drop_binding` (their docstring and sync-memory delete with this row's
  `mark_unsynced` call). The rebase onto the train is done once both rows are merged.
- `pilot/UTIL-FOLLOWUPS-2580` (another 2.58 row) adds a line right after the water "amount so far" line this row changes: a one-line
  conflict for the train (keep both).

## What changed

### CU4-01 (medium) - binding a calendar again re-links instead of doubling (owner decision a)
- `calendar_sync_store.mark_unsynced` (called by `drop_binding` and `remove_connection`): the entries a binding imported stay in the Arx
  calendar with `sync_flag = 'unsynced'` ("no longer synchronised"); they appear in the "flagged for a decision" list (keep / cancel).
- `engine._relink_import`: an unmapped provider entry is first matched to an imported row of the same calendar with the same `source`
  / `source_ref`; it is re-linked (the provider's current version is applied, the mark cleared) instead of inserted. A copy that was
  cancelled in Arx meanwhile stays cancelled and nothing is imported again (and nothing is removed at the provider).
- Microsoft: `calendarView/delta` accepts no `$expand`, so the marker never came back. A FULL listing now reads it once from
  `/me/calendars/{id}/events?$select=id&$expand=singleValueExtendedProperties($filter=id eq '<marker>')` (`MicrosoftAdapter._markers`,
  `with_markers`; an occurrence takes its master's marker). Arx's own entries are re-linked by the existing marker path, never posted a
  second time. A failure of that listing fails the pull (nothing applied) - duplicates are never the fallback.

### CU4-02 (medium) - one refused entry never blocks the others
- `engine._exec`: a per-entry refusal (`provider_error`: a 4xx that is not auth / rate / quota / 403 / 404) returns `Refused(code)`;
  the run goes on. `_apply_push` records it on the entry: `sync_flag = 'push_failed'`, `cal_events.sync_error` = {code, binding_id,
  revision, op, at} (migration `0228_cal_sync_error.sql`, additive), one `calendar.sync.flag` audit row (denied, reason = code).
- `_plan_push` skips an entry refused at exactly its current revision; an edit (new revision) or "keep" (`resolve_flag` clears
  `sync_error`) sends it again; a successful push clears the mark. Auth / rate / quota / outage still stop the run as before.
- `GET /calendar/sync/flags`: `reason` (additive, wire `CalSyncFlag.reason`) for `push_failed`.
- Graph: `BYMONTHDAY` outside 1-31 (e.g. -1, "the last day") goes as the first instance only (Graph's `dayOfMonth` is 1-31).

### CU4-03 (medium, provider) - a series deleted in Google Calendar
- `GoogleAdapter._series_gone`: on an incremental pull, the master of each series that lost instances is read once (`events.get`, at
  most 10 per pull): `status = cancelled`, 404 or 410 adds `ExtDeletion(series, series)` - the engine removes the series it knows; a live
  master means only those occurrences were removed. A check that cannot be answered adds nothing.

### CU4-05 (low, provider) - Google update is a patch
- `GoogleAdapter.push` updates with `PATCH` and `to_patch` (Arx's fields only; the other kind of time cleared with null; a removed rule
  cleared with `recurrence: []`). Guests, reminders, a meeting link, colour and visibility set in Google stay.

### CU4-07 (low, provider) - entries that occupy no time
- `ExtEvent.busy` (additive). Google: `transparency = transparent`, the owner's own attendee entry declined, `eventType` in
  workingLocation / outOfOffice / focusTime / birthday. Graph: `showAs` free / workingElsewhere, `responseStatus.response = declined`.
  iCal: `TRANSP:TRANSPARENT`.
- `engine._not_busy`: such an entry is not imported; one imported earlier is removed again. Arx's own entries (marker, linked series,
  map origin `arx`) are never touched this way.

### CU4-08 (low, provider) - all-day exclusions
- `google.to_body`: an all-day series excludes dates as `EXDATE;VALUE=DATE:YYYYMMDD` (RFC 5545 3.8.5.1).
  `tests/test_calendar_connect_2330.py::test_outgoing_mappers_all_day_and_recurrence` pinned the old text; it now pins the new one.

### CU4-04 (medium) - a pruned opening reading (owner decision a)
- `energy_consumption.meter_window`: when the oldest raw reading kept lies inside the window and the quarter-hour data (or, for a
  window older than their retention, the meter's counter life) show consumption before it, the opening is kind `pruned` (no reading)
  - the raw readings were pruned, not missing. A meter added during the period keeps `first_reading`.
- Bills (electricity and water): the note `readings_pruned` ("the raw readings of meter X for this period are no longer kept, so the
  opening reading is not shown; the consumption is calculated from the measured quarter-hour data"; `text_he` + `text_en`) instead
  of `opening_first_reading` / `reading_difference` / `opening_unknown`. The account status screen leaves it out (like the other
  opening notes). Frontend `openingSource('pruned')` (he + en).

### CU4-09 (low) - an old window with a non-midnight edge
- `energy_billing.compute` (fixed price) and `water_billing.compute`: the store's `edge_not_day_aligned` ValueError is a 422
  `needs_interval_data` with a clear text (he + en in `error_text_en.json`), never an unhandled 500.

### CU4-15 (low, provider) - bus times around local midnight
- `transit.provider.ScheduledProvider.service_days`: a window asks the stop ids of every local day it touches, plus the previous day
  until 03:00 (its night rides). An adjacent day without a snapshot yet is asked again every 10 minutes, not every pass.

### CU4-16 (low) - WhatsApp pacing reserves the slot before the send
- `PacingGate.reserve` (check + ledger row in one write transaction: `DbSendLedger.atomic` = BEGIN IMMEDIATE; the SQLite ledger on the
  caller's transaction; the memory ledger under a lock), `hold` (the tickets outbox: the row is written in its tick transaction with
  the claim, before the lock is released around the provider call), `release` (the send provably did not leave: the row is removed).
- Every sender now reserves: tickets outbox, notifications worker and its test send, temperature report, temperature link, insights
  report, calendar attendee notices, local password-reset codes. Jitter: each gate still draws its own; the minimum gap and the caps
  now hold across senders because the rows are there before anything leaves.

### CU4-17 (low) - small display items
- Water `account_status.amount_so_far`: rounded like the bill (`_amount_like_bill`: per component, amount and VAT to agorot).
- Account wizard: the VAT rate as stored (`ratePct`: 17.5 % reads "17.5%", not "18%").
- Formula editor: a typed multiplier is kept exactly (`decShift`, text arithmetic; 0.00125 % = 0.0000125, not 0.000013).

## Tests (real results)

New: `smplwise_vms/backend/tests/test_cal_bill_2580_calendar.py` (18), `smplwise_vms/backend/tests/test_cal_bill_2580_billing.py` (16),
`frontend/tests/unit-cal-bill-2580.spec.ts` (5).

| Run | Where | Result |
|---|---|---|
| new calendar tests at the base (`ddefc0543` + the test file) | PC and runner | 14 failed, 4 passed (the 4 are guards of unchanged behaviour) |
| new calendar tests at the head | PC and runner | 18 passed |
| new billing / transit / pacing tests at the base | PC and runner | 13 failed, 3 passed (guards) |
| new billing / transit / pacing tests at the head | PC and runner | 16 passed |
| calendar shard (`test_calendar*.py` + new), head `54bad7547` | runner | 2 failed, 2032 passed - both were pins of the old behaviour, fixed in `7a2c87104` (the Google fake learned PATCH / events.get, the Graph fake the events collection; the all-day EXDATE pin); `tests/test_calendar_connect_2330.py` at `7a2c87104` on the PC: 30 passed |
| billing shard (energy / water bills, ledger, PDF, TOU, counter, manual readings + new) | runner | 327 passed, 1 skipped |
| messaging shard (pacing, notifications, temperature, insights, local reset, WisKey WhatsApp) | runner | 1 failed, 1601 passed - the one failure `test_wkr5_295_writer.py::test_window_1_crash_before_the_send_is_recovered_as_not_sent_and_nothing_left` fails the same at the base (`ddefc0543`, PC: 1 failed, 10 passed) - not this row |
| tickets shard (`test_tickets*.py`, the outbox) | runner | 3351 passed, 7 skipped |
| bus times (`test_bus*.py`, `test_transit*.py`) | runner | 130 passed |
| wire / migrations / db / schema / routers | runner | 771 passed, 2 skipped |
| ruff on every changed backend file | PC | all checks passed |
| frontend tsc (`tsc --noEmit -p tsconfig.json`) | runner | 0 errors |
| frontend typecheck / eslint / unused-exports | runner | 0 errors / exit 0 / OK (no export outside the baseline) |
| frontend unit specs (`unit-cal-bill-2580`, `unit-electricity-billing`, the i18n completeness / lint / ratchet specs) | runner | 1 failed, 90 passed - the new spec: 5 passed; the one failure is `unit-i18n-api-2442.spec.ts` "every api file ... one api table" on `src/api/device-key-prompt.ts` (takes `tr` from `msg/mfa`), a file this row does not touch (pre-existing on the train) |
| `unit-cal-bill-2580.spec.ts` at the base | runner | fails (the base has no `ratePct` export: the spec does not load) |

## Lab check later (provider-dependent, decision a)
With a real Google and a real Microsoft 365 account, on a dedicated test calendar:
1. Graph: the events collection answers `$expand=singleValueExtendedProperties($filter=id eq '<marker>')` with the marker on Arx's
   entries (CU4-01); unbind + bind again -> no second copy in Outlook or Arx.
2. Graph: a monthly "last day" rule goes as one event (CU4-02); a refused entry shows in the flagged list with its reason.
3. Google: delete a whole series -> the incremental pull reports cancelled instances; `events.get` of the master answers `cancelled`
   or 410 (CU4-03).
4. Google: add a guest and a reminder in Google to an Arx entry, change the entry in Arx -> both stay (CU4-05).
5. Google: an all-day weekly series with one cancelled day in Arx -> that day is missing in Google (CU4-08).
6. Google working-location / Graph "free" entries are not imported (CU4-07).
7. Stride: a stop around 23:30-00:30 lists the rides of both service days (CU4-15).

## Not done / limits
- Microsoft all-day entries read in UTC (CU4-06), the replacement undo / silent-meter items (CU4-10, CU4-11), the home alarm retry
  (CU4-12) and the FIX-CAL3 costs (CU4-13, CU4-14) are not in this row.
- No compare page: no look changes (two new flagged-list texts, one new opening-source text; the VAT figure only differs for a rate
  with decimals).
- Rollback: revert the commits; migration 0228 is additive (the column stays NULL and is ignored by older code).
