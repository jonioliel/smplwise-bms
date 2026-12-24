# WATER-CLIMB-WARN-2810 - a climb below the limit of a meter, beside a fall, is said before the bill is issued

Release 2.81. Water and electricity, the same rule. A warning only: no amount changes, nothing is stopped, no reason is asked. No migration and no setting.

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

## 3. Known limits

- **While the counter is still up nobody can know.** A bill that is issued before the counter falls has no warning. The fall is then told in the next bill, which waits for a reason, as in 2.80.
- A bill that the automatic generation issues is issued without anybody reading the warning. Whether such a bill should wait for a person is a decision of the owner (section 6).
- Only while the readings are kept, as every line of this dialog.

## 4. Tests

`tests/test_water_climb_warn_2810.py` (the bills by hand in hours of use, electricity and water, the numbers of the walk, and the rule alone), `tests/unit-bill-same-days-2800.spec.ts` (the sentences)
and `tests/water-climb-warn-2810.spec.ts` (the dialog in three sizes, Hebrew and English).

## 5. What ran

On the PC, 24.12:

- Base 962b3f9180, the new tests that repeat the finding: 3 FAILED as expected (no line at all; the bill of the walk is 96.372 m3 there, without a warning).
- f4f524596b, `tests/test_water_climb_warn_2810.py`: 20 passed.

NOT_RUN: the neighbouring bill and meter tests, ruff, `gen_wire_types.py --check`, types, eslint, unit, screens and pictures. They wait for the runner.

## 6. For the owner

Should such a bill wait for an approval with a reason, as a jump does? Now it is a warning that stops nothing. The recommendation is to leave it so for bills that a person issues, and to
keep an automatic bill as a draft when the climb is more than a tenth of it.

## 7. Release notes

- **עברית:** מונה שעלה בבת אחת, וסמוך לתקופת החשבון גם ירד: חלון ההפקה מזהיר, עם הכמות, שייתכן שנספר יותר מדי. הסכום לא משתנה והחשבון לא נעצר.
- **English:** When a meter rose at once and also fell shortly before or after the period of a bill, the issue dialog warns, with the amount, that too much may have been counted. The sum does
  not change and the bill is not stopped.
