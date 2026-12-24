# BILLS-TOGETHER-2810 - the rows of the bills of 2.81 on one branch

`pilot/BILLS-TOGETHER-2810`, on 2.80.0 (`release/2800-all`, `647109dc58`). Electricity and water. No migration, no setting, no permission and no new screen beside those of the rows.
In this order: PRICE-MOVED-BACK-2810, BILL-SAME-DAYS-REST-2810, TURNOVER-HOUR-REST-2810 with BILL-JUMP-MIDNIGHT-2810 (their joined branch), METERS-RATIO-REST-2810 and
TURNOVER-RATIO-SAME-DAY-2810, SILENT-METER-QUARTER-2810 and LATE-BILL-WORDS-2810. Each row has its own document.

## Where they meet, beside the conflicts that git shows

METER-LEVEL-MEMORY-2800 came to the train after BILL-JUMP-MIDNIGHT-2810 was written: when a meter is back at its level after false numbers, no more of a jump among them
stays off the bills than they added too much.

| Place | Before | Now |
| --- | --- | --- |
| The correction that the window foretells (`bill_neighbours._will_be`) | took off all that the other bill did | what still stands (`bill_removed.settled`), as the correction itself |
| The preview of putting a jump back while the bill before takes it off (`bill_removed._put_back`) | the same | the same |
| How much of a jump over the end of a bill can be taken off (`bill_readings.read`) | what the other bill took off its own part was counted as if it was another jump, so this bill could take off less than its part | the two are one removal; only what was taken off other jumps leaves less. The limit is of 2.80 |
| Hours that nobody pays for (`bill_unbilled`) | with the false jump that whoever entered took off | without it |

By hand, the first and the third: 40 hours of use too many between 23:00 and 01:00, half on each side of the end of the bill, and 38 of them are too much once the meter is back. The
second bill took off 40, so 20. The first takes off 38, so 19, and has 240 hours; with the old limit it could take off no more than 18, so 9, and stayed at 250.

## What the review of `12e9d99b10` found

| Finding | Now |
| --- | --- |
| The merge lost the import of `bill_readings` in `before_issue.py` without a conflict: the pass that reads the waiting drafts again failed | The import is back |
| The same pass did not know what the bill before took off, so a draft could stop waiting while the same jump was taken off twice | It gets `bill_removed.elsewhere(...)`, as the computation does |
| The drawn cases of "nothing is lost or paid twice" failed in every case with a replaced meter | The test was wrong: a replacement at the minute of the last reading is refused on purpose. It is now one minute after. The amounts that were counted by hand did not change |
| A price that is moved back over another price of the tariff took its place without a word | 409 `version_between`, when the change is for later bills only. A change in place at a date that the user chose stays as it was |

## The quarter of an hour that the last bill cut

SILENT-METER-QUARTER-2810 and LATE-BILL-WORDS-2810 are merged too. The first does not change what is told about hours that nobody pays for: the last bill of an account stays as it was.
So the difference was there after the merge, and was measured against a count by hand and against what a correction of the bill adds:

| Case | Told before | A correction adds (and by hand) | Now |
| --- | --- | --- | --- |
| The last reading is inside a quarter of an hour, a steady load | 12.50 kWh | 12.67 kWh | 12.67 |
| The same, 3 kWh more after that reading | 14.50 kWh | 15.67 kWh | 15.67 |
| The customer left at the minute of the last reading, a steady load | nothing | 0.17 kWh | 0.17 |
| The same, 3 kWh more after that reading | nothing (the bill 350.08, corrected 351.25) | 1.17 kWh | 1.17 |

`bill_unbilled` now adds what came later into the quarter of an hour that the last bill cut, up to the part of the quarter that belongs to the customer who left. A meter that goes on
reporting is not told. `tests/test_unbilled_quarter_2810.py`.

The review of `68812eec10` found two more, both fixed:

| Finding | Now |
| --- | --- |
| The last bill was rounded down (350.004, billed 350.00): the difference, 1.254, was a little over the part of the quarter, 1.250, and nothing was told | the difference may be over the part by the rounding of the bill, and the part is told: 1.25 |
| The quarter hours of the day on which the last bill began were deleted years ago, and that hid the hours after its end too | what came after the end is told by itself: 12.50 |

An account of several meters, as a virtual meter is billed, is told of each meter by its own name, with what that meter counted. For a meter that the formula subtracts this is not what the bill
would grow by: with two equal meters, one less the other, 1.17 is told of each and a correction changes nothing. That is of TURNOVER-HOUR-REST-2810 and was not changed here.

## Tests

`tests/test_bills_together_2810.py`: the meeting places, in electricity and water.

| What | Where | Result |
| --- | --- | --- |
| `test_bills_together_2810.py` before the change of the limit (`c07743a263`) | a workstation | 3 passed, 2 failed: 18 hours were offered and not 38 |
| The same without `settled` and without the change of the hours | a workstation | 5 failed, as expected |
| With it: the two that failed, and the 11 of `test_bill_removed_and_back_2800.py` about the limit and about whose bill asks | a workstation | 13 passed |
| The review: the draft that goes on waiting (electricity, water) and the price over another one, on `12e9d99b10` | a workstation | 3 failed, as expected |
| The same with the fixes, and the rest of the price file | a workstation | 7 passed |
| The 5 tests of BILL-SAME-DAYS-REST-2810 about waiting drafts, with the fixes (4 of them failed on `12e9d99b10`) | a workstation | 5 passed |
| "Nothing is lost or paid twice", drawn cases 0 to 5, with the fixes | a workstation | 6 passed |
| "Nothing is lost or paid twice", all 12 drawn cases, on the base of 2.81 | the test server, `fe1ede3e21` | passed. 3 others of that file failed: the tests asked for a wrong answer code, a field that is not there, and the number on the meter after their own retention run. The amounts were right |
| The files of the rows, 11 files | the test server, `3928285234` | 125 passed, 1 failed: its record was from before two fields of 2.80 |
| The tests of the bills, the meters and the turnovers, 104 files | the test server, `3928285234` | 3120 passed, 3 skipped, 2 failed: the record of the statements was from before TURNOVER-HOUR-REST-2810 |
| The three files of those failures, after the fixes of the tests | the test server, `81e7f0d5c9` | 66 passed |
| Wire types, both type checks, eslint | the test server, `81e7f0d5c9` | passed (the type check failed before: two fields of the demo data) |
| Unit tests of the words and of the bill | the test server, `3928285234` | 120 passed |
| Screens of the rows and of the bills, desktop, tablet and phone | the test server, `3928285234` | 233 passed, 76 skipped (all of METERS-RATIO-2790). The file of the jump over midnight again on `81e7f0d5c9`: 21 passed |
| The ledger, the meeting places, the turnover hour and the ratio inside a day, after the last change of code | the test server, `2ff5b7d262` | 86 passed |
| The quarter hour that the last bill cut, the 3 cases that were written then, before the fix (`dac65d5398`) | a workstation | 3 failed, as expected |
| The 104 files of the bills, the meters and the turnovers again, with SILENT-METER-QUARTER-2810 and LATE-BILL-WORDS-2810 | the test server, `68812eec10` | 3124 passed, 3 skipped |
| The files of the rows, but for `bills_together` and `turnover_ratio_same_day` (both are below) | the test server, `68812eec10` | 176 passed |
| Wire types, both type checks, eslint, unit tests, the screens of the rows and of the bills | the test server, `68812eec10` | passed; 120 passed; 233 passed, 76 skipped (all of METERS-RATIO-2790) |
| The two findings of the second review, with water, the hour that comes twice, a replaced meter and a sum of meters (15 cases), before the fix | the test server, `68812eec10` with the new tests | 2 failed, as expected: the two findings. The others passed |
| After the fix: `test_unbilled_quarter`, `bills_together` and `turnover_hour_rest`; `turnover_ratio_same_day`, `silent_meter_quarter`, `late_bill_words` and `bill_jump_midnight`; `bill_jump_hour`, `bill_removed_and_back`, `bill_ledger_lifecycle_b`, `bill_hours` and `meter_and_customer_same_day` | the test server, `405ec229bf` | 47, 90 and 121 passed |
| The branches of the rows by themselves, but for PRICE-MOVED-BACK-2810 | - | NOT_RUN: they are merged only as this branch |
| A meter with a formula of its own (VIRTUAL-METER-2810 is not on this branch) | - | NOT_RUN: only an account whose formula has several meters |
| The full gate | - | NOT_RUN |
