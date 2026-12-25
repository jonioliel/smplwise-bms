# SILENT-METER-QUARTER-2810 - two bills of a silent meter have all of its energy

Release 2.81. Electricity and water, fixed prices and prices by the hour. No migration, no setting, no new text. Found by `METER-UNIT-FLIP-2810` (section 4 there).

## 1. What was wrong

The bill of a meter that is silent when it is issued ends at its last reading, and the next bill goes on from there. The energy is kept by quarter hours, and one that is cut is divided by
time **as it is at that moment**. At the issue the quarter hour of the last reading has only what came before that reading; later it has more. So the two bills divided two different numbers:

| The quarter hour 23:45 to 24:00, last reading at 23:50 | It has | The bill took |
|---|---|---|
| The first bill, at the issue | 0.909 kWh, all before 23:50 | 5 of 15 minutes: 0.303 |
| The second bill, a day later | 3.131 kWh | 10 of 15 minutes: 2.087 |
| Together | 3.131 kWh | 2.390, so 0.741 on no bill |

## 2. What is done

The bill of a silent meter stops at the **beginning of the quarter hour** of its last reading (`energy_consumption.meter_window`, `next_goes_on`), and the next one goes on from there with all
of that quarter hour. Neither of them divides it, so nothing is lost and nothing can be billed twice.

- **What changes in a bill:** up to a quarter of an hour of use moves from the bill of a silent meter to the next one. Its closing reading is what the meter showed at the beginning of that
  quarter hour, from the line between its readings, and so closing less opening is exactly what is billed. The date of the last report is still the real one.
- **A bill that was issued by an earlier version** is sealed with its end in the middle of a quarter hour. The next bill goes on from exactly there, as before: what that one bill left out stays
  out, and nothing is billed twice.
- **A correction** of a bill that has a bill after it ends where the two met, as before.
- **The last bill of an account** (`final`) is as it was: no bill goes on from it, and stopping earlier would leave more out.
- **A meter that reported after the end** of the period is not touched: such a bill ends at midnight, or at the hour of a turnover.
- The live numbers of an account ("until now") are not a bill and still go up to the last reading.

## 3. Known limits

- The final bill of somebody who leaves while the meter is silent still has only a part of the quarter hour of the last reading, and nobody is billed for the rest. To take all of that quarter
  hour would be billed twice if the turnover is undone and the account goes on. At most a quarter of an hour of use.
- A turnover inside a quarter hour whose final bill is issued before that quarter hour is over has the same division, and is not of this row.
- **The last bill of somebody who leaves without a customer turnover** is an ordinary bill for the program: it does not know that no bill goes on from it. When the meter is silent it stops at the
  beginning of the quarter hour of the last reading too, and what was used in that quarter hour before the reading is on no bill: less than a quarter of an hour of use, up to about 2.3 kWh at
  10 kWh an hour. A turnover makes the final bill, which has it.
- **The note of a jump can move to the paper of the second bill.** A jump in the quarter hour of the last reading is counted in the bill that has that quarter hour, which is now the next one, and so
  is what the paper and the issue dialog say about it (`bill_readings.read`). Only a jump that this bill has
  nothing of is left to the next one, by the division that the energy itself has (`Jump.inside`): in a quarter hour that a turnover cuts, both bills have a part of a jump and both ask. A reading
  that is **held** is in no bill, and is always asked about where the meter stopped.
- **Left for 2.82:** a jump that was not counted, a restart and a fall to a lower level, in the quarter hour after the place where the bill stopped, are asked about in both bills. Nothing is
  missed and no amount is wrong; somebody approves the same thing twice.

## 4. Tests

`tests/test_silent_meter_quarter_2810.py`: in hours of use, counted by hand, electricity and water: a steady load and a burst after the last reading, a correction before and after the next
bill, a period without a reading, a bill of an earlier version, prices by the hour, a meter that reports, a final bill.

## 5. What ran

On the PC, 24.12, `tests/test_silent_meter_quarter_2810.py` as it is in this commit:

- Base 962b3f9180: 9 FAILED as expected (three bills of 576 hours are 5759.45 kWh and 28.797 m3 there, not 5760.00 and 28.800), and the 8 that keep a limit passed.
- With the change (code of ccee148578): 17 passed.

In a first run 4 water tests failed because of their numbers: two bills ended at exactly half a litre and both were rounded up, 24.001 m3 together. A bill is rounded to a litre wherever it
ends, before this change too. The last reading of the tests is now at 239:35, which gives whole litres, and the sums are still compared without a tolerance.

On the runner, 24.12: The wide round (every bill, energy, water, meter, turnover, resident bill and wire test) was cut by its limit of 50 minutes and finished in a second part.
On 77917492fe it found one failure in 2206 tests, `test_bill_jump_hour_2800.py`: the bill stopped at 14:00 and still asked about a jump of 14:01, which it does not have. Corrected in
1480d06f33. That test described the division between the two bills, which there is none of now, so its numbers were changed: 852.00 and 906.00 kWh, together the 1465 hours of 1.2 kWh
(before: 852.05 and 905.88). On 1480d06f33: this row 17 passed, the five bill files about jumps 152 passed, the rest of the wide round 1005 passed, ruff on the changed files clean.

The second review found that 1480d06f33 went too far, and it was so: it also left out a held reading, so an automatic bill was issued without a question, and a jump that came after a turnover
inside a quarter hour, of which the one who left was billed two fifths (460.12 and not 420.12 kWh). On that code 9 tests FAILED as expected: the seven new cases of a held reading (ordinary,
final and automatic bill; electricity and water; and `test_meter_false_reading_2790.py`, which was there and which the first round had not run on that code), the turnover at 14:06 with a jump
at 14:09, and the correction of a bill that an earlier version sealed at 14:06.

On 037a4e849b, the corrected code: this row, `test_bill_jump_hour_2800.py` and the whole of `test_meter_false_reading_2790.py` 371 passed; the whole wide round again, 3093 passed in six parts.
6630188a38 adds one test and no code: a quarter hour that fills after the bill was made, 25 passed. Ruff on the changed files clean.

The loss of 0.74 of 576 kWh that METER-UNIT-FLIP-2810 describes in its section 4 is this fault: with this rule in a copy of
492e675879 its test that expects the loss FAILED as it should (1 of 5), and with no loss expected the whole file passed (34). After the merge that test needs `split = 0`.

NOT_RUN: screens, which this row does not change.

## 6. Release notes

- **עברית:** כשמונה שתק בזמן הפקת החשבון, חלק קטן מהצריכה ברבע השעה של הקריאה האחרונה לא נכנס לשום חשבון. מעכשיו החשבון נעצר בתחילת אותו רבע שעה, והחשבון הבא ממשיך משם עם הכול.
- **English:** When a meter was silent while its bill was issued, a small part of the use in the quarter hour of its last reading was on no bill. The bill now stops at the beginning of that
  quarter hour, and the next one goes on from there with all of it.
