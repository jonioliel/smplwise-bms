# WATER-CLIMB-WARN-2810 - a climb below the limit of a meter, beside a fall, is said before the bill is issued

Release 2.81. Water and electricity, the same rule. No amount changes and no reason is asked. An automatic water bill
whose doubtful climbs are more than a tenth of it stays a draft, and a setting of the water turns that off. No migration.

## 1. What was wrong

A random walk over the whole story of a bill (seed 15) had a water bill of 96.372 m³ where 12.000 were used, and its issue dialog was empty.

| In the bill | m³ |
|---|---|
| What was used | 12.000 |
| The counter had fallen before the bill, and climbed back by this in an hour | 21.932 |
| It was back from another fall 62.440 too high, and fell by that after the bill | 62.440 |
| **Billed** | **96.372** |

A step above the limit of the meter is a jump, and is told. These two were below it: the first within an hour, the second because 26 hours had passed since the level it was compared with. A rise
that the meter can have measured is counted, and has to be: a pool is filled. Each fall was told, but only in the bill that had it, which is the bill before and the bill after.

## 2. What is done

A climb is said in the bill that has it when the counter **also fell within a week of it, outside of the bill** (`services/meter_climb.py`):

- it climbed and came down again, not lower than before the climb; or it fell, and climbed back to the level it fell from;
- the climb is more than three times as fast as the ordinary reading of the meter (the median of the two weeks around the bill);
- the climbs explain at least half of the fall, none is more than twice as large, and each is at least a tenth of it.

It is a line of its own in the dialog, in the frame of a warning and not among the small grey lines: "The meter rose by 21.932 m³ at once on 5 October, and also fell shortly before or after the
period of the bill. If the rise is wrong, up to 21.932 m³ more than it measured were counted. Check the meter before issuing." In the answer it is a `climbed` in `small`, so `revision`,
`reason_required` and `waits_for` are as they were.

Not said: a climb without a fall (a pool), a fall in the bill itself (told there already, and it waits), a jump (told already), a fall that the counter showed to be false by itself, another
counter after a replacement.

### An automatic bill

Nobody sees the dialog of a bill that is issued by itself. The owner decided on 24.12 that such a **water** bill stays a draft when the climbs are more than a tenth of it, and that the settings can
choose otherwise.

- **How much**: the climbs of all the meters of the bill, each as the formula has its meter (its coefficient, as for the jumps), against the consumption of the bill, the climbs included. **Exactly a
  tenth is issued** (`bill_readings.Readings.doubtful`).
- **The draft** is held by what holds an automatic bill for an unusual reading (`before_issue.hold`): `waits_for` is `meter_climb`, the list, the page and the notice say why, and its log says that the
  automatic run left it. A person issues it as any other draft, with the warning in the dialog and without a reason. Computed again without the climb it waits no longer; it is not issued by itself.
- **The setting** `water.auto_bill_hold_climb` (true) is in the registry of the water settings, so it is in the backup, needs `water.manage` as the water tariffs do, and a change is in the audit log
  with the new value. It is beside the tariffs in the settings of the water: "Keep a draft to check" or "Send as usual".
- **An automatic water bill that is issued with a climb**, a small one or by that choice, says so: an event `climb_told` for each meter in its log, and the same words as a warning on its page.
- A bill that a person makes is as before: the warning stops nothing. Automatic **electricity** bills are as they were: the decision was about water.

## 3. Known limits

- **While the counter is still up nobody can know.** A bill that is issued before the counter falls has no warning. The fall is then told in the next bill, which waits for a reason, as in 2.80.
- The same for an automatic bill: it is issued some hours after the end of the period (6 by default). When the counter falls after that, the bill has no warning.
- An automatic electricity bill with a doubtful climb is issued, and nothing says it.
- Only while the readings are kept, as every line of this dialog.

## 4. Tests

`tests/test_water_climb_warn_2810.py` (the bills by hand in hours of use, electricity and water, the numbers of the walk, and the rule alone), `tests/test_water_climb_hold_2810.py` (the
automatic run: one litre above a tenth, exactly a tenth, no climb, the other choice, and who may choose), `tests/unit-bill-same-days-2800.spec.ts` (the sentences)
and `tests/water-climb-warn-2810.spec.ts` (the dialog, the setting and the page of the bill in three sizes, Hebrew and English).

## 5. What ran

On the PC, 24.12:

- Base 962b3f9180, the new tests that repeat the finding: 3 FAILED as expected (no line at all; the bill of the walk is 96.372 m3 there, without a warning).
- f4f524596b, `tests/test_water_climb_warn_2810.py`: 20 passed.
- 574a044850 with the tests of the automatic bill: the bill above a tenth FAILED as expected (it was issued, without a word).
- The code of the automatic bill: `tests/test_water_climb_hold_2810.py` 8 passed. In the first run 5 of them failed, and the fault was in the tests: their climb was 19 days before the fall, and
  the rule asks for a week. Only the day of the climb was changed. In that run `test_water_climb_warn_2810.py` and `test_bill_jump_hold_2800.py` passed, all of them.

On the runner, 24.12:

- 169a58bb51: types, eslint and `gen_wire_types.py --check` clean; the screens of this row 30 passed, and three neighbouring screen files 105 passed; the neighbouring server tests passed.
- The unit specs: 118 passed and 1 failed, an expectation of this row that said "2 times" where the screen rightly has the Hebrew dual. Corrected; the file then 21 passed.
- The wide round (every bill, energy, water, meter, turnover, resident bill and wire test) was cut by its limit of 50 minutes and finished in a second part. In the first part (2117 tests) four recorded statement
  traces of the ledger failed, because the draft now reads its two waiting events at once. Recorded again: that one statement is the only difference. On 2582f78dd4: that file 25 passed, the
  rest of the wide round 1033 passed, ruff on the changed files clean.
- Five more screen files that open the pages of the water, with their pixel baselines: 89 passed. No baseline changed.

- From the second review, ca8bf71dc9: a climb after the place where the bill stopped is told in the next bill only, and a turnover says that the last bill of who left waits for a climb. The three
  new cases FAILED as expected on 0057db778a. The tests of this row, of the turnover that waits and of the recorded statements: 59 passed. The whole wide round again: 3122 passed in six parts, ruff on the changed files clean.

## 6. For the owner

Decided on 24.12: an automatic water bill stays a draft when the climb is more than a tenth of it, and the settings can choose to send it as usual. Later that day
he decided the same for automatic electricity bills: ELEC-CLIMB-WARN-2810, a row of its own on top of this one. In this row they are as they were.

## 7. Release notes

- **עברית:** מונה שעלה בבת אחת, וסמוך לתקופת החשבון גם ירד: חלון ההפקה מזהיר, עם הכמות, שייתכן שנספר יותר מדי. הסכום לא משתנה. חשבון מים אוטומטי שבו העלייה היא יותר מעשירית מהחשבון נשאר טיוטה לבדיקה, ואפשר לבחור בהגדרות המים לשלוח אותו כרגיל.
- **English:** When a meter rose at once and also fell shortly before or after the period of a bill, the issue dialog warns, with the amount, that too much may have been counted. The sum does
  not change. An automatic water bill in which the rise is more than a tenth of the bill stays a draft to check, and the settings of the water can choose to send it as usual.
