# DEEP-REVIEW-2574 - MONEY-TICKETS-MAIL, sixth pass (id prefix `R6MT`)

Sixth review pass (29.11, late morning). One reviewer, read-only, no sub-reviewers. Brief:
`private/handoff-package/scripts-2026-11-27/review6_brief_2574.md`.

Rows read (each: the whole diff from its merge base with `origin/release/2570-train`, with the callers of every changed function):

| Row | Head read | Merge base | Fixes | Change note |
|---|---|---|---|---|
| `pilot/FIX-CU5-2573` | `c02e196d6` | `8fe6158fe` | CU5-01..13 (`DEEP-REVIEW-2573-COMMS-UTILITIES.md`) | none in the branch |
| `pilot/FIX-TK5-2573` | `29fc2b145` | `b1c3d343d` | TK5-01..11 (`DEEP-REVIEW-2573-TICKETS.md`) | none in the branch |
| `pilot/FIX-CD5-2573` | `8f2f744f2` | `4a0548a07` | CD5-02..06 (`DEEP-REVIEW-2573-CORE-DATA-RELEASE.md`) | none in the branch |

Train head while reading: `9688a783b`. `B` = `smplwise_vms/backend/smplwise`, `F` = `frontend/src`. Line numbers are those of the
row's head named above.

Tests: NOT_RUN - nothing was executed anywhere (brief: no pytest / node / tsc / Playwright, no runner jobs). Every finding below is
by reading; CONFIRMED = the path was read end to end, PLAUSIBLE = it depends on data or devices that were not checked.
`git merge-tree` of each row against `9688a783b`: no textual conflict; the three rows touch no common file.

## 1. Summary

| Id | Severity | State | Row | Title | file:line |
|---|---|---|---|---|---|
| R6MT-01 | medium (money control) | CONFIRMED | TK5 | "No longer payable" fires on ANY reassignment of the work order - a colleague of the same company, an internal handler, the same vendor after a return - and now also removes the award's unpaid instalments from the payments board, the overdue signal and the "due tomorrow" alert, with no mark and no record | `B/services/tickets/store_budgets.py:114-125`; `dashboard_pay.py:83`; `rfq_terms.py:411`, `:896-897`, `:903-906`, `:1219`; `store_dash_extra.py:33`; `external.py:373-374`, `:402`; `service.py:167`, `:380` |
| R6MT-02 | medium (money, under-billing) | CONFIRMED | CU5 | `already_measured` is all-or-nothing: one measured bucket anywhere between the typed instant and the oldest kept raw reading turns a TRUE opening reading into "kept for comparison" - the real gap before the first measured bucket can no longer be billed by any path, and the text says it was measured | `B/services/energy_store.py:420-437`, `:460-464`; `F/electricity/elec-bill-page.ts:228-232` |
| R6MT-03 | medium (money, inconsistent bill) | CONFIRMED | CU5 | Restored daily totals are counted only by the single-window read: a bill with more than one piece (price change inside the period, time-of-use bands, split carried energy) reads `consumption_windows`, which has no such fill - the same meter and period give two different totals by tariff shape; nothing reaches the bill to say that days came from totals | `B/services/energy_store.py:649`, `:653-686`, `:688-710`; `B/services/energy_consumption.py:71-79`, `:116`, `:127`; `B/services/energy_provider.py:232-248`, `:349-363` |
| R6MT-04 | low (money) | CONFIRMED | CU5 | Incomplete: installations where CU5-01 already happened keep the doubled energy and nothing finds it; the bill page still offers the opening-reading card for exactly the meters whose entry is now always refused | `B/services/energy_store.py:460-464`; `F/electricity/elec-bill-page.ts:215-240`, `:355-358` |
| R6MT-05 | low | PLAUSIBLE | CU5 | The night rule's new averaging span is taken from the time between two value CHANGES - for a line that is rarely used this is the usage rhythm, not the source's: the span becomes two hours and one use of 12 litres in the night reads as eight flowing quarter hours (a false "night flow" warning) | `B/services/water_runtime.py:245-255`, `:258-290`, `:372-375`; `B/services/energy_store.py:805-824` |
| R6MT-06 | low (money) | CONFIRMED | TK5 | VAT default "included when the person OR the company says so": a technician deliberately left "before VAT" under a company set to "include" cannot be expressed any more; the directory still shows and saves his switch, which now has no effect | `B/services/tickets/costs.py:130-146`; `F/tickets/contacts-directory.ts:687` |
| R6MT-07 | low | CONFIRMED | CD5 | Door editor block: a step that names no entity (a template / label target, a computed service) is still counted by reason only - inside such a step the target expression can be changed unnoticed; the residual of CD5-03 | `B/services/door_path_guard.py:173-182`; `B/services/door_path.py:107-117` |
| R6MT-08 | low (process) | CONFIRMED | all three | No `docs/changes/<ROW>.md` in any of the three branches (binding rule of the row agents: what changed, tests with real results) - the gate and the release notes have nothing to quote | `git diff --name-only <base>..<row> -- docs` |

Counts: critical 0, high 0, medium 3, low 5 (1 PLAUSIBLE).

No finding of a double charge, a double send or a physical action sent twice / without authority was found in the three rows.

## 2. Findings

### R6MT-01 (medium, money control; CONFIRMED) - TK5: the shared "gone" rule does not ask WHO took the job

`gone_sql` (`store_budgets.py:114-125`) answers "no longer payable" when the quote's own assignment ended `reassigned` or
`cancelled`, or `returned` with any later assignment on the ticket. It never compares the new assignee with the old one. An
assignment ends `reassigned` on every hand-over:

- `external.assign_contact` (`external.py:402`): refused only for the SAME contact while his assignment is still active
  (`:373-374`). Another technician of the same vendor company passes; so does the same contact after his own `returned`.
- `service.assign` to an internal user (`service.py:380`) and a department move (`service.py:167`).

Until this row the rule only lowered the budget's committed sum (FIX-TK4-2572). FIX-TK5-2573 makes it THE rule of four more readers:
`dashboard_pay.instalments` skips every instalment of such an award that has no approved vendor demand (`dashboard_pay.py:83`), so
it is in neither "upcoming" nor "overdue" and `payments_tick` raises no "due tomorrow"; `_overdue(..., gone)` (`rfq_terms.py:896-897`)
empties the request's overdue set in `present` (`:411`) and in `overdue_sync` (`:1219` - an open signal is resolved); the ordinary
quote half of `sum_committed` drops the quote (`store_budgets.py:131`).

Scenarios:
1. Company Y wins a request for 10,000 (advance 3,000 on 1 December, 7,000 on completion). The work order is with technician D of
   Y. On 28 November the manager hands the order to technician E of the same company. D's assignment ends `reassigned`: the award
   commits nothing, the 3,000 is not listed as upcoming, on 2 December nothing is overdue and no alert fires. E's later payment
   demands carry E's assignment id, so they never match the award's "own" demands (`store_dash_extra.py:67`, `store_budgets.py:137`):
   the schedule never settles and never shows again. The money is still owed to the same company.
2. The vendor presses "return" by mistake (or "cannot today") and the manager sends the order to him again: `returned` + a later
   assignment -> the same.
3. The manager moves the work order to an internal handler for follow-up while the vendor's work is done and his final instalment
   is still unpaid.

Also: an instalment for which the MANAGER already created a payment demand (not paid, not cancelled) is hidden as well - only an
approved vendor demand keeps a row (`dashboard_pay.py:80-84`).

Nothing records or shows the release: no timeline row, no audit row, and `rfq_terms.present` returns no flag - the request's
schedule still lists every instalment with "create demand" / "paid" / "change date" (`can` is unchanged, `:430-433`) while the board
and the alerts are silent. The review that asked for the fix (TK5-02) named "show: the order went to another vendor" and left the
choice of an explicit manager act to the owner; neither is in the row.

Why medium: the direction of the error changed. Before the row a replaced vendor's instalments stayed listed (noise, TK5-02); after
it a payable award can leave every payment control silently. A payer who works from the board is no longer shown money that is owed.

Suggested fix (small): "gone" only when the job went to SOMEONE ELSE - the later / replacing assignment exists, is of kind `contact`
and its contact is neither the quote's contact nor of the same vendor company (`contacts.vendor_id`); a hand-over to an internal user
or inside the company keeps the award payable. `own` demands then match by company for an award (or by the chain of assignments of
the same vendor). Add `gone: true` to `present` (the schedule says "the order went to another vendor", `can.demand` false) and write
one timeline event when the rule first applies. Tests: reassignment to a colleague of the same company, return + re-send to the same
contact, hand-over to a user - each must keep the instalments on the board.

### R6MT-02 (medium, money - under-billing; CONFIRMED) - CU5: `already_measured` cannot tell "all measured" from "partly measured"

`_measured_before` (`energy_store.py:420-437`) answers True when ANY quarter-hour bucket (or daily row) with covered seconds lies
between the typed instant and the oldest kept raw reading. `_plan_manual` (`:460-464`) then returns `record / already_measured` and
nothing is added. That closes the double charge of CU5-01. But the head gap and the pruned stretch are not the same thing:

- A meter was added on day -100; its buckets start there. Raw retention 90 days: the oldest raw row is day -90. The billing period
  began on day -105 and the manager now types the meter's reading of day -105 (the BILL-start-reading case, made late - exactly the
  entry the bill page asks for). Buckets exist in [-100, -90) -> `already_measured`. The five days -105..-100, which the system never
  measured, stay unbilled, and no other path can add them: a head gap is the only allocation before the first reading.
- After a move to a new box (restore of the daily totals): totals up to day D10, the box down until D16. A typed opening reading at
  D1 is `already_measured`; the days D11-D15 are in neither the totals nor the buckets and can no longer be billed. Before the row
  the same entry was a head gap over the whole span (wrong for the charts, right for a bill that read buckets only).

In both cases the answer text says "the consumption of that time is already measured and stored" - for part of the span that is
untrue - and the bill page saves nothing (`elec-bill-page.ts:228-232`), so not even the comparison reading remains.

Suggested fix: when measured data exists, allocate the head gap up to the FIRST covered bucket only. The counter value there is
known without raw rows: `nxt.value - sum(wh of the buckets in [first covered bucket, nxt.ts))`. Plan: `allocation / head_gap` over
`[ts, first covered bucket]` with that value (cap and `billed_until` as today), `record / already_measured` only when the typed
instant itself lies inside covered data or the difference is not positive. At least: a distinct reason ("partly measured - the time
before the first measurement was not added") so the manager knows that energy is missing. Test: forty days of data, raw pruned to
seven, a reading five days BEFORE the first bucket -> the five days are added once, the measured days unchanged.

### R6MT-03 (medium, money - one period, two totals; CONFIRMED) - CU5: the restored-days fill exists in one of the two bill readers

`EnergyStore.consumption` now adds the daily total of every whole local day that has no quarter-hour row (`_fill_restored_days`,
`energy_store.py:653-686`). The bill does not always read through it. `energy_consumption._consumptions` (`:71-79`) calls the
provider's `consumption_windows` whenever a meter has more than one window, and `EnergyProvider.consumption_windows`
(`energy_provider.py:349-363`) goes to `EnergyStore.consumption_windows` (`energy_store.py:688-710`) - buckets only, no fill - for
every window inside the quarter-hour retention. So after a restore that carried daily totals only:

- flat price, one piece: the bill includes the restored days (the fix);
- a price change inside the period (two pieces), a time-of-use tariff (band segments, never whole days), or carried energy split
  by bounds: the restored days are NOT included - the bill is what it was before the fix (from the restore on).

The same account gets a different consumption for the same days depending on its tariff, and a draft made before a price change is
entered differs from the draft after it. A time-of-use bill cannot use daily totals at all (no band split) - that case needs to be
said on the bill, not silently skipped.

Second half: nothing tells the reader. The result keeps `source: "intervals"`; `restored_days` is dropped at once by
`_calibrated` for a calibrated meter (`energy_provider.py:232-248` builds its own dict) and is not a field of `Consumption`; the
added covered seconds can turn the coverage to "full". CU5-04 asked for "source `daily`, said on the bill".

Suggested fix: do the fill in one place both readers use (for a window that holds whole uncovered local days), or - simpler and
honest - make `consumption_windows` fall back to `consumption` per window when any window holds a restored day, and mark the piece
(`source: "daily"` / a `restored_days` field on `Consumption`, shown on the draft as "N days from daily totals"). For time of use:
refuse the band split of such days with a clear draft warning. Tests: the row's `test_cu5_04_restored...` repeated through
`meter_window` with two bounds and with a time-of-use split.

### R6MT-04 (low, money; CONFIRMED) - CU5-01 is closed for new entries only

- The row stops new doubling. A box where an opening reading was already typed over measured data keeps the extra energy in its
  buckets and daily rows (the typed raw row is long pruned, the undo answers `missing`), and the next bill of that period charges
  it. Nothing lists the suspects. They can be found without raw rows: rows of `energy_meter_manual_readings` /
  `water_meter_manual_readings` with `effect_reason = 'head_gap'` whose span holds buckets of quality "measured" AND "manual" in the
  same bucket (`_shift` keeps the higher mark, so the daily `quality_max` and the bucket quality show it). Suggested: a read-only
  report (admin diagnostics or a script) that lists them with the added kWh, before the next billing run of an installation that
  used the opening-reading card.
- The bill page still draws the "opening reading - enter" card for a meter whose draft opens with `first_reading` only because its
  raw rows were pruned (the CU4-04 condition). The dry run now answers "already measured, nothing saved" every time
  (`elec-bill-page.ts:228-232`): the card can never be satisfied and stays on every such bill. CU5-01's fix text asked for the card
  not to be offered. Suggested: the draft says per meter whether the period start is covered by data, and the card follows it.

### R6MT-05 (low; PLAUSIBLE) - CU5-03: the span follows the usage rhythm

`EnergyStore.resolution` (`energy_store.py:805-824`) returns the median time between two readings whose value ROSE; unchanged
heartbeat rows are left out by design. `night_span` (`water_runtime.py:245-255`) turns a median above 15 minutes into a span of up
to eight quarter hours. For an hourly cloud source that is right. For a fine meter on a line that is used a few separate times a
day (a guest unit, a store room tap, an office at night) the same number is "hours between uses", the span is 8, and `judge_night`
(`:258-290`) judges the mean of the last eight buckets: one use of 12 litres at 02:00 gives 1.5 litres per bucket = 6 L/h (the
default threshold) in each of the eight buckets that contain it - `run == 8 == night_min_intervals` -> a "night flow" warning with
no leak. Whether the installation has such meters was not checked (no lab), and a use that takes two polls adds 60-second gaps that
pull the median down - hence PLAUSIBLE.

Related, same function: an open night ALARM is closed as "flow stopped" when the latest bucket is not a MEASURED one
(`:398-402`; `rate()` returns None for a bucket that was spread over a gap). Before the row a spread bucket counted as flow. A meter
that drops out for half an hour during a real leak now closes the alarm, and `_night_seen` keeps it from opening again that night.
(While the meter is fully silent the alarm was closed before the row too.)

Suggested fix: take the reporting interval from ALL accepted raw rows of a stretch in which the value rose at both ends (or use
the value-change median only when the heartbeat rows show the value constant between changes at pulse-sized steps); keep an open
alarm open while the latest bucket is "not known" (close only on a measured bucket below the threshold).

### R6MT-06 (low, money; CONFIRMED) - TK5-01: the OR rule has its own blind spot

`vat_profile` (`costs.py:130-146`) now answers `included` when the contact's row OR the company's row says so. That restores the
technician whose own row says "include" (TK5-01) and keeps the company's choice (TK4-01). The remaining case: company "include",
one technician who quotes before VAT. His own switch in the directory (`contacts-directory.ts:687`) can be set to "before VAT" and
is saved, but has no effect: his forms open with "prices include VAT"; if he types 1,000 as always, 1,000 is stored as the total
(subtotal 847.46 + VAT 152.54 at 18 %) - he is paid 180 less than he meant. He can flip the switch on the form, and the amounts are
shown - hence low. This is the stated limit of "owner decision a, no DB change"; what is missing is saying it: under a company whose
default is "include" the person's switch should be shown as following the company (read-only, with the reason) instead of a live
control that does nothing. The three-state column stays the real fix.

Checked exact: the rule changes only the DEFAULT of `amounts_include_vat`; a value sent by the form always wins
(`quotes.py:266-274`, `costs.py:486-493`); `money.compute` and the VAT rate are untouched by the row; all five readers
(`costs.draft`, `quotes._vat_mode`, the quote form, the claim form, the RFQ vendor form) call the one function.

### R6MT-07 (low; CONFIRMED) - CD5-03: steps without a nameable entity

`_door_counts` (`door_path_guard.py:173-182`) now counts an unresolved step once per entity behind it, so the swap and the addition
named in CD5-03 are refused (template entity, template lock / button, intercom button, lock group, unknown lock, referenced item,
scene member - each got its entity in `entities` or the new `targets`). A step that names no entity keeps the key
`("unresolved", reason, "")`: a templated or label target and a computed service. Inside an item that already has one such step the
template text or the label can be changed to reach other entities and the count stays 1. The row's docstring says so ("a step that
names no entity keeps the reason key"); it is the part of "may hide a door opening" that stays open. Suggested: key such a step by
a hash of its target expression (the raw `target` / `entity_id` template text, the label ids), so "what was there may stay" means
the same expression.

### R6MT-08 (low, process; CONFIRMED) - no change notes

None of the three branches adds `docs/changes/FIX-CU5-2573.md`, `FIX-TK5-2573.md` or `FIX-CD5-2573.md` (the only document touched
is `docs/tickets/RFQ_BACKEND_CONTRACT.md` in TK5). The row agents' common rules require the note with the tests that were run and
their real results; without it nobody can tell which of the rows' new tests (290 + 295 + 308 lines of backend tests, two frontend
unit specs) ever ran. The rows may still be getting their last commits - the lead should ask for the notes before the merge.

## 3. Per row

### pilot/FIX-CU5-2573 at `c02e196d6`

- verified: CU5-01 (no second head gap over measured data - electricity and water, dry run and write; an undoable reading keeps its
  raw row and both neighbours through the prune, so the 24-hour undo finds the same span); CU5-02 (measured buckets only);
  CU5-04 `import_daily` keeps the fuller row; CU5-05 (a new meter id reaches the cache only after the commit; every writer that
  creates ids runs inside `_write`); CU5-06 (the slowdown is noted by the settling call only); CU5-08, -09, -10, -11, -12, -13.
- incomplete: R6MT-02 (the true head gap before partly measured data is lost), R6MT-03 (restored days in multi-piece / time-of-use
  bills, no mark on the bill), R6MT-04 (old doubled data, the card still offered).
- regression: R6MT-05 (PLAUSIBLE: false night-flow warning on rarely used lines; an alarm closed on an unmeasured bucket).
- conflict: none with the other two rows or with the train head (no common file; `merge-tree` clean).

### pilot/FIX-TK5-2573 at `29fc2b145`

- verified: TK5-01 (the person's own "include" works again; one rule, five readers); TK5-03 (new generation on the same link row:
  new token hash, revocation cleared, queued messages of the old generation cancelled, code sessions deleted, codes / failures /
  redeem ids are per generation; every check before the first write; a second press answers 409 `link_live`; one invitation per
  generation by the outbox key; audit and timeline without token or URL); TK5-04 (late demands first, counted in the red mark);
  TK5-05, -06, -07 (one question per text, stored files never uploaded again), -08, -10, -11; the new route and the two new fields
  (`can.new_link`, `reminded.no_link`) are additive (ADR-015).
- incomplete: TK5-02 - the schedule on the request shows nothing and no record is written when an award becomes "not payable"
  (part of R6MT-01); R6MT-06 (the person's switch under an "include" company).
- regression: R6MT-01 (owed instalments leave every payment control on a hand-over inside the same vendor / to a user / back to
  the same vendor).
- conflict: none.

### pilot/FIX-CD5-2573 at `8f2f744f2`

- verified: CD5-02 (only the TCP connect takes a share, never under 2.5 s; handshake and greeting get the step timeout and a
  failure of either moves to the next address; at most four addresses with both families kept; `_arm` sets the step timeout also
  without a deadline; the first TLS error is the one reported; implicit TLS is wrapped once, with the configured host name as the
  checked name; nothing is sent before a 220 greeting, so the address loop cannot send a message twice); CD5-03 for every step
  that names an entity; CD5-04 (catalogue and dry run); CD5-05 (the restore answers a PLAN only - no device action on the server);
  CD5-06.
- incomplete: R6MT-07 (steps without a nameable entity).
- regression: none found.
- conflict: none.

## 4. Checked and fine

- Double charge / idempotency, utilities: a typed reading at an instant that already has a raw row is `record / reported`; a second
  press within 30 minutes of the cursor is `record`; a closed gap keeps its sum; the head gap is refused over measured or restored
  data, inside a billed range and above the power cap; the plan is re-made inside the write transaction (the dry run of the bill
  page is advice only); the main-database insert that fails takes the store change back.
- Decimals: the row changes no rounding. `_calibrated` still rounds once (Decimal, half up) and `_calibrated_windows` on the
  cumulative line; the fill adds integer Wh / mL of the daily rows; `previous_range` works on whole seconds of the local wall clock
  (month ends clamped, 23 / 25-hour days by aware arithmetic).
- `parseReading`: "1,234" and "12,345.6" are thousands, "1060,25" a decimal comma, "1234,567" refused; unchanged for "0,567"
  (still read as 567 - as before the row; the preview shows it).
- Tickets money: `gone` never hides an approved vendor demand (it stays "in payment" with its day and `late`); a paid instalment
  is unchanged; the demand rows find their day by ticket AND assignment, with the ticket-only fallback only for an order quote
  without an assignment; the late-first sort is stable and uses ISO days.
- New RFQ link: manager right checked first with an audited refusal; refused for a removed / declined / awarded vendor, a vendor
  reached by hand, a request past its deadline or not open, an erased / inactive / internal contact; expiry by the mint rule.
- Mail: the vetting of every resolved address still happens before the cut to four (one refused address refuses the name).
- Schedule-test restore: either `automation.manage` or `schedule.manage` anywhere; the plan is limited to what the caller can read.

## 5. Not covered (honest)

- No test of the three rows was run or read line by line for "can it fail"; only their names and the asserted reasons were read.
- CU5: the transit and defrost changes (CU5-07, -08) were read for structure only; the elevator and water-screen changes only as
  diffs.
- TK5: the vendor page files card (TK5-09) and the i18n additions were not read; `rfq-upload.ts` was read as a diff without its
  page.
- CD5: `ha_sync` snapshot repair was read as a diff with its two callers, not the whole reconcile; the SMTP class was checked
  against the standard library's `connect` / `_get_socket` from memory of CPython 3.12, not by running it.
