# BILL-CREDIT-NEXT-2830 - what was paid above a bill comes off the next one

Base: `pilot/BILL-PAID-AMOUNT-2830`. Electricity and water. Migration `0281_bill_credit_uses.sql` (three columns on `bill_payments`; 0284 on its branch).
The owner decided on 25.12.2026 that a credit is shown and comes off the next bill by itself, by default, with a setting to only show it.

## 1. The finding

A bill of 100.00 for which 110.00 was received was paid, and the 10.00 above it was written as a credit that went nowhere: the next bill asked for its whole sum.

## 2. The rules

1. Only money that was written with a sum, above what the bill asks for, makes a credit. A mark without a sum makes none.
2. It comes off the next bill of the same customer and of the same kind (electricity or water), also of another account of his. An issued bill never changes. Another customer, such as whoever came into
   the place after him, gets nothing.
3. It is taken at the moment of the issue, in the same write. A draft shows what is expected. When that changed since the draft, the worker is asked again; an automatic bill goes by what is there at the issue.
4. An agora is taken once, the oldest credit first. Two bills that are issued at the same time cannot take the same one: every issue is one write transaction that reads the credit after it holds the lock.
5. A bill never goes below zero. What is left of the credit waits for the bill after it. A bill that a credit covers whole is marked as paid, and its history says "covered by the credit".
6. VAT is on the whole bill. The paper, the PDF, its English translation and the residents' page show the total of the bill, the credit with the number of the bill it came from, and what is to pay.
7. A bill that is voided gives the credit back. A bill that is corrected hands it to its correction. A correction takes no new credit; what it does not need goes back to where it came from.
8. When the overpayment is taken back after it was used, the bill that used it asks for that part again, by its own day, and is opened when it was marked as paid. The worker is told before he confirms, bill by
   bill. The residents do not see why. The paper that was sent does not change, and the page of the bill says that the right sum is on the card of the payments (`credit_moved`).
9. A refund makes the credit smaller.
10. The tiles count money once: a credit that came off a bill is not money that was received for it.
11. One setting for both utilities, `overpaid`: `next_bill` (default) or `show`. It rules what is issued from then on.

A credit that a correction made (the bill became smaller after it was paid) is money that was received above the bill, and is only shown (decision A).

## 3. The sums, by hand

| Case | Sum |
|---|---|
| A 100.00, received 110.00; B 424.80 | 110.00 - 100.00 = 10.00; 424.80 - 10.00 = 414.80 |
| The same in water, B 649.95 | 649.95 - 10.00 = 639.95 |
| A 100.00, received 250.00; B 118.00; C 118.00 | credit 150.00; B 0.00, marked as paid; 150.00 - 118.00 = 32.00; C 118.00 - 32.00 = 86.00 |
| November by the readings | 720 kWh x 0.50 = 360.00 + 64.80 VAT = 424.80; 36 m3 = 367.20 + 183.60 + 66.10 + 33.05 = 649.95 |

## 4. Where

- `services/bill_credit.py` decides, takes and gives back. A use is two rows of `bill_payments` with one `credit_use`: `out` on the bill it came from and `in` on the bill it came off. So
  `bill_ledger.balances` stays the only place that counts.
- `Bill.credit`, `Bill.credit_moved`, `Bill.payments.credit_in | credit_out | over_goes_on`, `payments.items[].credit | returns`. Sealed: `credit` (ELECTRICITY_BILL_SNAPSHOT.md, part 10).
- A credit row is not cancelled as a payment: 409 `payment_is_credit`.
- Events: `credit_used`, `credit_taken`, `credit_covered`, `credit_back`, `credit_returned`, `credit_released`.
- `frontend/src/electricity/bill-credit.ts`, `bill-payments*.ts`, `elec-bill-paper.ts`, `elec-settings.ts`, `screens/water/page-bills.ts`, `resident/bills.ts`.

## 5. Limits

1. A credit does not move between electricity and water, and does not leave the installation.
2. A bill issued before this version takes nothing and gives nothing by itself; what was overpaid on it, when it was written with a sum, comes off the next bill.
3. The demo without a server shows the setting and counts nothing.
4. Both rows of a credit are in `bill_payments`, so they are backed up and restored with the payments. A restore that deletes payments counts only money: a credit is not
   in its number (BILL-RESTORE-COUNT-2830).

## 6. A credit that went back is counted in one place (BILL-CREDIT-ONCE-2830)

A bill that a credit covered whole has the mark of a paid bill and no other payment. When its credit went back (a correction to 0.00, or a void of a correction of it), the two rows of
the use were cancelled and only the bill it came from was counted again. The mark stayed on the bill that lost it, and a mark without rows counts as paid by its own sum: 8.00 were free
on the first bill again and also to refund on the corrected one. Now the bill that lost the credit is counted again too, and its mark goes with it.

Such a correction to 0.00 also had a section `paid_before` of 0.00 on its paper. It has none now: all that was on the bill was a credit, and all of it went back.

## 7. A correction that was marked as paid without a sum (BILL-CREDIT-MARK-2830)

When nothing is left to pay on a correction, the screen writes the mark alone, and such a mark counts as the sum of its bill. It stayed when what was under it changed:

| Case | What was counted |
| --- | --- |
| 150.00 received for A of 100.00; B of 50.00 covered, corrected to C of 50.00 and marked, then to D of 0.00 | 50.00 over on A and 50.00 to refund on D: 200.00 |
| The same, and the payment of A is taken back | C stayed paid, and nobody asked for its 50.00 |
| The first bill is corrected and marked, and its credit comes back to it | the credit was nowhere |
| No credit: 100.00 paid, corrected to 100.00 and marked, the payment taken back | the correction stayed paid |

The rule: a mark that was written when nothing was left is of no money. When the money or the credit before it changes, every such mark after it goes, and the bills are counted
again (`bill_credit.again`; a payment that is taken back looks first which marks are of no money, `bill_payments.alone`). A mark of money that nobody wrote stays.

So that the two are never mixed in a line with a credit, what is left there is paid with its sum: a mark alone is refused with `amount_required`. The screen sends the sum already.

## 8. The retention years and money that is still the customer's (BILL-CREDIT-KEPT-2830)

**A bill with open money of the customer on it is kept after the retention years too, until the money was used or given back.**

The clean-up deleted a bill whose years were over together with its payments, so 10.00 that were paid above it and that no bill had taken yet were gone, and nobody was told. And once
the first bill was deleted, voiding the bill that had taken its credit failed.

- Kept: a bill, or a correction with a refund that is owed, on which more was received than it is for. Also a bill whose credit came off a bill that is still inside the years: that one
  gives the credit back when it is voided or corrected. The whole line of corrections stays with it.
- It ends. A credit that came off a bill that is over too holds nothing, so a row of credits from month to month does not keep old bills.
- The choice is made by a fixed number of queries for each kind (`bill_credit.held`), and not for each bill.
- When both bills are over and the first is gone, the second is as it was, and it can be voided. The credit then has no bill to go back to.
- Not here: a payment that was received for a bill that was voided afterwards. It is no credit, and it goes with its bill.

## 9. What ran

`BILL-DATES-CHECK-2830.md`, section 6: the whole stack is tested on its top.

`docs/i18n/EN_RATCHET.json`, `keptTotal` 1022 -> 1026: the new words of the residents' page (a part of the bill was received, the credit, a payment that was taken back) stand beside their English in the table of `resident/bills.ts`, as all its words.
