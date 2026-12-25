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

## 4. Known limits

- **A group whose bills are issued by the system alone has no draft that a person reads**, so this is not seen. The note at the foot is in the bill. Holding such a bill was not asked for.
- Water has no field for the reading in the draft, as electricity has. The link leads to the card of the meter.
- The electricity draft offers the field and does not have this sentence.

## 5. Checks

| Check | Result |
| --- | --- |
| `test_water_meter_mid_month_2820.py`, red on `c90ec8cf6d`: two of four are expected to fail there (the two that type a reading) | NOT_RUN |
| `test_water_opening_reading_2830.py`, `test_water_billing_s3.py`, `test_water_meters_s1.py` | NOT_RUN |
| `water-meter-mid-month-2820.spec.ts`, three sizes, red on `c90ec8cf6d` | NOT_RUN; the syntax was checked with esbuild |
| Types, eslint, units | NOT_RUN |
| Pictures | NOT_RUN |

## 6. Merge notes

After `LOST-EDITS-METERS-CONTACTS-2820`. If that one is late, `6fc1239985` and the commits of this row can be picked one by one: they do not touch its files.

## 7. Release notes

- **עברית:** מונה מים שנוסף באמצע התקופה: אפשר להזין לו קריאה מלפני שנוסף, עד 62 יום אחורה. טיוטה שבה מונה נמדד רק בחלק מהתקופה אומרת זאת בראש הדף, ומאיזה תאריך.
- **English:** A water meter that was added in the middle of the period: a reading from before it was added can be entered, up to 62 days back. A draft in which a meter was measured for only a part of
  the period says so at the top of the page, and from when.
