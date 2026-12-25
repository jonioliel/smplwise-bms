# TURNOVER-HOUR-REST-2810 - what was left open around a turnover inside a day

Electricity and water. Follows TURNOVER-HOUR-AND-CARD-2800. No migration, no setting and no permission.

| | Before | Now |
| --- | --- | --- |
| A price of electricity is corrected after a turnover inside a day | the new price began on the day after it | it is of the hours of whoever entered on that day too |
| The last bill of who left at an hour | could be issued from the next day | on the day itself, after the hour |
| Hours of a quiet meter that are on nobody's bill | a note on the last bill | whoever issues a bill beside the turnover sees them |
| Two customers around the hour that the clock shows twice | could be asked about as days that were billed already | not asked |

## 1. A corrected price

A bill that was issued never changes, so a corrected price begins after the last bill that used it. When that bill ends inside its last day, the corrected
price now begins on that day. It begins on the day after it, as before, when somebody else was billed for the whole day, or when another price has that day.

A corrected price that no bill used yet can be corrected again, or moved to another day: it is replaced, on the day of the turnover too, and is not
followed by another one from the next day. Moved to a day that was billed already, it begins after the last bill (PRICE-MOVED-BACK-2810, a commit that
stands alone: `7b77cee4a4`, on the 2.80 train). Once a bill used it, the next correction begins after that bill.

Whoever left keeps the price their bill was issued with for their part of the day: a correction of that bill, and a bill that is made again after it
was cancelled, have the same price for it (`bill_ledger.prices_kept`). The same holds for a new price of water that begins on that day.

## 2. The last bill on the day itself

`bill_ledger.first_issue_day`, for both kinds. A bill that ends at an hour can be issued on its last day when

- the quarter of an hour of the turnover is over, because its consumption is split between the two, and
- every meter of the bill reported since. Otherwise the answer is 409 `meter_not_reported`, with the names of the meters.

From the next day on a person issues it also without that reading, as before. A bill of whole days is issued from the day after its last one, as before.
The issue date can be the day of the turnover.

## 3. Hours that are on nobody's bill

A bill ends where its meter last reported, and the next bill of the same account goes on from there. After a turnover there is no such next bill.
The issue window says it, and stops nothing (`services/bill_unbilled.py`, `unbilled_hours` of `GET .../bills/{bid}/before-issue`):

- before the last bill of who left, while the meter is quiet: from what hour until what hour;
- before the first bill of who entered, when the meter reported since: how much was used in these hours, and the number of the last bill. A correction of
  that bill adds them.

Turnovers by whole days too. Nothing is said when nothing was used, while nobody knows yet, or when the quarter hours of that day were deleted already.
A bill that is issued automatically tells nobody; the last bill of a turnover is never one of these.

## 4. The night the clock is moved back

The check of days that were billed already compared the hours as the clock shows them. It now counts the minutes since midnight.

## 5. Where it meets BILL-JUMP-MIDNIGHT-2810

Both rows add an empty list to the answer before an issue: `unbilled_hours` here, `also` there. Nothing of one replaces anything of the other: both sides
are kept everywhere. The whole merge, with `8073af8cd0`, is the branch `pilot/TURNOVER-HOUR-REST-2810-WITH-MIDNIGHT` (`d4bad3bfe9`, with the code of this row until `74bf866803`);
it can be merged as it is, or read beside this list. Paths under `frontend/` and `smplwise_vms/backend/`.

| File | How |
| --- | --- |
| `src/api/electricity-billing-mock.ts` | `NOTHING_TOLD` has both: `removed: [], unbilled_hours: []` and, at the end, `also: []` |
| `src/api/electricity-billing.ts`, `tests/electricity-ui.ts` | `sameDays` has both: `'quiet'` and the three `'midnight*'` |
| `src/electricity/before-issue-text.ts` | the import has `f2, fmtDateTime, fmtRange, ilsOr`; both types (`Hours`, `Also`); `unbilledText`, and after it `alsoLines`, `alsoText` and `alsoKey` |
| `src/electricity/before-issue.ts` | the import has `alsoKey, alsoText` and `unbilledText`; the notice is theirs (`removedKey`, `alsoNotice`), with the block `data-unbilled-hours` between `data-removed` and `alsoNotice(...)`. The line `const hours = unbilledText(...)` stays |
| `src/screens/water/page-bills.ts` | not of this row: the issue window is theirs (`this.openCorrection`, `this.issue(b)`, the window `also`), and the period in it is the one of the 2.80 train, `<dd class="num" data-period>${billed(b)}</dd>` |
| `smplwise/services/before_issue.py` | the import has `bill_neighbours` and `bill_unbilled`; `Found` has `hours` and then `also` (`look` gives `hours` by its place, so it stays the fourth); `api()` has both; `preview` ends with `replace(look(kind, conn, bill, snapshot, readings, bill_unbilled.read(kind, conn, provider, bill, snapshot)), also=bill_neighbours.also(...))` |
| `smplwise/services/bill_removed.py` | not of this row: `of_issued`, `standing` and `without` of the 2.80 train, and `_put_back` of theirs. One name for the reader of a sealed bill, `_sealed`, in all of them and in `bill_neighbours.py` |
| `smplwise/wire/energy_billing.py` | all four classes: `EnergyBillRef`, `EnergyUnbilledHours`, `EnergyJumpApart`, `EnergyAlsoCorrect`. The fields of `EnergyBeforeIssue` merge by themselves |
| `src/api/generated/wire-consumption.ts` | merges by itself; `scripts/gen_wire_types.py` says whether it is right |
| `tests/bill-jump-remove-2800.spec.ts`, `tests/bill-same-days-2800.spec.ts`, `tests/wkwater-mocks.ts` | the lines are theirs (`also: []`, `decided: null`), with `unbilled_hours: []` added |
| `tests/unit-bill-same-days-2800.spec.ts` | the import has `alsoKey, alsoText` and `unbilledText` |
| `tests/test_bill_readings_2800.py`, `tests/test_bill_same_days_2800.py` | the whole answer has both empty lists (one place, and three) |

Two places that git does not mark, because only one side has them, and that fail without it:

* `frontend/tests/bill-jump-midnight-2810.spec.ts`, `TOLD`: `unbilled_hours: []`, or the window stops at `undefined.length`.
* `smplwise_vms/backend/tests/test_bill_jump_midnight_2810.py`, the test that compares the whole answer: `"unbilled_hours": []`.

With `pilot/BILL-SAME-DAYS-REST-2810` there is no conflict (looked at with `ef984d1fab`), also when the two are together.

## 6. Tests

`tests/test_turnover_hour_rest_2810.py`, `frontend/tests/turnover-hour-rest-2810.spec.ts`, `unit-bill-same-days-2800.spec.ts`.

Before the merge of the 2.80 train (`9145ea3609`):

| What | Result |
| --- | --- |
| `test_turnover_hour_rest_2810.py` on the code before the change | 15 failed, 5 passed |
| The same with it | 20 passed |
| The tests of the bills, the meters and the customers, 7 parts of 16 | 1598 passed, 1 skipped; two parts were stopped by their time limit after their last test had passed |
| `turnover-hour-rest-2810.spec.ts`: three sizes, in the three projects | 18 passed |
| `bill-same-days-2800.spec.ts`, `bill-jump-remove-2800.spec.ts`, desktop and phone | 48 passed |
| Unit tests of the texts | 69 passed |
| Types, lint, wire types, route inventory, texts | no finding |

After it (`c5e2c1b3d6`, and the tests that were changed since):

| What | Result |
| --- | --- |
| `test_turnover_hour_rest_2810.py`, with a corrected price by the hours of the day | 21 passed |
| The other 9 parts of the tests of the bills, the meters and the customers | 2157 passed, 2 skipped, 9 failed: the answer before an issue has a new list, and a test wrote the hour of a split day without its instant. Both files again after the change of the tests (`7ebfb6ecfc`): 69 passed |
| The two files that one of these parts did not finish in its time | 73 passed |
| Types, lint, wire types, route inventory, texts | no finding |
| Unit tests of the texts | 71 passed |
| `turnover-hour-rest-2810.spec.ts` | 18 passed |
| The four files of the issue window and of the water bill beside it | 66 passed |
| The backend tests that run in every gate, 12 parts | Parts 0, 1, 2 and 4: 970 passed, 2 skipped, 3 expected to fail. Part 3: 580 passed until its time limit, and 129 of the rest; `test_get_routes_read_conn.py` of it and parts 5 to 11 NOT_RUN, in the queue |
| Together with BILL-JUMP-MIDNIGHT-2810 (`52e6c11bd8`), server | 186 passed, 3 failed, all three in the tests of that row, which had not run before: an import, a time zone and a date of the test itself; changed there (`8073af8cd0`), and NOT_RUN since |
| Together with it: types, lint, unit and browser tests | NOT_RUN, in the queue |
| A price that is corrected again (`74bf866803`): the new tests, the same on the code before it, and the files of the prices | NOT_RUN, in the queue |
| The full gate | NOT_RUN |
