# DEEP-REVIEW-2572 - COMMS-UTILITIES, fourth pass (id prefix `CU4`)

Fourth deep review pass (night / morning 29.11), area COMMS-UTILITIES. One reviewer, read-only, no sub-reviewers.

- Reviewed source: `efd6909e6` (`origin/release/2570-train`). `B` = `smplwise_vms/backend/smplwise`, `F` = `frontend/src`.
- Job 1 (about 70 %): the "still not covered" list of `DEEP-REVIEW-2571-COMMS-UTILITIES.md` section 6, money / units / time zones first:
  the time-of-use engine and everything a bill reads (`energy_tou.py`, `energy_calendar.py`, `energy_periods.py`, `energy_pricing.py`,
  `energy_formula.py`, `energy_consumption.py`, `energy_provider.py`, `energy_counter.py`, the read half of `energy_store.py`,
  `compute` / `compute_tou` / `period_kwh` / `compute_history` in `energy_billing.py`, `auto_generate` in `bill_ledger.py`), the water
  bill computation, the Google and Microsoft adapters against the providers' public documentation (from knowledge - no network in
  this task), the transit service day, the WhatsApp pacer's other senders.
- Job 2 (about 30 %): the diffs of `pilot/FIX-CAL3-2571` (`20d8bac88`) and `pilot/FIX-UTIL3-2571` (`39787dd1c`) against the train
  head, read end to end (backend whole; frontend: the replacement dialogs, notice TV, alarm / elevator stale marks, water pages).
- Findings of `DEEP-REVIEW-2560 / 2570 / 2571-COMMS-UTILITIES.md` are not repeated. Where a finding continues an earlier PLAUSIBLE one,
  it says so.
- No product code was changed. No test was run (section 4).

## 1. Summary

| Id | Severity | Title | file:line (at `efd6909e6` unless a branch is named) |
|---|---|---|---|
| CU4-01 | medium | Binding a calendar again (after an unbind or a removed connection) imports every provider entry a second time; on Microsoft it also doubles Arx's own entries on both sides (the Arx marker is never asked for) | `B/services/calendar_sync/engine.py:473-492`; `microsoft.py:62-65`, `:162-164`; `B/services/calendar_sync_store.py:80-83`; `B/routers/calendar_sync.py:399-403`, `:423-424` |
| CU4-02 | medium (the Graph trigger PLAUSIBLE) | One entry the provider refuses for good stops every later push of that connection, on every run | `B/services/calendar_sync/engine.py:284-296`, `:582`; `microsoft.py:86` |
| CU4-03 | medium (PLAUSIBLE) | A series deleted in Google Calendar never reaches Arx through the incremental pull (the Google twin of CU3-11; the FIX-CAL3 rule does not cover it) | `B/services/calendar_sync/google.py:58-60`, `:125`; `engine.py:382-384` |
| CU4-04 | medium | A bill computed or corrected after the raw readings of its start were pruned states "the opening reading is the first reading captured ... consumption before it was not measured and not billed" - false; with the lowest allowed raw retention every bill does | `B/services/energy_consumption.py:136-146`; `energy_provider.py:435-449`; `energy_store.py:610-618`; `energy_billing.py:806-816`; `water_billing.py:653-655` |
| CU4-05 | low | Google push replaces the whole event (PUT): guests, reminders, a meeting link or a colour added in Google are wiped by the next Arx edit | `B/services/calendar_sync/google.py:155` |
| CU4-06 | low (PLAUSIBLE) | Microsoft all-day entries are read as instants in UTC: imported 02:00-02:00 local; the echo of an Arx all-day entry can shift the Arx entry itself | `B/services/calendar_sync/microsoft.py:27`, `:32-44`, `:67`; `engine.py:501-502` |
| CU4-07 | low | Imports count "free", declined and working-location entries as busy blocks (room collision flags) | `B/services/calendar_sync/google.py:54-73`; `microsoft.py:47-68`; `ics.py` (`one`) |
| CU4-08 | low (PLAUSIBLE) | Google export of an all-day series writes its excluded dates as timed EXDATEs | `B/services/calendar_sync/google.py:90-95` |
| CU4-09 | low | A fixed-price bill whose window has a non-midnight edge older than the quarter-hour retention ends in an unhandled `ValueError` (HTTP 500; the automatic pass records `internal` for ever) | `B/services/energy_store.py:533-537`; `energy_consumption.py` (`meter_window`); `energy_billing.py:853-854` (TOU catches it at `:1011-1015`); `water_billing.py:619` |
| CU4-10 | low | FIX-UTIL3 (CU3-03): the 24-hour undo of a replaced meter's final reading is refused as "already billed" in the usual case (the meter was silent since before the last bill's period end) | branch `39787dd1c`: `B/services/energy_calibration.py:401-404`; `B/routers/water.py:691-697` |
| CU4-11 | low | FIX-UTIL3 (CU3-03) regression: a meter silent for longer than the raw retention (90 days) loses the consumption of its last gap at the replacement (the final reading is only "kept for comparison") | branch `39787dd1c`: `B/services/energy_store.py:286-289` |
| CU4-12 | low | FIX-UTIL3 (CU3-08): on the home screen ONE failed read disables arm / disarm, and nothing retries the read on a timer | branch `39787dd1c`: `F/home/home-alarm.ts:150`; `F/home/sw-home.ts:358-369` |
| CU4-13 | low | FIX-CAL3 (CU3-11): every removed item Arx does not know - its own deletions echoed back included - forces a full listing at the next pull | branch `20d8bac88`: `B/services/calendar_sync/engine.py:429-430` |
| CU4-14 | low | FIX-CAL3 (CU3-05): the "unknown zone" warning writes an audit row at every pull of a feed whose text changes on every download | branch `20d8bac88`: `B/services/calendar_sync/engine.py` (`_apply_pull`, the `calendar.sync.warning` audit); `ics.py` (`IcsInAdapter.pull`) |
| CU4-15 | low (PLAUSIBLE) | Bus times around local midnight: only one day's stop ids are asked, so rides of the other service day are missing for about an hour | `B/services/transit/provider.py:54-59` |
| CU4-16 | low | WhatsApp pacing (CU3-29, now confirmed): none of the four senders reserves its slot before sending, and each draws its own jitter | `B/services/tickets/outbox.py:628`, `:652`; `notify_whatsapp.py:741`, `:757`; `temperature_whatsapp.py:434`, `:442`; `insights_delivery.py:373`, `:385` |
| CU4-17 | low | Small money / display items (water "amount so far", VAT shown without decimals, formula multiplier rounded to 6 decimals, a fixed zone in the new `todayInZone`) | `B/services/water_billing.py:737`; `F/electricity/elec-wizard.ts:330`; `F/electricity/elec-formula.ts:49`, `:77`; branch `39787dd1c` `F/water/billing-format.ts:80` |

Counts: critical 0, high 0, medium 4 (2 of them PLAUSIBLE in the provider's behaviour), low 13 (3 PLAUSIBLE). No confirmation test was run
(section 4); every finding rests on reading the path end to end, and the provider behaviour is quoted from the public API
documentation from memory.

## 2. Findings

### CU4-01 (medium) - binding the same calendar again doubles the entries

`drop_binding` (`calendar_sync_store.py:80-83`; called by the unbind route and when the connection is removed) deletes the binding and
its map rows only. The imported rows (`kind = 'external'`, `state = 'confirmed'`, `source_ref` = the provider id) stay in the Arx
calendar, and the provider keeps what Arx pushed. Binding the same external calendar again starts with a full listing:

- every provider entry has no map row and no Arx marker, so `_external_upsert` inserts it as a NEW external row (`engine.py:473-492`);
  nothing looks for an existing row with the same `source_ref`. Each imported entry is now in the Arx calendar twice (the old copy is
  tied to nothing: it is never updated and never removed when the provider's entry is deleted), and `_flag_collisions` flags the pairs.
  This holds for Google, Microsoft and an iCal feed.
- Arx's own entries: Google returns the private `arx_id`, so they are re-linked. The Microsoft pull never asks for the extended property
  (`microsoft.py:162-164` sends only the two dates; Graph returns `singleValueExtendedProperties` only when the request expands them,
  and `calendarView/delta` accepts no `$expand`), so `to_ext` (`:62-65`) never finds the marker. Every entry Arx had pushed comes back
  as a new external row, and the push plan then POSTs every Arx entry again (no map row): doubled in Arx AND in Outlook.

Scenario: the owner removes the Outlook connection because of an authorisation problem, connects again and binds the room calendar
two-way as before. All bookings appear twice in Arx (flagged as collisions) and twice in Outlook; the copies in Arx never go away.

Fix: on a binding's first full listing, re-link an unmapped provider entry to an existing row of that calendar with the same
`source` / `source_ref` instead of inserting; for Microsoft, read the markers once with a non-delta listing
(`/events?$expand=singleValueExtendedProperties($filter=id eq '<ARX_PROP>')`) before the first apply, or keep the old map rows on unbind
(marked orphaned) and re-attach them when the same external calendar is bound again. Decide what an unbind does with imported rows
(cancel them, or keep them with a visible "no longer synchronised" mark). Confirmed by reading; not run.

### CU4-02 (medium) - one refused push blocks all later pushes

`_plan_push` orders the operations by event id (`engine.py:582`); the push loop stops at the first `SyncError` (`:290-296`), records
what went out and fails the connection with back-off. Nothing marks the refused operation, so the next run plans the same list and
stops at the same entry: every entry that sorts after it is never published, for as long as the provider refuses the one before it.
The connection shows `error / provider_error`; nothing names the entry.

A refusal that never heals, from the public Graph documentation: `recurrence()` turns `FREQ=MONTHLY;BYMONTHDAY=-1` ("the last day of
the month", accepted by `recurrence.parse_rule`) into `absoluteMonthly` with `dayOfMonth = -1` (`microsoft.py:86`); Graph's
`dayOfMonth` is 1-31, so the request is answered 400 (PLAUSIBLE - not sent in this task). `sends_series` of FIX-CAL3 answers True for
this rule (a pattern exists), so the "first instance only" path does not catch it either. Any other permanent 4xx (an entry the account
may not change, a body the provider rejects) has the same effect.

Fix: per-operation failure handling - a 4xx that is not rate / auth / quota is recorded on the entry (a `push_error` flag with the
code, shown on the entry and in the sync report) and the loop goes on; map BYMONTHDAY=-1 to Graph's `relativeMonthly` with
`index: last` + all seven days, or send the first instance only.

### CU4-03 (medium, PLAUSIBLE) - a series deleted in Google Calendar stays alive in Arx

The pull uses `singleEvents=true` and `showDeleted=true` (`google.py:125`). Google's `events.list` documentation: with both set, only
single instances of deleted events are returned, not the underlying recurring event. Deleting a whole series in Google therefore
arrives as cancelled instances, each naming `recurringEventId`; `to_ext` makes `ExtDeletion(uid, series)` (`:58-60`), and `_apply_pull`
treats each as "ONE occurrence removed outside Arx; the series stays" (`engine.py:382-384`). The Arx series and its rooms stay
confirmed until a full listing (410 / lost token), which may be months away. FIX-CAL3's relist rule (CU3-11) only triggers for a removed
item WITHOUT a series id, so Google is not covered. Unproven: Google's exact answer (no network in this task).

Fix: when a cancelled instance of a mapped series arrives, ask for the master once (`events.get`: `status = cancelled` -> the series is
gone) or schedule a full listing of that binding, like the CU3-11 rule.

### CU4-04 (medium) - a false "first reading / not billed" statement on a late or corrected bill

`meter_window` asks `reading_at(w_start)` for the opening reading. `reading_at` reads the RAW readings only
(`energy_store.reading_around`, `:610-618`), which are pruned after `energy.raw_retention_days` (default 90, minimum 7;
`energy_sampler.py:161`; water the same, `water_sampler.py:156`). The energy itself comes from the quarter-hour buckets (26 months).
When the raw rows around the window start are gone, `before` is None and `after` is the oldest raw row still kept; if that row lies
inside the window, `energy_consumption.py:139-144` takes it as `first_reading` - "the meter's first stored reading lies inside the
window (a meter added during the period)". The bill then:

- prints the opening reading at that instant and the note `opening_first_reading`: "... is the first reading captured by the system, at
  <date>. Consumption before it was not measured and not billed" (`energy_billing.py:809-811`, `water_billing.py:653-655`), although the
  bill does charge the consumption from the period start (the buckets are complete);
- adds `reading_difference` ("differs from the difference of the readings because of a calibration or a manual reading",
  `energy_billing.py:812-816`), which is not the reason.

Scenarios: (1) default settings, a two-month period 1.8-1.10, corrected on 15.12 (a customer disputes it): raw rows before 16.9 are
gone, so the corrected bill - the document sent in a dispute - says the consumption before 16.9 was not billed, while the amount
includes it. A manual bill made late for an old period is the same. (2) Raw retention set to its minimum of 7 days: EVERY monthly bill
(computed 6 hours after the period end) carries the statement. Older than the retention altogether: both readings are empty and the
note is `opening_unknown` ("a manager can type it"). The money is right in all cases; the sealed document says something false about it.

Fix: tell a real first reading from a pruned one - the meter's counter life started before the window (`energy_meter_epochs.started_at`),
or the daily / quarter-hour data covers time before the "first" raw row -> kind `none` with a note of its own ("the readings of this
period are no longer kept; the consumption is the measured quarter-hour data"), no `reading_difference`; or keep the raw rows nearest
to each period boundary of an account (two rows per meter and period) out of the prune.

### CU4-05 (low) - Google push is a full replace

`push` updates with `PUT .../events/<id>` (`google.py:155`). Google's `events.update` has no patch semantics: fields missing from the
body are cleared. The body holds title, notes, place, times, the marker and the rule only, so guests, reminders, a conference link,
colour, visibility and "free / busy" set in Google on an Arx entry disappear at the next change in Arx (also when only the room
changed). On a two-way binding people do add guests in Google. Fix: `PATCH` (`events.patch`) with the same body.

### CU4-06 (low, PLAUSIBLE) - Microsoft all-day entries

The pull asks for `outlook.timezone="UTC"` (`microsoft.py:27`) and `_when` reads `start.dateTime` as an instant (`:32-44`); `isAllDay`
is only passed on (`:67`). Graph returns an all-day event at midnight of the zone it answers in, so (by the documentation's examples)
an all-day entry arrives as 00:00-00:00 "UTC" and is stored as 02:00-02:00 Israel time (03:00 in summer) with `all_day = 1`: the first
hours of the next day are occupied and the collision flags follow. For a MAPPED Arx all-day entry whose etag differs from the one the
POST returned, the non-series update at `engine.py:501-502` overwrites `starts_at` / `ends_at` of the Arx entry with those values.
FIX-CAL3 fixed the same thing for iCal only (an all-day date is a date in the installation's zone). Unproven: Graph's exact value for
an all-day event under `Prefer: UTC`. Fix: when `isAllDay`, take the DATE part and build local midnights of the calendar's zone, as
`google._parse_when` and the fixed `ics._when` do.

### CU4-07 (low) - free, declined and working-location entries become busy blocks

Neither adapter reads `transparency` / `showAs`, the owner's `responseStatus`, or Google's `eventType` (`workingLocation`,
`outOfOffice`, `focusTime`, `birthday` are returned by default); the iCal reader ignores `TRANSP`. A personal calendar bound for import
brings a daily all-day "home / office" entry and every declined invitation as confirmed external entries, with collision flags against
real bookings. Fix: skip (or import unflagged) entries that are free / transparent, declined by the calendar's owner, or of a
non-default Google event type.

### CU4-08 (low, PLAUSIBLE) - excluded dates of an all-day series (Google)

`to_body` writes every exclusion as `EXDATE;TZID=<zone>:YYYYMMDDTHHMMSS` (`google.py:90-95`), also when the event's start is a `date`.
RFC 5545 wants `EXDATE;VALUE=DATE:YYYYMMDD` for an all-day series; Google either refuses the rule (then see CU4-02) or ignores the
exclusion (the cancelled day stays in Google). Unproven which. Fix: `VALUE=DATE` when `ev.all_day`.

### CU4-09 (low) - an old window with a non-midnight edge

`EnergyStore.consumption` answers from the daily totals when the range starts before the quarter-hour retention, and raises
`ValueError("edge_not_day_aligned")` unless both edges are local midnights of the SITE zone (`energy_store.py:533-537`). A bill window
has other edges when it carries a late report (`carried_from`), is a correction capped at the successor's start (`stop_at`), or when
the account's zone differs from the site's. `compute_tou` turns the error into 422 `tou_needs_interval_data`; the fixed-price path
(`energy_billing.py:853-854`) and the water path (`water_billing.py:619`) do not: the route answers 500 and the automatic pass stores
`internal` and retries daily for ever. Reached only for periods older than the retention (26 months by default, 3 at the minimum).
Fix: catch it in `compute` (both media) and answer 422 with the TOU text's fixed-price wording.

### CU4-10 (low) - the undo of a replacement's final reading (FIX-UTIL3)

`undo_reading` refuses when `billed_until(meter) > span_from` (branch `energy_calibration.py:401-404`; water `routers/water.py:691-697`).
`billed_until` is the END of the last sealed bill's window, not the point up to which that bill billed the meter. The usual replacement
story is a meter that stopped reporting: silent since 20.3, the March bill sealed on 1.4 (it billed the meter up to 20.3 and says so),
replaced on 5.4 with a typed final reading. The span starts on 20.3 < 1.4, so the promised 24-hour undo answers "already billed" although
no bill contains that energy, and a wrong final reading that passed the checks cannot be taken back. (The same rule already applied to
manual readings; the replacement is where it bites.) Fix: compare with the meter's own end point in the last sealed bill
(`meters[].end.at` of its snapshot), which is what `carried_from` uses.

### CU4-11 (low) - a meter silent longer than the raw retention (FIX-UTIL3 regression)

`_plan_final` adds energy only when the newest raw row before the replacement equals the cursor (branch `energy_store.py:286-289`).
The cursor row of a meter that stopped more than `raw_retention_days` ago has been pruned, so `prev` is None, the plan is
`record / counter_events`, nothing is added, and the preview says "kept for comparison only (no clear last reading)". Before the fix
`final - last` was added. The consumption between the last report and the replacement is then never billed (the new counter life
starts clean). A workaround exists (type a manual reading first: the open-gap path uses the cursor alone), but nothing tells the
operator. Fix: accept `prev is None` when the cursor is older than the oldest raw row kept (the cap and the outlier check still apply).

### CU4-12 (low) - home alarm: one failed read disables the buttons (FIX-UTIL3)

The fix disables arm and disarm on the home screen while `panelsRead === 'error'` (branch `home-alarm.ts:150`) and sets that state
after ONE failed read or `sync.connected === false` (branch `sw-home.ts:358-369`). The full alarm screen waits for two missed polls and
polls every 15 s; the home screen has no timer for `loadPanels` - it runs at load, after a pushed alarm change and inside the general
refresh. A wall panel whose one read failed on a quiet evening keeps "arm" disabled until something else changes. Fix: retry
`loadPanels` on a short timer while the state is `error`; use the same two-miss rule as the full screen.

### CU4-13, CU4-14 (low) - FIX-CAL3 costs

- CU4-13: `relist` is set for every removed item that names no series and has no map row whenever the binding holds an Arx series
  (branch `engine.py:429-430`), and the sync token is then dropped. Graph reports `@removed` for anything deleted in the calendar,
  including the events Arx itself just deleted there (their map rows are gone by then) and other people's entries in a shared
  calendar. On a lively calendar most pulls become full listings (up to 60 pages, and each runs the "not listed = gone" pass). Fix:
  remember the ids Arx deleted for one cycle, and relist at most once per N hours per binding.
- CU4-14: `calendar.sync.warning` is audited on every apply with warnings (branch `engine.py`, `_apply_pull`). An iCal feed is applied
  whenever its text differs from the last download; Google's feeds stamp `DTSTAMP` with the download time, so the text differs every
  poll. A feed with one unknown zone name writes an audit row every poll for ever. Fix: audit when the set of warnings changes.

### CU4-15 (low, PLAUSIBLE) - bus times around midnight

`ScheduledProvider.arrivals` resolves the stop ids of ONE local day, the day of the window start (`transit/provider.py:54-59`; the
module says the ids are a daily snapshot). Before midnight the rides of the next service day inside the window are not asked for;
after midnight the late rides of the previous day are dropped at 00:00. Unproven against Stride's data (no network). Fix: when the
window crosses local midnight, or in the first hour of a day, ask with the ids of both days.

### CU4-16 (low) - WhatsApp pacing is check-then-record in every sender

CU3-29 left open whether the tickets outbox records before sending. It does not: `tickets/outbox.py:628` checks and `:652` records
after the send, like the notification worker, the temperature report and the insights delivery. The four run on different threads
with their own `PacingGate` (own jitter draw), so two of them can pass the minimum gap in the same second and the per-hour cap can be
exceeded by the number of senders. Fix: one reservation step (insert the ledger row inside the write transaction that checks, remove
it when the send provably did not leave).

### CU4-17 (low) - small money / display items

- `water_billing.account_status` multiplies the volume by a unit price already rounded to agorot (`:737` through `_inc_vat`): an
  "amount so far" of 100 m3 can be 0.5 ILS off the bill's own rounding (display only).
- `elec-wizard.ts:330` prints the VAT rate with `toFixed(0)`: 17.5 % reads "18%".
- `elec-formula.ts:49`, `:77` round a typed multiplier to 6 decimals through a float: 0.0000125 is saved as 0.000013 without a word.
- FIX-UTIL3's `todayInZone` (branch `F/water/billing-format.ts:80`) fixes the UTC date with a constant `Asia/Jerusalem`, not the
  installation's or the account's zone.

## 3. The third-review fix rows

| Row | Item | Verdict |
|---|---|---|
| FIX-CAL3-2571 (`20d8bac88`) | CU3-01 series re-linked from one instance | fix verified (the series id is marked listed after the upsert) |
| | CU3-02 series sent as its first instance | fix verified (`sends_series`; judged by the first instance; a missing stand-in flags, never cancels). Not covered: a rule Graph has a pattern for but refuses - CU4-02 |
| | CU3-05 iCal zones, floating times, all-day dates | fix verified for iCal (Windows names, quoted TZID, installation zone, unknown names reported). Cost: CU4-14. The same all-day reading on Microsoft is open: CU4-06 |
| | CU3-11 series deleted in Outlook | fix verified for Graph (unknown removed item -> full listing). Cost: CU4-13. Google is not covered: CU4-03 |
| | CU3-12 known link never replaced | fix verified. Note: "an instance id of the same series" is recognised by Google's `<series>_<time>` id form; on Microsoft the branch is never reached (no marker - CU4-01) |
| | CU3-13 pause during a run | fix verified (state re-read after every pull, in the apply and before every push; what went out is recorded) |
| FIX-UTIL3-2571 (`39787dd1c`) | CU3-03 final reading: cap, preview, confirm, undo | fix verified for both media (cap inside the store transaction, outlier / recent-reset warnings need `confirm`, the reading is undoable). Incomplete at two edges: CU4-10 (undo refused in the usual dead-meter case), CU4-11 (meter silent past the raw retention) |
| | CU3-04 void + new bill | fix verified (a fresh draft is capped at the sealed successor's per-meter start; water uses the same function) |
| | CU3-06 report coverage | fix verified. Note: the printed "from" date is cut from the UTC text, so an instant between local midnight and 02:00 / 03:00 prints the day before |
| | CU3-07 TV bus-times chain | fix verified (`finally` + back-off to 5 minutes) |
| | CU3-08 stale alarm / elevator state | fix verified on the full screens; home screen: CU4-12 |
| | CU3-09 insights claim | fix verified (`claimed` -> `unknown_outcome` committed right before the hand-over; stale claims requeued; one send per row, so the conditional step cannot strand a second message) |
| | CU3-10, CU3-14, CU3-16 | fix verified |
| | CU3-24 | only the "retired meters in the monthly total" part; Fahrenheit sensors, zero-length feed events and UNTIL in UTC stay open |
| | CU3-34 .. CU3-37 | fix verified (CU3-35 with a constant zone: CU4-17) |

Not in either row (still open from the third pass, not re-reviewed here): CU3-15, CU3-17 .. CU3-23, CU3-25 .. CU3-32, CU3-38 .. CU3-42.

## 4. Tests

**NOT_RUN.** Nothing was executed on the PC (brief). On the runner a full release gate of `release/2570-train` was running with about
2 GB available and five other slot-B jobs already waiting (slot B needs 6 GB while a gate runs); a job of this review could not have
started inside the 45 minutes the brief allows, so none was queued and nothing was left on the runner. Suggested confirmations for the
fix rows that take these findings:

| Finding | Test |
|---|---|
| CU4-01 | `test_calendar_sync_fix_2570.py` fixtures: import two provider entries, drop the binding, bind again, sync -> assert 2 external rows (today 4); Microsoft: push one Arx entry, drop, bind, sync with a `Scripted` listing without the marker -> assert no external copy and no second POST |
| CU4-02 | `FakeAdapter` failing the first of three planned pushes with `SyncError(code="provider_error")` on every run -> assert the other two are pushed |
| CU4-04 | the store with raw rows pruned up to the middle of the window and full quarter-hour data -> assert no `opening_first_reading` / `reading_difference` note |
| CU4-09 | a fixed-price account, `interval_floor` after the window, a carried start that is not a midnight -> assert 422, not an exception |
| CU4-10, CU4-11 | `test_util3_replace_2571.py`: a meter silent across a sealed period end -> replace with a final reading -> undo within 24 h is accepted; a cursor older than every raw row -> the plan is `allocation` |

## 5. Checked and fine

- Time-of-use classification: cut at UTC quarter hours, each piece classified by its local wall-clock start in the account's zone; the
  spring day has no 02:00 pieces and the autumn day both copies; a range across midnight is split inside the same date (documented);
  a date that is both a weekday and a holiday / eve takes the more restful day type; 29 February follows 28 February; every band that can
  occur in a season must have a price; prices are Decimal with 4 places.
- Hebrew calendar arithmetic (elapsed days, year-length correction, month lengths, Independence Day moves for Friday / Saturday /
  Monday) matches the reference algorithm; eves that fall on a holiday keep the holiday; the calendar in force is sealed into the
  snapshot (`special_days`).
- Rounding: half-up; kWh 2 places and m3 3 places per line, money 2, VAT per line, totals are sums of rounded lines; `inc_vat` derives
  the base from the rounded total; a period is split at every price / VAT date that lies strictly inside it.
- Allocation: `bucket_split` is exact on the cumulative line (parts add up to the span); edge buckets are prorated with exact
  numerators; calibrated windows are rounded on the running sum (no drift over hundreds of segments); daily rows use the day's real
  length (23 / 25 h).
- Carry-over: a meter is billed up to its last report, the next bill starts there; carried energy takes the band of its own time and the
  first piece's prices (by design - when a price rose on the period boundary the late part is charged at the new price; worth a line in
  the bill note); a correction keeps the original's end points when a successor exists.
- Automatic generation: the run row is written with the draft; the write re-checks the run row and the account revision; a failing
  period backs off to daily and is audited once per reason; periods before the account existed are skipped.
- Formula: linear and homogeneous only; division by a meter and a bare constant are refused; Decimal with 34 digits.
- Units: Wh / kWh / MWh factors; water in micro-litres per unit (gallon and cubic foot exact to 1e-7); the water replacement dialog
  types m3 and sends litres (x 1000) to a field named `_l`.
- Google adapter: `timeMin` only on the first listing and the sync token alone afterwards (the documented pattern); an all-day `date` is
  read at local midnight of the calendar's zone; 410 -> full listing.
- Transit: every instant is UTC end to end; `hm` is made on the server in the installation's zone.

## 6. Still not covered (honest)

- Calendar: nothing was sent to Google or Graph - CU4-02, 03, 06, 08 rest on the public documentation from memory; the lifetime of a
  Graph `calendarView/delta` state and its fixed date window; whether Google returns as many instances as an endless daily series has
  (`singleEvents=true` without `timeMax`, 40 pages of 250); `oauth.py` and `credentials.py` beyond the earlier passes.
- Electricity screens: `elec-bill-page.ts`, `elec-bill-paper.ts`, `elec-bill-create.ts`, `meter-readings.ts`, `elec-tou-editor.ts`
  were only grep-sampled for number handling; the VAT / business part of `elec-settings.ts` not read.
- Water: `water_meters_store.py`, `water_billing_store.py`, `water_runtime.py`, `water_alerts.py`; the screens `page-usage`,
  `page-alerts`, `page-customers`, `page-meters`; the slow-response race in the bill page noted by the third pass.
- The write half of `energy_store.py` beyond the replacement paths (`apply`, the manual-reading re-split) and `energy_backup.py` /
  `import_file`.
- Notice board: designs, `transit-view.ts`, `tv-logic.ts`, all CSS (whether the stale marks are visible in every style).
- Alarm: `alarm_store.py`, the zones list and styles of `security-alarm.ts`, `system-alarm.ts`.
- WhatsApp: `wiskey_wa_queue.py`, `tickets/phone_verify.py`, `tickets/messaging.py` beyond the pacer.
- Temperature: `temperature_explain.py`, `temperature_defrost.py`, `temperature_report_link*.py`. Insights: `insights_generator.py`,
  the PDF engine. Elevators: `elevators/model.ts`, `elevator-alerts.ts`, `history-press.ts`, `home-widget.ts`.
- Transit: `transit_realtime/model.py`, `engine.py`, `transit/digest.py` beyond the date handling.
- The frontend unit specs and the backend tests of the two fix rows were read for coverage only, not run.
