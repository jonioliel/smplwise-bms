# ELEC-PART-MEASURED-HOLD-2830 - an automatic electricity bill of a part of the period waits for a person

Electricity. Version 2.83. No migration. No sum changes. Branch `pilot/ELEC-PART-MEASURED-HOLD-2830`, on `WATER-PART-MEASURED-HOLD-2830` (`e80a9f6db7`).
The owner, 2026-12-26 (the page of the morning, question 13): "yes, it waits as a draft with a notice, and it can be changed in the settings". The water has the same with a setting of its own.

## 1. What was wrong

A bill that is issued automatically went out although a meter of it had been added in the middle of the month, had stopped before its end, or had never reported: with a part of the electricity, or with 0.00 kWh. Only
a note at its foot said so, and nobody in the office was told.

## 2. What it does now

- **The bill stays a draft** and says why in the list, on its page and in the notice to the office: "one or more meters were measured for only a part of the period". A person issues it as any other bill, without a reason.
- **Which bills:** one with a meter that was first read a day or more after the period began, that stopped before it ended, or that never reported. Stopped is by the pace of the meter itself, by the rule of the
  water (`services/bill_part_measured.py`, now `left_off` for both): silent at the end for more than one and a half times as long as it is quiet on an ordinary day.
- **When the missing readings come** and the draft is computed again, it waits no longer. The automatic run does not come back to a draft, so a person issues it.
- **The setting:** `part_measured.hold` of the billing settings, on as it comes, in the card "an automatic electricity bill" of the prices, beside the choice about a sudden climb. Whoever manages the electricity
  tariffs changes it, it is saved at once, and the audit log keeps it. Off: the bill is issued with the note it had.

## 3. Decisions made here

- The choice is a section of its own and not a field of `auto`: a page of an older version that saves the delay does not know it and does not touch it.
- A meter that the formula takes off is not of this row. It holds the bill with a reason of its own whatever is chosen here (`BILL-SUBTRACTED-SILENT-2820`, `meter_silent`), so one meter never has two reasons. When an added
  meter was measured in part as well, the bill keeps both reasons and shows the one about the subtracted meter, because there the sum may be too high.
- `stopped` is written in the snapshot of a new bill beside such a meter. Bills that are there are not changed.
- Days without readings in the middle hold nothing: the reading after them has all that was used.
- A bill that a person made is not held. Its page says it.

## 4. Known limits

- A meter whose source says nothing while nothing is used (an empty flat) looks like one that stopped, as it does in the note of the bill until now. It makes a draft every month, until the setting is changed. The owner, 2026-12-26 evening (question 23): a mark "empty apartment" is planned first and shown to him; no code of it is here.
- A draft that was held before the choice was changed goes on waiting for a person.
- A bill that already went out this way is not found by this row.

## 5. Tests

| Check (workstation, 27.12, `a13d4b0692` with the corrected harness of `d62aafed63`) | Result |
| --- | --- |
| `test_elec_part_measured_hold_2830.py` | 18 passed |
| `test_water_part_measured_hold_2830.py` | 27 passed, 1 skipped on purpose |
| `test_bill_ledger_lifecycle_b.py` | 21 passed, 4 failed: the recorded statements (a new draft, an automatic run; electricity and water). Every difference is the one look for `auto_held` that says why a draft waits, the setting of this row, and the shift notices of 2.82 that the record of this branch does not have. It is renewed on the assembled version |
| `test_elec_climb_hold_2810.py` | 19 passed |
| `test_bill_subtracted_silent_2820.py`, `test_meter_catch_up_setting_2820.py`, `test_customer_turnover_2780.py` | 245 passed, 3 failed, all in the last file. One looked for a document that was not in the copy the tests ran on. One is a fixed day of January that 2.82 corrected in `2020a73297`. The third is of this row: see under the table |
| The other files of the bills, screens, types, eslint, units | NOT_RUN. They run on the assembled version |

**Renewed on purpose: `regular_bill_2780_golden.json`.** `test_a_regular_bill_is_the_same_to_the_letter` compares the stored computation of a bill. A meter that went silent
has one more field there, `"stopped": true` (section 2): once in the electricity bill and once in the water bill. The two records were compared value by value: nothing else was
added, and no value that was there changed or went. Not run with the new record yet.

## 6. Release notes

- **עברית:** חשבון חשמל אוטומטי שמונה בו נמדד רק בחלק מהתקופה, או לא דיווח בכלל, נשאר טיוטה ומחכה לעובד, והמשרד מקבל התראה. אפשר לבחור בהגדרות שיצא כרגיל.
- **English:** An automatic electricity bill with a meter that was measured for only a part of the period, or did not report at all, stays a draft and waits for a person, and the office gets a notice. The settings can let it go out as usual.

## 7. The harness

The pretended computation of `test_bill_ledger_lifecycle_b.py` had no period in its snapshot. The automatic run asks for it now, so a bill of that run was held for an unexpected error and not for a reason,
and a renewed record would have kept that. Every pretended computation says its period now. No expectation changed.

## Waiting (27.12, until 2.82.0 is published)

- Head: the commit that adds these lines. LOCAL ONLY until 2.82.0 is published: it holds the shared 2.82 tree.
- Left: pictures. The conflicts over `f3f1d15f65` are in the list of reasons a draft waits for (both sides, in the order of `before_issue.py`), the hooks of the automatic run (both), the demo and
  the page of the water bills.
