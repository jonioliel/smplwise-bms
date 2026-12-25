# BILL-PAID-DIFFERENCE-2820 - a corrected bill of a paid bill is a debt of the difference, not of its whole sum

Release 2.82, on the 2.81 trial tree (`79c2a7c468`, with `BILL-CORRECTION-PAID-2810` `039465f9c8`). Electricity and water. No migration, no new setting. It closes the three points that `BILL-CORRECTION-PAID-2810` left for
2.82, and the two remarks of its review (section 5).

## 1. What was wrong

A bill of 743.40 was marked as paid and corrected to 460.20. The corrected bill says "to refund 283.20" and has no day to pay by. Everything around it counted it as a new bill of 460.20:

| Where | Said | Says now |
|---|---|---|
| The card of a customer, the list of customers, the strip of a unit: to pay, open, late | 460.20, one open bill, later late. An employee could ask for money that is owed to the tenant | 0.00, none open, none late |
| That bill on the card | "to pay by ...", later "late" | "corrected after payment", without a day |
| The previous bills on the home screens | "to pay by 15.11" | "corrected after payment" |
| The water customers (`open_balance`) and the tile of the open water bills (`sums.open`) | 460.20 | 0.00 |
| The number of late water bills, the "to pay by" column of a water account, and the saved table of the water bills | late; a day | not late; no day |

The other way round, 460.20 paid and 743.40 now, all of them counted 743.40 and now count 283.20 (743.40 - 460.20).

## 2. The rule

`bill_ledger.left_after_payment` says for a list of bills what is left of each one that corrects a paid bill. Every sum of debts reads it, so no two screens differ.

* To add: the difference is to pay. It is never late, because its paper has no day to pay by.
* To refund, or no difference: nothing is to pay, and the bill is not counted as open. The refund is **not** taken off other bills: beside an ordinary bill of 300.00 the card says 300.00.
* A bill that was sealed with the setting "total to pay, with a due date" (`paid_before.to_pay`) is an ordinary bill: whole sum, its day, and late after it. This is the rule of the residents' page too.
* What another customer paid on an old line is not taken off, as in `marked_paid`.
* A corrected bill of before 2.81 is counted right too: the marks are read, not the sealed document.

By hand, one customer: electricity 743.40 paid, now 460.20; water 100.00 paid, now 150.00; an ordinary bill of 300.00. Before: 460.20 + 150.00 + 300.00 = 910.20 of three bills. Now: 0 + 50.00 + 300.00 = 350.00 of two bills.

New in the answers, and absent on every other bill: `after_payment` on a bill of a list, and `to_pay` with `state: corrected` on a bill of the customer card.

## 3. The bill that is issued is the one that was looked at

The issue computed the draft again and compared only its sum and its consumption. When the setting changed after the draft was shown, or the previous bill was marked as paid meanwhile, the bill came out
in another form than the one that was approved. Now this is a stale draft like any other (409 `draft_stale`): nothing is issued, the draft that is there now is stored and shown, and the next press issues
it. Both bill pages load that draft; before, they kept the old one, and a second press was refused because the draft had changed.

## 4. The settings

* The log of a save (`energy.billing_settings.update`) said only which sections were saved. It now has `values`, what each became. The business details and "how to pay" are left out: they hold details that
  are not for the log, and "how to pay" has a row of its own.
* A request with an empty section (`{"business": {}}`), or with nothing at all, raised the revision and was logged. It now changes nothing and is not logged; a wrong `base_revision` is still refused.
  With `ELEC-CLIMB-WARN-2810`, where both fields of `auto` may be left out, this holds for an empty `auto` too.

## 5. The remarks of the review of `BILL-CORRECTION-PAID-2810`

* The residents' page built the sentence about the difference at every view from the words of today. The bill seals it now in the four languages of the page (`text_in` of the note `paid_before`), and the page
  says what was sealed. A bill of 2.81 has only the Hebrew: that is said as it was sealed, and the other languages as today. The English file is built from the sealed key and sum, as every note is.
* The setting `paid_correction_to_pay` through a backup, now with tests: a restore brings it back, on or off; a merge keeps the one that is here; a backup from before the setting leaves it off; an issued
  bill keeps its form.

## 6. Changed expectations

`test_water_billing_s3.py`, `test_issue_numbers_in_the_shared_space_then_sent_paid_correct`: the water bill of 649.95 was marked as paid and corrected without a change. `sums.open` was 649.95 and is 0.00: 649.95 - 649.95.

`test_elec_climb_hold_2810.py`, the log of two saves: it had `hold_climb` beside the sections when the choice changed. Now `values` has the whole section `auto` as it became, at each save.

`test_bill_correction_paid_2810.py`, two tests, no sum changes. `test_a_draft_takes_the_setting_of_the_day_it_is_issued` and `test_a_bill_that_was_marked_while_its_correction_was_a_draft` pressed "issue" once
on a draft whose form had moved. By section 3 the first press shows it and the second issues it. What is issued in the end is the same.

`test_energy_billing_api.py`, `test_account_history_reads_the_bills_once_and_equals_the_per_period_reading`, a count of reads and no sum: 3 reads of the bills, and 4 for whoever sees sums. The fourth finds the
payments behind the corrected bills, once for the whole history and not per period.

`customers_before_2790.py` calls `_owed` in its new form.

## 7. Limits

1. This branch counts right but does not say the refund on the lists, and the tile "paid" of the water bills still loses the sum that was paid. Both are built in `BILL-CORRECTED-LIST-2820`, by the
   decision of the owner of 25.12.2026.
2. "Paid" is the sum of the bill that was marked: the mark itself holds no sum.

## 8. What ran

- Before the fix (`2aa5d2dd9b`, test server), `test_bill_paid_difference_2820.py`: 27 failed, 12 passed (the cases that guard what was right).
- After the fix, inside `BILL-CORRECTED-LIST-2820` (`87f7279cb0`, test server): this file, `test_bill_correct*`, `test_customer_[pr]*` and others beside them: 751 passed, 1 failed; with `test_customer_parts*`, `test_water_billing*` and
  `test_wire*`: 726 passed, 1 failed. Both times the failure is the open sum in `test_water_billing_s3.py`, which this row changes by the calculation above (649.95 - 649.95 = 0.00); it was corrected since.
- On `3c9c29ca5e` (test server), with `BILL-CORRECTED-LIST-2820` on top: all `test_bill*`, 4 failed; all water, turnover, false reading and `test_energy_bill*` files, 1 failed; all customer, residents' bills and wire
  files, 5 failed. The 4: the test of a changed setting had no difference between the two bills, and without one the setting changes nothing; it has one now, and that case has a test of its own. The 1: the
  history of an account read the payments per period; now once. Four of the 5: the old copy of the customers called `_owed` in its old form. The fifth, the example of the residents' bills, misses the key
  `settles` on this base and has it on the head of 2.81.
- NOT_RUN yet: those files again with these corrections, ruff, types, eslint, unit tests, pictures, and the size of the bills part of the residents' page (limit 10,240 bytes). They wait in the queue of the
  test server.
