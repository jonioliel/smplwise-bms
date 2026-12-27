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
- **The money stays in the lists**: "paid" counts bills in force, so after the void the tile of the water bills went from 743.40 to 0.00 and the refund left the card. Now a line of its own says it,
  `paid_voided`: "סומנו כשולמו ובוטלו 743.40 ₪", in the tile, in the customers of the water, at the head of the card, in the list of customers and in the unit; of both utilities, and to whoever keeps one
  building only of that building. A refund that was marked in that line stays too (743.40, then 460.20, then 500.00 voided: 460.20 voided and 283.20 that were to refund).
- **A check that failed is said**: when the payments could not be read, the dialog of the void says "לא הצלחנו לבדוק אם החשבון שהחשבון הזה מתקן סומן כשולם. כדאי לבדוק את זה לפני הביטול." and
  asks the server once more. Only for a bill that corrects another one. The bills beside it are another check: when only they cannot be
  read, the payment is still told, no payment is called unchecked, and the page of the bill says "לא הצלחנו לבדוק אם בחשבון סמוך הוחלט אחרת על קפיצה של אותו מונה. כדאי לרענן את העמוד."
  (`also_unchecked`).
- **The history** of the voided bill says that it corrected a paid one (`void.payments`), and so does the audit log.
- **The history** of the new bill keeps who confirmed and which payments (`issue_confirmed.payments`), and so does the audit log.
- **An automatic bill** with such a payment stays a draft (`waits_for: "payment_marked"`), because nobody would see the warning. The draft notice says why, without a sum.

**No sum changes.** No payment is moved to another bill, and a mark is not cancelled: neither was approved.

## 3. Where

- `services/bill_ledger.payments_left` - the one place that knows: of an issued bill, the marked bill of its line (`marked_paid`); of a draft that corrects nothing, the marked bills of
  every line of the same account and the same customer that ended with a void and has a day in common.
- `services/bill_ledger.paid_voided` - the same rule for the lists: the last bill of a line that ended with a void (`ended`), and the last mark in it.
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
5. "Marked as paid and voided 743.40" stays for good, also after a new bill for the days was issued and marked: nothing in the system says that the money was used or went back.
6. The electricity bills page has no tile of sums, so there the line is on the customer alone.

## 6. What ran

- Before the fix (`2f8bcca7df`, test server), `test_bill_void_after_paid_2820.py` failed, as it has to.
- After it (`f1e9eaba9c`, test server), with the files of days billed twice, held jumps, turnovers, the ledger, the wire and the notices: 2 failed, the recorded statements of the automatic run (electricity and
  water). Each new draft asks once whether a payment stands on its days, and the record has that statement now.
- NOT_RUN yet: the money after the void, the log and the failed check (tests written first, `0e13c7424b`), the two checks told apart, the wide files, ruff, types, eslint, unit tests and pictures. They wait in the queue of the test
  server.

## On the assembled version of 2.82

- The full trial round of the assembled version (`7689dbf6c6`, 26.12) ran every backend file: no failure in `test_bill_void_after_paid_2820.py`.
- `bill-void-after-paid-2820.spec.ts` (`57f6a9dee` and `525eae6e8`, dev server): 24 passed, in three sizes.
- ruff, eslint and the types of the tests on the assembled version (`57f6a9dee`): no finding.
