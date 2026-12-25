# CUSTOMER-RESIDENT-VIEW-2830 - "what the resident sees" on the customer's card, for the office, over 2.81

## State and next step

| | |
|---|---|
| Branch | `pilot/CUSTOMER-RESIDENT-VIEW-2830`, on `pilot/TRIAL-2810` (`7a85fcfc3a`) |
| Holds | `pilot/CUSTOMER-CARD-RESIDENT-VIEW-2810` (server) and `pilot/CUSTOMER-CARD-RESIDENT-VIEW-UI-2810` (screen); those two do not board by themselves |
| Status | the design was approved by the owner on 2026-12-24 for 2.83 |
| Data | no migration, nothing is written |

The rules, the contract and the reasons are in `CUSTOMER-CARD-RESIDENT-VIEW-2810.md` and `CUSTOMER-CARD-RESIDENT-VIEW-UI-2810.md`. This document
says what changed when they met 2.81, and what was added.

## What changed

1. **The list of 2.81.** The hour of a turnover, a bill that was corrected after its payment and a number that was changed came to the app in 2.81.
   The office's answer goes through the same functions with the same arguments (`gate_bills.Known.stays`, `resident_bills.seen`, `bills`, `usage`),
   so it has them too. There is still no second calculation.
2. **One building of two.** The permissions for bills are held by building since 2.81. Whoever does not keep the bills of everything a customer has
   (`Span.all_of`) is told nothing of what the app shows: `kinds` and `people` are empty and `issued` is 0; the bills of one person answer 404. A part of
   the list would be said as if it were the list of the app, and its count would tell of the other building. The card itself is as it was. Whoever
   keeps no bills at all is still refused with 403, in the audit log.
3. **Consumption** is told only to whoever sees every account of the customer in that kind.
4. **What is missing is said.** `without`: the kinds of bills that exist here and are not told to this caller; the line of a person then names the
   kind that it counts. `other_customer`: his app shows bills through another customer too, told only to whoever keeps the bills of that one.
5. **A number that was changed** (CUSTOMER-NUMBER-CHANGED-2810) is said on the person's row, in a line of its own, and in his panel from the card's one answer. The card
   does not ask for each person any more. After a confirmation, or its withdrawal, the row shows the server's answer of that write and the whole card
   is read once; no request is made for the one person. This is what CUSTOMER-CARD-ONE-REQUEST-2810 was for: that branch is not merged by itself. Its
   last change (ask only where a row can stand, `17009088f1`) does not fit here, because the card asks about every person and not only those rows.
6. **The bill is worded as in the app**: its days (a whole month by its name, other days by their dates, with the hour of a turnover), "nothing to
   pay", "corrected after it was marked as paid" and the difference to refund or to add.

7. **What a review found, and was put right.** Whoever is told one kind of bills reads its name in every sentence ("no electricity bills yet"), so
   nobody is told that there are no bills when there are water bills. While the residents' app is closed the rows, the panel and the phone's list say what
   he will see, not that he sees it. Consumption that is not the reader's to see is named. When the card is not read again after a word about a number
   was given, the panel stays and says that it was not refreshed.

8. **The setting of a corrected bill** (BILL-CORRECTION-PAID-2810). By the usual choice such a bill says only the difference. By the other one it is a
   bill to pay, and `settles` is the server's sentence that only the difference is settled; it stays once the bill is paid. The panel shows that
   sentence as it is, under the bill, and then does not say the difference a second time.

9. **Nothing is left out in silence.** Two periods without a bill have a line each and the others are counted. Consumption has the thirteen months of the
   app. A kind that nothing was read of is there too, and says that the app writes "no data".

## Limits

The panel shows the list of bills and the consumption. It does not show the page of a bill, its file or the report "I paid" as the resident sees
them; a press on a bill opens the office's own bill.

## The contract, beside what was there

`GET /customers/{customer_id}/resident-view`: `without`. `GET /customers/{customer_id}/resident-view/{card_id}`: `without`, `other_customer`.

## Tests

`tests/test_customer_resident_view_2830.py`: every test of the hour of a turnover and the tests of the corrections run again with each answer of the
app compared with the office's; one person is taken through 17 states; the buildings; and every table of the database before and after looking.

## Results

On the workstation, 25.12.2026. The full gate and the groups on the server were NOT_RUN.

| What | At | Result |
|---|---|---|
| `test_customer_resident_view_2830.py`, in parts because of the ten minutes of the light lane | `3c72928b59` to `9bd21ac31d`, the same server code | its 43 tests of then passed, each in one of the parts |
| the same: each choice of the setting (2) and every state, on the newer base | `71b1e67b88` | 3 passed |
| the same with the building limit taken out (red proof) | `3c72928b59` | 5 of 5 failed on what they check |
| both files of the view, by a second reader | `3c72928b59` | 131 passed, 1 failed: `last_seen_at` of the worker moves once a minute. Put right in `9bd21ac31d`, then passed |
| `test_customer_resident_view_2810.py`, who is told what | `b887ac7d7a` | 13 passed, the other tests were not selected |
| types, lint, build | `b023a0ae63` | exit 0 |
| unit specs: the view, the new number, the English ratchet | `b023a0ae63` | 22 passed |
| `customer-resident-view-2810.spec.ts` and `bills-new-number-2800.spec.ts`, three sizes | `b023a0ae63` | 166 passed, 6 skipped, 14 failed; see below |
| six older specs of the card, three sizes | `b023a0ae63` | 128 passed, 55 skipped, 12 failed; see below |

The 14: opening the panel of a person with a new number asked twice, and the line "number changed" was cut (both put right in `38d1477bf5`); one test
expected a message that 2.81 takes away on purpose; two waited five seconds on a loaded computer.

| Again, after the corrections | At | Result |
|---|---|---|
| types of the app, lint, build | `38d1477bf5` | exit 0 |
| `customer-resident-view-2810.spec.ts`, three sizes | `38d1477bf5` | 87 passed |
| the pictures, Hebrew and English, light and dark, three sizes | `38d1477bf5` | 33 passed |
| `customer-figures-2800.spec.ts`, the 8 that failed, in a copy that waits 40 seconds and not 5 | `38d1477bf5` | 8 passed: the page was still loading |
| `customer-card-on-2780.spec.ts`, the one that failed | `38d1477bf5` | 1 passed |
| `customer-review-2790.spec.ts`, the two tests that failed, both languages, three sizes | `38d1477bf5` | 11 passed, 1 failed |

The one of `customer-review-2790.spec.ts` is open: the question "is it the same customer?" did not come within five seconds. The three cases that
failed the first time passed now, and another one failed. This branch does not change that window; the cause was not proven.
`bills-new-number-2800.spec.ts` passed before `38d1477bf5` changed `new-number.ts`, and was NOT_RUN after it.

