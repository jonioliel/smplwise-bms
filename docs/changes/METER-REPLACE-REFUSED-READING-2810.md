# METER-REPLACE-REFUSED-READING-2810 - a final reading that is not counted is said before it is saved, and on the bill

Release 2.81. Electricity and water. Base: `pilot/BILL-JUMP-ALL-2800` (METER-REPLACE-START-2800 and BILL-JUMP-REMOVE-2800 are in it). No migration.
The plan was METER-REPLACE-REFUSED-READING-2800; the release lead decided on it (section 2).

## 1. Before

When a meter is replaced, its final reading may be one that the counter does not take:

- Above what the meter can measure in the time since its last reading (its limit). It was refused, and could only be corrected or left out. Then nothing was written.
- Lower than the last reading, after a reading that was not clear, or of a meter that never reported. It was kept in the list of readings and not counted. The dialog said so
  without the amount and did not ask, and the bill said nothing.

So up to the whole difference was missing from a bill, and nobody who read the bill could know.

## 2. The rule

1. The dialog says before it is saved that the final reading will not be counted, why, and how much is left out.
2. Above the limit it also says how much the meter can measure in that time, and what to do when the reading is right: raise the limit of the meter first, and then it is counted.
3. Nothing is saved without a confirmation. The server asks for it too (409 `replacement_needs_confirm`, warning `final_not_counted`).
4. The bill of that time has a note, on the screen and on the paper: the day, the amount and the reason. The dialog of issuing the bill says it too. The bill does not wait for
   another approval.
5. A reading lower than the last one, and one of a meter that never reported, need the confirmation. The bill has no note: no amount is known to be missing.
6. A final reading that equals the last one leaves nothing out, and needs nothing.
7. A replacement from before the upgrade is said in every draft that is computed from now on. An issued bill never changes.
8. A final reading that was taken back (within 24 hours, as before) is not said any more.
9. The confirmation is for what the dialog showed. If something else came up since, because the meter went on, nothing is saved and the dialog shows it. An answer about a number
   that was changed while the server worked it out is not shown beside the new number; the next press asks again. (The dialog of 2.80 showed it, and a confirmation of the old number
   saved the new one.)

## 3. By hand, against the system

The meter has a limit of 10 kW and counts 1 kWh an hour: 994 kWh at midnight, 1,000 at 06:00, and then it is silent. At 12:00 it is replaced, and the new one counts 1 kWh an hour from 0.

| The final reading | By hand | The system | The bill of the day |
|---|---|---|---|
| 1,090 | 10 kW x 6 h x 1.5 = 90 kWh (and 0.05) are possible, so 90 are counted | counted, 90.0 | 6 + 90 + 12 = 108 kWh, no note |
| 1,500 | 500 more than the last one, and 90 are possible | not counted: 500.0, up to 90.05 | 6 + 12 = 18.00 kWh, and "500.00 kWh were not counted" |
| 1,400.5, after a jump to 1,400 at 07:00 that nothing confirmed | 1,400.5 - 1,000 = 400.5 | not counted: 400.5 | 18.00 kWh, and "400.50 kWh were not counted" |
| 900 | lower than the last one | not counted, no amount | 18.00 kWh, no note |
| 1,500 on a meter whose limit was corrected to 100 kW first | up to 900 kWh are possible | counted, 500.0 | |
| 37.5 on the face of a meter behind 200/5 that showed 25 | 12.5 x 40 = 500 kWh | not counted: 500.0 | "500.00 kWh" |

The meter is silent from 18:00 (1,012 kWh) and is replaced at 10:00 of the next day with 1,600: the first bill is 18.00 kWh and ends with the reading 1,012, the second has 14.00 kWh
and the note, 588.00 kWh. Water: a limit of 100 litres an hour and six silent hours, so up to 920 litres are possible; 5,000 more were typed. The bill is
222 h x 50 + 12 h x 50 = 11,700 litres = 11.700 m3, and 5.000 m3 are said.

## 4. How

- `energy_store.EnergyStore._plan_final`: a reading above the limit is kept like the others that are not counted, with the amount and with what was possible. All of them have the warning
  `final_not_counted`. `replacement_checks` and the same check of water do not refuse it any more. The preview has `not_counted_kwh` / `not_counted_l` and `possible_kwh` / `possible_l`.
- `services/final_reading.py` (new): which readings these are, the amount, and which of them are kept. A final reading above the limit has a reason of its own in the list of readings,
  `replacement_above_limit`; 2.80 wrote `replacement_kept` for all of them, and these are read as "after an unclear reading".
- The amount is the typed reading less the last one that was counted. Electricity has the two beside each other in the list. For water the last one is in the readings of the meter, so
  the retention keeps the two readings beside such a replacement. When they are gone (a restore brings back the days and not the readings), a reading above the limit is said without an amount.
- `energy_billing.final_notes`, one function for both bills: the note `final_not_counted`. `bill_readings.read` puts the same into what the issue dialog tells and does not ask about.
- The reading that is printed at the end of a period which falls between the last reading and the replacement is the last one that was counted, not a part of the way to the typed one. The hours
  in between are not told as a gap whose energy was divided by time, because there is none.
- `seen` in the body of the replacement (both): the codes of the warnings that were shown. `energy_calibration.confirmed`: a warning that is not among them asks again (409, with the new
  preview). Without `seen`, as an older client sends it, `confirm` is for everything, as before.

## 5. Tests

`tests/test_meter_replace_refused_2810.py`, on the real stores up to the issued bill.

What ran (24.12, on the PC, one process):

- The new file: 18 pass. On the code before this row, on the test server: 16 of the 18 fall. The two that pass are "the limit was corrected first" and "the same number needs nothing",
  which worked before.
- `tests/test_util3_replace_2571.py`: 12 pass.
- `unit-fix-util3-2571-ui.spec.ts` and `unit-bill-same-days-2800.spec.ts` in a browser: 34 pass, 4 skipped (pictures that are made on request).
- Types of the app and of the tests, and eslint of the 47 files that differ from the train: clean.
- The confirmation of what was shown, server: the new file has 20 tests now, and all pass on the test server, in one run with `test_util3_replace_2571.py` and others (55 pass). The two new
  ones on the code before them (`8c4edafe83`), on the PC: both fail, as they should; on this code the 20 pass there too. The screen: `unit-fix-util3-2571-ui.spec.ts` 29 pass, 4 skipped; on the code before, the two tests of a number that
  was changed meanwhile fail, and so does the one that asks for `seen`. Types of the app and of the tests, and eslint of the files of the screen: clean.
- The window itself was looked at by hand before. Now a test measures it for electricity and water, in Hebrew and English, at 1440x900, 820x1180 and 390x844, in the font of the product: the title, the
  numbers, what is said, the confirmation and the key are all in the window, no word is over its side, and the answer is sent only after the confirmation. 12 of 12 pass. Its pictures come from the
  same run (`SW_SHOTS_DIR`).
- The neighbours, bills and jumps: 535 pass, 2 skipped. The others: 363 pass and 26 fell or did not begin, one of them because of this row:
  - `test_meters_ratio_2780.py`: the record of the answers of 2.77 did not know the two new fields of a preview. They are empty there, and the test says so now. The first change of the
    test was wrong: it looked for them in a preview without a final reading, and fell on the server. It now looks only where there is a final reading; the record is compared whole as before.
    That test alone passes on the PC; the rest of its run on the server (this file, `test_meter_replace_start_2800.py` and more) passed: 48 of 49, the one was this test.
  - 20 in the two files `test_meters_ratio_2790.py` and `test_meters_ratio_swap_2790.py`: a helper of the branch this row is based on asks for one argument more than they give. The train has
    it right since `fdd6bc4e4b`. Again with that helper: all 55 pass. On this branch alone they still fall, until it meets 2.80.
  - 5 because the copy on the test server had no `contracts/` and no `docs/i18n/`, or not all the generated client types. Again with them: all pass.
- The texts: the English of one sentence was in the table of the electricity screens, and the sentence is said by `src/api/electricity-readings.ts`. It is in the table of the api now.
  `unit-i18n-api-2442`, `unit-i18n-cal-elec-completeness`, `unit-i18n-en-ratchet-2490` on the PC: 3 failed before, 43 pass after.

Changed with intent, because they said that such a reading is refused for good: `tests/test_util3_replace_2571.py`, the electricity and the water test of a reading above the limit.
Screens: three tests in `unit-fix-util3-2571-ui.spec.ts` and one in `unit-bill-same-days-2800.spec.ts`.

## 6. Known limits

- Of a water replacement from before the upgrade whose readings were deleted already (90 days by default) nothing can be said: how much was left out is not known, and neither is whether
  anything was.
- The note has no language of its own on the paper: the paper is Hebrew, as before. On the screen it is in the language of the reader.

## 7. Merging with 2.80

`BILL-JUMP-ALL-2800`, which this row is based on, is in the 2.80 train. A trial merge with the train (`aef8844e6c`; nothing was committed) stops in these places. The board, the status pages and
the generated client types are made again by their scripts.

- **The reading at the end of a period** (`energy_provider._reading_at`, `water_billing.reading_at`). The train has one function for it, `energy_counter.reading_between`, and it draws no line over
  the beginning of a counter life. The final reading stands one second before that beginning, so the function would still draw a line to a final reading that was not counted. Take the lines of
  the train, and give it the second of such a reading as one more beginning: `after[0]`, when `final_reading.is_at(...)` says so. `test_the_reading_at_the_end_of_a_period_is_the_one_that_was_counted`
  tells whether it is right.
- **The notes** (`energy_billing.py`, `water_billing.py`): `final_notes` goes into the list `steps` of the train, after `jump_notes`, so that a meter that is taken off a bill has it said as well. The functions
  of the train (`subtracted_note`, `kept_notes`) and `final_notes` all stay.
- `water_sampler.py`, the retention: `split_days` of the train and `final_reading.keeps` of this row both stay.
- The two dialogs (`electricity/meter-card.ts`, `water/meter-card.ts`): the conditions stand together, `this.isOn(d) && ask === this.replaceAsk`. The saving is the one of the train, `this.show(...)` and
  `this.closeDialog(d)`, with `seen` in the body.
- `sysnote_text.py`, `ELECTRICITY_INTERFACES.md`: both texts stay. `wire/energy_billing.py`: the list of kinds has those of the train and `final_above_limit`, `final_unclear`.

## 8. Release notes

- **עברית:** בהחלפת מונה, קריאה סופית שהמערכת לא תספור נאמרת לפני השמירה: כמה לא ייספר, למה, ומה לעשות אם הקריאה נכונה. בלי אישור לא נשמר דבר, והחשבון של אותה תקופה אומר כמה לא
  חויב ולמה. גם החלפות ישנות נאמרות בטיוטות חדשות. חשבון שכבר הופק לא משתנה. כך בחשמל וגם במים.
- **English:** When a meter is replaced, a final reading that will not be counted is said before it is saved: how much is left out, why, and what to do when the reading is right. Nothing is
  saved without a confirmation, and the bill of that time says how much was not billed and why. Replacements from before are said in new drafts too. An issued bill does not change.
  The same in electricity and in water.
