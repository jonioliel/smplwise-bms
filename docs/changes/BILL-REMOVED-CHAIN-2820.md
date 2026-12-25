# BILL-REMOVED-CHAIN-2820 - each hour of false numbers is counted once, whoever had the meter then

Release 2.82, on top of `BILL-ASK-ONCE-2820`, with `BILL-REMOVED-TAKER-2810` (`0d7bab6ca6`) in it. Electricity and water. No migration, no setting, no new text. What the review of that row
left open.

## 1. What was wrong

| Case | Until now | Who loses |
|---|---|---|
| Two accounts paid the same hours of the meter and both passed on to one account | what is off both was put together | the customer |
| A turnover is recorded, and whoever had the meter before that one is not | what is off his bills was not counted | the building |
| Three one after the other, and no turnover recorded | only one of the two before counted | the building |
| A jump over the end of a bill, larger than what turned out to be too much | the jump was made smaller in both halves, but the issued half stays | the building |

What was decided before the meter was back gives way to the issued bills of the other accounts too. That came with `BILL-REMOVED-TWICE-2820` and `BILL-REMOVED-TAKER-2810` together, and has a test here.

## 2. What is done

- `elsewhere`: the recorded accounts count first. For the time before the first of them got the meter (his turnover, or the first day of his account or of his bills), or before the first bill of this
  account when nothing is recorded, the others count too.
- In each of the two groups, accounts that have bills of the same time do not count together. Of all the ways to choose, the one that took off the most counts.
- `settled`: what an issued bill took off its part of a jump stays whole, and only the part of this bill gives way.
- `change`: what a person takes off is settled at once, as the next computation does. Before, the draft showed 240 and its next computation 241.

## 3. By hand

One hour of use is 10 kWh or 50 L. False numbers from hour 225, back at 350: 126 were measured.

| | Too much | Off already | Until now | Now |
|---|---|---|---|---|
| Two paid the first 240 hours, 10 off each | 330 - 225 + 40 - 126 = 19 | 10 | 0 left | 9 |
| Three one after the other, 20 off each of the first two; the last turnover recorded, or none | 340 - 225 + 60 - 126 = 49 | 40 | 29 left | 9 |
| The first took 20 off, and a neighbour of all the time 10 | 49 | 20 | 29 | 29 |
| 40 over the end of the first bill and 20 at 300, all taken off before the meter was back | 320 - 225 + 60 - 126 = 29 | 20 | 239 + 235.5 = 474.5 of 480 | 239 + 241 = 480 |

### Expectations of 2.81 that changed (`test_bills_together_2810.py`, both utilities)

Two bills of one meter with a jump of 40 over the midnight between them, 20 in each. The meter comes back and 38 of the 40 were too much. 350 were used, 13 of them in the hours after both bills, so
the two bills are to have 350 - 13 = 337.

| | Until now | Now |
|---|---|---|
| The second bill was issued without its 20; the correction of the first takes off | 38 / 2 = 19: 259 - 19 = 240, and 240 + 96 = 336 | 38 - 20 = 18: 259 - 18 = 241, and 241 + 96 = 337 |
| The first bill was issued without its 20; the correction of the second | 116 - 19 = 97, and 239 + 97 = 336 | 116 - 18 = 98, and 239 + 98 = 337 |

The same for `test_late_bill_words_2810.py`, `test_a_jump_over_the_end_of_a_bill_can_be_taken_off_both[issued]`: the second bill was issued with its 20 off, 96, and the first took off 19 when a person
decided: 240 + 96 = 336. Now 38 - 20 = 18, so 241 + 96 = 337. Beside a draft nothing changed: 19 of each, 240 + 97 = 337.

The old numbers made both halves smaller, although the half in the issued bill stays as it was issued: one unit was on nobody's bill.

## 4. Known limits

- Without a recorded turnover a neighbour whose bills all end before this account begins looks like somebody who had the meter before. Nothing in the data tells them apart.
- Without a recorded turnover, what whoever came later took off is not known to a correction of an earlier bill.
- Two accounts that paid only some of the same hours count as if they had paid the same: the one that took off more counts, and not the rest of the other.
- The line that offers to take a jump off still names all that was too much (38) when a part of it (20) is off an issued bill already. What is taken off is right (18), at once and in the preview, and the
  log of the bill says how much of the jump it was.
- A bill of this account that has the same hours as an account that passed on to it is told apart only once it is not the bill that is being computed.

## 5. What ran

- Before the fix (`0591e8d563`, test server), this file: 12 failed, 8 passed (the cases that guard what was right).
- After the fix (`54d5496c4a`, test server), with the files of the three rows below: 67 passed, 4 failed. Two cases of this file asked for a jump that the office is not offered once the meter is back, and two of
  `BILL-REMOVED-TWICE-2820` called `settled` in its old form. Both were written again (`a6495a5a6d`).
- All files of bills, water, turnovers and the false reading of a meter, on a test-only merge of the rows (`4c7baa2fb4`, test server), in three runs: 1,894 passed, 9 failed. `test_bill_[a-j]*`: 299 passed.
  `test_bill_[k-z]*`, `test_bills_*`, `test_late_bill_words*`, `test_meter_false_reading*`: 947 passed, 8 failed, all of `BILL-REMOVED-CHAIN-2820` (its document says why). `test_water_*`, `test_turnover_*`,
  `test_customer_turnover*`, `test_meter_level_memory*`, `test_silent_meter_quarter*`, `test_unbilled_quarter*`: 648 passed, 1 failed, the tile of `BILL-PAID-DIFFERENCE-2820`.
- Of those 8, four are the four above and four are the expectations of `test_bills_together_2810.py` that section 3 works out again (`d861dd7106`).
- `a6495a5a6d` (test server), this file and `test_bill_removed_twice_2820.py`: all passed.
- `d861dd7106` (test server), `test_bills_together_2810.py`, `test_bill_removed*`, `test_bill_jump*`: 2 failed, electricity and water. The correction foretold 241 and gave 240 when a person took the 38 off,
  because `change` did not settle it. That is what `change` does now.
- `3a12f6397c` (test server), the same files with `test_turnover_jump*` and `test_late_bill_words*`: only the two cases of `test_late_bill_words_2810.py` above failed. Their expectation was worked out again.
- NOT_RUN yet: that file with the new expectation. It waits in the queue of the test server.

## 6. Release notes

- **עברית:** כשמונה עבר בין כמה לקוחות, מה שהורד מהחשבונות של כל אחד מהם נספר פעם אחת בלבד לכל שעה, גם כשלא כל ההחלפות נרשמו.
- **English:** When a meter passed between several customers, what was taken off each one's bills is counted only once for each hour, also when not every turnover was recorded.
