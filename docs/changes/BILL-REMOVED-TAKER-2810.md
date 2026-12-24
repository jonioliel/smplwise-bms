# BILL-REMOVED-TAKER-2810 - what somebody else took off the same false numbers

`pilot/BILL-REMOVED-TAKER-2810`, on the trial tree of 2.81 (`be60348f45`). Electricity and water. A fault of 2.80. No migration, setting, permission or screen.

## The fault

A meter shows false numbers for a while, and is then back at its level. From then on it is known how much was counted too much, and no more than that can be taken off all the bills together
(METER-LEVEL-MEMORY-2800). What other bills took off already leaves less of it. `bill_removed.elsewhere` did not count, or counted wrongly, what the bills of other accounts took off:

| Case | Until now | Who loses |
| --- | --- | --- |
| Whoever left took a jump off, and it was read after the turnover (a jump over the hour or the midnight of it) | not counted | the building |
| The false numbers began in the quarter of an hour that the turnover cuts, after it | not counted | the building |
| Whoever entered has an issued bill already | nothing of who left was counted | the building |
| Three customers one after the other | only the one who took off the most | the building |
| Whoever entered took it off first, and then the last bill of who left is corrected | not counted | the building |
| A neighbour who shares the meter took it off, and the bill before mine is a draft | counted as if it was off my bill | the customer, who is offered too little |
| A neighbour took it off and whoever left did not | the same | the customer |

Too much is not taken off by itself: somebody decides it in the draft, up to the limit that is offered and accepted there. The words "counted too much" on the paper were wrong by the same amount.

By hand, the first case: 29 hours of use were too much, 290 kWh or 1.45 m3. Whoever left had 20 of them off, so 9 are left. The bill of who entered offered and accepted a jump of 20 whole:
11 hours, 110 kWh or 0.55 m3, that were used and that nobody would pay for.

## Now

- The accounts before and after are those of the recorded turnovers, one after the other (`customer_turnover.in_line`), and all of them count.
- When no turnover into the account is recorded, nobody can tell a neighbour from whoever had the meter before. Then one other account counts: the one that took off the most of the time
  before the first bill of this account. A jump over that time counts by its part.
- A bill that has a part of a quarter of an hour counts for all the false numbers that began in it.

## What stays

- Several customers one after the other without a recorded turnover: only one of them counts, so too much can still be offered.
- Without a recorded turnover, what whoever entered took off is not known to a correction of the last bill of who left.
- Two accounts that charged the same meter side by side and both went on into one account count together: 10 and 10 of the same hours are 20, and the customer is offered too little.
- When a turnover into the account is recorded, but this meter was on another account before that nobody recorded, what was taken off there is not counted: of 29 with 20 off, 29 are
  offered and not 9. Both are rare, were found by the review of `0d7bab6ca6`, and are left for 2.82.
- A removal that was decided before the meter was back is limited when the bill is computed again only by what is off the same bill and the one before it. That is BILL-REMOVED-TWICE-2820, in 2.82.

`elsewhere` and `tests/test_bill_removed_neighbour_2820.py` began as BILL-REMOVED-NEIGHBOUR-2820 (`3f02217bda`). One test of that file needs BILL-REMOVED-TWICE-2820 and stays there.

## Tests

`tests/test_bill_removed_taker_2810.py`, `tests/test_bill_removed_neighbour_2820.py`: each case in electricity and in water, counted by hand.

| What | Where | Result |
| --- | --- | --- |
| The cases on the code of `be60348f45`, before the fix | the test server | 24 failed, as expected: all 16 of the new file but those that say what does not change, and 8 of the other one |
| The same with the fix, before the commit | the test server | passed |
| ruff on `smplwise/` | the test server | clean |
| The tests of the bills, the meters and the turnovers (158 files) on `0d7bab6ca6` | the test server | 4434 passed, 3 skipped, 0 failed |
| The tests on the merged trial tree | - | NOT_RUN |
| The full gate | - | NOT_RUN |
