# TURNOVER-HOUR-AND-CARD-2800: a resident card for whoever enters, and the day and the hour of a turnover

Status: in development. Sections 1 and 2 are the first part, section 3 is the hour.

## 1. The resident card of whoever enters

Until 2.79 a turnover registered the next customer, and somebody then had to register the same person again as a resident. Now the window
of the turnover does both, unless the person who fills it in says no.

* `next.resident` of the request (docs/changes/CUSTOMER-TURNOVER-2780.md has the whole contract). Without the key nothing changes: a client
  of 2.79 gets the same answers.
* A person gets a card with his name, his telephone and the first day of the stay. A business gets one only when somebody typed who is
  registered.
* One telephone has one card in a building. When a card of the building has the same telephone, or belongs to the same customer (also by
  his mail), no second one is made: the window offers to link it. A linked card gets the place and keeps the units it had.
* A card belongs to one building. A card in another building is mentioned only to a person who reads that building. About a telephone that
  is registered in a building he does not read, nothing at all is different: not the answer, not its status, not the statements of the
  database.
* It is saved with the turnover or not at all. An undo erases a card that nobody changed or used since; otherwise it stays, with its
  customer, and the answer says so (`card_kept`).
* Whoever may not edit the residents of the building gets no card, no proposal and no word about one.
* A new card is made only by whoever may register a resident in that building. Whoever may do the turnover and link a card, but not register one,
  is offered only to link a card that is there.

The turnover sends no message, makes no join code, connects no telephone and marks nobody as receiving bills.

Code: `services/turnover_card.py`, with `customer_doors.register_person` for the card itself (the same function the customers' screen uses).

## 2. RESIDENT-FIRST-DAY-2800: a card opens on its first day

A resident card can have a first day (`lives_from`). Until now the residents' app did not look at it. Now a card whose first day has not
come reaches nothing in the app: nobody can join with it, and a phone that is connected through another card does not see its unit until
that day. The rule is in one place, `gate_devices.cards_of_number`, and in `gate_card_units.units_of_cards` for an extra unit.

* The day is the site's calendar day, from its midnight.
* A card without a first day, or whose day has come, is as it was.
* A phone that has only cards that wait stays paired. The page says "not open yet" with the day, keeps nothing of the place before, and
  opens by itself on that day.
* The management sees the card and the phones as before, and can end them. A join code cannot be made before the day (409
  `tenants_join_code_early`).
* docs/security/TENANTS_RESIDENT_GATE.md section 5.2 has the rule.

**For the release notes:** this is true for every resident card with a first day in the future, also one that was registered on the
residents' screen before the upgrade.

Not changed: messages of the building go to its residents also before their first day, and so does the link to the app when somebody sends
it. A copy of the person's own data names an extra unit that waits.

## 3. The day and the hour of a turnover

A turnover may have an hour. Without one everything is as in 2.79, to the letter: the same settings rows, the same bills, the same answers.

* Only the instant is kept (UTC): `customer_holdings.starts_at` / `ends_at` (migration `customer_holding_hours`), and for a billing account one settings
  row, `customers.account_hours.<energy|water>.<account id>`. The day of the turnover is the last one of the first bill and the first one of the
  second, and each bill computes its own part of it every time it is computed. A bill that was issued does not change.
* A quarter of an hour is the smallest measured part. An instant inside one divides it by the time, and the two parts are a whole: whoever leaves
  gets the rounded part and whoever enters gets the rest, so the two bills together have exactly what the meter counted that day. Both bills say
  that this is an estimate, and of which quarter of an hour.
* A meter that was replaced on that day: each bill has the reading of the meter that was there for its customer. When both changes are in one quarter
  of an hour, that quarter is still split by the time, so one of the two can pay for some minutes of the other meter. A bill that ends at the very
  instant of a replacement ends with the last number of the old meter (`energy_consumption.closing_on`), typed or measured; one that is older than a quarter hour is marked as an estimate; this holds for every bill, of electricity and of water, also one that
  ends at midnight.
* An account that has an hour shows it on the bill, of electricity and of water: beside the days of the period, on the screen, on paper and in the PDF, and in a note about
  a day that is split between two customers.
  The bill document is in Hebrew in every language, as its PDF is, so its one new text is counted with those (`docs/i18n/EN_RATCHET.json`, 1000 -> 1001).
* Two customers can hold a place on one day only when their hours do not overlap.
* **A reading somebody typed** is compared with the measurement and stays with the turnover. The bill follows the measurement. A difference of more
  than 1% of what the meter counted on that day, or 5 kWh / 0.5 m3 (whichever is more), needs a reason, and the server asks for it too. When the
  meter was silent around that hour, the preview offers the manual reading that exists since the energy module; that one decides the split.
* **The clock is moved back:** the hour came twice, and the window asks which one is meant. An hour that was skipped is refused.
* Quarter hours are kept for the time the owner chose (26 months unless changed), and after that a day has only its total. The quarter hours of a day that was split are not deleted with
  the rest (`account_span.split_days`, `EnergyStore.prune`), so the part of each customer is always computed from the measurement, also when a
  reading is corrected later. That is 96 small rows for a meter. A turnover that is told after the day has lost them cannot have an hour, and
  the preview says so. A day whose quarter hours are not there is not known, never nothing.
  The page "data retention" says that these days are not deleted, when there are any (`storage.split_days` of `GET /energy/settings`).
* **Backup:** the quarter hours of these days go with every archive (`energy/split-days.json`, `water/split-days.json`), as the daily totals do,
  also when the history is not included. A merge fills only what is missing here; a replacement takes the archive's, unless a quarter hour here
  covers more. An archive without such days has no new file in it.

Code: `services/turnover_hour.py`, `services/account_span.py` (`Span.starts_at` / `ends_at`), `energy_consumption.between`, `energy_billing.py`,
`water_billing.py`, `energy_store.py`, `customers.py` (`meet`), `customer_restore.py`; the window: `customer-card/turnover-dialog.ts`, `turnover-logic.ts`.

**Going back to 2.79:** 2.79 does not know the hour. After a turnover with one it bills the whole day of the turnover to both customers in any bill
that is computed there, and it deletes the quarter hours of that day with the rest. Bills that were issued do not change.

## Beside the other rows of 2.80

The row that boards later adapts itself. What git does not mark:

* **BILL-SAME-DAYS-WARN-2800** compares bills by their days. The day of a turnover with an hour is on two bills, so `bill_same_days` has to compare the
  hours too (`period.from_time` / `to_time` of the snapshot). Without it every first bill after such a turnover asks about "days that were billed".
* **BILL-JUMP-REMOVE-2800:** `compute` of both utilities takes `until` and `removals`. A jump over the hour of a turnover is in both bills, each with its
  own part, and is taken off in each.
* **METERS-RATIO-2790** and **METER-REPLACE-START-2800:** a meter that was replaced on the day of the turnover, before or after its hour.
  `closing_on` reads with the ratio of the period (`closing_at`), and the number that is written on the meter is taken with the ratio of the meter it was read on (`Anchor.read_at`).
  A ratio that is corrected later from the day of the replacement is only of the new meter, also in a quarter of an hour that both meters and both customers share.
* **CUSTOMER-ROLE-2800:** whoever keeps the customers registers no new resident by a turnover (section 1).

## The train merged into this branch

`pilot/TRAIN-2800` was merged here with 0266, the correction of a bill, the bills of the residents and the PDF of a water bill. What was settled by hand and touches a number:

* **`energy_consumption.closing_on`** keeps both rules. It reads through `closing_at` of METERS-RATIO-2790 (at the end of a period the ratio is the one that was in force until then), and a
  meter that was replaced at that very instant gives the last number of the old meter. `meter_window` calls only `closing_on`, for a whole period and for one that stops at the last report.
* **`Anchor.read_at`** (new, only for a meter that was replaced at the end of the bill): when its last number was read. `energy_billing._face` takes the ratio of that time, so the number
  written on the meter and its ratio are of the meter, and of the moment, the reading came from: never of the meter that replaced it, and not of a ratio that began after the reading.
  The last reading that is typed when a replacement is written down goes by the same rule since `7ee8cead0`, also when the ratio was corrected from a later day before that.
* **`EnergyProvider.consumption_many`** passes both to the store: how far back the quarter hours are kept, and the instant that splits a day whose quarter hours are kept for two customers.
* **`BillSnapshot`** has the hours of the period and the mark of a water bill; its quantities are read by the unit of the bill.

The rest does not touch a number: the list of guarded migrations has 0266 and 0267, two imports and the English texts keep both sides, the inventory of the routes was made again, and the
Hebrew that is kept on purpose is 1005 (counted by `scripts/i18n_missing_keys.mjs`).

## A meter that is replaced shortly after the customer

A bill does not change after it is issued, so the number that is printed on it has to be the number of one meter. `energy_counter.reading_between` says what a
meter showed at an instant on the bills and in the preview of a turnover, for electricity and for water. (The log of the typed readings of a meter and its calibration still work it out
on their own, in `energy_calibration.raw_reading_at`; that follows in 2.81.)

* No line is drawn from the last reading of the meter that was taken out to the first one of the meter that was put in.
* Before the replacement it is the last number that was read on the old meter (its final reading, when that was typed). Within 15 minutes it is a `reading`, otherwise `interpolated`.
* After the replacement only the readings of the new meter count, and at its very minute each side has its own meter, also when the first reading of the new one was not typed
  (`BoundaryReading.life_from`).

The quantities and the amounts were right before and did not change; only the two numbers of the meter on the bills around a replacement did.
Left for 2.81 (`TURNOVER-RATIO-SAME-DAY-2810`): the ratio of a meter that was put in on the day of the turnover can be corrected from that day only after the final bill is voided.
The guide says so.

## Tests

`tests/test_bill_hours_2800.py`, `tests/test_turnover_hour_2800.py`, `tests/test_turnover_hour_restore_2800.py`, `tests/test_turnover_hour_keeps_2800.py`, `frontend/tests/turnover-hour-2800.spec.ts`, `frontend/tests/turnover-hour-water-2800.spec.ts`, `unit-turnover-hour-2800.spec.ts`,
`tests/test_turnover_card_2800.py`, `tests/test_resident_first_day_2800.py`, `frontend/tests/customer-turnover-2780.spec.ts`,
`unit-customer-turnover-2780.spec.ts`, `unit-resident-2690.spec.ts`, `evidence-resident-2690.spec.ts`. With another row of 2.80 in the tree:
`tests/test_turnover_hour_beside_2800.py`, `tests/test_resident_bills_hour_2800.py`, `tests/test_meter_and_customer_same_day_2800.py`.

Results of 2026-12-23, on the test server:

| What | Result |
|---|---|
| The hour, the quarter hours that are kept, the restore, the notes of the bills | 97 passed |
| The resident card, the first day, the days that are shared with other rows | 41 passed, 6 skipped (their rows are not in this branch) |
| The same on a tree with RESIDENT-BILLS, METERS-RATIO, CUSTOMER-ROLE, BILL-JUMP-REMOVE and EMPTY-DAYS-SUM | 14 and 80 passed, none skipped |
| The same two groups again with the water of a replaced meter: with the other rows of 2.80 in the tree; with the water bills and the speed of the pages | 95 passed, none skipped; 129 passed |
| The last number of the old meter that nobody typed (the last change of code): the test before the change; the hour and the bills of the two with it | 3 of 5 failed; 59 passed |
| Store and restore of the customers; bills and their correction; backup | 76, 41 and 132 passed |
| Customers, their speed and the change of a customer | 112 and 17 passed |
| Energy and water; residents; customers and turnovers; contracts and migrations | 151, 372, 252 and 620 passed, and one expected failure in three of them, below |
| Pages: the hour on three sizes; the turnover on a desktop, a tablet and a phone; the bills and the meters beside it | 21 passed; 102 and 53 passed, and one test that looked at the wrong place was corrected and ran again with the rest of the card, 18 passed; 129 passed |
| Type checks and lint of the changed files | clean |
| Unit tests of the pages; the residents' app | 145 passed, and the one that needs the files of the image passed when they were there; 48 passed |

**The numbers of the migrations.** This row has 0267, right after 0266 of METERS-RATIO-2790. The train was merged into this branch, so both are here and the three tests that want
the numbers without a gap pass. On the branch before that merge they were the only failures.

NOT_RUN: the full gate, and `test_release_check.py`, which needs a whole checkout.
