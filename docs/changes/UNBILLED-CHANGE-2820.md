# UNBILLED-CHANGE-2820: what a correction really does to the bill that has hours missing

Version 2.82. Electricity and water. Branch `pilot/UNBILLED-CHANGE-2820`, on `pilot/TRIAL-2810` (`430c5401bb`) with BILL-REMOVED-TAKER-2810 (`5e4edb46af`).

## What was wrong

Before the first bill of whoever entered, the issue window tells the hours of a meter that are on nobody's bill (TURNOVER-HOUR-REST-2810). It said what the meter counted and that a
correction of the last bill "can add them". That is true when the formula of the bill is the meter itself. It is not when the formula subtracts the meter, multiplies it, or has two meters
that cancel out. The bills and the corrections were right all along; only the sentence was not.

By hand, a main meter less the meter of a unit: 708.500 less 350.083 is 358.42 kWh on the bill. The unit counted 12.667 more by the hour of the turnover, so the correction is 708.500 less
362.750, 345.75. The sentence offered to add 12.67, and the correction takes 12.67 off.

## What it does now

`unbilled_hours` of `GET .../bills/{id}/before-issue` has two more fields:

- `change`: what the correction comes to, less what the bill has. It is computed as the correction itself is, and nothing is written. Every meter of one bill has the same number. Null when
  the correction cannot be computed (a formula below zero), when the total changes and the amount does not, and when the caller may not read that bill.
- `subtracted`: the formula of the bill that is asked about takes the meter off. It is for the last bill, while the meter is quiet and nobody knows how much.

| The correction | What is said |
| --- | --- |
| adds just what the one meter counted | as before |
| adds something else | "תיקון של חשבון 7 יוסיף לו 6.34 קוט״ש." |
| takes off | "תיקון של חשבון 7 יוריד ממנו 12.67 קוט״ש." |
| changes nothing | "תיקון של חשבון 7 לא ישנה אותו." |
| cannot be said | "כמה ישתנה חשבון 7 ייראה בתיקון שלו." |

Before it stands what each meter counted, as before, and the sentence about the bill comes once for each bill, for two bills at most and then
"ועוד 3", as the meters. Of a bill outside the permission of the caller it says that this can be corrected
there, and no longer that the hours can be added. A quiet meter that the formula takes off gets "המונה הזה מוחסר בחשבון.", the sentence of the unusual readings.

## What stays

- The change is of the whole correction. When something else moved in that bill as well, a late reading for example, it is in the number.
- No migration, and no change of an amount in any bill.

## Tests

`tests/test_unbilled_change_2820.py`: a main meter less a unit in electricity and in water (one of them quiet, both, both and they cancel out), and an account that took the formula of a real
virtual meter, made through its own route: the main meter less a unit, a sum, and half of a meter. A correction below zero, and a caller who may not read the other bill.

| What | Where | Result |
| --- | --- | --- |
| The 15 cases on `b8607fd222`, before the change | the test server | 15 failed, as expected: the bills and the corrections come to the numbers counted by hand, and nothing tells the change |
