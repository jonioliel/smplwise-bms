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

## 5. Tests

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

After it (`c5e2c1b3d6`):

| What | Result |
| --- | --- |
| The same tests of the bills, one more part | 157 passed, 1 skipped |
| A corrected price by the hours of the day (added after the merge) | 1 passed |
| The other 8 parts | NOT_RUN, in the queue |
| `test_turnover_hour_rest_2810.py`, types, lint, unit and browser tests on the merged tree | NOT_RUN, in the queue |
| The backend tests that run in every gate | NOT_RUN, in the queue |
| The full gate | NOT_RUN |
