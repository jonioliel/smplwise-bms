# METERS-RATIO-2790 - the transformer ratio of a meter: one word, a correction from a date, and what is written on the meter

Row `METERS-RATIO-2790`, version 2.79. Branch `pilot/METERS-RATIO-2790`, cut from `pilot/TRAIN-2780` (`85b1fbf5e`) with
`pilot/METER-RESTORE-KEEP-2790` and `pilot/TRAIN-2790` (`3d3e698f8`, with 2.78.0 as published) merged. Migration `0265` (guarded). It follows `METERS-EASY-CONNECT-2780`.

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

A meter that replaces a corrected one is counted on the scale of the one before it (`energy_meter_epochs.counted`). Both add their energy to the quarter hour
of the replacement, and nothing says how much of it was whose; on one scale the sum is right. A meter that was never corrected has no such value.

A calibration is energy at the ratio of its own date, so it keeps that ratio (`energy_meter_calibrations.ratio`).

`max_kw` is raised by the rule of a new meter when the ratio grows. It is never lowered: a person may have set it.

## Counter lives from before 2.78

A life that was closed before there were ratios has no ratio of its own and was read with the ratio of the meter of today. After a replacement by a meter with a
ratio, the consumption of the old meter was multiplied too. `0265` gives those lives the ratio 1, which is what they were counted with.

## The bill

`meters[].start` and `meters[].end` of the snapshot have `face_kwh` and `ratio` beside `reading_kwh`, only for a meter with a transformer ratio. The paper on
the screen and the PDF print one small line under the reading. Without a ratio nothing is added, not even a rule of the style sheet: twelve bills recorded
on the code before this row (`tests/fixtures/bill_ratio_2790.json`) are the same, letter by letter, in the snapshot and in the page the PDF is printed from.

## What stays as it was

- The charts of power and current (`energy/measure.db`) between the date of a correction and the moment it is saved keep the old ratio.
- `GET /energy/meters/{id}/readings` answers the stored readings of the counter as they were taken.
- The place of a water meter is set where meters are connected; the water card shows it.

## Going back

By restoring the backup taken before the upgrade, as for every version. An older version must not run over this database once a ratio was corrected: it
multiplies the counter with the ratio of today although the life is counted with the one it began with, and would count the difference as consumption.

## Tests

Run on the test server (Linux, the shared slots), on `e0283dd8f` (`3d3e698f8` merged); the two rows of neighbours ran on `23a8212ab`, before four small fixes, the 82 screens too. Nothing of it touched a real meter, a site or the lab.

| What | Result |
| --- | --- |
| the new server tests on the code before the row (`3d3e698f8`) | 26 failed, 1 passed (the one that counts the queries of a meter without a ratio); the bills without a ratio were already equal to the record there |
| the row: `test_meters_ratio_2790`, `test_meters_place_water_2790`, with the identity of the twelve recorded bills | 27 passed |
| the row before it, the restore, the upgrade: `test_meters_ratio_2780`, `test_meters_easy_connect_2780`, `test_meter_restore_keep_2790`, `test_meter_control_upgrade_2780`, `test_schema_probes_2440` | 125 passed |
| direct neighbours 1: `test_energy_api`, `_manual_readings`, `_store`, `_integration`, `_billing_api`, `_billing_engine`, `_bill_opening_reading`, `_elecbill77`, `test_util3_replace_2571`, `test_wire_consumption_2450` | 168 passed |
| direct neighbours 2: `test_water_meters_s1`, `test_util_a_water_2570`, `test_insight215_waste`, `test_util3_report_2571`, `test_energy_bill_pdf_pipeline`, `test_meter_read_speed_2790`, `test_meter_history_server_2780`, `test_meter_control_review_2780`, `test_cal_bill_2580_billing`, `test_i18n_sysnotes_2630`, `test_error_contract_inventory_2490`, `test_router_sql_ratchet_2620` | 180 passed, 1 skipped, 1 failed: `test_migration_numbers_contiguous`, because `0263` and `0264` are other rows |
| `0265` in a trial merge with `CUSTOMERS-2790` (`0263`, `0264`): the numbers, the guard, the upgrades, `test_water_meters_s1`, `test_meters_ratio_2790` | first run 93 passed, 3 failed (0265 had no rollback note; an answer of a whole zero), both fixed; the second run is **still running** |
| the screens of the row and of connecting meters: `meters-ratio-2790`, `unit-meters-ratio-2790`, `evidence-meters-ratio-2790`, `meters-easy-connect-2780`, `unit-meters-connect-2780` (each size is set in the test: 1440, 820 and 390 wide) | 53 passed |
| the screens of meters, readings and bills: `electricity-meters`, `electricity-readings`, `electricity-bills`, `electricity-meter-rename`, `layout-electricity-meters`, `elec-existing-abilities-2780`, `unit-water-nav` (desktop project) | 82 passed |
| types (source, tests), eslint of the changed files, unused exports, design ratchet, generated wire types | all pass, no count above the baseline |

A failure of the first run was a fault of the row and not of a test: a meter whose ratio had been corrected and that was then replaced inside a quarter hour lost part of that
quarter hour. It is fixed (`energy_meter_epochs.counted`) and has a test of its own.

**NOT_RUN on this branch, covered by the full gate of 2.79:** the other energy, tariff, ledger, water billing and alert, backup, report and wire tests; the other i18n tests;
the pixel baselines; the electricity, water and layout specs in the `tablet` and `mobile` projects; the PDF as a file (the page it is printed from is compared).

## For the merge

- **The numbers.** `0263` is `CUSTOMERS-2790` and `0264` is `UNIT-TYPES-2780`. On this branch alone they are missing, so the two checks that the sequence has no gap
  (`test_water_meters_s1`, `test_migration_numbers_2750`) are red until those rows are in the same tree. In `GUARDED_MIGRATIONS` keep both sides.
- **`ELEC-ONE-PLACE-2790`** imports `spotOf` and `spotText` from `api/electricity-meters`; they moved to `electricity/unit-name.ts`, because the water pages say the
  place with the same words. Take the import of that row without the two names and keep the new import line.
- **`METER-SETTINGS-2790`** adds a button to the same card: keep both, "זמן דיווח" and then "יחס שנאי", before "החלפת מונה". `0266` is that row's.
- **`BILL-PAPER-2790`** changes the same row of the meters table in `bill_pdf_html.py`: the name is `typed(m.name)` followed by `under(ratio_text(...))`, the two
  readings are followed by `on_meter(...)`. It changes the page of every bill on purpose, so write the recorded pages again
  (`SW_RECORD_BILL_PAGES=1 pytest tests/test_meters_ratio_2790.py -k same_to_the_letter`) and review the difference; the numbers are never written again.
- **`RESIDENT-BILLS-2790`** prints a quantity with `s.qty(...)` in the same row and in the plain PDF: keep it, with the additions of this row.
- `docs/user-guide/GUIDE_ALL_HE.html` and `CHANGELOG.md` are the release train's.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `METERS-RATIO-2790`:

* `status`: `REVIEW`
* `branch`: `pilot/METERS-RATIO-2790`
* `evidence`: `docs/changes/METERS-RATIO-2790.md`, `docs/design/evidence/METERS-RATIO-2790/`

`management/test_catalog.json`, row `AT-METERS-RATIO-2790-1`:

* title: `The transformer ratio of a running meter is corrected from a date on; an issued bill never changes; a bill says the number on the meter; a water meter says its place`
* `status`: `NOT_RUN` as a catalog record (the branch runs are above; the release gate is the proof)
* test files: `smplwise_vms/backend/tests/test_meters_ratio_2790.py`, `smplwise_vms/backend/tests/test_meters_place_water_2790.py`,
  `frontend/tests/meters-ratio-2790.spec.ts`, `frontend/tests/unit-meters-ratio-2790.spec.ts`
