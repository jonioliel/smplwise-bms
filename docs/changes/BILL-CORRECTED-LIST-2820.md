# BILL-CORRECTED-LIST-2820 - what was paid, the sum after the correction, and what is to refund or to add

Release 2.82, on `pilot/BILL-PAID-DIFFERENCE-2820`. Electricity and water. No migration, no new setting. Decided by the owner on 25.12.2026.

## 1. The decision

`BILL-PAID-DIFFERENCE-2820` counts a bill that corrects a paid one by its difference only. The lists did not say so in words, and the tile "paid" of the water bills lost the money that was paid as soon as
the bill was corrected. The owner decided:

1. The tile says all three: what was paid (the big number), the sum after the correction, and the difference to the credit or to the debit of the tenant. The two others stand under the big number, and
   only when there is such a bill.
2. The refund or the addition is said on the card of the customer, in the list of customers, and on the bill itself (the bill says it since 2.81).
3. The difference is always said: also after the correction was marked as paid, also when the bill is to pay by the setting, and in the question before the mark.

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
* The customers: `to_refund`, `to_add` and `refund_marked` beside `to_pay` (the card, the overview, the unit) and beside `open_balance` (the water customers); absent when there is nothing to say. `to_add` is a **part** of
  what is to pay, so the lists say "of it, balance due 50.00" and not a second debt.
* A bill of the card has `difference`, below 0 to refund, and `refund_marked`. One bill may have both, and both are said: 743.40 paid, 460.20 marked, 500.00 now is 283.20 that were to refund and 39.80 to
  add. They are never 243.40.
* By the setting "total to pay, with a due date" the bill is counted whole, 460.20, and the difference is said beside it. The setting changes what is asked for and not what is known.
* Whoever marks a corrected bill as paid reads the sum first, in the dialog of the electricity bill and of the water bill. It stops nothing.
* The answer to a resident who reported that he paid the correction too (possible by the setting alone) promises no refund. By hand: 743.40 were marked and the correction is 460.20. If he paid both,
  1,203.60 came in for a bill of 460.20, and 743.40 go back, not the 283.20 of the bill. So the dialog says what was marked already (`BillReport.paid_total`), and that whoever paid both has to be
  checked. An addition says its sum (`BillReport.difference`), and the same about whoever paid the whole bill.
* Whoever keeps one building is told the differences of that building alone, in the tile, the customers and the card.
* The electricity bills page has no tile of sums, only counts, so nothing is added there.

## 4. The screens

One small line under a number that is already there, in the existing sizes and colours: the tile, the "to pay" figure of the card, the balance of a water customer. In the list of customers it is a line under
the name, and in the strip of a unit two more figures. A phone shows a refund in the "bills and payments" row when nothing is to pay. Hebrew and English.

The words before the mark: "לפי החשבון יש להחזיר 283.20 ₪. כדאי לסמן אחרי שהכסף הוחזר." and "לפי החשבון יש להשלים 283.20 ₪. כדאי לסמן אחרי שההשלמה שולמה."

The words of the answer to a resident: "החשבון הקודם, על סך 743.40 ₪, כבר סומן כשולם. אם הדייר שילם גם את החשבון הזה, כדאי לבדוק כמה להחזיר." and "החשבון הקודם, על סך 460.20 ₪, כבר סומן כשולם,
ולפי החשבון יש להשלים 283.20 ₪. אם הדייר שילם את מלוא הסכום של החשבון הזה, כדאי לבדוק כמה להחזיר."

## 5. Limits

1. A refund that was marked is told for good, also after the money went back: nothing in the system says that it did. A field for it would be "how much was paid", which was not approved.
2. Three marks, 743.40 then 460.20 then 743.40 again, still say "283.20 to refund": the second mark had it, and nothing says that the third took it back.
3. The mark holds no sum: "paid" is the sum of the bill that was marked.
4. The sums of the tile follow the search of the page, as before.
5. The page of the residents says the difference while the bill waits. Once it was marked as paid the page does not say it any more, unless the bill was sealed as one to pay. That is as in 2.81.
6. A bill that was issued before 2.81 has no difference sealed in it, so the dialog before the mark says nothing of it. The lists say it.

## 6. What ran

- Before the fix (`e5b5b6e5b0`, test server), `test_bill_corrected_list_2820.py`: 12 failed, 3 passed.
- After the fix (`87f7279cb0`, test server): this file, 15 passed. With the files of paid bills, customers, water bills and the wire: 726 passed, 1 failed; with the corrections and `test_customer_[pr]*`: 751 passed,
  1 failed. The failure is the expectation of `BILL-PAID-DIFFERENCE-2820` in `test_water_billing_s3.py`, corrected since.
- The refund that was marked: before the fix (`f7eab7f935`) its tests failed; on `3c9c29ca5e` all `test_bill*` files passed except four cases of `BILL-PAID-DIFFERENCE-2820` (its document says why).
- The difference that is always said, and the reader of one building: before the fix (`b864f5358d`, test server) 14 failed, all of them new or changed by this row. Two of the 14, the water of one building, failed on their own dates and not on
  the finding (the account of that world begins in September); the dates were corrected, and these two were not seen to fail on the finding.
- NOT_RUN yet: the same after the fix, the wide files again, ruff, types, eslint, unit tests and pictures. They wait in the queue of the test server.

Changed expectations of this row's own file, by the decision that the difference is always said: by the setting the tile says "after the correction 460.20, to refund 283.20" beside the 460.20 that are to pay
(743.40 - 283.20 = 460.20), and the head of the card says the refund that was marked.

The trial round of the assembled version (`7689dbf6c6`) ran `evidence-bill-corrected-list-2820.spec.ts` on the preview server. Both kinds of failure were in the test, not in the product:
the electricity page of the test exists only on the Vite DEV server and the header did not say so, and on a tablet the bills of the card are behind its second tab. The header now asks for that server and
names the three sizes; the test opens the second tab. No sum and no wording that it expects changed. NOT_RUN since this correction.

## On the assembled version of 2.82

- The full trial round of the assembled version (`7689dbf6c6`, 26.12) ran every backend file: no failure in `test_bill_corrected_list_2820.py` and `test_bill_corrected_building_2820.py`.
- `evidence-bill-corrected-list-2820.spec.ts` with the correction above (`57f6a9dee`, dev server): 54 passed, in three sizes.
- ruff, eslint and the types of the tests on the assembled version (`57f6a9dee`): no finding.
