# BILL-CORRECTED-LIST-2820 - what was paid, the sum after the correction, and what is to refund or to add

Release 2.82, on `pilot/BILL-PAID-DIFFERENCE-2820`. Electricity and water. No migration, no new setting. Decided by the owner on 25.12.2026.

## 1. The decision

`BILL-PAID-DIFFERENCE-2820` counts a bill that corrects a paid one by its difference only. The lists did not say so in words, and the tile "paid" of the water bills lost the money that was paid as soon as
the bill was corrected. The owner decided:

1. The tile says all three: what was paid (the big number), the sum after the correction, and the difference to the credit or to the debit of the tenant. The two others stand under the big number, and
   only when there is such a bill.
2. The refund or the addition is said on the card of the customer, in the list of customers, and on the bill itself (the bill says it since 2.81).

Not approved, so not built: a field "how much was paid", and taking back a "paid" mark.

## 2. The numbers, by hand

| | Big number | After the correction | Difference |
|---|---|---|---|
| 743.40 paid, 460.20 now | 743.40 | 460.20 | to refund 283.20 |
| 460.20 paid, 743.40 now | 460.20 | 743.40 | to add 283.20 |
| Both of different customers and an ordinary paid bill: 743.40 -> 460.20, 100.00 -> 150.00, 548.21 | 1391.61 | 1158.41 | to refund 283.20, to add 50.00 |
| No such bill | 548.21 | not said | not said |

1391.61 - 283.20 + 50.00 = 1158.41. A refund and an addition are two numbers and never one, also of the same customer.

## 3. The rule

`bill_ledger.corrections` says for a list of bills which of them wait and correct a bill that was marked as paid, with what was paid and the difference. The debts (`after_payment`), the two sides
(`both_sides`) and the tile read it, so no two screens differ.

* The tile: `sums.paid` is the money that was marked as paid, also when its bill was replaced since. `sums.corrected` is there only while a correction with a difference waits: `paid`, and `to_refund` or
  `to_add`. Once the correction is marked as paid too, the tile counts it as any paid bill: 460.20. The mark does
  not say whether the money went back, so `sums.refund_marked` goes on saying what was to refund, 283.20, and so does that bill on the card. An addition that was marked leaves nothing to tell.
* The customers: `to_refund` and `to_add` beside `to_pay` (the card, the overview, the unit) and beside `open_balance` (the water customers); absent when there is nothing to say. `to_add` is a **part** of
  what is to pay, so the lists say "of it, balance due 50.00" and not a second debt.
* A bill of the card has `difference`, below 0 to refund.
* The electricity bills page has no tile of sums, only counts, so nothing is added there.

## 4. The screens

One small line under a number that is already there, in the existing sizes and colours: the tile, the "to pay" figure of the card, the balance of a water customer. In the list of customers it is a line under
the name, and in the strip of a unit two more figures. A phone shows a refund in the "bills and payments" row when nothing is to pay. Hebrew and English.

## 5. Limits

1. A refund that was marked is told for good, also after the money went back: nothing in the system says that it did. A field for it would be "how much was paid", which was not approved.
2. A bill sealed with the setting "total to pay, with a due date" is an ordinary bill to pay: whole sum, no difference said. The money of the bill before it stays in "paid". Once it is marked as paid itself, the refund its text named is told as of any other.
3. The mark holds no sum: "paid" is the sum of the bill that was marked.
4. The sums of the tile follow the search of the page, as before.

## 6. What ran

- Before the fix (`e5b5b6e5b0`, test server), `test_bill_corrected_list_2820.py`: 12 failed, 3 passed.
- After the fix (`87f7279cb0`, test server): this file, 15 passed. With the files of paid bills, customers, water bills and the wire: 726 passed, 1 failed; with the corrections and `test_customer_[pr]*`: 751 passed,
  1 failed. The failure is the expectation of `BILL-PAID-DIFFERENCE-2820` in `test_water_billing_s3.py`, corrected since.
- NOT_RUN yet, waiting in the queue of the test server: the refund that was marked as paid (`refund_marked`, tests written before the code but not yet seen to fail), the files above on the last head, ruff,
  types, eslint, unit tests and pictures.
