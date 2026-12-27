# METER-CATCH-UP-HOLD-2820 - a completion in a bill is told as a completion, and the bill goes out

Row `METER-CATCH-UP-HOLD-2820`, version 2.82. Branch `pilot/METER-CATCH-UP-HOLD-2820`, on `pilot/METER-GAP-CAUGHT-UP-2820`. Electricity and water. No migration. **No amount of a bill changes.** By the decision of
the owner of 2026-12-25 (section 4) an automatic bill with a completion is issued by itself.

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
- Whether the bill waits is chosen (section 4). When it waits, the reason is required, the history of the bill has it, and it can be put back. When it does not, the same words stand among the lines
  that stop nothing, with "No approval is needed", and the completion can be taken off from there all the same, with a reason.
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
reason why a person can still be asked first (section 4).

`METER-REPLAY-2820` speaks of times in which **no** reading was accepted, and has no rule for a sensor that stood still, so there are no two rules for the same gap. `TURNOVER-WAITING-DRAFT-2820` speaks of the
last bill of the customer who left, in the turnover window; this row of the first bill of the one who came, in its own dialog.

## 4. The decision of the owner, 2026-12-25

An automatic bill with a completion is issued by itself, with a note in it. "And give an option to change it in the settings; not sure that we want to show the customer the communication fault." So there are
two choices, one pair for electricity and one for water (`services/bill_catch_up.py`):

| Choice | As it comes | The other one | Electricity | Water |
| --- | --- | --- | --- | --- |
| Whether it waits | it is issued as any other bill | it stays a draft, and a bill that a person made asks for a reason | `catch_up.hold` of the billing settings | `water.auto_bill_hold_catch_up` |
| Who reads the note | it is on the customer's bill | the staff only | `catch_up.tell` | `water.bill_tell_catch_up` |

- **Three cases wait whatever is chosen, two of them here and the third in the next point**, and the card says so: an amount that does not fit the ordinary usage, and a completion with days from before the customer came.
  As with every jump, an amount that does not fit and is not more than one percent of the rest of the bill is only told, and holds nothing.
- **A small jump beside a completion** is the third case, as in 2.81 (decided 2026-12-26): a jump that is less than one percent by itself, and more than that together with the completion, holds the bill, and both
  lines ask. The choice of the owner is of a completion alone, and another jump is a reason to look. Until then this branch let such a bill go out.
- **The note** says nothing of what happened to the readings. Hebrew: "הצריכה של המונה {name} מ-{start} עד {end}, {amount} קוט״ש, נרשמה יחד ביום האחרון. כל הכמות נספרה פעם אחת." English: "The usage of meter
  {name} from {start} to {end}, {amount} kWh, was recorded together on the last day. The whole amount was counted once." It stands where the bill said "The usage includes a jump of ...". When some of the days are
  from before the customer came, the words of the jump stay, because his bill does not name the days of another one; the choice of who reads it is the same.
- **For the staff only** the note is sealed with `staff_only`, also that of days without a change whose amount does not fit (it says "a jump of"). A jump without such days before it is no completion, and the
  customer reads of it as ever. The page of the bill shows it beside the paper: "For the staff only, not on the customer's bill". What a customer receives is made without it: the PDF
  in Hebrew and in English, also of a draft, and the snapshot that a resident's file is drawn from. Read in the code, 2026-12-25: the residents' application has that file and no text of a note, the export of the list of bills has no notes, and
  the product sends no bill by mail or WhatsApp: whoever sends one sends the PDF.
- **The moment of the issue decides.** A draft is computed again when it is issued, so it takes the choice of that moment. A bill that was issued stays as it is, also when it is printed again, because the
  choice is inside its sealed snapshot. A correction is a new bill.
- Whoever manages the tariffs of the medium changes these, and the audit log keeps it.
- A draft that waited before the choice was changed waits no longer after the next reading of the waiting drafts, and is issued by a person: the automatic run does not come back to it.

## 5. Known limits

- **A wrong number that is as large as the ordinary use of these days goes out as a completion.** Its readings are those of a completion, so nothing can tell them apart (section 3). The note on the bill names the meter,
  the days and the amount, and the office sees it too. Whoever wants a person to look at each of these chooses that they wait.
- A real use of more than 1.5 times that of ordinary days (a cold week) is told as a number that does not fit, with the proposal. The person sees both numbers.
- The part of the customer before is divided evenly. Nobody knows what was used on which of these days, and it is on no bill of his.
- A completion below the limit of the meter is not a jump, so its bill never waited and has no note. The chart of the meter says it.
- Days in which nothing was reported are divided evenly and were never a jump. Such a bill has the notes it had, for example "divided by time" at the edge of an electricity bill; the choice of who reads the note is of
  completions only.
- The days are known as long as the quarter hours are kept (26 months as it comes).

## 6. Tests

| File | What |
| --- | --- |
| `tests/test_meter_catch_up_hold_2820.py` | electricity and water: a completion, taking it off all the same, a home whose use is not even with 25, 30, 100, 290 and 720 kWh, a meter without a history, a jump after less than a day, both on one day, an account that begins in the middle, both values of the first choice, also beside a small and a large jump |
| `tests/test_meter_catch_up_setting_2820.py` | the automatic run with each choice, what waits in any case, the note in both languages, a hidden note in the PDF and in what a resident's file is drawn from, equal amounts, a choice that changed before and after the issue, taking it off, a false jump beside it, a meter that is subtracted, who may choose, the audit log, what an upgrade finds |
| `tests/bill-catch-up-setting-2820.spec.ts` | the card in both media, Hebrew and English, the page of a bill with the note on the paper and beside it, the dialog |
| `tests/bill-catch-up-hold-2820.spec.ts` | the dialog and the window, every project, Hebrew and English, a completion and a number that does not fit, beside other bills, and water without the key |

The dialog of the issue holds other bills and readings together without scrolling: in that case alone its two warnings are in the small text size with less padding, and on a tablet and a phone the key that takes a
completion off follows the last word of its line. The reason of taking a jump off is one line there, as the reason of the issue is. No sentence and no number changed. With the names of the demo the English
dialog has 6 or 7 pixels left on a phone and a tablet: with longer names it can scroll again. The keys at the bottom are outside the part that scrolls, and are always seen.

## 7. What ran

State of 2026-12-25, 09:00. The runs on the test server wait for the release of 2.81. `pilot/METER-CATCH-UP-HOLD-2820-ON-TRIAL` is this branch with the tree of 2.82, for its merge.

| Check | At | Result |
| --- | --- | --- |
| `test_meter_catch_up_hold_2820` (PC, 25.12 04:42) | `b5bd21499b` | cut off at ten minutes. 11 of the first 31 failed: the invented home had no two weeks before the stop. The tests were corrected, not the product |
| The same: the home, and the meter without a history (PC, 25.12 06:12) | `42b5cefd94` | 11 passed |
| The same: the one condition with both values, the two jumps of a day, whoever came in the middle (PC, 25.12 08:25) | `42b5cefd94` | 14 passed |
| The other 14 tests of the file, and the new tests on the code before each change | | NOT_RUN |
| The bills with jumps, removals, neighbours, chains, doubts and midnights, and `test_meter_pace_2800` | | NOT_RUN |
| `bill-catch-up-hold-2820` (test server, 27.12) | `57f6a9dee4` | 12 passed, 3 failed: a window scrolled, twice on a tablet and once on a phone. In the dialog of the issue the reason, without which the bill is not issued, was cut by the edge or under it. In English, which no test looked at, it was wholly under it |
| `bill-catch-up-hold-2820`, `bill-jump-remove-2800`, `bill-same-days-2800`, `bill-subtracted-silent-2820`, `bill-void-after-paid-2820` (PC, 27.12), every project; ESLint of the three changed files | `57f6a9dee4` with the fix of the windows | 252 passed; ESLint clean |
| The unit tests of the texts | | NOT_RUN |
| Types of the product and of the tests, ESLint, `gen_wire_types.py --check` | | NOT_RUN; the generated file was written by the script |
| The two choices: `test_meter_catch_up_setting_2820`, `bill-catch-up-setting-2820`, and both red on the code before | | NOT_RUN; the syntax of the changed files of the screens was checked with esbuild |
| Pictures of the two windows (PC, 27.12) | `57f6a9dee4` with the fix of the windows | made in every project, Hebrew and English; not kept in the repository |
| The third case of section 4, a small jump beside a completion (2026-12-26) | | NOT_RUN |

## 8. Release notes

- **עברית:** כשהמספר במונה לא השתנה כמה ימים ואז עלה בבת אחת, החלון שלפני הנפקת החשבון אומר כמה ימים זה היה ומה המונה מודד בדרך כלל בזמן כזה. כשהכמות מתאימה לצריכה הרגילה, כתוב שזו השלמה ולא מוצע להוריד אותה.
  כשהלקוח נכנס באמצע הימים האלה, כתוב כמה מהצריכה שייך לימים שלפניו. חשבון אוטומטי כזה יוצא לבד, עם הערה
  ללקוח שהצריכה של הימים האלה נרשמה יחד. בהגדרות אפשר לבחור שהוא יחכה לעובד, ושההערה תופיע רק לצוות. בשלושה מקרים החשבון מחכה לעובד בכל מקרה: כמות שלא מתאימה, השלמה של ימים שלפני כניסת הלקוח, והשלמה שיש לצידה עוד קפיצה במונה. מי שבדק ומצא שהכמות שגויה
  יכול להוריד אותה, עם סיבה. בחשמל ובמים.
- **English:** When the number of a meter did not change for some days and then rose at once, the dialog before the bill is issued says how many days these were and what the meter ordinarily measures in them.
  When the amount fits, it says that this completes those days and no longer proposes to take it off. When the customer came in the middle of them, it says how much is of the days before. An automatic
  bill of this kind goes out by itself, with a note for the customer that the usage of these days was recorded together. The settings can keep it for a person, and show the note to the staff only. Three cases
  wait for a person in any case: an amount that does not fit, a completion with days from before the customer came, and a completion with another jump beside it. Whoever checked and found the amount wrong can take it off, with a reason. Electricity and water.
