# BILL-PAID-AMOUNT-2830 - how much was paid, and taking a payment back

Base: `pilot/BILL-VOID-AFTER-PAID-2820`. Electricity and water. Migration `0283_bill_payments.sql` (a new table, guarded; the number may change at the merge).
Approved by the owner on 25.12.2026 (question 10 of the page of answers).

## 1. The finding

"Paid" was a mark with a day and a reference. It held no sum, so a bill of 100.00 of which 40.00 arrived could only be open for 100.00 or paid in full, and a mark that was pressed by mistake could not be
taken back without voiding the bill.

## 2. What changes

- **A payment has a sum.** The window of "mark as paid" asks how much, suggests what is left, and says before saving what will be left. The bill is marked as paid when nothing is left; until then it stays
  issued or sent, for the rest, by its own day.
- **A payment can be taken back**, with a reason (1-300 characters). It stays in the list as cancelled, with who, when and why. A bill that was marked goes back to issued, or to sent when it was sent.
- **A mark without a sum can be taken back too.** No sum is ever made up for it: the card says "marked as paid, no amount recorded".
- **More than the bill** is a customer credit. It is shown, and in this row goes to no other bill. Money that went back is written as a refund.
- **A correction** counts what was received and not the sum of the bill before it.
- **The resident** sees what arrived, what is left and, after a payment was taken back, "the payment confirmation was cancelled", without the reason, the reference or a name.

## 3. The sums, by hand

| Case | Sum |
|---|---|
| 100.00, 40.00 received | 100.00 - 40.00 = 60.00 left; then 60.00 more: 0.00, paid |
| 0.30, received 0.10 and 0.20 | 0.30 - 0.10 = 0.20; 0.20 - 0.20 = 0.00, exactly (whole agorot) |
| 100.00, 110.00 received | 0.00 left, 10.00 to the credit of the customer |
| 100.00 with 110.00 received, corrected to 90.00 | 90.00 - 110.00 = -20.00, to refund |
| 100.00 with 40.00 received, corrected to 120.00 | 120.00 - 40.00 = 80.00 left, by the day of the bill |
| 100.00 paid, corrected to 70.00, 30.00 went back | 100.00 - 30.00 = 70.00 received, 0.00 on either side |
| Two bills, 100.00 with 40.00 received and 80.00 | open 60.00 + 80.00 = 140.00, received 40.00 |

## 4. Rules

- **One place counts**: `services/bill_ledger.balances`. The lists, the tiles, the card of the customer, the paper of a correction and the residents' page read it.
- **The line of a bill** is the bill and those it corrected. What was received on any of them counts for the last one. A payment row never moves to another bill.
- **Which way** the next payment goes is decided by the server: back to the customer while more was received than the bill is for, otherwise from the customer.
- **A correction that was sealed "to pay as usual"** (setting `paid_correction_to_pay`) asks for its whole sum, and only a payment on that bill itself lowers it.
- **After a part**, a correction is an ordinary bill for the rest: it has its day, says "received" and not "marked as paid", and the setting does not matter.
- **Whole agorot** in the database. A sum has at most two digits after the point and is above zero; anything else is 422 `validation`.
- **Pressed twice** it is written once: the same `client_request_id` with the same details answers with the bill; with other details it is 409 `payment_already_written`. Two people at once: `row_version`, 409
  `revision_conflict`.
- **Who**: exactly whoever may mark a bill as paid today, on the same buildings.
- **A client that sends no sum** marks as before. When the bill has a payment with a sum already, a sum is required (422 `amount_required`).

## 5. Where

- `services/bill_payments.py` - writes, takes back and lists. `services/bill_ledger.py` - counts.
- `POST .../bills/{id}/paid` - `amount`, `client_request_id` (both optional). `POST .../bills/{id}/payments/{pid}/cancel` and `POST .../bills/{id}/paid/cancel` - `{reason, row_version?}`. `Bill.payments`.
- `frontend/src/electricity/bill-payments*.ts` - one window and one card for both utilities. `frontend/src/resident/bills*.ts` - the residents' page.

## 6. Limits

1. **A sealed paper does not change.** When a payment on an earlier bill is written or taken back after the correction was issued, its paper keeps the sum of that day; the page of the bill says so
   (`paid_before_moved`) and the card has the right sum.
2. A bill sealed "to pay as usual" asks for its whole sum also when an earlier payment is taken back only in part.
3. A bill that was marked without a sum counts as paid in full, as it did until now.
4. The demo has no server that counts: there a bill is still marked without a sum.
5. In this row a credit is only shown. BILL-CREDIT-NEXT-2830 takes it off the next bill.
6. The report of a resident ("I paid") holds no sum. Confirming it at the desk writes what is left of the bill; another sum is written on the page of the bill.

7. **Backup.** The payments are in every backup and come back with their bills. A restore of an archive from before this version keeps the payments of today and counts their bills again; a payment of a bill
   that is not in that archive, or is a draft in it, has no bill to belong to and does not stay (a warning in the log says how many). A merge writes no payment twice, and one that was cancelled stays cancelled.

## 7. Decided by the owner (25.12.2026)

1. A credit after an overpayment is shown and comes off the next bill by itself, with a setting to only show it: BILL-CREDIT-NEXT-2830, on top of this row.
2. After a payment is taken back the resident sees that the confirmation was cancelled, and not why. The worker may also send him a message, off by default: BILL-PAYMENT-TELL-2830.
3. The rest after a part is due by the original day.

## 8. What ran

- The wire types and the API inventory were generated from the running application, so the server code loads. The screens were not compiled yet.
- NOT_RUN yet: every test of this row, before (`c8dc96a4db`) and after the change; the recorded statements of the ledger, which change here again; ruff, types, eslint, unit tests, pictures, and the size of the
  residents' page. They wait in the queues of the test server and of this computer.
