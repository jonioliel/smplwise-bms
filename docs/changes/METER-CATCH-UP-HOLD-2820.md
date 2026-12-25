# METER-CATCH-UP-HOLD-2820 - a completion that waits in a bill is told as a completion

Row `METER-CATCH-UP-HOLD-2820`, version 2.82. Branch `pilot/METER-CATCH-UP-HOLD-2820`, on `pilot/METER-GAP-CAUGHT-UP-2820`. Electricity and water. No migration. **No amount of a bill changes, and no bill
is issued that waited before.**

## 1. What was wrong

A sensor that goes on showing its last number for some days brings the whole use of these days in the reading in which it moves again. That is a jump by the rules, so the bill waits for a person, which is
right as long as nobody decided otherwise. But the dialog said "the meter jumped" and proposed to take nearly all of it off. Measured (`METER-GAP-CAUGHT-UP-2820`, part 1): 720.00 kWh after three days,
in a bill of 2,400.00 kWh that is right, with a proposal to take off 718.25 kWh. Whoever accepted it billed the tenant too little.

## 2. What is done

A jump after a day or more in which the number of the meter was read and did not move is a line of its own in the dialog before the issue. It says how many days these were and how much came at once, and
then one of three:

| When | What it says | The proposal |
| --- | --- | --- |
| No more than 1.5 times what the meter ordinarily uses in so many days | "This completes those days: the amount is close to their ordinary consumption, up to 24.78 kWh." | None. The key says "Take off anyway" and opens the same window with an empty amount |
| More | "In that time it ordinarily measures up to 24.78 kWh." | As before this row |
| Fewer than three days are known before it | "There are not enough earlier days to compare with." | As before this row |

- **Whoever came in the middle of these days.** When they began before the first bill of the account, the line adds: "A part of the consumption belongs to the previous customer, of 2 days (5 to 6 October):
  about 440.00 kWh when divided evenly." When no turnover says that somebody had the place before, it says "is from before the bill begins". Nothing is proposed for that part, because what is taken off
  here is on nobody's bill. An account with a bill before this one is not told this: these days are on its own bill.
- The bill waits for a person exactly as before, also an automatic one. The reason is required, the history of the bill has it, and it can be put back.
- The key stands only on a line that the server lets be taken off (`can_take_off`).
- A completion and a false jump of the same day are two lines, each with its own words.
- `before-issue`: such a line has `stood`, with the days, `usual`, `fits`, `can_take_off` and `before`. When another bill already took off a part of the same jump, that amount is still offered, as it is for
  every jump.

## 3. How it is told from a wrong number

One place for the chart of the meter and for the bill: `services/meter_gaps.py` (`stops`). What is ordinary is the third highest day of the 14 before, as in the rule of the jumps (`meter_pace`), times
the days. It is not the highest quarter hour: in a home of 8.26 kWh a day with a boiler, that would have called 290 kWh after three days a completion (found by the review of 2026-12-25). Now 25 and 30 kWh
are one, and 100, 290 and 720 are not.

The chart has one more condition, because it has no jump to begin from: the step is also far above the ordinary quarter hours of the meter, or an empty place that is used again would look the same.

A wrong number that happens to be as large as the ordinary use of these days cannot be told from a completion by its readings, and neither can one after days in which the place was empty. That is one
reason why the bill still waits.

`METER-REPLAY-2820` speaks of times in which **no** reading was accepted, and has no rule for a sensor that stood still, so there are no two rules for the same gap. `TURNOVER-WAITING-DRAFT-2820` speaks of the
last bill of the customer who left, in the turnover window; this row of the first bill of the one who came, in its own dialog.

## 4. What is asked of the owner

May a bill with such a completion be issued without waiting, with the explanation in it? Until he answers it waits. The condition is in one place, `CATCH_UP_WAITS` in `services/bill_readings.py`: a setting
is read there. When it is off, a line that fits moves to the steps that are only told, and holds nothing: neither by itself, nor by making a small jump beside it look like a part of something large. A line that
does not fit, and one with days of somebody else, wait in any case. Tests pin both values.

## 5. Known limits

- A real use of more than 1.5 times that of ordinary days (a cold week) is told as a number that does not fit, with the proposal. The person sees both numbers.
- The part of the customer before is divided evenly. Nobody knows what was used on which of these days, and it is on no bill of his.
- The printed bill has the note it had ("a jump was counted"). Only the dialog was changed.
- The days are known as long as the quarter hours are kept (26 months as it comes).

## 6. Tests

| File | What |
| --- | --- |
| `tests/test_meter_catch_up_hold_2820.py` | electricity and water: a completion, taking it off all the same, a home whose use is not even with 25, 30, 100, 290 and 720 kWh, a meter without a history, a jump after less than a day, both on one day, an account that begins in the middle, the one condition with both its values, also beside a small and a large jump |
| `tests/bill-catch-up-hold-2820.spec.ts` | the dialog and the window, every project, Hebrew and English, a completion and a number that does not fit, beside other bills, and water without the key |

## 7. What ran

State of 2026-12-25, 09:00. The runs on the test server wait for the release of 2.81. `pilot/METER-CATCH-UP-HOLD-2820-ON-TRIAL` is this branch with the tree of 2.82, for its merge.

| Check | At | Result |
| --- | --- | --- |
| `test_meter_catch_up_hold_2820` (PC, 25.12 04:42) | `b5bd21499b` | cut off at ten minutes. 11 of the first 31 failed: the invented home had no two weeks before the stop. The tests were corrected, not the product |
| The same: the home, and the meter without a history (PC, 25.12 06:12) | `42b5cefd94` | 11 passed |
| The same: the one condition with both values, the two jumps of a day, whoever came in the middle (PC, 25.12 08:25) | `42b5cefd94` | 14 passed |
| The other 14 tests of the file, and the new tests on the code before each change | | NOT_RUN |
| The bills with jumps, removals, neighbours, chains, doubts and midnights, and `test_meter_pace_2800` | | NOT_RUN |
| `bill-catch-up-hold-2820`, `bill-jump-remove-2800`, `bill-same-days-2800`, the unit tests of the texts | | NOT_RUN |
| Types of the product and of the tests, ESLint, `gen_wire_types.py --check` | | NOT_RUN; the generated file was written by the script |
| Pictures | | NOT_RUN |

## 8. Release notes

- **עברית:** כשהמספר במונה לא השתנה כמה ימים ואז עלה בבת אחת, החלון שלפני הנפקת החשבון אומר כמה ימים זה היה ומה המונה מודד בדרך כלל בזמן כזה. כשהכמות מתאימה לצריכה הרגילה, כתוב שזו השלמה ולא מוצע להוריד אותה.
  כשהלקוח נכנס באמצע הימים האלה, כתוב כמה מהצריכה שייך לימים שלפניו. החשבון ממשיך לחכות לאישור, ומי שבדק ומצא שהכמות שגויה עדיין יכול להוריד אותה, עם סיבה. בחשמל ובמים.
- **English:** When the number of a meter did not change for some days and then rose at once, the dialog before the bill is issued says how many days these were and what the meter ordinarily measures in them.
  When the amount fits, it says that this completes those days and no longer proposes to take it off. When the customer came in the middle of them, it says how much is of the days before. The bill still
  waits for approval, and whoever checked and found the amount wrong can still take it off, with a reason. Electricity and water.
