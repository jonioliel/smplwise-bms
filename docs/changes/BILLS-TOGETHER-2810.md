# BILLS-TOGETHER-2810 - the rows of the bills of 2.81 on one branch

`pilot/BILLS-TOGETHER-2810`, on the 2.80 train (`962b3f9180`). Electricity and water. No migration, no setting, no permission and no new screen beside those of the rows.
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

## Tests

`tests/test_bills_together_2810.py`: the meeting places, in electricity and water.

| What | Where | Result |
| --- | --- | --- |
| `test_bills_together_2810.py` before the change of the limit (`c07743a263`) | a workstation | 3 passed, 2 failed: 18 hours were offered and not 38 |
| The same without `settled` and without the change of the hours | - | NOT_RUN |
| With it: the two that failed, and the 11 of `test_bill_removed_and_back_2800.py` about the limit and about whose bill asks | a workstation | 13 passed |
| All the files of the rows, the tests of the bills and the meters, types, lint, unit and screens on this branch | the test server, after the gate of 2.80 | NOT_RUN |
| The full gate | - | NOT_RUN |
