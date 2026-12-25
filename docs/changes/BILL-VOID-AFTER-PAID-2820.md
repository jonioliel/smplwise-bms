# BILL-VOID-AFTER-PAID-2820 - a payment that no bill in force remembers

Base: `pilot/BILL-CORRECTED-LIST-2820`. Electricity and water. No migration.

## 1. The finding

A bill was marked as paid, corrected, and the correction was voided. The mark stays on the first bill, which is void as well, so nothing in force says that the days were paid. A new
bill for them asks for its whole sum, without a word.

By hand: 743.40 marked as paid, corrected to 460.20. While the correction stands 743.40 - 460.20 = 283.20 are to refund and nothing is to pay. After the void the new bill asks for
460.20, so whoever paid 743.40 may pay 743.40 + 460.20 = 1,203.60 for a month of 460.20.

## 2. What changes

- **Before the void**: the dialog names the marked bill, its sum and the day of the mark, says what is forgotten, and that a correction is better when only the sum is wrong.
- **Before the new bill is issued**: the dialog names each marked bill on any of its days (number, days, sum, day of the mark) and says that it is not taken off. The issue is refused with
  409 `issue_needs_confirmation` until exactly this was seen (`seen`), as for days that were already billed. No reason is asked for.
- **The history** of the new bill keeps who confirmed and which payments (`issue_confirmed.payments`), and so does the audit log.
- **An automatic bill** with such a payment stays a draft (`waits_for: "payment_marked"`), because nobody would see the warning. The draft notice says why, without a sum.

**No sum changes.** No payment is moved to another bill, and a mark is not cancelled: neither was approved.

## 3. Where

- `services/bill_ledger.payments_left` - the one place that knows: of an issued bill, the marked bill of its line (`marked_paid`); of a draft that corrects nothing, the marked bills of
  every line of the same account and the same customer that ended with a void and has a day in common.
- `services/before_issue.py` - `Found.payments`: told, confirmed, kept, and a reason to hold an automatic bill.
- `GET .../bills/{id}/before-issue` - `payments`, only when there are such.
- `frontend/src/electricity/before-issue*.ts` - the words and the boxes, for both utilities.

## 4. When nothing is said

- Of a bill in whose line nothing was marked as paid.
- While any bill of the line stands: the correction itself says the difference.
- For another customer of the same account: he did not pay it.
- For a correction of the new bill: it was decided when that one was issued.

## 5. Limits

1. The mark holds no sum. The sum that is said is the one of the bill that was marked.
2. A bill for the same days on another account (one that was closed and opened again) is not connected to the payment.
3. The turnover of a place does not announce beforehand that the last bill will wait for this, as it does not for days that were already billed. The bill itself waits and says why.
4. A new bill whose payment was confirmed says nothing of it on its paper.

## 6. What ran

NOT_RUN yet: everything waits in the queue of the test server. The tests were written before the code (`2f8bcca7df`), and were not yet seen to fail.
