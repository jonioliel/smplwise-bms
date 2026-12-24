# METERS-RATIO-REST-2810 - what was left open around the transformer ratio of a meter

Row `METERS-RATIO-REST-2810`, version 2.81. Branch `pilot/METERS-RATIO-REST-2810`, cut from `pilot/TRAIN-2800` (`38fd56f7c`), with its head `5abd46cbc` merged. No migration. It follows
`METERS-RATIO-2790`; `docs/changes/METERS-RATIO-2790.md` says how a corrected ratio is kept and read.

An issued bill does not change. A meter without a calibration and without a correction gives exactly the numbers of 2.80.

## What is new

| | Before (2.80) | Now |
| --- | --- | --- |
| the warning of an unusual last or first reading, when a meter with a corrected ratio is replaced | compared numbers of two different scales: it could appear for nothing, or be missing | compares energy with energy, as for every other meter |
| the record of a replacement that is written down late, after a correction | the ratio of today as the one before it | the ratio the meter had at the replacement |
| power and current between the date of a correction and the moment it was saved | the old ratio | the corrected ratio, in the numbers, the charts and the files |
| a calibration that begins at the midnight that ends a billing period | the closing reading was already calibrated, so the step was in the readings of two periods | the closing reading is of the period that ends; the next period opens with the calibrated one |
| a restore that merges, after a meter was replaced on both sides | a meter could have two open counter lives | a meter that is already here keeps its own lives, for electricity and for water |
| a forgotten ratio of a meter, on a day whose first part is in a final bill | could be corrected only from the next day | is corrected from the instant after the end of that bill, and the bill stays as it is |
| the system's number beside a reading that is typed close to a replacement | could be worked out between the meter that was taken out and the one that was put in | is of the one meter that was there at that moment |
| the place of a water meter | set only where meters are connected | set on its card, as for an electricity meter |

## How it works

**The warning.** What is stored is counted on the scale of the counter life (`Span.counted`). `energy_store.plan_final` gets the way to read it (`Energy`) from
`energy_calibration.replacement_checks`, only for a meter that has a calibration or a correction. The consumption that is saved is computed as before.

**A correction on the day of a final bill.** When a place passes to the next customer at an hour of a day (`TURNOVER-HOUR-AND-CARD-2800`), the bill of who left ends at that
hour. A correction from that day begins there: `effective_from` is the end of the bill, `effective_date` stays the day, and the dialog, the list of corrections and the note on
the bill of who entered say the hour (`starts_at`, `first_from`). A bill of whole days still holds its last day.

- No migration. What the quarter hour and the day held until that instant is worked out when it is read, from the quarter hours of the day (`energy_store.cut_before`). They are
  kept for good, as those of every day that was split (`account_span.split_at`), also after the turnover is undone, and they are in the backup.
- The quarter hour in which the hour falls is split by the time, as the final bill split it. When the meter was replaced in the same quarter hour, before the hour, what the old
  meter counted in it is known and stays with it, while the final bill split the whole of it by the time. The two can differ by a part of that one quarter hour.

**The system's number beside a typed reading.** `energy_calibration.raw_reading_at` had its own copy of the rule for an instant between two readings. It now asks the rule of the bills,
`energy_counter.reading_between`, with the counter lives. A calibration by a typed reading takes this number, so close to a replacement it could move the shown readings; the
consumption was not affected. Readings that are already in the journal keep what was written then. Away from a replacement nothing changes but the rounding of an exact half Wh,
which is now the one of the bills: at most 1 Wh in the number beside a newly typed reading (300,000 random pairs: 1.4 percent of them, 1 Wh each).

**Power and current.** They are stored with the ratio the meter had in the system at that moment. `meter_ratio.measured_by` works out, from the times at which the
replacements and the corrections were saved, which ratio that was, and `meter_history` brings the numbers to the right one when it reads them. Nothing is rewritten. Limits:

- the hour in which the correction was saved is made of both ratios. It is computed from the single readings, and is missing once those were deleted;
- a small current that was rounded when it was stored is multiplied with its rounding;
- a restore that replaces the database with an archive from before the correction, while the history of power stays, reads that history by the ratios of the archive.

**A merge.** Counter lives, corrections, calibrations and typed readings belong together. For a meter that is already here none of the archive's lives is taken, nor what
belongs to a life that is not here. A meter that is only in the archive comes back whole.

**The place of a water meter.** `GET /infra/water/places` (`water.manage`) lists the floors and the units, because the list of the electricity meters needs a permission on
electricity. Who may not see the units gets the floors only. The save is the one that exists (`PATCH /infra/water/meters/{id}`).

## What stays as it was

- A meter with a calibration that was replaced before 2.80 is not computed again. What each of the two meters counted on that day was not written down, and its numbers stay what
  they were. A test holds the record of 2.77 for it, to the letter.
- `GET /energy/meters/{id}/readings` answers the stored readings of the counter as they were taken.


## Tests

On the test server, 24.12.2026, unless it says otherwise. "Before" is the code of `pilot/TRAIN-2800` without the fix. No product code of this row changed between a run and the head
that is named beside it.

| What | Head | Result |
| --- | --- | --- |
| the warning, the record of a replacement, the calibration at midnight, a replacement from before 2.80 (`test_meters_ratio_rest_2810`) | `007670444` | passed; before: 19 failed, for the reason they name. The replacement from before 2.80 passes on both, as it should |
| power and current (`test_meter_history_ratio_2810`) | `007670444` | passed; before: 7 failed |
| a merge of a backup (`test_meter_merge_lives_2810`) | `007670444` | passed; before: 4 failed |
| the place of a water meter (`test_water_meter_place_2810`) | `f04a6fcd7` | passed; before: 3 failed |
| 30 random stories (replacements, typed readings, drafts, issued bills, screens) of a meter without a calibration and without a correction, on this row and before it | `007670444` | 58,260 values, no difference |
| the neighbours: replacing a meter, meter control, ratio, calibration | `007670444` | passed, but two tests that look for files of the repository that were not on the server (`contracts/examples`, a change document) |
| a correction on the day of a final bill (`test_ratio_same_day_2810`) | on a trial merge with `TURNOVER-HOUR-AND-CARD-2800` | 10 passed; before: 10 failed |
| the system's number beside a typed reading (`test_reading_near_replacement_2810`) | on the same trial merge | 4 passed; before: 1 failed, a number between the two meters |
| the static check of the server code (ruff); eslint of the 11 files of the screens | `574ad18b4` | clean |
| browser, on the workstation: the dialog of the ratio with the hour, the place of a water meter on three sizes in two languages, the row of 2.79 | `b3fa1d065` | 25 passed |
| types of the source and of the tests; design, request and wire ratchets; English of the refusals; wire types | `b3fa1d065` | clean, no count above a baseline |

What failed on the way: `water-meter-place-2810.spec.ts:36` ran out of its minute once, in its third round of three, on the workstation under load with a server that had just
started. It passed before that and in the full round, and three times in a row after it, about half a minute each.

On the head with the train of 2.80 (`574ad18b4`, the last one with product code), on the test server, 24.12.2026:

| What | Result |
| --- | --- |
| this row and a reading beside a replacement (`test_ratio_same_day_2810`, `test_meters_ratio_rest_2810`, `test_reading_near_replacement_2810`) | 41 passed |
| water: meters, alerts, bills, the place, data rules; the customers role; the routes of the pages (10 files) | 163 passed |
| alerts, bills, the readings store, backups, meter control, replacing a meter with a ratio (10 files) | 215 passed |
| the turnover at an hour (7 files), the ratio of 2.78 and 2.79, power and current, a merge of a backup | 195 passed; 3 skipped, which wait for rows that are not in this tree |
| `test_ratio_same_day_2810` on the merge with the train without its fix | 10 failed, as they should: the correction is refused with the number of the final bill |

NOT_RUN: the 30 random stories on this head against the train without the row (they wait in the line of the test server); the wide round of the server, which waits for 2.80; the
full gate; the pictures on a real phone.

## For the merge

- **No migration**, in the main database and in `measure.db`.
- `GET /infra/water/places` is in the closed list of `test_customer_role_2800.py` and in `page_routes.json`. A row that adds routes to the same lists keeps both sides.
- `docs/user-guide/GUIDE_ALL_HE.html` and `CHANGELOG.md` are the release train's. The lines of this row for the 2.81 section of `smplwise_vms/CHANGELOG.md`:
  - יחס שנאי שנשכח במונה חדש אפשר לתקן גם ביום שבו המקום עבר ללקוח אחר וכבר הופק חשבון סופי. התיקון מתחיל בסוף אותו חשבון, והחשבון לא משתנה. - A transformer ratio that was forgotten on a new meter can also be corrected on the day the place passed to another customer and the final bill was issued. The correction begins where that bill ends, and the bill does not change.
  - הגרפים והקבצים של ההספק והזרם מציגים את היחס המתוקן מהתאריך של התיקון, גם לזמן שלפני השמירה שלו. - The charts and the files of power and current show the corrected ratio from the date of the correction, also for the time before it was saved.
  - בהחלפה של מונה שהיחס שלו תוקן, האזהרה על קריאה חריגה מופיעה רק כשהקריאה באמת חריגה. - When a meter whose ratio was corrected is replaced, the warning of an unusual reading appears only when the reading is unusual.
  - כיול שמתחיל בחצות שבו נגמרת תקופת חשבון נספר פעם אחת בקריאות שבחשבון. הצריכה והחשבונות שהופקו לא משתנים. - A calibration that begins at the midnight that ends a billing period is counted once in the readings of the bill. The consumption and the bills that were issued do not change.
  - שחזור במיזוג משאיר לכל מונה, של חשמל ושל מים, מונה פעיל אחד. - A restore that merges leaves every meter, of electricity and of water, with one counter that is running.
  - מספר המערכת ליד קריאה שהוקלדה סמוך להחלפת מונה הוא של המונה שהיה שם באותו רגע. - The system's number beside a reading that was typed close to a replacement is of the meter that was there at that moment.
  - המיקום של מונה מים נקבע גם בדף המונה, כמו בחשמל. - The place of a water meter is also set on its page, as for electricity.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `METERS-RATIO-REST-2810`:

* `status`: `REVIEW`
* `branch`: `pilot/METERS-RATIO-REST-2810`
* `evidence`: `docs/changes/METERS-RATIO-REST-2810.md`, `docs/design/evidence/METERS-RATIO-REST-2810/`

`management/test_catalog.json`, row `AT-METERS-RATIO-REST-2810-1`:

* title: `After a ratio was corrected: the warning of an unusual reading, the record of a replacement, power and current are right; a correction begins where the bill of who left ends; a merge leaves one open counter life; a water meter gets its place on its card`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_meters_ratio_rest_2810.py`, `smplwise_vms/backend/tests/test_meter_history_ratio_2810.py`, `smplwise_vms/backend/tests/test_meter_merge_lives_2810.py`,
  `smplwise_vms/backend/tests/test_ratio_same_day_2810.py`, `smplwise_vms/backend/tests/test_reading_near_replacement_2810.py`,
  `smplwise_vms/backend/tests/test_water_meter_place_2810.py`, `frontend/tests/water-meter-place-2810.spec.ts`, `frontend/tests/meters-ratio-2790.spec.ts`
