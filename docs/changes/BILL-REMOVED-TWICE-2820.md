# BILL-REMOVED-TWICE-2820 - two bills do not take off more than false numbers added

Release 2.82, on the 2.81 trial tree `1e7e7ac5c1`. Electricity and water. No migration, no setting, no new text. Left for 2.82 by `LATE-BILL-WORDS-2810`.

## 1. What was wrong

A meter showed false numbers over the end of a bill, with one jump in each bill, and both were taken off before the meter was back at its level. When it is back, what stays off is no
more than the false numbers added (`bill_removed.settled`). Each bill was held to that limit alone, so together they took off more: the customer paid less than the meter measured.

## 2. What is done

`settled` first deducts what the **issued** bills took off **other** jumps of the same false numbers. It is the same question that the dialog asks (`elsewhere`), and it holds wherever a draft is
computed: again, at the issue, as a correction, when a jump is put back, and when a correction is foretold.

- An issued bill never changes. The bill that is issued later gives way.
- Two drafts do not limit each other: neither may ever be issued. Once one is, the other is told to be computed again (`draft_stale`), also when nobody asks for it.
- A correction does not count the bill that it corrects.
- **A jump over the end of a bill** is one removal with a part in each. It comes before a jump of this bill alone, because its part in the issued bill is off already.
- A bill rounds what it took off. A shortage of no more than that rounding is none.

## 3. By hand

One hour of use is 10 kWh or 50 L. False numbers from hour 225, 20 hours too many at 230 and at 300, back at 350. 349 - 225 + 40 = 164 were counted, 350 - 224 = 126 measured, 38 too much. The
bills have the hours 0 to 240 and 240 to 336; 13 more are counted until 349. The meter measured 350.

| | First bill | Second bill | Together with the 13 |
|---|---|---|---|
| Nothing taken off | 224 + 15 + 20 = 259 | 96 + 20 = 116 | 388 |
| Until now, 20 off each | 239 | 96 | 348 |
| Now, the first issued first | 239 | 116 - 18 = 98 | 350 |
| Now, the second issued first | 259 - 18 = 241 | 96 | 350 |
| 10 off the first and 20 off the second, both issued; the correction of the first makes it 20 | 241 | 96 | 350 |
| 40 too many between 239 and 241 instead of the first jump, half in each bill: 58 too much | 224 + 14 + 21 - 20 = 239 | 21 + 95 + 20 - 20 - 18 = 98 | 350 |

## 4. Known limits

- Bills that were both issued with the whole jumps, before the meter was back, stay as they are. The next bill says how much is missing (`taken_twice`), as in 2.80.
- What was decided once stays (`Removal.back`): when the other bill is cancelled afterwards, the 18 do not become 20 by themselves. The dialog of the next bill says what is still too much.

## 5. What ran

- Before the fix (`ae17c58f50`, workstation, the electricity cases only): four failed. Three for the reason above, by the numbers of the table: the first issued first, the correction (2390.00 instead of
  2410.00) and two neighbours (3480.00 instead of 3500.00). The fourth, the jump over the end of a bill, failed because **its own numbers were wrong**: 22 hours in two are within what the meter allows, so there
  was no jump to take off. It was written again (`79dabf2852`) with 42, by the last row of the table. It was not run on the code before the fix: by hand that code gives 97 there, not 98.
- After the fix, with `BILL-REMOVED-NEIGHBOUR-2820` (`8ed287a3d2`, test server): this file, that row's file, `test_late_bill_words_2810`, `test_bill_removed_and_back_2800` and `test_bills_together_2810`:
  96 passed, 1 failed, the test with the wrong numbers.
- `79dabf2852` (test server), this file: 16 passed.
- All files of bills, water, turnovers and the false reading of a meter, on a test-only merge of the rows (`4c7baa2fb4`, test server), in three runs: 1,894 passed, 9 failed. `test_bill_[a-j]*`: 299 passed.
  `test_bill_[k-z]*`, `test_bills_*`, `test_late_bill_words*`, `test_meter_false_reading*`: 947 passed, 8 failed, all of `BILL-REMOVED-CHAIN-2820` (its document says why). `test_water_*`, `test_turnover_*`,
  `test_customer_turnover*`, `test_meter_level_memory*`, `test_silent_meter_quarter*`, `test_unbilled_quarter*`: 648 passed, 1 failed, the tile of `BILL-PAID-DIFFERENCE-2820`.
- The water cases were not run before the fix. The wide run was not repeated on the last head.

## 6. Release notes

- **עברית:** כששתי קפיצות שגויות הורדו משני חשבונות, והמונה חזר אחר כך לרמה שלו, שני החשבונות יחד לא מורידים יותר ממה שנספר בטעות.
- **English:** When two false jumps were taken off two bills and the meter was back at its level later, the two bills together no longer take off more than was counted by mistake.
