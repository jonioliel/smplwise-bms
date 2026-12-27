# WATER-PART-MEASURED-HOLD-2830 - an automatic water bill of a part of the period waits for a person

Water. Version 2.83. No migration. No sum changes. Branch `pilot/WATER-PART-MEASURED-HOLD-2830`, on `METER-CATCH-UP-HOLD-2820` with `WATER-METER-MID-MONTH-2820` merged into it.
The owner, 2026-12-25: a water bill that goes out by itself, while its meter was measured for only a part of the period, waits for a person, "and with a setting".

## 1. What was wrong

`WATER-METER-MID-MONTH-2820` says it at the head of a draft. A group whose bills are issued by the system alone has no draft that anybody reads, so its customer got a bill of a whole month with a part of the
water, and only a note at its foot said so.

## 2. What it does now

- **The bill stays a draft**, says why in the list, on its page and in the notice to the office: "one or more meters were measured for only a part of the period". A person issues it as any other bill, without a reason.
- **Which bills:** one with a meter that was first read a day or more after the period began, or stopped before it ended (`services/bill_part_measured.py`). The first day counts as measured from any hour of it.
- **Stopped is by the pace of the meter itself:** it was silent at the end for more than one and a half times as long as it is quiet on an ordinary day (the median of the last thirty). A meter that is read once
  a day holds nothing when it was read on the last day, and does when that day is missing. One that is read every hour holds the bill after two silent hours, once it counts as not reporting
  (`water.stale_after_minutes`). With fewer than three readings the silence is a day.
- **When the missing reading is typed** and the draft is computed again, it waits no longer. It is not issued by itself then: the automatic run does not come back to a draft.
- **The setting:** `water.auto_bill_hold_part_measured`, on as it comes, in the card "an automatic bill" of the water prices, beside the choice about a sudden climb. Whoever manages the prices of the water changes it,
  it is saved at once, and the audit log keeps it. Off: the bill is issued with the note it had.

## 3. Decisions made here

- A meter that stopped before the end of the period is held too: it was measured for a part of it just the same. What it used after that is on the next bill, as before.
- A meter that the formula takes off is not of this row: it holds the bill with a reason of its own, whatever is chosen here (`BILL-SUBTRACTED-SILENT-2820`, `meter_silent`).
- Days without readings in the middle hold nothing: the reading after them has all that was used.
- A bill that a person made is not held. Its page says it.
- A draft that was held before the choice was changed goes on waiting for a person.

## 4. Known limits

- The electricity has no such hold. The owner decided on the water.
- A meter that stops at the end of every month makes a draft every month, until the setting is changed or the meter is mended.
- The store keeps a reading when the counter moved. An empty flat whose source says nothing while nothing is used looks like a meter that stopped, as it does in the note of the bill until now.

## 5. Tests

| Check | Result |
| --- | --- |
| `test_water_part_measured_hold_2830.py` (the pace of a meter: every hour, once a day, quiet at night) | 27 passed, 1 skipped on purpose (workstation, 27.12). The first run had 4 failures, all of the test: a sum of 369 hours in place of 373, and the first life of the meter began at the time of the run |
| `test_water_climb_hold_2810.py`, `test_elec_climb_hold_2810.py`, `test_bill_same_days_2800.py`, `test_meter_catch_up_setting_2820.py`, `test_water_billing_s3.py` | NOT_RUN |
| `water-part-measured-hold-2830.spec.ts`, `water-climb-warn-2810.spec.ts` | NOT_RUN |
| Types, eslint, units | NOT_RUN |

## 6. Release notes

- **עברית:** חשבון מים אוטומטי שמונה בו נמדד רק בחלק מהתקופה נשאר טיוטה ומחכה לעובד. אפשר לבחור בהגדרות שיצא כרגיל.
- **English:** An automatic water bill with a meter that was measured for only a part of the period stays a draft and waits for a person. The settings can let it go out as usual.
