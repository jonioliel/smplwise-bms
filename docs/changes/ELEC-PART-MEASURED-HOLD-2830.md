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

| Check | Result |
| --- | --- |
| `test_elec_part_measured_hold_2830.py` before the code (`f977c0373d`) and after it | NOT_RUN |
| `test_water_part_measured_hold_2830.py` (its rule moved into `left_off`), `test_elec_climb_hold_2810.py`, `test_water_climb_hold_2810.py`, `test_bill_same_days_2800.py` | NOT_RUN |
| The files that run the automatic electricity bills (`eb.auto_generate`) | NOT_RUN |
| `elec-part-measured-hold-2830.spec.ts`, `elec-climb-warn-2810.spec.ts`, `unit-bill-same-days-2800.spec.ts` | NOT_RUN |
| Types, eslint, units | NOT_RUN |

## 6. Release notes

- **עברית:** חשבון חשמל אוטומטי שמונה בו נמדד רק בחלק מהתקופה, או לא דיווח בכלל, נשאר טיוטה ומחכה לעובד, והמשרד מקבל התראה. אפשר לבחור בהגדרות שיצא כרגיל.
- **English:** An automatic electricity bill with a meter that was measured for only a part of the period, or did not report at all, stays a draft and waits for a person, and the office gets a notice. The settings can let it go out as usual.

## Waiting (27.12, until 2.82.0 is published)

- Head: the commit that adds these lines. LOCAL ONLY until 2.82.0 is published: it holds the shared 2.82 tree.
- Left: two conflicts between the water hold and `f0daf5c31c`, four SQL traces of `test_bill_ledger_lifecycle_b.py` to regenerate on the assembled version, pictures.
- NOT_RUN on this head: `test_bill_ledger_lifecycle_b.py` since its five other failures were corrected, the file of the water hold; not finished (time limit): `test_bill_subtracted_silent_2820.py`, `test_meter_catch_up_setting_2820.py`, `test_customer_turnover_2780.py`.
- NOT_RUN: types, eslint, units, screens, API inventory.
