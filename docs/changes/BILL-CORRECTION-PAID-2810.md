# BILL-CORRECTION-PAID-2810 - a corrected bill of a paid bill says what was marked and the difference (version 2.81)

| | |
|---|---|
| Branch | `pilot/BILL-CORRECTION-PAID-2810`, on the 2.80 train `36b7b0ebc` |
| Decision | the owner, 24.12 (6a): the corrected bill writes the sum of the bill that was marked as paid, and the difference |
| State | partial: the server and the printed file are written; the screens are not. Tests: see below |
| Database | no migration (0271 stays reserved) |
| Data | every name and number in the tests and pictures is invented |

## The rule

* A bill that corrects one that was marked as paid says: "The previous bill (number) was marked as paid: 743.40", and then "to refund 283.20", "to add
  283.20" or "no difference". The example: the previous bill 743.40, the corrected one 460.20.
* The sum is the one of the bill that was marked. The mark holds a day and a reference and no sum, so the words say "was marked as paid" and never
  "you paid". The sum is read in one place (`bill_ledger.marked_paid`).
* A correction of a correction counts from the last bill of the line that was marked.
* It is no official accounting document and no offset: no other bill changes, and no payment is made.
* It is sealed into the corrected bill when it is issued. A bill that was issued before this version has none and is drawn to the letter as before; the
  residents' page works it out for those too.
* The paper, the file, the office screens and the residents' page say the same, electricity and water.
