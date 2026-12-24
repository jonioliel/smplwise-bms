# METERS-RATIO-2790 - the transformer ratio of a meter: one word, a correction from a date, and what is written on the meter

Row `METERS-RATIO-2790`, version 2.80 (it was planned for 2.79). Branch `pilot/METERS-RATIO-2790`, cut from `pilot/TRAIN-2780` (`85b1fbf5e`), with
`pilot/TRAIN-2790` merged. Migration `0266` (guarded). It follows `METERS-EASY-CONNECT-2780`.

2.78 multiplies the readings of a meter behind a current transformer, but a ratio that was typed wrong could only be put right by a false replacement of the
meter, the replacement did not ask for the ratio of the new meter, and a bill printed only the energy, which cannot be compared with the meter on the wall.

## What is new

| | Before (2.78) | Now |
| --- | --- | --- |
| the word | three words in Hebrew, two in English | "יחס שנאי", "Transformer ratio" in every screen, message, guide page and document |
| a wrong ratio | replace the meter on paper | corrected from a date on; what changes is shown first |
| the power limit (`max_kw`) at a replacement with a larger ratio | stayed; readings of a full load were held as impossible | raised as connecting a meter raises it |
| a bill | the energy only | also the number written on the meter, at the start and at the end |
| the place of a water meter | kept, not shown | shown as in electricity: the card, the list, the tree, the search, the usage, the file and the alerts |

The entry of 2.78 in `CHANGELOG.md` is published history and keeps its own words.

## The correction

`POST /energy/meters/{id}/ratio` with a ratio and a local date. `dry_run` answers what would change and saves nothing.

**What is stored is not rewritten.** A counter life goes on being counted with the ratio it began with. A reading, a consumption, a daily row and a typed
reading are brought to the ratio of their own time when they are read (`services/meter_ratio.py`), in the same place where a calibration is applied, so
every reader (the screens, the bills, the reports) sees one number. A correction can therefore be corrected again, and an older one stays in the list, voided.

**An issued bill is never touched.** A date inside a period with an issued bill is refused with the number of the bill, its account and its period, and the
first date that can be used. Drafts from the date on are computed again, and a note on the bill says from when the ratio changed.

A meter that replaces a corrected one is counted on the scale of the one before it (`energy_meter_epochs.counted`), so the sum of the quarter hour and of the
day of the replacement is right as it is stored. A meter that was never corrected has no such value.

### The day a meter was replaced

The quarter hour and the day of a replacement hold the energy of two meters. When only one of them is corrected, or only one is calibrated, one factor for the
whole of it is wrong. So a replacement writes down what that quarter hour and that day held before the new meter began: `before_quarter_wh` and
`before_day_wh` of its counter life. `energy_calibration.shared` gives each meter its part, and `quarter_energy` and `day_energy` are what every reader uses: the
usage, the charts, the sums, the bills, the report and the waste checks.

- A typed reading or a final reading of the old meter that is added or taken back later moves the two values with what it changed.
- **Empty is not zero.** A replacement from before these columns, and one that comes back from a backup of 2.78 or 2.79, has empty values: not known. It is read
  as it always was, all of the quarter hour and of the day with the factor of the meter it began with. The values are worked out when its ratio is corrected
  from the day it was put in:

| What is still kept of that day | The quarter hour of the replacement | What the person is told |
| --- | --- | --- |
| the readings | divided by them, exactly | nothing |
| the quarter hours, not the readings | divided by the consumption of the quarter hours beside it (`before_estimated` = 1) | the screen says it is an estimate before saving, and so does every bill with that moment in it |
| only the day | cannot be divided: `ratio_day_gone`, a correction starts the day after | the screen names the day that stays at the previous ratio |

An issued bill does not change in any of the three.

A calibrated meter that is replaced from 2.80 on is therefore counted differently from 2.79, also without any ratio: by what each of the two meters counted, and not by the
time each of them was there. `ratio_story_2780` has such a meter (a calibration of 1.02, replaced five minutes into a quarter hour), and its record of 2.77 says 9.194 kWh. The
numbers on the two meters say 8.238 + 1.000 = 9.238. The record is kept as it is, and `test_meters_ratio_2780` names this one number as the only one that is not repeated.

A calibration is energy at the ratio of its own date, so it keeps that ratio (`energy_meter_calibrations.ratio`). A calibration that was set because of the wrong
ratio would now count twice: the preview names one with a factor that is in force after the date of the correction, and does not change it.

A meter that has been silent since before the date of its correction reads with the ratio it has now, so its reading divided by its ratio is the number on the
meter. A bill whose period begins on the day of a correction says why it opens on another reading than the one before it closed on. The first date that can be
corrected is worked out against the exact end of the billed period, also for an account in another time zone.

The record of a replacement (`audit_log`) has the ratio and the limit of before beside the new ones.

`max_kw` is raised by the rule of a new meter when the ratio grows. It is never lowered: a person may have set it.

**Written down late.** A replacement may be sent with its time, after the ratio was already corrected from a later date. The last reading of the old meter is
then multiplied by the ratio the meter had at the replacement, not by the one of now. The screens never send a time; the API may. A correction from the day of
a replacement names the ratio of the new meter as the one before it, and the same correction again is refused (`ratio_same`).

**A ratio that was forgotten twice.** A meter that replaces a corrected one is counted on the scale of the one before it. When its own ratio is too low as well,
the two mistakes multiply and a stored Wh would stand for 6.4 kWh (80 twice) or 160 kWh (400 twice). In that case the new meter is counted with its own ratio,
so a stored step is never larger than a Wh on the face of the meter.

## Counter lives from before 2.78

A life that was closed before there were ratios has no ratio of its own and was read with the ratio of the meter of today. After a replacement by a meter with a
ratio, the consumption of the old meter was multiplied too. `0266` gives those lives the ratio 1, which is what they were counted with.

## Backups

An archive of 2.79 or older knows none of this: its lives come back with empty values. An archive of 2.78 with an empty ratio in a life that was replaced gives it the
ratio 1, as `0266` does. A merge leaves a meter that is already here as it is, and does not take the corrections the archive has for it.

## The bill

`meters[].start` and `meters[].end` of the snapshot have `face_kwh` and `ratio` beside `reading_kwh`, only for a meter with a transformer ratio. The paper on
the screen and the PDF print one small line under the reading. Without a ratio nothing is added, not even a rule of the style sheet: twelve bills recorded
on the code before this row (`tests/fixtures/bill_ratio_2790.json`) are the same, letter by letter, in the snapshot and in the page the PDF is printed from.

## What stays as it was

- The charts of power and current (`energy/measure.db`) between the date of a correction and the moment it is saved keep the old ratio.
- `GET /energy/meters/{id}/readings` answers the stored readings of the counter as they were taken.
- A meter that was calibrated and replaced in the middle of a day before 2.80 is read as before; only a replacement from 2.80 on is divided.
- The place of a water meter is set where meters are connected; the water card shows it.

## Going back

By restoring the backup taken before the upgrade, as for every version. An older version must not run over this database once a ratio was corrected: it
multiplies the counter with the ratio of today although the life is counted with the one it began with, and would count the difference as consumption.
So the order matters: the copy is restored while this version still runs, and the older version is installed after it (`ROLLBACK-ORDER-2800.md`).

## Tests

On the test server, 23.12.2026, with 2.79 (`067c3220c`) merged. The code of the server is the same on all these heads; what changed between them is named below.

| What | Head | Result |
| --- | --- | --- |
| the day of a replacement: `test_meters_ratio_swap_2790` | `3d3de6ed5` | 23 passed |
| the same tests on the code before the division of that day (`2712438f6`) | the 22 tests of `e37410c51` | 22 failed: 13 with a wrong number or answer, 9 because a field of this row, or a test file of 2.79, is not there |
| the proofs of the independent review | `e37410c51` | 25 passed, 1 left out (it goes past the restore, see below) |
| the row, the place of a water meter, the speed of 2.79 (`test_customers_speed_2790`) | `3d3de6ed5` | 45 passed |
| 2.78 and the backups: `test_meters_ratio_2780` and four more | `3d3de6ed5` | 125 passed. On `e37410c51` 124 passed and 1 failed: the 9.194 of the record of 2.77, explained above |
| the neighbours, five groups | `e37410c51`, the fifth again on `3d3de6ed5` | 168, 162, 132, 446, 194 passed, 3 skipped |
| the migrations | `e37410c51` | 71 passed |
| a replacement written down late, and the ratio before a correction from its day | `06fb44ff4`, on the 2.80 train (`68513361d`) | 4 failed on the code before the fix, for the reason they name; with it the file passes, 27, with the tests of the reviewer (20), the row and 2.78 (40) and the tests that replace a meter (112) |
| a ratio that was forgotten twice | `a6922035c`, on the 2.80 train | 2 failed on the code before the fix; with it the file passes, 29, with the row and 2.78 (40), the tests that replace a meter (112) and the measurements of the reviewer (27). Of his 12 random stories 8 failed before and 5 do now. The month of one was 49.9 of 36,373 kWh off. The five are the same with and without the fix: energy inside one quarter hour, or inside one step of the face, is spread evenly |
| the story of 2.77 on the code of 2.79 (`274dab673`) and on this row | `3d3de6ed5`, on the workstation | without its calibration: 16 answers, 539 values, no difference. As it is: 613 values, and only the consumption around the replacement differs (9.194 and 9.238) |
| types of the source, lint, unused exports | `4e3d54f67` | clean |
| types of the tests | `4e3d54f67` | clean |
| design ratchet, wire types | `e37410c51` | no count above the baseline; the generated file is up to date |
| browser: the row, its pictures, connecting meters | `66b62d2e3` | 56 passed, 2 failed in `meters-easy-connect-2780` (47 and 163) |
| browser: `meters-easy-connect-2780` alone | `3d3de6ed5` | 14 passed |
| browser: the pages of the meters and of the control | `66b62d2e3` | 169 passed, 4 skipped, 2 failed: a text without English, and `unit-meter-control-pages-2780:162` |
| browser: `unit-meter-control-pages-2780` alone | `3d3de6ed5`; the test of line 162 again on `4e3d54f67` | 12 passed; 1 passed |
| the texts: the electricity area and `src/api` | `4e3d54f67` | 41 passed |
| browser: readings, bills, names, layout, water navigation | `e37410c51` | 40 passed |

What failed on the way, and why:

- **`meters-easy-connect-2780`, 47 and 163.** The first element of the page was not there after five seconds. The server had a load of 36 on 16 processors. Both had passed in the round
  before (`e37410c51`), and all 14 tests of the file passed when it ran alone, once.
- **`unit-meter-control-pages-2780`, 162.** It opens eight pages in one minute, and the minute ended while the seventh was loading, in both rounds. No scrolling was found. Alone it
  went through all eight pages in 41 seconds, and none of them scrolls.
- **The texts.** Two real faults of this row: two sentences of the demo were in the table of `src/api`, and the closing button of the dialog had no English.
- **The notes of a correction** (`meters-ratio-2790.spec.ts`). A fault of the test: the second visit went to the address the page was already at. It is two tests now.

A merge of a backup is proven through two whole archives of the product; a proof that puts rows into the tables past the restore says nothing about it.

The twelve bills were recorded again on the code of 2.79 without this row: the numbers of all of them and the words of each page are the ones of the first record.

A printed page of a bill was looked at in five cases: a ratio, two meters in one bill, a replacement by another ratio, an estimate, and a meter without a ratio.

NOT_RUN: the full gate, and the pictures on a real phone.

## For the merge

- **The numbers.** `0266` follows `0265` (`METER-SETTINGS-2790`) of 2.79, without a gap. In `GUARDED_MIGRATIONS` keep both sides.
- **The pages of the bills.** `BILL-PAPER-2790` changed the page of every bill, so the twelve recorded pages were written again on the code of 2.79 without this row, and
  compared with the ones of this row. The numbers of the bills are still the first record. A later row that changes the page on purpose does the same: put the test and its
  story on the code before that row, run `SW_RECORD_BILL_PAGES=1 pytest tests/test_meters_ratio_2790.py -k same_to_the_letter`, and review the difference.
- **`RESIDENT-BILLS-2790`** prints a quantity with `s.qty(...)` in the same row and in the plain PDF: keep it, with the additions of this row.
- `docs/user-guide/GUIDE_ALL_HE.html` and `CHANGELOG.md` are the release train's. The lines of this row for the 2.80 section of `smplwise_vms/CHANGELOG.md`:
  - יחס שנאי של מונה פעיל אפשר לתקן מתאריך מסוים, בלי להחליף את המונה. לפני השמירה רואים מה ישתנה בצריכה, וחשבון שכבר הופק לא משתנה. - The transformer ratio of a running meter can be corrected from a date on, without replacing the meter. What changes in the consumption is shown before saving, and a bill that was already issued does not change.
  - מונה עם כיול שמוחלף באמצע רבע שעה, בהחלפה שנעשית מגרסה 2.80: הצריכה של רבע השעה והיום המשותפים מחולקת לפי מה שכל מונה ספר, ולא לפי זמן, ולכן המספר סביב ההחלפה יכול להיות מעט שונה מקודם. חשבונות שכבר הופקו והחלפות שנעשו לפני 2.80 לא משתנים. - A meter with a calibration that is replaced in the middle of a quarter hour, from version 2.80 on: the consumption of the quarter hour and the day they share is divided by what each meter counted and not by time, so the number around the replacement can differ slightly from before. Bills that were already issued, and replacements made before 2.80, do not change.
  - בחשבון של מונה עם יחס שנאי כתוב ליד כל קריאה גם המספר שעל המונה. - A bill of a meter with a transformer ratio also says, beside each reading, the number on the meter.
  - דפי המים מציגים את המיקום של המונה, כמו בחשמל. - The water pages show the place of the meter, as electricity does.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `METERS-RATIO-2790`:

* `status`: `REVIEW`
* `branch`: `pilot/METERS-RATIO-2790`
* `evidence`: `docs/changes/METERS-RATIO-2790.md`, `docs/design/evidence/METERS-RATIO-2790/`

`management/test_catalog.json`, row `AT-METERS-RATIO-2790-1`:

* title: `The transformer ratio of a running meter is corrected from a date on; an issued bill never changes; a bill says the number on the meter; a water meter says its place`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_meters_ratio_2790.py`, `smplwise_vms/backend/tests/test_meters_ratio_swap_2790.py`, `smplwise_vms/backend/tests/test_meters_place_water_2790.py`,
  `frontend/tests/meters-ratio-2790.spec.ts`, `frontend/tests/unit-meters-ratio-2790.spec.ts`
