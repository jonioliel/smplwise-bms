# BILL-REMOVED-NEIGHBOUR-2820 - what a neighbour on the same meter took off is not off my bills

Release 2.82, on top of `BILL-REMOVED-TWICE-2820`. Electricity and water. No migration, no setting, no new text. Left for 2.82 by `LATE-BILL-WORDS-2810`.

## 1. What was wrong

`bill_removed.elsewhere` says what other bills took off the false numbers of a meter. It took the drafts of the account, and beside them the issued bill of a neighbour who shares the meter. The
neighbour pays the same hours a second time, so his removals are not off mine: 18 were too much, he took off 10 and my draft 8, and my next bill said that nothing is left. 10 were.

The other way round, once the account had an issued bill, whoever had the meter **before** it was not asked any more, although those were other hours.

## 2. What is done

One rule for issued bills and drafts: all bills of the account count; and of the others only what was taken off **before the first of them begins**, by one account. When several had the meter then, it is
the one whose issued bills took off the most, and never the issued bills of one with the drafts of another.

It is asked in three places, and all follow: what the dialog and the paper say was counted too much, how much of a jump can still be taken off, and (`BILL-REMOVED-TWICE-2820`) how much stays off.

## 3. By hand

False numbers from hour 225, a jump of 20 at 236, back at 243: 242 - 225 + 20 = 37 were counted, 243 - 224 = 19 measured, 18 too much.

| Taken off | My next bill said | It says |
|---|---|---|
| The neighbour's issued bill 10, my draft 8 | nothing | 18 - 8 = 10 |
| The neighbour's issued bill 18, my draft nothing | nothing | 18 |
| Two others had the meter before me: 10 off the issued bill of one, 18 off the draft of the other | nothing | 18 - 10 = 8 |

False numbers from 225, 20 too many at 230 and at 300, back at 350: 38 too much. Whoever left on the 10th took off 20, and I 10 in my first bill: 8 are left. With my first bill issued, 28 were said.
With jumps at 230 and 340, his 20 and my 20: 18 of mine stay, and the bill has 13 + 20 + 130 - 18 = 145 hours.

## 4. Known limit

A neighbour is known from whoever had the meter before only by the days of my bills. When I have no bill at all of the earlier days, his removals of those days are taken for the ones of a customer before
me, as in 2.80.

## 5. What ran

- Before the fix (`3ce2410cae`, workstation, the electricity cases only): five failed, each on an amount or a sentence of section 3. The cases that guard what was right already passed.
- After the fix (`8ed287a3d2`, test server), in one run with the files named in `BILL-REMOVED-TWICE-2820`: 96 passed, 1 failed, a test of that other row with wrong numbers. All of this row passed.
- All files of bills, water, turnovers and the false reading of a meter, on a test-only merge of the rows (`4c7baa2fb4`, test server), in three runs: 1,894 passed, 9 failed. `test_bill_[a-j]*`: 299 passed.
  `test_bill_[k-z]*`, `test_bills_*`, `test_late_bill_words*`, `test_meter_false_reading*`: 947 passed, 8 failed, all of `BILL-REMOVED-CHAIN-2820` (its document says why). `test_water_*`, `test_turnover_*`,
  `test_customer_turnover*`, `test_meter_level_memory*`, `test_silent_meter_quarter*`, `test_unbilled_quarter*`: 648 passed, 1 failed, the tile of `BILL-PAID-DIFFERENCE-2820`.
- The water cases were not run before the fix. The wide run was not repeated on the last head.
- `elsewhere` is being replaced by the version of `BILL-REMOVED-TAKER-2810`, which starts from this one. What ran here is not a test of that version.

## 6. Release notes

- **עברית:** כששני לקוחות חולקים מונה, מה שהורד מהחשבון של האחד כבר לא נחשב כאילו הורד מהחשבון של השני.
- **English:** When two customers share a meter, what was taken off the bill of one no longer counts as taken off the bill of the other.
