# BILL-CORRECTION-PAID-2810 - a corrected bill of a paid bill says what was marked and the difference (version 2.81)

| | |
|---|---|
| Branch | `pilot/BILL-CORRECTION-PAID-2810`, on the 2.80 train `36b7b0ebc` |
| Decision | the owner, 24.12 (6a): the corrected bill writes what was paid and the difference. The lead, 24.12: the sum is the one of the bill that was marked as paid, and the words say exactly that |
| State | done on the branch: server, file, office screens, residents' page. See "Tests" |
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

## The setting: the same bill as one to pay (the owner, 24.12)

The form above is the default. In the business details, after the payment terms: "A corrected bill, when the previous one was already marked as paid" -
"Bill total, without a due date" (default) or "Total to pay, with a due date". Beside it stands the risk: when the whole sum is asked for by a date, the
customer may pay twice.

* With the second form the bill is an ordinary bill to pay: "total to pay", the day to pay by, and how to pay. A resident may say "I paid" of it.
* The line of the marked bill and the difference stay in both forms, on the file in both languages and both layouts, on the office screens, in the question
  before the issue and on the residents' page.
* It is one setting for electricity and water, `paid_correction_to_pay` in the billing settings. No migration.
* It rules the bills that are issued from then on. The choice is sealed into the bill (`paid_before.to_pay`), and the residents' page reads it from there, so
  an issued bill keeps its form whatever the setting becomes. A draft takes the setting of the day it is issued.
* **Without a difference the bill always takes the default form**, whatever the setting: whoever paid the first one has nothing left to pay. `to_pay` is
  not sealed then, and how to pay follows what is sealed in the bill, not the setting.
* **The sentence beside the sum** (approved by the owner, 24.12). A bill of the second form asks for its whole sum, so right beside the sum it says: "The
  previous bill was already paid, so only the difference is settled: refund / to add ...". On both layouts of the file, the screen and its printed page,
  and the residents' page; there it stays also after the corrected bill is marked as paid. The default form does not have it.
* **Where to change its words**: `bill.paid_before_refund` and `bill.paid_before_add` in `smplwise/sysnote_text.py` (Hebrew and English); the Arabic and
  the Russian of the residents' page in `_SETTLES_MORE` of `services/bill_ledger.py`. Every place takes it from there. It is sealed into the bill as its
  first note (code `paid_before`), so a bill that was issued keeps the words it had. The demo data of the interface repeats the Hebrew
  (`api/electricity-billing-mock.ts`).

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
6. The bills on the residents' home screen (`frontend/src/home/home-p3-bills.ts`) write "until" and the day with the whole sum also for a corrected bill of
   the default form. It was so before this row.
7. The sentence takes a line on the file. A bill whose graph just fitted on the first page may have it on a second one; the graph is not cut.

## Known, to be fixed in 2.82

1. Limit 6.
2. The log says that `paid_correction_to_pay` was changed, and not to which value.
3. A draft that was shown without a day to pay by is issued with one when the setting was changed in between, and whoever issues it is not told.

## Merging into the 2.81 train

The setting is built on `pilot/TRIAL-2810` at `be60348f4`, which holds the three rows; that commit is merged into this branch. Before that:

Tried on 24.12: with 2.80.0 (`962b3f9180`; again on the published `647109dc5`, the same) one conflict, the import of `bills-logic` in `resident/bills.ts` (the names of both sides). With
BILL-NOTE-OK-2810 none. With BILL-PDF-ENGLISH-2810 the lines of the marked bill in both layouts, which then need their English words: see
"Merging into the 2.81 train" in the document of that row.

With the climb warning (`9d6908e953`) `energy_billing.read_settings` conflicts: both lines stay, `paid_correction_to_pay` and `hold_climb`.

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

"Merged" is the three rows together on 2.80.0 (`647109dc5`), on the test server; PC is the development computer.

| what | result |
|---|---|
| `test_bill_correction_paid_2810.py` on the commit of the tests alone (`a5ca0f26e`), PC | red: stopped after 6 failures of 6 |
| two tests that were wrong (the bill of another customer, the clock), corrected, PC | green, 3 cases |
| `bill-correction-paid-2810.spec.ts` on the code of before, desktop, PC | red, 9 of 10 failed (the tenth is a bill with no mark, drawn as before) |
| the same with the row, three sizes, PC | green, 30 passed |
| `unit-resident-bills-2800`, `unit-resident-lang-2750`, `unit-bill-correction-paid-2810`, `unit-electricity-billing`, PC | green, 82 passed, after a wrong expectation and one Russian line were corrected |
| merged at `4cf45e6ff`: the tests of the three rows (server 133, screens 60), ruff, types, eslint | green, none skipped |
| merged at `4cf45e6ff`: every test of bills, payment details, formulas and the tenants' gate; words, routes, inventory, wire types, audit and backup | green, one skipped (it asks for the image of the add-on) |
| merged at `6184e63e1`: types, eslint, every unit test, the neighbouring screens, the residents' page | types and eslint clean; units 7667 passed, 36 skipped, 1 failed (the count of Hebrew that is kept on purpose; its new limit is in `469927cbe` of BILL-CORRECTION-PAID-2810, where that file is green, PC); screens 148 passed, 8 skipped; residents 62 passed, 10 skipped |

The setting, the zero rule and the sentence, all on the test server unless it says PC:

| what | result |
|---|---|
| the setting, tests alone (`f9979f42d`) | red: 15 server tests and 5 unit tests failed |
| the zero rule and the sentence, tests alone (`548b6cbe5`), server tests | red: 16 failed |
| `039465f9c`: the server tests of the three rows, ruff, wire types | green |
| `039465f9c`: `bill-correction-paid-2810.spec.ts`, three sizes | green, 39 passed |
| `039465f9c`: the residents' page | green, 86 passed, 18 skipped; the bills part is 10,123 bytes of 10,240 |
| `039465f9c`: types of the app and of the tests, eslint on the changed files | green |
| `039465f9c`: every unit test | 7735 passed, 36 skipped. Before it `unit-pay-words-2800` failed: `ef3c6cd7b` had moved two words to `section-payments.ts` |
| `039465f9c`: the neighbouring screens | 208 passed, 8 skipped. Before it one test of `electricity-accounts` ran out of time while its page loaded |
| `039465f9c`: the example of the contract had no `settles` (found on the merged tree of the train) | red; corrected in `956edd666`, which changes only that example and two documents |
| `956edd666`: every test of bills, payment details and formulas | green, 1453 passed, 1 skipped (it asks for the image of the add-on) |
| `956edd666`: words, routes, inventory, the tenants' gate and the other wide server tests | green, 3014 passed |
