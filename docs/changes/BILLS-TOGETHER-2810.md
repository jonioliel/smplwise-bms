# BILLS-TOGETHER-2810 - the rows of the bills of 2.81 on one branch

`pilot/BILLS-TOGETHER-2810`, on 2.80.0 (`release/2800-all`, `647109dc58`). Electricity and water. No migration, no setting, no permission and no new screen beside those of the rows.
In this order: PRICE-MOVED-BACK-2810, BILL-SAME-DAYS-REST-2810, TURNOVER-HOUR-REST-2810 with BILL-JUMP-MIDNIGHT-2810 (their joined branch), METERS-RATIO-REST-2810 and
TURNOVER-RATIO-SAME-DAY-2810. Each row has its own document.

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

Known: the hours that nobody pays for can differ a little from a count by hand when the last reading is not at the beginning of a quarter of an hour. SILENT-METER-QUARTER-2810 changes that place
and is not on this branch. To check again when it is merged.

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
| All the files of the rows, the tests of the bills and the meters, types, lint, unit and screens on this branch | the test server, after the gate of 2.80 | NOT_RUN |
| The full gate | - | NOT_RUN |
