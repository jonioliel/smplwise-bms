# DEEP-REVIEW-2573 - COMMS-UTILITIES, fifth pass (id prefix `CU5`)

Fifth deep review pass (29.11), area COMMS-UTILITIES. One reviewer, read-only, no sub-reviewers.

- Reviewed source: `c8b659df9` (`origin/release/2570-train`). `B` = `smplwise_vms/backend/smplwise`, `F` = `frontend/src`.
  `pilot/FIX-CAL3-2571` and `pilot/FIX-UTIL3-2571` are NOT merged into this head; nothing below depends on them.
- Scope: the "still not covered" list of `DEEP-REVIEW-2572-COMMS-UTILITIES.md` section 6, money / units / time zones first: the write
  half of `energy_store.py` (`apply`, the manual-reading plans and their undo, the prune, `import_daily` / `import_file`) and
  `energy_backup.py`; `water_meters_store.py`, `water_billing_store.py`, `water_runtime.py`, `water_alerts.py`; `alarm_store.py`;
  `wiskey_wa_queue.py` with its router; `tickets/phone_verify.py`; `temperature_defrost.py`, `temperature_explain.py`,
  `temperature_report_link.py`; `insights_generator.py`; `transit_realtime/*`, `transit/digest.py`; the screens
  `elec-bill-page.ts`, `elec-bill-create.ts`, `elec-format.ts`, `meter-readings.ts` (logic), `screens/water/page-usage.ts`,
  `page-alerts.ts`, `water/meter-card.ts` (dialogs), `api/water.ts`; `elevators/model.ts`, `home-widget.ts`, `history-press.ts`;
  `notice-tv/tv-logic.ts` (time and network part).
- Findings of `DEEP-REVIEW-2560 / 2570 / 2571 / 2572-COMMS-UTILITIES.md` are not repeated (CU4-04 and CU3-31 are named where a new
  finding builds on them). The queue-mode record that waits for a browser is WA3-14 of the WisKey area and is not repeated.
- No product code was changed. Tests: section 3 (CU5-01 confirmed on the runner; everything else by reading).

## 1. Summary

| Id | Severity | Title | file:line at `c8b659df9` |
|---|---|---|---|
| CU5-01 | high | A typed reading older than the raw-reading retention is taken for a reading "before the meter's first reading": its consumption is added ON TOP of the measured quarter-hour data (billed twice); the bill page offers exactly this entry; after the next hourly prune it cannot be undone | `B/services/energy_store.py:298-300`, `:315-328`, `:380-386`, `:403-414`, `:636`; `B/services/energy_calibration.py:341-342`; `B/routers/water.py:581`; `F/electricity/elec-bill-page.ts:195-201`, `:208-222`, `:340` |
| CU5-02 | medium | Water leak rules read consumption that was SPREAD over a reporting gap as measured flow: after a meter / platform outage across the night a normal morning raises "flow through the whole night" (critical, passes quiet hours) | `B/services/water_runtime.py:225-226`, `:229-251`, `:345-350`; `B/services/energy_counter.py:103-108` |
| CU5-03 | medium (PLAUSIBLE - depends on the meter) | The night rule needs EVERY quarter hour above the threshold: a meter that counts in 10-litre pulses, or a source that updates hourly, never fires it for a real leak | `B/services/water_runtime.py:236-245`; `B/services/water_alerts.py:55-56` |
| CU5-04 | low | Restore: the default backup carries daily totals only, but a bill inside the quarter-hour retention reads the quarter-hour data only - after a restore the open period is billed from the restore on; a "replace" restore on the same box overwrites the backup day's full total with its partial one | `B/services/energy_backup.py:96-102`; `B/services/energy_store.py:481-483`, `:705-723`; `B/services/energy_provider.py:332-335` |
| CU5-05 | low | The meter-id cache keeps an id whose insert was rolled back: after a failed history restore (or a failed poll with a new meter) series are written under an id that is not in `meter_map`; after a restart two meters can swap or share history | `B/services/energy_store.py:145-160`, `:741-746`; `B/services/energy_backup.py:91-102` |
| CU5-06 | low | Every read of a finished, rate-limited WisKey template job feeds the slowdown into Arx's send budget again (level + 1, the end re-anchored at "now") | `B/routers/access_control_wa_queue.py:260-265`; `B/services/wa_pacing.py:765-772` |
| CU5-07 | low (PLAUSIBLE) | Defrost windows are minutes of the LOCAL clock: after each clock change a learned window stays an hour off for two days and then disappears for about three; a confirmed window stays an hour off for good | `B/services/temperature_defrost.py:97-98`, `:106`, `:140-141`, `:176` |
| CU5-08 | low | A bus more than 15 minutes late leaves the board while it is still on its way | `B/services/transit/provider.py:102-103`; `B/services/transit_realtime/engine.py:127-128`; `model.py:81`; `B/services/transit/digest.py:155-157` |
| CU5-09 | low | Water usage screen: "compared with the previous period" for "today" compares midnight-to-now with the same number of hours BEFORE midnight; the daily average divides a partial last day by a whole day | `F/screens/water/page-usage.ts:32-42`, `:222`, `:243`; `B/routers/water.py:430-435` |
| CU5-10 | low | `lastNightWindow`: with a night window that crosses midnight, between midnight and the window's end the start is put in the future - the night-flow column is empty exactly during the window | `F/api/water.ts:125-137`, `:155-173` |
| CU5-11 | low | Elevators: the 24-hour bar gives every stretch at least 0.5 %, and the spoken / tooltip summary computes hours from those clamped shares - a busy elevator reads "in operation 24 hours" | `F/elevators/model.ts:143`, `:154-162` |
| CU5-12 | low | Elevators home widget set to "alerts only": while the list is stale every elevator is unknown, the list is empty and the card says "no alerts" | `F/elevators/model.ts:74`, `:214`; `F/elevators/home-widget.ts:109-110`, `:120` |
| CU5-13 | low | Small items: thousands / decimal comma in a typed reading; anchor day 29-31; the electricity bill page has no guard against a slow earlier response; the water alerts list keeps the last rows without a mark when reads fail | `F/api/electricity-readings.ts:208-211`; `F/electricity/elec-format.ts:95-99` + `B/routers/energy_billing.py:84`; `F/electricity/elec-bill-page.ts:62-74`; `F/screens/water/page-alerts.ts:83-95` |

Counts: critical 0, high 1, medium 2 (1 PLAUSIBLE), low 10 (1 PLAUSIBLE).

## 2. Findings

### CU5-01 (high) - an old typed reading is billed on top of the measured data

`_plan_manual` decides what a typed reading does from the RAW readings around it (`_neighbours`, `energy_store.py:270-276`). Raw
readings are pruned after `energy.raw_retention_days` / `water.raw_retention_days` (default 90, minimum 7; `prune`, `:636`), while the
quarter-hour buckets - the data every bill is computed from - are kept 26 months. For a reading typed at an instant older than the
retention:

- `prev` (the last accepted raw row before it) is gone, `nxt` is the oldest raw row still kept;
- `:299-300` therefore takes the branch "a reading before the first reading of the counter life" and `_plan_head` (`:315-328`) answers
  `allocation / head_gap` whenever the typed value is not above `nxt`, the difference is under the power cap, and the instant is not
  before `billed_until` - all true for a correct reading of the real meter at the start of the newest unbilled period
  (`ts == billed_until` passes the `<`);
- `manual_reading` (`:380-386`) then ADDS `nxt.value - typed` over `[ts, nxt.ts]` to the quarter-hour buckets and the daily totals.
  Nothing checks that those buckets are empty. They already hold the same consumption, measured. It is now there twice.

The typed raw row itself lies before the prune line, so the next hourly prune deletes it; `undo_manual_reading` then answers `missing`
(`:412-414`) and the added energy can no longer be taken back through the product (the 24-hour undo is gone within the hour).

The bill page leads the manager into it. CU4-04 showed that a draft whose opening raw rows were pruned reports the meter's start as
`first_reading`. For exactly those meters `elec-bill-page.ts:195-201` draws the card "opening reading" with an "enter" button, and the
dialog (`:340`) says "what did the meter show on <period start> at 00:00 - the consumption from then until the first captured reading
will be added to the bill". `saveOpening` (`:208-222`) posts the reading at `period.start_utc` and recomputes the draft.

Scenarios:
1. Raw retention at its minimum of 7 days (a setting meant to save space): every monthly draft shows the card; typing the opening
   reading adds about 23 days of consumption a second time (period start to the oldest kept raw row).
2. Default 90 days: the first bill of an account for a custom range that starts more than 90 days back (a tenant who moved in four
   months ago; the move-in reading from the hand-over protocol is exactly what the manager types), or a regular two-month bill made a
   month late. Everything between the period start and "now - 90 days" is charged twice.
3. A meter in no account (`billed_until` None): any old paper reading typed in the meters screen for comparison doubles the history
   and the insights between that instant and the oldest kept raw row. Water takes the same path (`routers/water.py:581`).

A correction of a sealed bill is protected (the original still counts in `billed_until`); "void, then a new bill" is not when the
voided bill was the newest.

Fix: `head_gap` only when the store really has nothing before `nxt` - no bucket with `covered_s > 0` in `[ts, nxt.ts)`, or `nxt` is the
first reading of the counter life (the epoch's start / the meter's first daily row is not older than `nxt`). A reading older than the
oldest kept raw row whose span is already covered is `record` with a reason of its own ("the readings of that time are no longer
kept; the measured consumption stands"). The bill page must not offer the opening entry for a meter whose data covers the period
start (the CU4-04 fix decides this in one place). Keep manual-reading raw rows out of the prune while they can be undone.

### CU5-02 (medium) - a reporting gap across the night becomes a "night flow" alarm

`_buckets` (`water_runtime.py:225-226`) accepts every bucket with `covered_s > 0`; the bucket's `quality` (0 measured, 1 spread over a
longer gap, 4 manual) is read and dropped. `energy_counter.process` spreads the whole difference of two readings evenly over the gap,
however long (`_span`, `:103-108`), with full coverage. So after a silence the leak rules see a flat, never-zero flow in every bucket
of the gap:

- the meter (or its integration, or Home Assistant, or the add-on) is silent from 22:00 to 09:00, and 300 litres are used after
  06:00. At 09:00 the 300 litres are spread over the 11 hours = 27 L/h in every bucket, also in all 16 buckets of 01:00 - 05:00;
- `judge_night` (`:229-251`) finds `run == total` and `due >= we`, so `full` is true; `evaluate` (`:345-350`) opens the row at once as
  an ALARM ("the flow ran through the whole night window") - severity `critical`, which the module's quiet hours and mute do not hold
  by default, and the pipeline sends as a leak;
- a shorter silence inside the window (01:00 - 03:30, a washing machine before it) gives eight "flowing" buckets and a warning.

A nightly restart or backup of the host that keeps the meter away for the window is enough. The burst rule is the mirror case: a real
burst during a silence is averaged down and may never cross the threshold - that part cannot be recovered, but it should be said.

Fix: the night and abnormal rules take measured buckets only (`quality == 0`); a window that holds spread buckets is "not judged" for
that night (no row, or an `info` row "the meter did not report between ... and ..."), never an alarm. Show the same mark on the usage
chart.

### CU5-03 (medium, PLAUSIBLE) - the night rule and coarse meters

The rule counts consecutive quarter-hour buckets each at or above `night_min_lph` (default 6 L/h = 1.5 litres per bucket) and stops at
the first bucket below it (`:240-245`); it needs `night_min_intervals` (8) in a row. That only works for a meter that resolves about a
litre and reports at least every quarter hour:

- a pulse meter with 10 litres per pulse and a 20 L/h leak gives one pulse every 30 minutes: the buckets read 40, 0, 40, 0 L/h - the
  run never passes 1, no row, for any leak below 40 L/h (960 litres a day);
- a source that updates once an hour (cloud readers of utility meters) puts the hour's volume in one bucket and three zero heartbeat
  buckets after it - the same.

Whether the installation's meters are of this kind was not checked (no lab in this task) - hence PLAUSIBLE; nothing in the meter
form, the rules screen or the health checks says that the rule cannot work for a meter.

Fix: judge the window by volume and by "no still hour": the litres of each rolling hour of the window (four buckets) at or above the
threshold for `night_min_intervals / 4` hours; and state per meter, from its own history, the smallest step and the reporting
interval - a meter too coarse for the configured threshold is flagged in the rules screen.

### CU5-04 (low) - restore and the daily totals

- `energy.include_history_in_backup` is off by default, so an archive holds `energy/daily.json` only (`energy_backup.py:52-71`), and a
  restore runs `import_daily` (`:96-102`). `EnergyStore.consumption` chooses the source by the CLOCK (`start >= interval_floor`,
  `energy_store.py:481-483`; the floor is `now - 26 months`, `energy_provider.py:332-335`), not by what exists. After a restore on a
  new box the open period's bill therefore covers only the time since the restore (coverage "partial", opening "first reading");
  the restored daily totals of the same days are not used. The manager can type an opening reading (a true head gap here), but that
  adds the energy to the daily rows that the restore already filled (`_shift`, `:346-353`): the history charts then show those days
  twice. Water is the same (`water_backup.py`).
- A `replace` restore on the SAME box (taking the configuration back a week) runs `INSERT OR REPLACE` for every archived daily row
  (`:705-723`): the row of the backup day - written when the backup ran, a few hours into the day - replaces the complete one. Bills
  inside the retention are unaffected; the charts, the monthly totals and any bill older than the retention lose most of that day.

Fix: `import_daily` keeps the larger `covered_s` per row instead of replacing; inside the retention fall back to the daily totals
for whole local days that have no quarter-hour rows (source `daily`, said on the bill); a head-gap allocation skips days that carry
restored totals.

### CU5-05 (low) - the id cache and a rolled-back insert

`_mid` (`energy_store.py:145-160`) inserts the `meter_map` row inside the caller's transaction and stores the new id in `self._ids` at
once. When that transaction fails - `import_file` stops on an SQLite error halfway (`:741-762`; the error is caught in
`energy_backup.py:93-95`), or a poll's commit fails while a new meter is in it - the row is rolled back and the cache keeps the id.
`restore_from_zip` then goes straight on to `import_daily` (`:96-102`), which writes daily rows under ids that are in no
`meter_map` row; the sampler does the same for readings, cursor and buckets. `export_daily` joins `meter_map` and silently leaves these
meters out of every later backup. After the next restart `_mid` creates the rows afresh in the order the meters are first SEEN; the
ids were handed out in the archive's order - when the two orders differ, meter A continues on meter B's cursor and history.
Rare (it needs a failing transaction), but it corrupts billing data without a trace. Fix: put an id in the cache only after the
transaction that created it committed (or read it back with `SELECT` when a cached id is first used in a new connection).

### CU5-06 (low) - a job's slowdown is noted on every read

`_settle_message` (`access_control_wa_queue.py:252-267`) calls `note_wiskey_slowdown` whenever the job document carries a
`rate_limited` pacing outcome, BEFORE it checks that the message record is still pending (`:260-265`). `TemplateJobs.refresh` asks
WisKey on every GET, also for a finished job, and `WaPacer._step` (`wa_pacing.py:765-772`) raises the level and sets the end to
`now + delay` each time. Opening or polling the status of one rate-limited job keeps pushing the account's back-off forward (with
WisKey's `retry_after_s`: re-anchored at every read; without it: doubled up to 30 minutes), and that budget is shared by every other
WhatsApp message of the account. No screen polls this route today (no caller in `F`), so it needs an API client or a later screen.
Fix: note the slowdown only in the call that settles the record (inside the `r[0] == "pending"` branch).

### CU5-07 (low, PLAUSIBLE) - defrost windows and the clock change

An episode's place in the day is its LOCAL start minute (`temperature_defrost.py:97-98`) and a window is stored as `start_min` of the
local clock (`:140-141`). A refrigeration controller runs its defrost on its own timer; most have no summer-time rule (not checked
against the installation's units - PLAUSIBLE). After a clock change the cycles sit one hour away in local time:

- learned windows: the seven-day history splits into two clusters; `need` is `max(3, ceil(0.6 x 7)) = 5` days (`:106`). For the first
  two days the OLD cluster still has five days: the window stays, one hour off - the real defrost raises alerts and the old hour is
  suppressed. On days three and four neither cluster reaches five: `none_found`, the learned windows are deleted (`:176`) and every
  defrost alerts. From day five the new hour is learned.
- confirmed windows never move (`:174`, `:178-183`): they suppress the wrong hour until someone edits them, and the alert texts and
  the "explain" answer keep calling a real excursion at the old hour a defrost (score 85, `temperature_explain.py:104-111`).

Fix: keep learned and confirmed windows as UTC minutes with the zone offset they were learned at, and re-base them when the offset
changes (or cluster on UTC minutes); lower `need` to the days actually available since the last offset change.

### CU5-08 (low) - a very late bus disappears

`RealtimeProvider.arrivals` asks for planned rows from `now - lookback_s` (`provider.py:102-103`; 900 s, `model.py:81`), and the engine
asks the position source only for rides planned inside the same look-back (`engine.py:127-128`). A bus planned 20 minutes ago that the
position feed still shows on its way has no row at all; one planned 10 minutes ago whose estimate is "stale" falls back to its
planned time and is dropped as past (`digest.py:155-157`). The board then shows the next ride of that line, and the people at the stop
see a bus the screen does not know. Fix: a look-back that follows the data (keep a ride while its newest position is before the stop
and younger than `stale_s`), and keep a row whose estimate exists but is stale as "late, last seen N minutes ago" instead of dropping
it at its planned time.

### CU5-09 (low) - water usage: the comparison and the average

`rangeBounds('today')` is midnight to now (`page-usage.ts:32-34`); the route answers `previous_litres` for the span of equal length
that ENDS at the range start (`routers/water.py:430-435`). At 09:00 the tile "compared with the previous period" (`:222`) and the
column of every meter compare 00:00 - 09:00 of today with 15:00 - 24:00 of yesterday - a large minus every morning and a plus every
evening, with no meaning. "Previous month" compares a calendar month with the same number of days before it, not with the month
before. The "daily average" tile (`:243`) divides the 7 / 30-day total by 7 / 30 although the last day is only as long as today so far.
Fix: for "today" compare with yesterday up to the same hour; for the month ranges compare calendar months; divide by the elapsed days
(with the fraction of today).

### CU5-10 (low) - the last night window across midnight

`lastNightWindow` (`api/water.ts:125-137`) steps back a day only when `nowMin < f && !(t < f && nowMin < t)`. With a window that
crosses midnight (22:00 - 05:00) at 03:00 the second term is false, so the day is not stepped back: `from` is TODAY 22:00 (in the
future) and `to` is cut to now - a reversed range. `nightFlows` (`:155-173`) asks the series for it, gets an error or nothing, and
the "night flow" column of the usage and meters screens is empty from midnight until the window ends; the value is also cached for
ten minutes. The default window (01:00 - 05:00) is not affected. No unit spec covers the function. Fix: step back a day whenever
`nowMin < f` (for a crossing window too: after midnight the window in force started yesterday).

### CU5-11 (low) - the 24-hour bar of an elevator

`barOf` gives every stretch `Math.max(0.5, share)` (`model.ts:143`) so that a short one stays visible, and `barSummary` (`:154-162`)
turns those clamped shares back into hours (`pct x 24 / 100`). Each stretch counts as at least 7.2 minutes: an elevator with 200
short rides in a day reads "in operation 24 hours, waiting 20 hours" in the tooltip and to a screen reader (the sum is above 24),
and the shares of the bar itself add up to more than 100 %. Fix: keep the real share next to the drawn one and sum the real one.

### CU5-12 (low) - "alerts only" and a stale list

With the home widget's filter `alerts`, `widgetView` lists only fire service / fault / out of service (`model.ts:74`, `:214`). While
the list is stale every elevator is shown as unknown, so the list is empty and the card prints "no alerts"
(`home-widget.ts:109-110`; in the one-card-per-elevator mode `:120` shows nothing else at all). A wall panel that lost the server keeps
saying "no alerts" for the elevators. Fix: an unknown state counts as listed under the alerts filter, or the empty text becomes
"the state is not known" while stale.

### CU5-13 (low) - small items

- `parseReading` (`api/electricity-readings.ts:208-211`) removes a comma followed by exactly three digits and treats any other comma
  as the decimal mark: "1234,567" (a meter with three decimals, typed with a decimal comma) becomes 1,234,567 kWh. The plans mostly
  catch it (`implausible` / `outside_counter`), and the preview shows the number, but the reading is stored a thousand times too
  large as a comparison reading. Fix: refuse a single comma with three digits after a group longer than three digits, or show the
  parsed value in words next to the field.
- The account API accepts `period_anchor_day` 1-31 (`routers/energy_billing.py:84`; the server clamps to the month's last day), the
  wizard allows 1-28, and the client's `periodContaining` builds the day key from the raw number (`elec-format.ts:95-99`): for an
  account made through the API with day 31 the create-bill dialog shows invalid dates and sends "current period" as an invalid range.
- `elec-bill-page.ts:62-74`: `load()` has no sequence guard; moving from bill A to bill B while A is still loading can leave A's bill
  under B's address (the confirm dialogs do show A's own number and total, so nothing is issued blind).
- `page-alerts.ts:83-95`: when the 30-second read fails after a good one the old rows stay with no mark - a new leak alert is not
  shown and nothing says the list is old (the same family as CU3-08, for water).

## 3. Tests

Nothing was executed on the PC (brief). One confirmation ran on the runner in slot B (job `p2571q_cu_headgap2.sh`, plain Python, no
pytest; the backend package of `c8b659df9` unpacked into memory because the runner's disk was full - see the note below; the job, its
output and the unpacked source were removed afterwards).

**CU5-01 - CONFIRMED on the runner.** A temporary store with forty days of quarter-hour readings (250 Wh per step), raw rows pruned
to seven days, then one CORRECT typed reading thirty days back (`billed_until` at that same instant):

```
PLAN allocation head_gap
BEFORE_WH 960000 AFTER_WH 1512000 ADDED_WH 552000
UNDO_AFTER_PRUNE missing
FINAL_WH 1512000
```

The store held 960 kWh for the forty days; the typed reading added 552 kWh - exactly the 23 days between it and the oldest kept raw
row, which were already measured; after the next prune the undo answers `missing` and the total stays 1,512 kWh.

Operational note for the lead (not a product finding): at 06:45 UTC on 29.11 the runner's root file system had 767 MB free (100 %
used); `git worktree add` of the train failed there with "No space left on device". Jobs that check out a tree or write reports will
fail the same way until space is freed.

| Finding | Status | Suggested test |
|---|---|---|
| CU5-01 | CONFIRMED (runner, output above) | the script above as a pytest: assert the plan is `record`, the consumption unchanged |
| CU5-02 | NOT_RUN (confirmed by reading) | `test_water_alerts*`: one span of 11 hours across the window with 300 L -> assert no `night_flow` row |
| CU5-03 | NOT_RUN (PLAUSIBLE) | buckets 10 L, 0, 10 L, 0 ... through the window -> assert a row opens |
| CU5-04 | NOT_RUN | restore with `daily.json` only, then `consumption` of a whole restored day inside the retention -> assert the daily total; `import_daily(replace=True)` with a smaller `covered_s` -> assert the row is kept |
| CU5-05 | NOT_RUN | `import_file` with an archive whose `readings` table has a NULL value, then `import_daily` -> assert every written `meter_id` is in `meter_map` |
| CU5-06 | NOT_RUN | two GETs of a terminal job with `pacing_outcome` -> assert one `note_slowdown` |
| CU5-07 | NOT_RUN (PLAUSIBLE) | `learn` with episodes at 03:00 for five days and 04:00 for two -> assert what is suppressed on each day |
| CU5-08 | NOT_RUN | a ride planned 20 minutes ago with a fresh position before the stop -> assert the row is kept |
| CU5-10 | NOT_RUN | `lastNightWindow({night_from:'22:00', night_to:'05:00'}, 03:00)` -> assert `from` is yesterday 22:00 |
| CU5-11, CU5-12 | NOT_RUN | unit specs of `barSummary` (200 half-minute stretches) and `widgetView` (stale, filter `alerts`) |

## 4. Checked and fine

- `apply`: one transaction per poll; at most one raw row a minute plus the quarter-hour heartbeat; the cursor moves only with an
  accepted reading; a daily row is keyed by the local date of the bucket start with the day's real length (23 / 25 hours).
- Manual readings inside the raw retention: an open gap needs 30 minutes of silence, no held reading, a value above the cursor and
  under the cap; a closed gap is re-split with the same sum, never across a counter event, never before `billed_until`; the undo
  re-checks the neighbours and is one transaction; a failed insert in the main database undoes the store change.
- The prune keeps the quarter-hour ranges of open drafts; batches release the write gate; `import_file` reads the archive read-only,
  allow-listed tables and columns, only meters of the restored database, a newer schema is refused.
- Water alert settings: every number is range-checked; an empty night window is refused; the routing is mirrored on the notification
  policy with the `water` recipients rule; a row is one notification (dedupe key = the row), held rows are sent when the hold ends
  while the condition lasts; the night window is built per local date (23 / 25-hour nights are right); the abnormal rule compares the
  same weekday and needs 90 % covered baseline days.
- Phone verification: six digits derived from the row id, stored as a keyed hash bound to the number; ten minutes, single use, five
  wrong guesses, one live code per row; caps per row, number, actor and installation; uniform refusals; a changed number kills the
  code; a staff member's number can only be verified by that person, and a manager's mark on a staff row needs `system.configure`.
- WisKey queue: nothing is sent unless the join selects the command now; the attempt row is written before any hand-over; an
  exception after the record is `unknown`, never `not_sent`; a job of another person answers 404.
- `alarm_store.py`: plain statements, no code or PIN passes through it.
- Temperature explanation: every factor names its evidence; a moment without an excursion takes its side from the reading against
  the band's middle; the windows are built in the site zone; nothing is asked from a device.
- Generator runs (`insights_generator.py`): a run crossing a month is counted in the month it started and its hours are clipped; a
  pass gap above five minutes closes the run at the last time it was seen.
- Transit real-time: all instants are UTC; a join that would give a delay above three hours is refused; an overdue stale estimate is
  not trusted; one fetch per stop per interval with single flight and back-off; the digest makes the local clock text on the server.
- Notice TV logic: the clock fields come from the board's zone through `Intl`; the dim window may cross midnight; a 404 never ends the
  polling. (The take-over on the TV's own clock is CU3-31.)
- Electricity bill page and paper: they print the snapshot, compute no number; instants are shown in the snapshot's zone.

## 5. Still not covered (honest)

- `tickets/messaging.py` beyond its outline (only the send-hours and time-zone calls were located, not read end to end);
  `temperature_report_link_wa.py`; the insights PDF engine.
- Electricity: `elec-bill-paper.ts` below the meters table, `elec-tou-editor.ts`, the VAT / business part of `elec-settings.ts`,
  the dialogs of `meter-readings.ts` after the preview call.
- Water: `page-customers.ts`, `page-meters.ts`, `page-settings.ts`, `page-accounts.ts`, `page-bills.ts` were only scanned for number
  handling; the slow-response race in the water bill page is still unproven.
- Notice board: the ten designs and all CSS (whether the stale marks are visible in every style), `transit-view.ts`,
  `transit-logic.ts`, `hx-engine.ts`, `skin-board.ts`.
- Alarm: the zones list and styles of `security-alarm.ts`; `system-alarm.ts` beyond its save paths.
- Elevators: `elevator-alerts.ts`, `elevator-settings.ts`, `styles.ts`.
- Transit: `mot_siri.py` is unverified against the live feed by its own header and was read for structure only; nothing was sent
  to Stride. CU5-03 and CU5-07 rest on the usual behaviour of meters and controllers, not on the installation's devices.
