# UNBILLED-CHANGE-2820: what a correction really does to the bill that has hours missing

Version 2.82. Electricity and water. Branch `pilot/UNBILLED-CHANGE-2820`, on `pilot/TRIAL-2810` (`430c5401bb`) with BILL-REMOVED-TAKER-2810 (`5e4edb46af`).

## What was wrong

Before the first bill of whoever entered, the issue window tells the hours of a meter that are on nobody's bill (TURNOVER-HOUR-REST-2810). It said what the meter counted and that a
correction of the last bill "can add them". That is true when the formula of the bill is the meter itself. It is not when the formula subtracts the meter, multiplies it, or has two meters
that cancel out. The bills and the corrections were right all along; only the sentence was not.

By hand, a main meter less the meter of a unit: 708.500 less 350.083 is 358.42 kWh on the bill. The unit counted 12.667 more by the hour of the turnover, so the correction is 708.500 less
362.750, 345.75. The sentence offered to add 12.67, and the correction takes 12.67 off.

## What it does now

`unbilled_hours` of `GET .../bills/{id}/before-issue` has three more fields:

- `change`: what the correction comes to, less what the bill has. It is computed as the correction itself is, and nothing is written. Every meter of one bill has the same number. Null when
  the correction cannot be computed (a formula below zero; any other failure is written to the log, and the bill that is being issued is issued all the same), when the total changes and the amount does not, and when the caller may not read that bill.
  What this draft takes off a false jump is taken off there too, as it is in `amount`: the later decision counts, as in BILL-JUMP-MIDNIGHT-2810. The draft of the correction itself still begins
  with its part of the jump and offers to take it off.
- `correction_id`: the draft of a correction of that bill, when there is one. The window opens it with "לטיוטת התיקון", because a second one is refused with 409.
- `subtracted`: the formula of the bill that is asked about takes the meter off. It is for the last bill, while the meter is quiet and nobody knows how much.

| The correction | What is said |
| --- | --- |
| adds just what the one meter counted | as before |
| adds something else | "תיקון של חשבון 7 יוסיף לו 6.34 קוט״ש." |
| takes off | "תיקון של חשבון 7 יוריד ממנו 12.67 קוט״ש." |
| changes nothing | "תיקון של חשבון 7 לא ישנה אותו." |
| cannot be said | "כמה ישתנה חשבון 7 ייראה בתיקון שלו." |

Before it stands what each meter counted, as before, and the sentence about the bill comes once for each bill, for one bill, and then how
many more ("ועוד 4"): with a key beside each, two did not fit in a low window without scrolling. With more than two meters, only the first one is told there too. Of a bill outside the permission of the caller it says that this can be corrected
there, and no longer that the hours can be added. A quiet meter that the formula takes off gets "המונה הזה מוחסר בחשבון.", the sentence of the unusual readings.

## What stays

- The change is of the whole correction. When something else moved in that bill as well, a late reading for example, it is in the number.
- No migration, and no change of an amount in any bill.

## Tests

`tests/test_unbilled_change_2820.py`: a main meter less a unit in electricity and in water (one of them quiet, both, both and they cancel out), and an account that took the formula of a real
virtual meter, made through its own route: the main meter less a unit, a sum, and half of a meter. A correction below zero, and a caller who may not read the other bill. A false jump that this draft took off,
and a correction that fails while the next bill is issued, both in electricity and in water.

| What | Where | Result |
| --- | --- | --- |
| The 15 cases on `b8607fd222`, before the change | the test server | 15 failed, as expected: the bills and the corrections come to the numbers counted by hand, and nothing tells the change |
| The same 15 on `0ede73d671` | the test server | 15 passed |
| The tests of the bills, the turnovers and the virtual meters (103 files) on `0ede73d671` | the test server | 2879 passed, 3 skipped, 3 failed: two tests compared the whole answer, which has new fields now |
| The types, and the generated wire types | the test server | clean |
| ruff on `smplwise/` and the new tests | the test server | clean |

After `0ede73d671` came what the reviews found: the false jump that this draft took off, `correction_id`, one sentence instead of two, and a correction that fails. On that code:

| What | Where | Result |
| --- | --- | --- |
| The false jump on `0ede73d671`, electricity | the workstation | failed as expected: 102.00 instead of 6.00 (the numbers of the test were changed afterwards) |
| The false jump, electricity, and "both, and one had more" with `correction_id`, before the last edit of `bill_unbilled.py` | the workstation | 2 passed |
| All the tests of this row, 19, on `d44e10b14c` | the test server | 19 passed |
| The 103 near files on `d44e10b14c` | the test server | 2882 passed, 3 skipped. In a first run, while other jobs filled the disk, the parts 0 and 1 stopped with "database or disk is full" and `test_a_resident_gets_his_bill_in_both_languages_and_nobody_elses` failed; the three parts were run again from the start |
| ruff, the wire types, both type checks, eslint of the changed files | the test server | no errors |
| The unit tests of the texts and the languages | the test server | 124 passed |
| turnover-hour-rest-2810, bill-same-days-2800, bill-jump-midnight-2810, water-climb-warn-2810 | the test server | 234 passed |
| The row in the tree of 2.81.2 (`d729455d77`, where its commits were picked as `a75fafa41d` to `f57effa388`), run and reported by the agent of that train: the changed server test files, all the test files of bills in two parts, of meters and of water | the test server | none failed |
| The same tree: the types of the application and of the tests, eslint of 59 files, ruff, the generated types | the test server | no errors |
| The same tree: all the unit tests | the test server | 7,792 passed |
| The same tree: the changed browser tests | the test server | 45 passed |
| `4fcf8449d0`, one style commit of the tiles later: customer-turnover-2780, customer-card-off-2780, customer-card-on-2780 | the test server | 206 passed, 160 skipped |
