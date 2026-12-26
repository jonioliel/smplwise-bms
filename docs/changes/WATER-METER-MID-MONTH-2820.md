# WATER-METER-MID-MONTH-2820 - a water meter that was added in the middle of the month

Water. Version 2.82. No migration. No sum changes by itself and no issue is held.
Built on `LOST-EDITS-METERS-CONTACTS-2820` (`17c16c1a16`) and on the first commit of `METER-OPENING-READING-2830` (`6fc1239985`), which is written by another agent and has the server part.

## 1. What was wrong

A group of water meters begins, by default, on the first of the month. A meter that was added on the 15th gave a bill of the whole month with half of its water, and only a note at the foot of the
document said so. What the meter showed on the first could not be typed: "the reading is before the meter's start". Electricity accepts such a reading of up to 62 days before.

## 2. What it does now

- **The reading is accepted** (`6fc1239985`): on the card of the water meter, "manual reading", up to 62 days before the meter was added. Only an opening reading that counts.
- **The draft says it at its head**, for each such meter: "המונה מסעדה נמדד רק מ־15.10.2026, והתקופה מתחילה ב־01.10.2026. הצריכה שלפני כן לא נכללת בחשבון." To whoever may manage the meters it
  adds: "אפשר להזין בכרטיס המונה את הקריאה של 01.10.2026, ואז ללחוץ כאן "חישוב מחדש".", with a link to that card. `frontend/src/water/measured-from.ts`.
- Nothing is recalculated by itself: the draft changes only when somebody presses "recalculate".

## 3. What is not said

- A meter that was first read on the first day of the period itself, at any hour. The note at the foot stays.
- The second sentence, when more than 62 days are missing: the system would refuse the reading.
- An issued bill: its note stays as it was sealed.
- The second sentence, in a draft that corrects an issued bill: those days are billed already, and a reading that is entered now does not change them.

## 4. Known limits

- **A group whose bills are issued by the system alone has no draft that a person reads**, so this is not seen in 2.82. The note at the foot is in the bill. The owner decided on 2026-12-25 that such
  a bill waits for a person, with a setting, in 2.83.
- The list of the bills does not mark an issued bill that was measured for a part of its period. It needs a new field in the answer of both utilities, and the hold of 2.83 comes before it.
- Water has no field for the reading in the draft, as electricity has. The link leads to the card of the meter.
- The electricity draft offers the field and does not have this sentence.

## 5. Checks

| Check | Result |
| --- | --- |
| `test_water_meter_mid_month_2820.py`, `test_water_opening_reading_2830.py`, `test_water_billing_s3.py`, `test_water_meters_s1.py` | passed at `8b51d515ce` |
| `test_water_meter_mid_month_2820.py` on the code before (`c90ec8cf6d`) | 2 failed, as expected |
| `water-meter-mid-month-2820.spec.ts`, three sizes | 18 passed at `8b51d515ce`; 5 failed and 1 passed on the code before, as expected |
| The same, the test of the draft that corrects an issued bill (added after that run) | NOT_RUN |
| eslint | 0 at `8b51d515ce` |
| Types | two errors of `LOST-EDITS-METERS-CONTACTS-2820` at `8b51d515ce`, corrected since in `29a667e91f`; not run again |
| Units | 114 passed, 1 failed at `8b51d515ce`: the count of kept Hebrew, which fails on the base too |
| Pictures | made by the page tests at `8b51d515ce` |

## 6. Merge notes

After `LOST-EDITS-METERS-CONTACTS-2820`. If that one is late, `6fc1239985` and the commits of this row can be picked one by one: of its files they
touch only `frontend/tests/wkwater-mocks.ts`.

## 7. Release notes

- **עברית:** מונה מים שנוסף באמצע התקופה: אפשר להזין לו קריאה מלפני שנוסף, עד 62 יום אחורה. טיוטה שבה מונה נמדד רק בחלק מהתקופה אומרת זאת בראש הדף, ומאיזה תאריך.
- **English:** A water meter that was added in the middle of the period: a reading from before it was added can be entered, up to 62 days back. A draft in which a meter was measured for only a part of
  the period says so at the top of the page, and from when.
