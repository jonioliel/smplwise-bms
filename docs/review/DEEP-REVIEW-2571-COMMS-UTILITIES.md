# DEEP-REVIEW-2571 - COMMS-UTILITIES, third pass (id prefix `CU3`)

Third deep review pass (night 28-29.11), area COMMS-UTILITIES (area 6 of `docs/review/FINAL-REVIEW-PLAN-2560.md`).

- Reviewed source: `39135709a` (the 2.57 train with all rows), read-only. `B` = `smplwise_vms/backend/smplwise`, `F` = `frontend/src`.
- Job 1 (about 60 %): every hunk of `git diff 6ea807b2e..39135709a` in the area's paths, read with its callers by the lead reviewer:
  FIX-COMMS-2570, FIX-CALENDAR-2570, FIX-UTIL-A-2570, FIX-UTIL-B-2570 and the mail parts of FIX-CORE2-2570.
- Job 2 (about 40 %): the "still not covered" list of `DEEP-REVIEW-2570-COMMS-UTILITIES.md`, read by three read-only sub-reviewers
  (alarm + WhatsApp + elevators; calendar feed / Microsoft mapping, temperature, insights, maintenance, readiness, bill PDF, meter
  replacement; notice TV, electricity / water / alarm / elevator screens, transit). The lead re-read the code path of every medium
  finding they reported (stated per finding where the re-read was partial).
- Findings of `DEEP-REVIEW-2560-COMMS-UTILITIES.md` (CU-01..04) and `DEEP-REVIEW-2570-COMMS-UTILITIES.md` (CU2-01..33) are not repeated.
- No product code was changed. Confirmation tests were written and queued but NOT_RUN (section 4).

## 1. Summary

| Id | Severity | Title | file:line |
|---|---|---|---|
| CU3-01 | medium | New in 2.57: a series re-linked from ONE listed instance is judged "not listed" in the same full listing and cancelled | `B/services/calendar_sync/engine.py:380-387`, `:393-396`, `:444-459` |
| CU3-02 | medium | CU2-01 fix incomplete: a series that lives at the provider as one plain event (Graph "first instance only") is cancelled by a full re-sync once that event is older than the window | `B/services/calendar_sync/engine.py:403-427`; `microsoft.py:71-89` |
| CU3-03 | medium | Meter replacement: the typed "final reading" becomes billable quantity with no plausibility cap and no undo (electricity and water) | `B/services/energy_store.py:243-265`; `B/routers/energy_meters.py:251-272`; `B/routers/water.py:332-348` |
| CU3-04 | medium | Void + new bill for the same period bills the "carried" quantity twice (electricity and water) | `B/services/bill_ledger.py:114-125`, `:237-245`, `:320-330` |
| CU3-05 | medium | iCal import: an unknown TZID (Outlook zone names), floating times and all-day dates are read as UTC | `B/services/calendar_sync/ics.py:155-178`, `:193`, `:321-322` |
| CU3-06 | medium | Monthly building report: doors and waste sections silently cover only the last 30 days of state history | `B/services/building_report.py:75-94`, `:267-279`; `B/services/ha_history.py:15` |
| CU3-07 | medium | Notice TV: one non-200 answer stops the bus-times fetch chain | `F/notice-tv/main.ts:1403-1431` |
| CU3-08 | medium (alarm) / low (elevators) | Alarm and elevator screens show the last read as current when later reads fail; the alarm screens ignore the platform-link state | `F/screens/security-alarm.ts:1078-1094`; `F/api/alarm.ts:48`; `F/screens/infra-elevators.ts:198-206` |
| CU3-09 | low | CU2-19 fix trades a duplicate for a loss: a restart between the claim and the send leaves the monthly report "failed / unknown_outcome" and never sent | `B/services/insights_delivery.py:349-356`, `:531` |
| CU3-10 | low | CU2-05 fix: E02b says "the generator is not carrying" when the carrying state is unknown | `B/services/emergency/engine.py:193-199` |
| CU3-11 | low (PLAUSIBLE) | A series deleted in Outlook never reaches Arx through the incremental pull (removed occurrences carry no series id) | `B/services/calendar_sync/microsoft.py:51-52`; `engine.py:383-386` |
| CU3-12 | low (PLAUSIBLE) | The series re-link replaces a known link with a second copy's series id (the non-series path refuses exactly that) | `B/services/calendar_sync/engine.py:449-459` |
| CU3-13 | low | CU2-12 fix: a pause while a run is in flight keeps its state, but the run still applies its pull and sends its pushes | `B/services/calendar_sync/engine.py:268-303` |
| CU3-14 | low | CU-01 fix: an event told late carries no time - "generator started" / "mains restored" arrives up to 7 days later worded as now | `B/services/generator_alerts.py:384-397`, `:337-341` |
| CU3-15 | low (PLAUSIBLE) | CU2-21 fix: the bytes are removed in a background task, which by the framework's code runs before the request's commit | `B/routers/maintenance.py:124`, `:196` |
| CU3-16 | low | Backdated meter replacement (API only) is not guarded against issued bills and counts a stretch twice | `B/routers/energy_meters.py:257-259`; `B/routers/water.py:339-341`; `B/services/energy_store.py:253-265` |
| CU3-17 | low | Calendar sync: an unexpected adapter exception is not a failure state - no back-off, pushes of that run not recorded (sent again every minute) | `B/services/calendar_sync/engine.py:263`, `:293`; `microsoft.py:86`; `ics.py:172-176` |
| CU3-18 | low | Microsoft export of a series differs from what Arx shows (exclusions ignored, week start, month-end days, holiday skip) | `B/services/calendar_sync/microsoft.py:71-117` |
| CU3-19 | low | Door insight: a door window that ended normally no longer explains the openings made during it | `B/services/insights_doors.py:36`, `:69-77` |
| CU3-20 | low | Temperature statistics: the "switched off" mark is lost in the five-minute rollup (off minutes count as out of range in older ranges) | `B/services/temperature.py:651`, `:748` |
| CU3-21 | low | Temperature report by WhatsApp: no claim before the send (same class as CU2-19, not covered by its fix) | `B/services/temperature_whatsapp.py:639-688` |
| CU3-22 | low | iCal expansion walks day by day from DTSTART: an odd or hostile feed costs long CPU on the shared janitor thread | `B/services/calendar_sync/ics.py:301-305`; `B/services/calendar/recurrence.py:181-197` |
| CU3-23 | low | Readiness score: stale successes count for ever; the advice threshold includes the hand-over's own weight | `B/services/readiness.py:237-240`, `:399`, `:436` |
| CU3-24 | low | Small unit / parsing items (Fahrenheit sensors, zero-length feed events, UNTIL in UTC, retired meters in the monthly total) | `B/services/temperature.py:449-473`; `ics.py:261-286`; `building_report.py:141-147` |
| CU3-25 | low | Alarm: a typed code is counted as a wrong code when the service identity refuses the command before anything is sent | `B/routers/alarm.py:273-278`, `:480-484`, `:575-593` |
| CU3-26 | low | Alarm: administrators are told about a code lockout on only two of the five paths that can create one | `B/routers/alarm.py:297-322`, `:581`, `:722`, `:760` |
| CU3-27 | low | Music Assistant: the schema gate is skipped once any schema number is cached, a too-old one included | `B/services/ma_direct.py:493-503`, `:534` |
| CU3-28 | low (PLAUSIBLE) | Alarm remote rule treats "arm with the bypass set" as plain arming | `B/routers/alarm.py:543` |
| CU3-29 | low (PLAUSIBLE) | WhatsApp notification worker: the pacing check and the ledger record are not one step | `B/services/notify_whatsapp.py:741-757` |
| CU3-30 | low | Notice TV: an offline TV keeps rotating notices past their end time | `F/notice-tv/tv-logic.ts:321-325` |
| CU3-31 | low | Notice TV: the announcement overlay and the urgent take-over are judged on the TV's own clock | `F/notice-tv/main.ts:473`, `:750`, `:843`, `:1203` |
| CU3-32 | low | Notice TV: day-dependent text is drawn once (Hebrew date, "today / tomorrow", idle faces) | `F/notice-tv/main.ts:1176-1188`; `skin-board.ts:327-341`; `hx-engine.ts:233-248` |
| CU3-33 | low | Tariff structure editor shows two stray code-comment lines as visible text | `F/electricity/elec-tou-editor.ts:303`, `:317` |
| CU3-34 | low | CU2-08 fix: "the same price from an earlier date" is silently not saved | `F/electricity/tariff-edit.ts:36-39`, `:49-58` |
| CU3-35 | low | Water forms take "today" from the UTC date | `F/screens/water/page-settings.ts:123`; `page-accounts.ts:76-78` |
| CU3-36 | low | Water accounts tiles sum only the first 60 accounts and skip failed reads | `F/screens/water/page-accounts.ts:154`, `:361-363` |
| CU3-37 | low | Water meter card shows a failed read of alerts / manual readings as "none" | `F/water/meter-card.ts:86-100` |
| CU3-38 | low | Home personal-code change: a double tap sends the change twice (the second counts as a wrong code) | `F/home/home-alarm.ts:104-116` |
| CU3-39 | low | Alarm settings: "delete panel code" and "delete personal code" act on one tap | `F/screens/system-alarm.ts:306`, `:430` |
| CU3-40 | low (PLAUSIBLE) | Full alarm screen keeps the typed personal-code form after leaving the screen | `F/screens/security-alarm.ts:1032-1044`, `:1471` |
| CU3-41 | low (latent) | MOT SIRI parser can raise on odd shapes despite "never raise" (no product caller today) | `B/services/transit_realtime/mot_siri.py:37-52` |
| CU3-42 | low | Lobby styles: the "auto" ambient measurement never starts after a switch from a luxury to a hi-tech style | `F/notice-tv/skin-board.ts:957-958` |

Counts: critical 0, high 0, medium 8, low 34 (6 of them PLAUSIBLE, 1 latent). No confirmation test could be run (section 4).

## 2. Findings

### CU3-01 (medium) - a series re-linked from one listed instance is cancelled in the same pass

New code of FIX-CALENDAR-2570 (CU2-02). `_apply_pull` (`engine.py:374-399`) marks a series as seen only when its series row is mapped
BEFORE the change is handled (`:380-381`). For an instance of our own series that has no series row yet (binding recreated) or whose
row holds an instance id (the state 2.56 left behind), `_external_upsert` (`:444-459`) creates / repairs the row to the series id - but
`seen` holds only the instance id (`:387`). When the listing is a FULL one (first pull of a recreated binding, a lost sync token) and
holds exactly one instance of that series, the loop at `:393-396` finds the fresh series row "not listed", `_inside_listing` is true
(the listed instance itself lies inside the window) and `_external_delete` cancels the Arx series and its rooms (default
`sync_external_delete = cancel`; with `flag` it is flagged `deleted_external`). Confirmed by reading; the test was written, not run.

Scenario: an Arx yearly meeting (or any series with one occurrence left in the provider's window) on a two-way Microsoft binding; the
owner unbinds and binds the calendar again. The first pull lists the one occurrence, the series is re-linked and, a few lines later,
cancelled; the audit says `calendar.sync.cancel`. Same with a row broken by 2.56 when the sync token is lost before an incremental pull
repaired it. With two or more listed instances the second one marks the series seen and nothing happens (control test).

Fix: add `ch.series_uid` to `seen` whenever the change is not a deletion and carries a series id (or after `_external_upsert` re-linked
it), not only when the row was mapped beforehand. Confirmed by reading; the test was written, not run (section 4, T1).

### CU3-02 (medium) - CU2-01 incomplete for a series that is one plain event at the provider

`_inside_listing` (`engine.py:403-427`) treats every Arx row with a rule as "listed as its instances": it is "gone" when any Arx
occurrence falls inside the listed window. That holds only when the provider holds the series as a series. `microsoft.recurrence()`
(`microsoft.py:71-89`) returns None for a monthly / yearly rule with a weekday ("first Tuesday of the month"), and the series then goes
out as its first instance only - one plain Graph event. Thirty-one days later that event is outside `calendarView`'s window; at the next
full listing (Graph forgets a delta state regularly) it is not listed, the Arx series has occurrences inside the window, so the whole
series is cancelled and its rooms released. Before 2.57 the result was the same; the CU2-01 fix does not cover it.

Fix: decide by what the provider holds: remember on the map row that the push was "first instance only" (or compare the rule with what
the adapter can express) and then judge the first occurrence alone, like a single entry. Confirmed by reading; the test was written, not run (section 4, T2).

### CU3-03 (medium) - meter replacement: the typed final reading is billable without a cap or an undo

(sub-reviewer; the lead re-read `start_epoch` and the electricity route.) `EnergyStore.start_epoch` (`energy_store.py:243-265`) adds
`final_wh - cursor.last_value_wh` as a manual span over `[last_ts, at]` whenever it is not negative. There is no `cap_wh(max_kw, ...)`
check (manual readings and live samples have one), only the field bound `le=1e9`; no dry run, no undo route; the audit row carries only
`manual_wh`.

- Typing slip: the last stored reading is 9,010 kWh, the operator types 90,150 instead of 9,015: 81,140 kWh land in the last minutes of
  the open period and on the next bill (about 48,000 ILS at 0.60). 9,105 instead of 9,015 adds 90 kWh unnoticed.
- Same sensor, physical swap already seen: the store handled the drop as a reset and the cursor holds the NEW meter's value (30 kWh).
  The operator then records the replacement and types the old meter's true final (50,010 kWh): 49,980 kWh are added, and with
  `start_wh = 0` the next sample adds the 30 kWh a second time.

Fix: refuse (422 `implausible`) a final reading whose delta exceeds `cap_wh(max_kw, last_ts, at)`, as `_plan_manual` does; refuse or
warn when the counter life already had a reset after the last "old" reading; answer a dry run with the quantity that will be added;
consider an undo within 24 h like manual readings. Water uses the same store (`routers/water.py:332-348`).

### CU3-04 (medium) - void + new bill bills the carried quantity twice

(sub-reviewer; the lead re-read `void_bill`, `insert_draft`, `end_caps`.) `void_bill` (`bill_ledger.py:114-125`) has no successor check;
a new draft checks overlap only against issued / sent / paid bills (`:237-245`); `end_caps` (`:320-330`) protects the successor's
carried quantity only when `replaces` is set (the correction flow).

Scenario: a meter stops reporting on 20 March. The March bill is issued up to 20 March. The meter returns on 5 April; the April bill
carries 20-31 March (`carried_in`). The manager voids the March bill and creates a new March draft instead of using "correct": no caps,
data now exists to 31 March, and 20-31 March is billed again. Nothing warns.

Fix: when a fresh draft's period has a sealed successor whose start kind is `carried`, cap each meter at the successor's `start.at`
(or refuse the void / the new draft and point to the correction flow).

### CU3-05 (medium) - iCal import reads unknown zones, floating times and all-day dates as UTC

(sub-reviewer; the lead re-read `_zone`, `_when`, `parse`, `events_of`.) `events_of` (`ics.py:321-322`) calls `parse(body)` with the
default `"UTC"`, never the bound Arx calendar's zone. `_zone` (`:155-162`) falls back to that default when `ZoneInfo` does not know the
name. Outlook / Exchange published feeds write `DTSTART;TZID=Israel Standard Time:...` (a Windows zone name defined by a VTIMEZONE block
the reader skips): a 10:00 meeting is imported at 12:00 Israel time (13:00 in summer), silently, and the room-collision flags follow the
wrong time. The same fallback applies to floating times and to all-day dates in a feed without `X-WR-TIMEZONE` (an all-day entry
occupies 02:00-02:00 local). A quoted TZID that contains a colon breaks the property regex (`:128`) and the event is dropped. The only
test feed carries `X-WR-TIMEZONE:Asia/Jerusalem`. The feed shapes are from knowledge of Outlook exports, not provable inside the
repository.

Fix: pass the bound calendar's zone as `default_tz`; map Windows zone names (CLDR windowsZones) or read the feed's VTIMEZONE; parse
parameters with quoted strings; flag the connection when a TZID could not be resolved instead of guessing.

### CU3-06 (medium) - the monthly report's doors and waste sections cover only 30 days of history

(sub-reviewer; the lead checked `ha_history.RETENTION_DAYS = 30` only.) The report is a calendar month; `ha_state_history` is pruned at
30 days. The scheduled delivery runs on day `dom` (1-28) of the following month: with `dom = 5` after a 30-day month the window starts
35 days back, so the first 5 days have no history; a 31-day month loses its first day even with `dom = 1`. A manual report for an older
month prints "0 unexplained of 0 openings" and 0 waste minutes: missing data reads as "nothing happened" on a security insight; the PDF
and the text summary carry no coverage note (elevators have `history_from`, doors / waste do not).

Fix: clip and state the covered span per section, omit the section with a reason under some coverage, or keep monthly door / waste
aggregates before pruning.

### CU3-07 (medium) - notice TV: one non-200 answer stops the bus-times chain

(sub-reviewer; the lead re-read `pollTransit`.) `pollTransit()` (`main.ts:1403-1431`) clears the timer first; on `r.status !== 200` it
returns from inside the `try`, so `scheduleTransit()` at the end never runs (only a thrown fetch reaches it). The only restart is
`ensureTransit()`, called when the feed poll returned a 200 document; a 304 does not call it. One 404 / 429 / 5xx on the transit route
and the digest ages to "scheduled" and then "not available" until the feed's version changes (up to a day or more without the weather
block). PLAUSIBLE addition: every token request shares 10 per 5 s; at boot the page fires the feed, logos and every slide picture before
transit, so with seven or more pictures the transit request can be the 11th and get 429 - bus times never start.

Fix: `scheduleTransit()` in a `finally` (or before every early return); call `ensureTransit()` on 304 too.

### CU3-08 (medium for alarm, low for elevators) - the last read stays on screen as current

(sub-reviewer; the lead re-read `security-alarm.ts` `load`.) `load(true)` (the 15 s poll and the push refetch) drops the error whenever
`this.data` exists and `render` shows an error only without data: the hero keeps "armed / disarmed", zones and "ready to arm" with no
stale mark for as long as the server is unreachable. `GET /alarm/panels` returns `sync` (the platform-link state), but the frontend type
omits it (`api/alarm.ts:48`) and no alarm screen reads it, so after a link drop the last state is drawn as live with the buttons enabled
(a command then fails honestly with 503). The home alarm screen prints "no connection, last state shown" for a failed read but also
ignores `sync`. Elevators: `infra-elevators.ts:198-206` stores the error but renders it only when there is no data.

Fix: keep `lastOkAt`; after two missed polls or `sync.connected === false` draw a stale badge and disable arm / disarm / bypass. Same
for elevators.

### CU3-09 (low) - insights delivery: the claim is taken before the report is built

FIX-UTIL-B-2570 (CU2-19): `_claim` (`insights_delivery.py:349-356`) writes `failed / unknown_outcome` at `process:531`, before
`_deliver_*` reads the configuration and builds the month's model. A restart (an add-on update on the delivery day) or a crash between
the claim and the hand-over leaves the row "may have left" although nothing left, and it is never sent - the duplicate became a silent
loss. Fix: claim with a reason of its own (`claimed`) and switch to `unknown_outcome` at the `_send_begun` point; a start-up sweep may
then requeue `claimed` rows safely.

### CU3-10 (low) - E02b: "not carrying" when the carrying state is unknown

FIX-UTIL-A-2570 (CU2-05): `e02b` (`emergency/engine.py:193-199`) answers red "no mains and the generator is not carrying" when a fresh
`mains_available` is false and no generator has a fresh `on_load = true` / `ats_position = generator`. When those two roles are not
mapped or not fresh the carrying state is unknown, yet the row and the banner state it as a fact. Fix: red with the text "no mains;
the generator's load state is not read" when neither role has a fresh value.

### CU3-11 (low, PLAUSIBLE) - a series deleted in Outlook does not reach Arx incrementally

`microsoft.to_ext` (`microsoft.py:51-52`) turns `@removed` / `isCancelled` items into `ExtDeletion(uid)` without a series id (delta
gives a removed item only its id). Deleting a whole series in Outlook arrives as removed occurrences; `_external_delete` finds no map row
for an occurrence id and does nothing, so the Arx series (and its rooms) stays until the next full listing. Unproven: Graph's exact
answer for a deleted master in `calendarView/delta` (no network in this task). Fix: on a removed occurrence id that belongs to no row,
schedule a full listing of that binding (or look the id up by the stored occurrence prefix).

### CU3-12 (low, PLAUSIBLE) - the series re-link replaces a known link

`_external_upsert` (`engine.py:449-459`): an instance that carries our marker and an unmapped series id rewrites the series row's
`ext_uid` (`ON CONFLICT ... DO UPDATE SET ext_uid`). If the provider holds a second series with the same marker (a duplicated event
keeps private properties at some providers - unproven), the link flips between the two masters on every pull, and edits / deletes go to
whichever was listed last. The non-series path (`:461-466`) refuses exactly this. Fix: replace only when the stored id is an instance
id of that series (the 2.56 repair) or the row is missing.

### CU3-13 (low) - a paused connection still applies and pushes for the run in flight

FIX-CALENDAR-2570 (CU2-12) keeps the owner's state, but `run_connection` (`engine.py:268-303`) never re-reads it: after a pause the
run still applies its pull (cancelling / importing entries) and sends every planned push. Fix: read `state` in the apply transaction
and before the pushes; stop with `skipped: paused`.

### CU3-14 (low) - an event told late has no time

FIX-COMMS-2570 (CU-01): `_tell_event_late` (`generator_alerts.py:384-397`) emits the event with an empty detail and the type's
template; a mute may last 7 days (4 h for a critical type). "Generator started" or "mains restored" then arrives worded as a current
event, and several delayed rows fold into one notification. Fix: put the raise time in the detail ("happened at ...; delayed by a
mute"), or tell only the newest one and drop events older than a bound.

### CU3-15 (low, PLAUSIBLE) - maintenance file bytes and the commit

FIX-UTIL-B-2570 (CU2-21) moves `mfiles.remove` into a FastAPI background task (`routers/maintenance.py:124`, `:196`). In FastAPI
0.141.1 (`fastapi/routing.py:140-147`) the response - background tasks included - is awaited inside the request's exit stack, and
`get_conn` commits in its exit, so by reading the framework the bytes would still go BEFORE the commit. The row's own tests assert the
opposite and the row's note reports them passing; they were NOT_RUN here (section 4, T3), so this stays PLAUSIBLE: run
`tests/test_maintenance_215b.py -k after_the_commit` at the train head - if it passes, this finding is void. A fix that does not depend on
the framework's order: remove the bytes from a janitor pass over rows with `deleted_at` set.

### CU3-16 (low) - backdated replacement (API only)

(sub-reviewer.) `replace` accepts `at` in the past (the screens never send it). Guarded: not more than 5 minutes ahead, after the
current counter life's start, revision, not retired. Not guarded: `at` before `billed_until` and `at` before the last stored reading.
With `at` in the past the typed final reading is silently ignored; with a typed start reading the cursor is set to `(at, start)` and
the next sample adds `now - start` over `[at, now]` on top of the intervals already stored there. Example: October billed on 1 Nov; on
10 Nov a replace with `at = 25 Oct`, start 0, sensor at 160 kWh: 160 kWh spread over 16 days, about 70 into sealed October and about
90 added again to November. Fix: refuse `at < billed_until(meter)` and `at <= cursor.last_ts`.

### CU3-17 (low) - an unexpected adapter exception is not a failure state

(sub-reviewer.) `run_connection` catches only `SyncError` (`engine.py:263`, `:293`). `microsoft.recurrence` raises `ValueError` on
`BYMONTHDAY=1,15` (`microsoft.py:86`), a rule `parse_rule` accepts; `ics._when` lets `OverflowError` through for a year-1 DTSTART. The
exception leaves through `finally` only: pushes already sent are not written to the map, `next_sync_at` is untouched, so the connection
is due again at the next tick and every new entry that sorts before the bad one is POSTed again each minute (duplicates at the
provider). Fix: catch `Exception` around `_exec` and the pulls and convert to `SyncError(code="internal")`.

### CU3-18 (low) - Microsoft export of a series differs from Arx

(sub-reviewer.) `OutEvent.exdates` is ignored (a date cancelled in Arx stays in Outlook, and the returning instance is an echo, so the
difference is permanent); `firstDayOfWeek: "sunday"` while Arx expands weekly rules on Monday-based weeks (every second week on SU,TU
anchored on a Tuesday gives different Sundays); day 29-31 monthly rules land on the last day in Outlook and are skipped in Arx; yearly
`BYMONTH` lists are ignored; `holiday_skip` is exported to neither provider. Fix: for a rule or an exclusion Graph cannot express, push
the first instance only (then see CU3-02) or delete the excluded occurrences through `/instances`; send `firstDayOfWeek: "monday"`.

### CU3-19 (low) - door insight: an ended window explains nothing

(sub-reviewer.) `insights_doors._windows` (`:36`, `:69-77`) keeps only `active`, `starting`, `ending`, `relock_unconfirmed`. A window
that ran and closed normally is `closed_confirmed`, so yesterday's scheduled open-door window explains nothing in the 7-day view or the
monthly report and its openings count as "unexplained". Fix: include `closed_confirmed` with its confirmed start / end.

### CU3-20 (low) - temperature rollup loses the "switched off" mark

(sub-reviewer.) The raw path skips minutes with flag 4 (a climate unit switched off); the five-minute rollup keeps only the defrost
count (`temperature.py:651`, `:748`). An AC unit that is off every night shows 0 minutes out of range in the 30-day report and
thousands in any range that starts more than 35 days back; the HACCP day verdict flips the same way. Fix: an `n_off` counter in the
rollup.

### CU3-21 (low) - temperature report by WhatsApp has no claim before the send

(sub-reviewer.) `temperature_whatsapp.py:639-688`: a row stays `queued` until `_finish` after the send; an exception between the send
and `_finish` is swallowed by the runtime and the row is sent again at the next 60 s pass. `rate_limited` / `channel_down` burn the 4
attempts in about 30 minutes. Fix: the CU2-19 pattern (with the CU3-09 refinement).

### CU3-22 (low) - iCal expansion cost

(sub-reviewer.) `recurrence.expand` walks every day from the anchor; a feed event with `DTSTART:10000101` costs seconds, 5,000 such
events (fits the 5 MB cap) hours, on the shared janitor pass. Fix: jump the walk to the window by arithmetic; give the feed expansion a
time / iteration budget ending in `feed_too_large`.

### CU3-23 (low) - readiness score details

(sub-reviewer.) "Restore drill passed" and "off-box copy verified" are true for any past success, with no age
(`readiness.py:237-240`). `advice_met` is judged on a score in which the not-yet-recorded hand-over counts as 0 (`:399`, `:436`): with
fewer applicable checks the best score before hand-over can sit under the default 90, and an `advice_score` above 94 can never be met.
Fix: age limits; compute the advice without the hand-over check.

### CU3-24 (low) - small unit / parsing items

(sub-reviewer.) A sensor whose unit is `F` / `℉` is accepted but not converted (`temperature.py:449-473`); a timed feed event without
DTEND / DURATION is dropped, and a UTC `UNTIL` is cut to its date and compared with a local date, losing the last occurrence of an event
between 00:00 and 03:00 local (`ics.py:261-286`); the monthly energy total excludes meters retired during or after the month and
compares a partial current month with a full one (`building_report.py:141-147`).

### CU3-25 (low) - alarm: a refused command counts as a wrong code

(sub-reviewer.) On the typed pass-through path the provisional failure is forgiven only for codes in `PRE_PANEL_FAILURES`
(`routers/alarm.py:273-278`). The service-identity refusals (`service_identity_refused`, `_unconfigured`, `_bridge_outdated`,
`local_identity_off`, `user_inactive` ...) are raised before anything is sent and are not in the set. With the service user not
configured, five presses of "arm" with the correct code lock the user and the panel for 10 minutes - for every user of that panel.
Fix: forgive every error raised before the bridge action row exists, or resolve the service identity before the provisional failure.

### CU3-26 (low) - alarm: lockouts that nobody is told about

(sub-reviewer.) `notify_sources.code_lockout` and the `locked_s` audit detail are produced only in `gate_code` and
`verify_step_up_pin`. Typed pass-through codes (`:581`, `:297-322`), a wrong current PIN on the PIN change (`:722`) and wrong panel-code
guesses on the first-PIN route (`:760`) lock silently. Fix: one helper that fails, then notifies and audits when a lock starts.

### CU3-27 (low) - Music Assistant schema gate

(sub-reviewer.) `_schema_gate` (`ma_direct.py:493-503`) returns early once a schema number is cached; the minimum is checked only on
the first read. Two concurrent first requests against a too-old server: one raises `schema_too_old`, the other skips the gate, sends
its command and overwrites the sticky state with `ready` (`:534`). Fix: also refuse when the cached value is below the minimum.

### CU3-28 (low, PLAUSIBLE) - remote rule and "arm with the bypass set"

(sub-reviewer.) `routers/alarm.py:543` passes kind `arm` to the remote rule for `arm_custom_bypass`, while the same route treats that
mode as a bypass for the permission and for step-up. With "remote disarm and sensor bypass" off, a remote user is refused a zone bypass
but may arm with the bypass set. Unproven: the owner's intent for this mode.

### CU3-29 (low, PLAUSIBLE) - WhatsApp pacing check and record

(sub-reviewer.) `notify_whatsapp.py:741-757`: the pacing check runs on a read connection and the ledger row is written after the send;
a second sender on the same account (the tickets outbox) can pass the minimum gap in the same instant. Unproven: whether the outbox
records before sending. Worst case two messages inside the gap, or one over the cap.

### CU3-30 .. CU3-32 (low) - notice TV

(sub-reviewer.)
- CU3-30: the client never filters by `ends_at` (`tv-logic.ts:321-325`); offline, "water shut-off today until 14:00" keeps rotating for
  days and keeps suppressing the night dim.
- CU3-31: the overlay (`until`) and the 60 s urgent take-over compare server instants with `Date.now()`; the feed's `now` is not used
  for an offset (transit does use one). A TV 30 s ahead never shows a normal voice announcement.
- CU3-32: `tickClock` refreshes time and date but not `[data-heb]` or the "today / tomorrow" words; the styles' idle faces (weekday,
  date plate, greeting by hour) are built only in `rebuild()` and an idle board has no timer. Gallery idle splits the clock text on a
  comma that is not there.

### CU3-33 .. CU3-37 (low) - electricity and water screens

(sub-reviewer.)
- CU3-33: two `// i18n-keep ...` lines sit inside the `html` template of `elec-tou-editor.ts` (`:303`, `:317`) and render as text.
- CU3-34: new in FIX-UTIL-A-2570. `versionInForce` falls back to `t.current` when no version starts on or before the chosen date, so
  "the same price from the 1st of last month" is judged `nothing` and the dialog closes as if saved (`tariff-edit.ts:36-39`, `:49-58`).
  Fix: no version covers the date -> a `version` change.
- CU3-35: `new Date().toISOString().slice(0, 10)` as "today" (`page-settings.ts:123`, `page-accounts.ts:76-78`): between 00:00 and
  02:00 / 03:00 local a new price version defaults to yesterday; on the 1st a new account's first period defaults to the previous month.
- CU3-36: the tiles read statuses of the first 60 accounts only, each with `.catch(() => null)`; totals are too low with no hint.
- CU3-37: `loadAlerts` / `loadReadings` set `[]` on any error: an open leak alert disappears after one failed request.

### CU3-38 .. CU3-40 (low) - alarm screens

(sub-reviewer.)
- CU3-38: `pinGo` (`home-alarm.ts:104-116`) has no in-flight guard; the second request fails `wrong_code` (the code already changed),
  counts toward the lockout, and the sheet says "wrong code" after the code was replaced.
- CU3-39: deleting the stored panel code and a user's personal code act on one tap (`system-alarm.ts:306`, `:430`); the same file uses
  `confirmDialog` elsewhere.
- CU3-40 (PLAUSIBLE): `disconnectedCallback` clears the keypad code but not `pinForm` / `pinOpen`; unproven whether the router re-uses
  the element.

### CU3-41, CU3-42 (low)

(sub-reviewer.) `mot_siri.py:37-52` can raise `AttributeError` on a list / string where a dict is expected (the adapter has no product
caller today). `skin-board.ts:957-958`: `fxWatch()` runs only on the first apply, so a slow TV switched from a luxury to a hi-tech
style without a reload never degrades its ambient motion.

## 3. The 2.57 rows of this area

| Row | Item | Verdict |
|---|---|---|
| FIX-COMMS-2570 | CU-01 mute delays event alerts | fix verified; CU3-14 (the late event has no time) |
| | CU-02 no late notification for an acknowledged alert | fix verified (both `_tell_late` and `_tell_event_late`) |
| | CU-03 24 V latch reset | fix verified. Note: the settings screen sends "automatic" whenever the selector was touched, also when it already was automatic; a 24 V bank sagging under 16 V at that moment reads as a healthy 12 V bank until it rises again (by design of the reset; say so in the confirmation text) |
| | CU-04 far series fail closed | fix verified (`CheckIncomplete` only on the booking path; decisions / sync / free slots stay tolerant with the 50,000 cap) |
| FIX-CALENDAR-2570 | CU2-01 listed-window cancels | incomplete: CU3-02 |
| | CU2-02 series master ids | regression inside the fix: CU3-01; open edges CU3-11, CU3-12 |
| | CU2-03 own-connection linking | fix verified (both routes, audited 403) |
| | CU2-12 sync vs owner pause, lease | fix verified for the state and the lease; CU3-13 (the run in flight still works) |
| | CU2-13 Microsoft token compare-and-store, orphan purge | fix verified |
| | CU2-30 / SA2-06 settings `merge=true`, revision 409 | fix verified (the check and the write are in one write transaction; old clients without `base_revision` are not refused - additive, as the note says) |
| FIX-UTIL-A-2570 | CU2-04 readiness installation-level permission | fix verified |
| | CU2-05 grid / generator honest row | fix verified; CU3-10 (unknown carrying state worded as "not carrying") |
| | CU2-06 temperature hysteresis | fix verified (timer pauses inside the band, never resets; rows from before the change start at `started_at`; the chain waits while inside) |
| | CU2-07 water billed-period block | fix verified (snapshot keys `period.end_utc`, `meters[].meter_id` exist; undo window 24 h; undo refused when the split span is billed) |
| | CU2-08 tariff rename | fix verified on the server; CU3-34 on the client |
| | CU2-14 HACCP partial days | fix verified (today's day is clipped to the range end, so it is not "partial" by construction) |
| | CU2-15, CU2-16, CU2-17 emergency items and janitor | fix verified |
| | CU2-18 per-unit SAVEPOINT | fix verified (counters restored on a failed unit) |
| | CU2-22 HACCP cap | fix verified for the two report routes; the WhatsApp / vendor report builders do not pass the HACCP layout, so they are not affected |
| | CU2-23 water contacts | fix verified |
| | CU2-24 price version moves | fix verified (`period_end` is exclusive in the ledger, so the overlap test is right) |
| | CU2-25, CU2-26, CU2-27 a / c | fix verified |
| | CU2-28 a "1,500" parsing | fix verified (refused as ambiguous; "0,500" with three decimals is refused too - fail-safe, the text explains) |
| FIX-UTIL-B-2570 | CU2-09 presence required-sensor 422 | fix verified |
| | CU2-10 presence SAVEPOINT + audited refusal | fix verified |
| | CU2-11 notice TV 404 back-off | fix verified |
| | CU2-19 insights no duplicate send | fix verified for the duplicate; CU3-09 (loss on a restart between claim and send) |
| | CU2-21 maintenance files after commit | task files are now deleted with the task (verified); the "after the commit" order is not verified - CU3-15 (PLAUSIBLE) |
| FIX-CORE2-2570 (mail) | CD2-06 interrupted = failed | fix verified |
| | CD2-14 rate limit counts mails | fix verified |
| | CD2-17 SMTP host to self blocked | fix verified for names that resolve to loopback / link-local. Notes: the name is resolved again by the SMTP client (a changing DNS answer is not covered), and an IPv4-mapped IPv6 loopback answer is not recognised by `is_loopback` on Python 3.12 - both need a hostile DNS for an administrator-typed host, so not listed as findings |

## 4. Tests run (runner, slot B, worktree at `39135709a`, one pytest process per file; nothing committed)

**NOT_RUN.** Two confirmation jobs (`p2571r_cu_confirm.sh`, `p2571r_cu_confirm2.sh`) were queued on the runner through
`~/work/slotb.sh` and waited about two and a half hours behind a running release gate (slot B needs 6 GB free while a gate runs; the
runner had 1-2.7 GB free the whole time). They never started; they were removed from the queue with their files, and no worktree was
left on the runner. Nothing below was executed; the findings they belong to rest on reading the path end to end.

| Test (written, not run, not committed) | What it does | Expected at `39135709a` by reading |
|---|---|---|
| T1 `test_one_listed_instance_relinks_the_series_and_never_cancels_it` (two cases) + a control with two instances | The fixtures of `tests/test_calendar_sync_fix_2570.py` (`series_on_two_way`, `Scripted`, `g_instance`). After the series is pushed: clear the binding's sync token (the next pull is a full listing) and either delete the map rows (a recreated binding) or set the row to an instance id (the 2.56 state); the provider lists ONE instance of the series; sync; assert the Arx series is still `confirmed` and `cancelled == 0`. | both cases FAIL (`cancelled == 1`, state `cancelled`); the control (two instances) passes - CU3-01 |
| T2 `test_a_series_that_lives_at_the_provider_as_one_old_event_survives_a_full_resync` | `FakeAdapter` (it stores a pushed series as one event at the first occurrence, like Graph's "first instance only"): book `FREQ=MONTHLY;BYDAY=1TU` from 3.11, sync, move the clock to 20.12, lose the token, set `fake.window = (now - 30 d, now + 400 d)`, sync; assert `cancelled == 0`. | FAILS (the series is cancelled) - CU3-02 |
| T3 the row's own tests `tests/test_maintenance_215b.py -k after_the_commit` | a watcher on `mfiles.remove` reads `deleted_at` through a separate connection | unknown - CU3-15 |
| `tests/test_calendar_sync_fix_2570.py` (the row's 19 tests) | re-run at the train head | NOT_RUN here (the row's note reports 19 passed) |

## 5. Checked and fine

- Generator: `MUTED_MARK` never leaves through the alert detail; the mark is removed in the same transaction as the late emit; the
  latch write stays in the evaluator's write transaction; `history_from` is epoch seconds like `generator_samples.ts`.
- Calendar far check: `expand` counts only kept occurrences against `max_occ`; the day loop is bounded by the window end.
- Calendar sync lease: fixed-width expiry text with `|holder`; renew / release match the holder only; a lost lease applies nothing
  more and still records what went out.
- Calendar settings: the revision rises only on a real change; `merge=true` lays the body over the parsed stored document; the two
  settings screens are separate routes, so their revisions do not fight each other.
- Emergency: `_fresh_value` (online, within `stale_after_s`, role available); `_ledger_days` on the local date; the janitor's read-first
  pass.
- Temperature: `_day_verdict` order (none, exc, partial, ok); coverage from one sample per minute (`record_sample` is minute-keyed).
- Water: `billed_until` path and states; `typed_ml` regex; `_draft_keeps` day bounds in the site zone; the baseline's DST-aware day
  length; a fresh stop event per sampler thread.
- Electricity: `nothing_changed` only when price, mode and definition equal the version in force; the rename travels only with a
  written change.
- Presence: the required-sensor check judges the state after the save; the SAVEPOINT is released on both paths.
- Insights: `_claim` is conditional on the due states; `_finish` clears `finished_at` on retry / held.
- Mail: the orphan sweep is conditional on the status it read; rows of a replaced worker leave the live set; `allow(n)` semantics.
- Sub-reviewers' "checked and fine" (kept short): alarm PIN hashing (scrypt, per-PIN salt, constant-time compare), stored panel code
  (AES-GCM with the entity as associated data), persisted lockout, idempotency by `client_request_id`, no code in logs / audit;
  WhatsApp consent and number re-read before every attempt, unknown outcome never retried; messaging accounts revision-checked;
  pacing caps; templates fail closed; elevators send nothing; Hebrew calendar maths in `heb-date.ts` matches the reference algorithm;
  TV escaping, blob URL revocation, timers; water bill lifecycle actions carry `row_version` and confirmations; bill PDF child
  (closed fetcher, rlimits, Decimal half-up); `energy_pricing` Decimal per line; maintenance `add_months` / `due_state`; transit
  catalogue / health / delay.

## 6. Still not covered (honest)

- Calendar: Graph's real answers (deleted master in `calendarView/delta`, expiry of a delta state) - no network; `google.py` push body
  beyond the diff; `calendar_sync_store.py` beyond `remove_connection`.
- Alarm: `alarm_store.py` beyond a few functions; `step_up.guard_action`, `ha_actions.refresh`, `ha_bridge.validate_action` taken as
  given; `security-alarm.ts` zones list and styles (1-1020, 1332-1430); `system-alarm.ts` beyond grep hits; the home host's code overlay.
- WhatsApp: the tickets outbox's use of the pacer (`tickets/outbox.py`, `tickets/messaging.py`), `wiskey_wa_queue.py`,
  `tickets/phone_verify.py`.
- Electricity: `compute_tou`, `period_kwh`, `compute_history`, `auto_generate`, `energy_tou.py`, `energy_periods.py`,
  `energy_formula.py`, `energy_provider.py`; the screens `elec-formula*`, `elec-wizard`, `elec-bill-*`, `meter-readings`, `meter-card*`,
  the VAT / business part of `elec-settings.ts`.
- Water: `water_meters_store.py`, `water_billing_store.py`; the screens `page-usage`, `page-alerts`, `page-customers`, `page-meters`
  (grep-sampled only). A slow-response race in the bill page's `loadBill` was noticed, not proven.
- Temperature: `temperature_explain.py`, `temperature_defrost.py`, `temperature_report_link*.py` beyond call sites.
- Insights: `insights_generator.py`; `building_report_engine.py` / `_pdf.py` skimmed.
- Notice TV: `transit-view.ts`, most of `tv-logic.ts`, all CSS (whether the "offline" / "stale" marks are visible in every style).
- Elevators: `elevators/model.ts`, `elevator-alerts.ts`, `history-press.ts`, `home-widget.ts`.
- Transit: `transit_realtime/model.py`, `engine.py`; service-day and DST handling in `stride.py`, `provider.py`, `digest.py`.
- Maintenance reminders' per-task isolation (second half of CU2-18) is still open, as the FIX-UTIL-A note says; CU2-20, CU2-27 b,
  CU2-28 b / d were left open by the rows on purpose and were not re-reviewed.
