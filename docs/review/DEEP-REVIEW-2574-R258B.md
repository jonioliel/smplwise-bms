# Deep review 2.57, sixth pass - group R258B (rows of the NEXT version, 2.58)

Read-only review of three fix rows that will join a later train (2.58), each diffed against its merge-base with
`origin/release/2570-train`. No test was run anywhere (brief: the PC is short on memory, the runner is full): every result below is
from reading. "CONFIRMED" = the path was read end to end at the sha named; "PLAUSIBLE" = depends on provider behaviour or data that
reading cannot settle.

| Row | Head read | Merge-base with the train | Diff |
|---|---|---|---|
| `pilot/CAL-BILL-2580` | `34d167c2c` | `ddefc0543` | 41 files, +1480 / -92 (migration `0228_cal_sync_error.sql`) |
| `pilot/CAL-MINE-SPECS-2580` | `394a9dcba` | `9e6ba5902` | 14 files, +180 / -35 |
| `pilot/FE5-2580` | `7248fd41f` | `b1c3d343d` | 34 files, +680 / -41 |
| (overlap) `pilot/FIX-FE4-2572` | `206d98269` (was `d44c4ba9a` when the review started) | - | not in the train yet |

Train head while reviewing: `9688a783b`, then `17560e5f2`. Trial merges are `git merge-tree --write-tree` (nothing checked out, nothing
pushed).

## Summary

| Id | Severity | Status | Row | One line |
|---|---|---|---|---|
| R6RB-01 | medium | CONFIRMED | CAL-BILL | A delete the provider refuses is recorded on a cancelled entry, never flagged, never listed and never sent again; the connection reads "ok" while the outside calendar keeps the booking |
| R6RB-02 | medium | CONFIRMED | CAL-BILL | Removing a binding flags EVERY imported entry (past ones too) `unsynced`; the flagged list is capped at 500 by start time, so real conflicts fall off it, and each entry needs its own click |
| R6RB-03 | medium | CONFIRMED | FE5 x FIX-FE4 | The overlap is semantic, not "textual only": an auto-merged FE5 line calls `nightFlows` without the installation zone after FE4's call and silently undoes FE4-03; `usageBars` / leak days must be hand-merged |
| R6RB-04 | medium | PLAUSIBLE | CAL-BILL | CU4-07: Google Calendar creates all-day entries as "free" by default - such entries are no longer imported and the ones already imported are cancelled in Arx on their next change |
| R6RB-05 | low | PLAUSIBLE | CAL-BILL | CU4-05: a PATCH of an entry that was deleted in Google can answer 200 and leave it cancelled (the patch sends no `status`); Arx then records it as published |
| R6RB-06 | low | CONFIRMED | CAL-BILL | `sync_error` can outlive the `push_failed` flag (a later collision rewrites the flag; "keep" on a conflict clears only the flag): the entry is then skipped by every push with no mark anywhere |
| R6RB-07 | low | CONFIRMED | CAL-BILL | CU4-16: after a restart `recover_after_restart` still adds a ledger row for an interrupted WhatsApp row whose slot `hold` already wrote: one send counts twice |
| R6RB-08 | low | CONFIRMED | CAL-BILL | CU4-02 treats every `provider_error` as "this entry": a calendar-wide 4xx flags every entry while the connection stays "ok"; a 2xx create without an id is recorded as refused and "keep" posts it again |
| R6RB-09 | low | CONFIRMED | CAL-BILL | CU4-01 Graph: the marker listing reads the whole calendar (all history) on every full listing and returns a partial map at the page cap without a word - the duplicates the docstring rules out |
| R6RB-10 | low | CONFIRMED | CAL-BILL | CU4-03: series masters beyond the 10 checked (or whose check failed) are dropped for good - the sync token moves on |
| R6RB-11 | low | CONFIRMED | FE5 | FE5-01 fixed `GET /calendar/settings` only: `GET /calendar/attendee-settings` still answers `can_configure` "held anywhere" while its PUT asks installation scope |
| R6RB-12 | low | CONFIRMED | FE5 | The meaning of an existing wire field (`can_configure` of `GET /calendar/settings`) changed without the ADR entry ADR-015 asks for |
| R6RB-13 | low | CONFIRMED | CAL-MINE | Hiding "link calendar" also hides the only way to REMOVE a link: a calendar manager can no longer unlink their own calendar from another person's connection (the server still allows it) |

Counts: critical 0, high 0, medium 4 (3 confirmed, 1 plausible), low 9 (8 confirmed, 1 plausible).

No finding touches a physical action (doors, alarm, siren, NVR, relays): none of the three rows changes one. Money: the billing hunks
(CU4-04, CU4-09, CU4-17) were read against the bill's own arithmetic and are fine (see "Checked and fine").

## Findings

### R6RB-01 (medium, CONFIRMED) - a refused delete is silent and final
Row `pilot/CAL-BILL-2580` at `34d167c2c`, `smplwise_vms/backend/smplwise/services/calendar_sync/engine.py`:
`_exec` :654-665, `_mark_refused` :696-707, `_refused_as_is` :691-693 with `_plan_push` :630; `calendar_sync_store.flagged_events` :120.

`_exec` turns any `provider_error` (a 4xx that is not 401 / 403 / 404 / 429 / quota) into `Refused`, for a `delete` op as for a `push`.
`_mark_refused` then writes `sync_error` with the entry's current revision, but sets `push_failed` only when the entry is `confirmed`
(:703). A delete is planned only for an entry that is cancelled / rejected / withdrawn / expired / displaced, so its flag stays as it
was (normally NULL). From then on:
- `_plan_push` skips the entry (`_refused_as_is`: same binding, same revision) - a cancelled entry's revision does not change again;
- `flagged_events` lists only entries with a flag and a live state, so the screen never shows it;
- the run ends `state = ok` (the refusal is no longer a connection failure).

Scenario: a booking is cancelled in Arx; Graph answers the DELETE with 400 or 409 (a transient conflict, a malformed id after a
mailbox move). Before this row the connection went to "error" and the delete was tried again on every run. Now it is tried once, the
connection shows "ok", and the outside calendar keeps showing the room as booked for good. The only trace is one audit row.

Fix: do not isolate a refused DELETE for good. Either keep the old behaviour for `op == "delete"` (the run fails, visibly), or retry
it with a bound (for example at most once a day, by `sync_error.at`) and show it: a row in the flagged list for gone entries with a
pending outside copy, or the count on the connection card (`rep["refused"]` is already there but nothing renders it).

### R6RB-02 (medium, CONFIRMED) - `unsynced` floods the decision list
Row `pilot/CAL-BILL-2580` at `34d167c2c`: `services/calendar_sync_store.py` `mark_unsynced` :81-86 (called by `drop_binding` and
`remove_connection`), `flagged_events` :120 (`ORDER BY starts_at LIMIT 500`), `routers/calendar_sync.py` :435-448,
`frontend/src/screens/system-calendar-sync.ts` :302-306.

`mark_unsynced` sets `sync_flag = 'unsynced'` on every live entry the binding imported - no time filter. Each instance of an outside
series is its own imported entry (the pull window is 30 days back and, for Graph, 400 days ahead), so one daily series is about 430
entries. Consequences, all read in the code:
- the flagged list is the first 500 flagged entries of ALL calendars by start time: the past `unsynced` entries come first and push
  real `conflict` / `deleted_external` / `push_failed` entries (later in time) off the list - they can then not be resolved from the
  screen at all;
- the list offers only one "keep" / "cancel" per entry (no bulk action); the count badge shows up to 500;
- the event drawer of each such entry shows the red "flagged for a decision" note and points at Settings > Calendar connections, a
  screen that needs `calendar.connect` at the installation - a calendar manager without it sees the note and cannot act on it;
- an existing `conflict` flag on an imported entry is overwritten by `unsynced`.
Re-binding clears the mark only for entries the provider still lists; switching the binding to export-only never clears it.

Fix: mark only entries that still matter (`ends_at >= now`), keep `unsynced` out of the 500 cap (list the decision flags first, or
return it as its own group with a count), and give the group one "keep all / cancel all" action. Consider not using `sync_flag` for
it at all (a separate marker column), since the re-link in `_relink_import` matches by `source` / `source_ref` and does not need the
flag.

### R6RB-03 (medium, CONFIRMED) - FE5-2580 and FIX-FE4-2572 conflict in meaning, not only in text
Rows `pilot/FE5-2580` at `7248fd41f` and `pilot/FIX-FE4-2572` at `206d98269`. Trial merge: three conflicted files -
`frontend/src/screens/water/page-meters.ts`, `frontend/src/screens/water/page-usage.ts`, `frontend/src/water/ui.ts`
(`api/water.ts`, `shell/nav.ts`, `electricity/meter-card.ts`, both water i18n files merge by themselves). `docs/changes/FE5-2580.md`
calls the overlap "textual only"; it is not:

1. `page-meters.ts` (the trap - it is OUTSIDE the conflict markers). FE4 changed the first-load block to
   `this.rules = viewerNight(cfg, waterAccess().night); this.night = await nightFlows(meters, this.rules, waterAccess().zone)`.
   FE5 (:123) added, after the block, `this.night = await nightFlows(meters, this.rules);` for every refresh. That line merges
   cleanly and runs AFTER FE4's call, without the zone (`zone` is optional, so it compiles). The night flow shown is then computed
   for the browser's night window again - exactly what FE4-03 fixed - and no test of either row fails on it. It must become
   `nightFlows(meters, this.rules, waterAccess().zone)`, and FE4's call inside the `if` should go (one call).
   FE5's side of the conflicted block also restores `this.rules = cfg.rules`, which would undo FE4-08 (`viewerNight`): keep FE4's.
2. `page-usage.ts` `usageBars` (FE5 :46-64). FE4 rewrote the function to the installation zone (`zonedParts`, `zonedDayKey`,
   `inNight(d, rules, zone)`, `rules` may be null, a fifth parameter `zone`); FE5 rewrote the same lines with `d.getHours()`,
   `dayKey(d)`, `e.d.getDate()` (the browser's zone) to add the gap logic. Taking either side loses a fix. The merge has to keep
   FE4's zone functions and add FE5's `addHour` / `isGapDay` / `partialNote` / `gap` to them (the day and month come from
   `zonedParts`, not from a `Date` kept in the bucket; the title without a night share when `rules` is null).
3. `page-usage.ts` leak days (FE5 :177). FE4: `zonedDayKey(new Date(e.opened_at), waterZone())`, kind `night_flow` only. FE5:
   `dayKey(...)` in the browser's zone, kinds from `LEAK_EVENT_KINDS`. The result must be FE4's key with FE5's kinds - otherwise the
   bars are keyed by the installation's day and the leak days by the browser's day, and a remote viewer sees the red day one off or
   not at all.
4. The import line of `page-usage.ts` (FE4 dropped `DEFAULT_RULES` / `LeakRules`, FE5 still uses them) and of `water/ui.ts`
   (`zonedUntil` next to `chartBandX, chartLtr`): keep both sets, minus what the merged `usageBars` no longer uses.

Fix: FE5 is rebased onto the train only after FIX-FE4-2572 is in, by hand along the four points, and its specs
(`unit-fe5-2580*.spec.ts`) get one case with a viewer zone different from the installation's.

### R6RB-04 (medium, PLAUSIBLE) - "free" is Google's default for all-day entries
Row `pilot/CAL-BILL-2580` at `34d167c2c`: `services/calendar_sync/google.py` `_busy` :82-91, `engine._not_busy` :527-539.

`_busy` reads `transparency = transparent` as "occupies no time"; `_not_busy` then skips the import and removes an entry imported
earlier (`_external_delete`: the Arx copy is cancelled, its rooms released, audit `calendar.sync.cancel`). Google Calendar's own
interface creates all-day entries as "Free" unless the person changes it. For a room or resource calendar an all-day entry is often a
closure ("hall closed", "renovation"): after this row it is not imported, and the copies imported under 2.57 disappear from Arx on
their next change or on the next full listing - without a flag and with an audit row that does not say why.
Not confirmed by reading: the provider default is from Google's product behaviour, not from this repository. The same question
applies, weaker, to iCal feeds that write `TRANSP:TRANSPARENT` on all-day entries (holiday feeds do).

Fix (owner decision, one of): (a) apply the rule to timed entries only and keep all-day entries as before; (b) keep the rule but never
REMOVE an entry imported earlier because it turned "free" (only skip new ones); (c) a per-binding switch "import free entries too".
In any case the cancel audit should carry `reason = not_busy`.

### R6RB-05 (low, PLAUSIBLE) - a patch does not bring a deleted Google entry back
Row `pilot/CAL-BILL-2580` at `34d167c2c`: `google.py` `to_patch` :122-136, `push` :213-221.

The update path relies on 404 / 410 to notice that the entry is gone at Google and insert it again. Google keeps a deleted event as
`status: cancelled` and can answer an update with 200. With the former PUT the full body (no `status`) reset it to confirmed; the
PATCH sends only Arx's fields, so the event can stay cancelled while Arx stores the etag and counts it as published. It matters most
on export-only bindings (no pull tells Arx the entry was deleted outside).
Fix: read `status` of the answer - `cancelled` = fall through to the insert (as for 404 / 410) - or send `"status": "confirmed"` in
`to_patch`. One line in the lab list (delete in Google, edit in Arx, the entry is visible again).

### R6RB-06 (low, CONFIRMED) - the refusal record can outlive its flag
Row `pilot/CAL-BILL-2580` at `34d167c2c`, `engine.py`: `_flag_collisions` :602-610 and `refresh_flags` :613-621 write `sync_flag`
without looking at `sync_error`; `resolve_flag` :739-741 clears `sync_error` only when the flag it resolves is `push_failed`;
`_refused_as_is` :691-693 looks at `sync_error` alone.

Scenario: an Arx entry is refused (`push_failed` + `sync_error`); a later pull imports an entry that collides with it -
`_flag_collisions` sets `conflict`; the administrator presses "keep" (or the collision goes away and `refresh_flags` clears it). The
flag is NULL, `sync_error` is still there with the same revision: `_plan_push` skips the entry on every run and nothing shows why.
The reverse also loses information: `_mark_refused` (:703) overwrites a `conflict` flag with `push_failed`.
Fix: make `_refused_as_is` require `sync_flag == 'push_failed'` as well, or clear `sync_error` in every statement that rewrites
`sync_flag` (a small helper), and do not downgrade `conflict` to `push_failed`.
Related, same cause: rolling back to 2.57 code and "keeping" such an entry there clears the flag but not the column, so the entry
stays unpublished after rolling forward again. The migration itself is safe to leave in place (additive, nullable, `_refusal` reads a
missing column as "none").

### R6RB-07 (low, CONFIRMED) - one interrupted send counts twice
Row `pilot/CAL-BILL-2580` at `34d167c2c`, `services/tickets/outbox.py`: `hold` :645 (new, in the transaction of the claim),
`recover_after_restart` :541-552 with `gate.record` :547 (unchanged).

Before this row the ledger row was written after the send, so a row found `sending` after a restart had none and the recovery added
it. Now `hold` writes it together with the claim (both are committed before the provider call, or the recovery would not see
`sending`), and the recovery adds a second one. Each interrupted WhatsApp row then uses two slots of the hourly / daily caps and,
for a code, two of the per-recipient code limit.
Fix: drop the `gate.record` call from `recover_after_restart` (the held row already counts), and say so in its docstring.

### R6RB-08 (low, CONFIRMED) - every `provider_error` is read as "this entry"
Row `pilot/CAL-BILL-2580` at `34d167c2c`: `engine.py` `EVENT_REFUSALS` :644, `_exec` :654-665; `rest.py` :97 (any other status),
`google.py` / `microsoft.py` `push` (`SyncError(code="provider_error")` when a 2xx create has no `id`).

- A 4xx that concerns the calendar or the request shape (not one entry) now marks every entry of the binding `push_failed`, one audit
  row each, while the connection reads "ok" - the opposite of the old failure mode, and noisier to clean up (see R6RB-02 for the
  list).
- A create that the provider accepted but answered without an id is recorded as refused; "keep" sends a second POST: a duplicate
  outside that Arx cannot see.
Fix: stop the run as a connection failure when the same code refuses more than a few entries in one run (or all of them); raise a
different code (`provider_answer_unreadable`) for the no-id case so it is not isolated as a refusal.

### R6RB-09 (low, CONFIRMED) - the Graph marker listing is unbounded and fails open at its cap
Row `pilot/CAL-BILL-2580` at `34d167c2c`, `microsoft.py` `_markers` :208-230.

The listing asks `/me/calendars/{id}/events` with `$select=id` and the expanded property, no filter: every event of the calendar's
whole history, 200 per page, on every full listing (a new binding, a lost token, and each relist the train's CU3-11 / CU4-13 logic
asks for). At 60 pages it returns what it has (:230) - Arx entries beyond the cap come back without their marker and are imported and
published a second time. The docstring of the same function says "duplicates are never the fallback".
Interplay with the train (`17560e5f2`, `engine._apply_pull`): an entry this row does not import (CU4-07) is unmapped, so its deletion
outside is an "unknown removed item" and asks for a full relist when the calendar holds a series - each such relist now also pays for
this listing.
Fix: ask only for events that carry the marker
(`$filter=singleValueExtendedProperties/Any(ep: ep/id eq '<marker>' and ep/value ne null)`), and raise `too_many_pages` at the cap as
`_pages` does (the pull fails, nothing is applied).

### R6RB-10 (low, CONFIRMED) - a series check that is skipped is skipped for good
Row `pilot/CAL-BILL-2580` at `34d167c2c`, `google.py` `_series_gone` :193-209.

Only the first `SERIES_CHECKS` (10) masters of one incremental pull are read; a check that raises `SyncError` is passed over. The
next sync token is stored all the same, so those cancelled instances never come again: a deleted series beyond the tenth (a cleaned-up
calendar) or behind a transient 5xx stays in Arx until an unrelated full listing. The comment says "the next full listing still
tells", but nothing asks for one.
Fix: when masters are left unchecked, return the result without a next token for this pull (or set the train's `relist_pending`), so
the remainder is looked at again.

### R6RB-11 (low, CONFIRMED) - FE5-01 fixed one of the two calendar settings gates
Row `pilot/FE5-2580` at `7248fd41f`: `smplwise_vms/backend/smplwise/routers/calendar.py` :114 (fixed),
`routers/calendar_attendees.py` :291 (not touched: `"can_configure": model.PERM_CONFIGURE in held`, held = anywhere) with its PUT at
:298 (`require(conn, principal, model.PERM_CONFIGURE, INSTALLATION)`); consumer `frontend/src/screens/system-calendars.ts` :292
(`attCanEdit`) next to :467 (`canEdit`).

A holder of `calendar.configure` below the installation now sees the main calendar settings read-only and the attendee settings on
the same screen editable; saving them is refused with 403 and a denied audit row - the very case FE5-01 describes.
Fix: the same expression as `calendar.py:114` at `calendar_attendees.py:291`, and one more assertion in `test_fe5_2580.py`.

### R6RB-12 (low, CONFIRMED) - a changed meaning without its ADR entry
Row `pilot/FE5-2580` at `7248fd41f`: `routers/calendar.py` :113-114; `docs/architecture/ADR-015-pilot-contract-lock.md` :34-35
("a removed or renamed route or field, or a changed meaning, requires a new ADR entry").

`can_configure` of `GET /calendar/settings` meant "holds calendar.configure anywhere" and now means "holds it at the installation".
The door-windows half of the same finding was done additively (`can.calendar`, default False); this half narrows an existing field.
Both in-repository consumers (`system-calendars.ts:467`, `system-calendar-sync.ts:177`) gate writes that ask installation scope, so
the new value is the right one for them and nothing regresses - but the row adds no ADR / `DECISIONS.md` entry and the change note
does not name it as a contract change.
Fix: one entry in `docs/architecture/DECISIONS.md` (or the ADR-015 log) naming the field and the reason; or keep the old field and add
`can_configure_installation`, as was done for door windows.

### R6RB-13 (low, CONFIRMED) - no way left to unlink through the screen
Row `pilot/CAL-MINE-SPECS-2580` at `394a9dcba`: `frontend/src/screens/system-calendar-sync.ts` :279 (`c.mine !== false`),
`frontend/src/calendars/connect-dialogs.ts` :309-314 and :322-324 (the same dialog lists the linked calendars with "remove"),
`routers/calendar_sync.py` `put_binding` (removal branch: calendar role `edit` only, no `_own`).

The "link calendar" button opens the one dialog that also removes a link. With `mine: false` the button is gone, so a person who
manages a calendar that is linked through someone else's connection (an administrator's, or a link made before FIX-CALENDAR-2570)
cannot unlink it any more, although the server allows exactly that.
Fix: when `mine === false` and the connection has a binding to a calendar the caller can edit, keep the button and open the dialog
without the "add" form (the list with "remove" only); or put "remove link" on the calendar rows of the card.

## Per row

### pilot/CAL-BILL-2580 (`34d167c2c`)
- verified: CU4-04 (pruned opening: display only, consumption unchanged), CU4-09 (422 instead of 500), CU4-17 (water amount = the
  bill's rounding; VAT rate text; exact multipliers), CU4-08 (all-day EXDATE), CU4-15 (service days), CU4-16 for the six direct
  senders, CU4-01 re-link by `source_ref`, CU4-02 for pushes of live entries, CU4-03 for up to 10 series per pull.
- incomplete: R6RB-01 (refused delete), R6RB-07 (restart recovery not adapted to `hold`), R6RB-09 (marker listing at its cap),
  R6RB-10 (unchecked masters); the wire field `reason` of a `push_failed` entry is sent but the list does not render it (the change
  note says it does).
- regression: R6RB-02 (the decision list after an unbind), R6RB-04 (plausible: all-day "free" entries), R6RB-05 (plausible: patch of
  a deleted entry), R6RB-06, R6RB-08.
- conflict: with the train head `17560e5f2` three files - `calendar_sync/engine.py`, `calendar_sync/microsoft.py`,
  `calendar_sync_store.py` (FIX-CAL3-2571 is in the train now). All three are "keep both" as its change note says, with two points to
  get right: `microsoft.to_ext` must keep the train's `home_tz` parameter and `home.key` AND this row's `busy=_busy(item)`, and the
  pull must call `to_ext(i, binding.tz or "UTC")` and then `with_markers`; `drop_binding` keeps the train's sync-memory delete and
  this row's `mark_unsynced`. No conflict with `pilot/CAL-MINE-SPECS-2580` or `pilot/FE5-2580` (they touch other hunks of
  `system-calendar-sync.ts`, `routers/calendar_sync.py`, `wire/calendar_sync.py`, the generated wire file).
- migration `0228_cal_sync_error.sql`: one nullable column, additive, no backfill, safe to leave on a rollback. 0228 is free on the
  train (last: 0227); `pilot/FIX-WA3-2572` carries 0229 and no other `origin` 2.57 / 2.58 branch carries 0228 at review time - check
  again at the cut.

### pilot/CAL-MINE-SPECS-2580 (`394a9dcba`)
- verified: `mine` is the same rule as `_own` (owner or system administrator), additive and optional on the wire, sent by every
  route that answers a connection; the frontend treats a missing field as before.
- incomplete: R6RB-13. The change note lists `test_fixture_job.py` as NOT_RUN after the two specs were flipped to `"gate": true`
  (the last commit `394a9dcba` edits that test): it has to be run before the row joins a train.
- regression: none found in product code. Gate risk to weigh: two specs that were unstable join the release gate on the evidence of
  5 green runs of the group.
- conflict: none with the train head, none with the other two rows. History holds five `wip` commits (squash at the train's choice).

### pilot/FE5-2580 (`7248fd41f`)
- verified: FE5-02, FE5-03, FE5-04, FE5-05, FE5-06 (leak events by kind: the route takes `kind` and `limit <= 1000`, its `summary`
  is not filtered by kind so the open-alerts badge stays right), FE5-07 (`<html dir>` is set by `ui-lang-boot.ts`), the two hrefs in
  `INSTALLATION_ONLY_HREFS` (every route of both routers asks installation scope), `can.calendar` with the fallback for an older
  server.
- incomplete: R6RB-11 (attendee settings), R6RB-12 (ADR entry). Pixel baselines of the English charts are NOT_RUN in its note.
- regression: none on its own base.
- conflict: R6RB-03 with `pilot/FIX-FE4-2572` (three files, one silent semantic regression outside the markers). Clean against the
  train head as long as FIX-FE4-2572 is not in it.

## Checked and fine
- Money, CAL-BILL: `water_billing._amount_like_bill` repeats `_line` exactly (quantity to 3 places, per component, amount and VAT each
  to agorot, `rate / 100`, inclusive mode without a second VAT); `energy_consumption._measured_before` only changes the opening
  anchor's kind - `pieces_wh` and the totals are computed before it and are not touched; the store answers `wh = None` for a window
  with no bucket, so a meter added during the period keeps `first_reading`; `edge_needs_intervals` is raised for both bill kinds and
  the automatic pass gets a code instead of `internal`.
- Formula text arithmetic (`decShift`): the server writes multipliers with `format(d.normalize(), "f")`, never in exponent form, so
  the regex always matches what comes back.
- Pacing: `reserve` checks and writes in one write transaction (`DbSendLedger.atomic`) or under the lock (memory ledger); the request
  paths (`send_test`, the temperature link) write on the caller's connection, which is committed by `unlocked` before the provider
  call; `release` runs only for `not may_have_left`. No sender is left on `check` + `record` (the outbox uses `check` + `hold` in its
  own transaction).
- Time zones, CAL-BILL: `transit.service_days` uses the provider's zone for both edges and bounds the list at four days; an empty
  neighbour day is asked again after 10 minutes of monotonic time.
- Additive API: `CalSyncFlag.reason`, `CalSyncConnection.mine`, `DwCan.calendar` are optional with defaults; the new `sync_flag`
  values (`unsynced`, `push_failed`) ride on a field typed `str | None` - an older frontend shows them with the "deleted outside"
  wording (cosmetic, only during a staggered update).
- `_series_gone` emits `ExtDeletion(sid, sid)`: both the row's and the train's `_apply_pull` read `series_uid == ext_uid` as the
  series itself, and the train's CU3-11 relist test (`not ch.series_uid`) does not fire for it.
- The new tests of all three rows assert on behaviour that their notes report failing at the base (14 + 13 of the CAL-BILL backend
  tests, 14 of 14 FE5 frontend specs, 3 of 3 FE5 backend tests, 4 of 4 CAL-MINE page checks); none was found that cannot fail.
  Not re-run here.

## Join advice (for the 2.58 cut)
- `pilot/CAL-MINE-SPECS-2580`: may join as it is; R6RB-13 can follow as a small fix; run `test_fixture_job.py` first.
- `pilot/FE5-2580`: must NOT be merged as it is once `pilot/FIX-FE4-2572` is in the train - rebase by hand per R6RB-03; R6RB-11 and
  R6RB-12 are one line each and belong in the same rebase.
- `pilot/CAL-BILL-2580`: must NOT join as it is - it no longer merges into the train (three conflicts) and R6RB-01 and R6RB-02 should
  be fixed in the row first; R6RB-04 needs the owner's choice (a / b / c) before the row ships; the provider-dependent items
  (R6RB-04, R6RB-05, R6RB-09) join its lab list.
