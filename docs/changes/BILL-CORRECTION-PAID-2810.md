# BILL-CORRECTION-PAID-2810 - a corrected bill of a paid bill says what was marked and the difference (version 2.81)

| | |
|---|---|
| Branch | `pilot/BILL-CORRECTION-PAID-2810`, on the 2.80 train `36b7b0ebc` |
| Decision | the owner, 24.12 (6a): the corrected bill writes what was paid and the difference. The lead, 24.12: the sum is the one of the bill that was marked as paid, and the words say exactly that |
| State | partial: written (server, file, office screens, residents' page), not tested. See the end |
| Database | no migration (0271 stays reserved) |
| Data | every name and number in the tests and pictures is invented |

## Before

A bill that corrected a paid one said "total to pay" with its whole sum and a day to pay by, as if nothing had been paid. Only the residents' page knew of
the payment, and it said "you paid 743.40" although nobody had written how much was paid.

## The rule

* A bill that corrects one that was marked as paid says: "The previous bill was marked as paid: 743.40", its number and the day of the mark, and then
  "to refund 283.20", "to add 283.20" or "no difference". The example: the previous bill 743.40, the corrected one 460.20.
* **The sum is the one of the bill that was marked.** The mark holds a day and a reference and no sum, so nothing says "you paid". It is read in one
  place, `bill_ledger.marked_paid`; the bill, its file and the residents' page all say what it returns.
* A correction of a correction counts from the last bill of the line that was marked, whichever that is; its number is printed, so that "the previous
  bill" is not taken for another one. Once a corrected bill is marked too, the next correction counts from it.
* Only bills of the same customer count. A line of before BILL-CORRECT-CUSTOMER-2800 can hold a bill of somebody else, and what that one paid is not told.
* It is no official accounting document and no offset. No other bill changes, no payment is made, and `totals` are the ones of the bill itself.
* It is sealed into the corrected bill when it is issued (`paid_before`, ELECTRICITY_BILL_SNAPSHOT.md section 9). An ordinary bill, a correction of a bill
  that was not marked, and every bill that was issued before this version have none and are drawn to the letter as before.

## Where it is said

| Where | What |
|---|---|
| The file, both layouts, electricity and water | a line right after the sum |
| The bill on the office screens, electricity and water | the same line; two lines in the details of the bill and in the question before it is issued, in the language of the interface |
| The residents' page (Hebrew, English, Arabic, Russian) | the same words in place of "you paid ..."; then "the difference is settled with the management", or "there is nothing to pay" |

On such a bill the sum is called "total of the bill" and not "total to pay", and the day to pay by is left out: a paper that asks for 460.20 by a day and
says "to refund 283.20" in the next line contradicts itself. How to pay is left out too, as in 2.80.

The residents' answer (`corrected`) has two more fields, `number` and `difference`. For a corrected bill that was issued before this version the page works
them out as it did, so its words are new there too; the paper of that bill stays as it was issued.

## Limits

1. A corrected bill keeps its day to pay by in the lists of the office. Until somebody marks it as paid it is counted there with its whole sum, as waiting for
   payment and later as late, as in 2.80.
2. With a sum to add, the bill does not say how to pay it. The residents' page says that it is settled with the management.
3. A bill that is marked as paid in the moment between the last computation of its correction and the issue of that correction is not told of. The same
   holds for how to pay since 2.80.
4. The heading of the file stays "bill ... and payment request" also when the difference is to refund: it is the name of the document, sealed as before.
5. The line of the marked bill on the page that is printed from the screen is in Hebrew in every language, as all of that document (`elec-bill-paper.ts`).
   It adds five texts to the ones that are kept in Hebrew on purpose, so their count goes from 1013 to 1018, approved by the lead on 24.12. The file in
   English (BILL-PDF-ENGLISH-2810) says the same line in English.

## Merging into the 2.81 train

Tried on 24.12: with 2.80.0 (`962b3f9180`) one conflict, the import of `bills-logic` in `resident/bills.ts` (the names of both sides). With
BILL-NOTE-OK-2810 none. With BILL-PDF-ENGLISH-2810 the lines of the marked bill in both layouts, which then need their English words: see
"Merging into the 2.81 train" in the document of that row.

## Follow-up proposal - for the owner, not built

These change how the office works, so they wait for his word. The recommended option is the first of each.

1. **How much was paid.** (a) A field in the question "mark as paid", filled with the sum of the bill and open to change; the corrected bill then says what
   was really paid. (b) No field, as now.
2. **A payment in parts.** (a) A bill that was paid in part stays open and shows what was paid and what is left; it becomes paid when nothing is left. (b) Any
   payment marks it as paid, with the sum beside it.
3. **Taking a mark back.** (a) "Cancel the mark", with a confirmation and a line in the log; it is refused once a corrected bill that says so was issued.
   (b) No way back, as now.

They need a column for the sum (migration 0271 is reserved for it), and then `marked_paid` reads that column and falls back to the sum of the bill for older
marks. With them, limit 1 can be closed too: the lists count what is left.

## Tests

Ran, at `4d9e916e5`: the wire types and eslint are clean; the type check found a word of the residents' page with a name that was taken, corrected in
`aa07b6fb9`. The type check did not run again on that commit.

**NOT_RUN:** every test. `tests/test_bill_correction_paid_2810.py`, `frontend/tests/unit-bill-correction-paid-2810.spec.ts`,
`frontend/tests/bill-correction-paid-2810.spec.ts`, the existing tests of the bills and of the residents' page (some of them were changed with the words
and the two new fields), and the pictures of today and after.
