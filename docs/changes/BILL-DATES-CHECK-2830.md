# BILL-DATES-CHECK-2830: the day a bill was sent and the day it was paid

Branch `pilot/BILL-DATES-CHECK-2830`, over `pilot/BILL-RESTORE-COUNT-2830` (the payments stack of 2.83).

## 1. What was wrong

`POST .../bills/{id}/sent` and `.../paid`, electricity and water, wrote any day: one that has not come yet, and one before the bill existed. The first is
always a slip of the pen. It was found by `10_dates_of_sent_and_paid` of the first-month check of 2.82.

## 2. The rule

`services/bill_ledger.mark_day`, one for both kinds and for all three ways (sent, paid without a sum, a payment or a refund with one):

| The day | What happens |
|---|---|
| after today | 422 `bill_day_future`, `details.today`. No confirmation opens it |
| before the issue date | 409 `bill_day_before_issue`, `details.issue_date`. Written when the body has `before_issue: true`: somebody may pay ahead |
| from the issue date until today, or none (= today) | written, as before |

- "Today" is the day in the time zone of the account, not of the server and not UTC.
- The server decides. The screen asks for the confirmation before it sends, and shows the refusal beside the field.
- Only what is written now is checked. A bill that already has such a day is not changed, opens, is listed, and its mark can be cancelled.

## 3. The screen

`frontend/src/electricity/bill-day.ts`: the date field with its reason, and the checkbox of an early day. It is used by "sent" (electricity) and by the
payment window (electricity and water). Another day has to be confirmed again. Water has no window for "sent": the server writes today.

| Hebrew | English |
|---|---|
| התאריך הזה עוד לא הגיע. אפשר לרשום עד היום, {day}. | This date has not come yet. Up to today, {day}, can be written. |
| התאריך מוקדם מיום ההנפקה, {day}. לרשום אותו בכל זאת | The date is before the issue date, {day}. Record it anyway |
| החשבון הונפק רק ב-{day}. כדי לרשום תאריך מוקדם יותר צריך לאשר אותו. (only for a caller that did not ask) | The bill was issued only on {day}. An earlier date has to be confirmed. |

## 4. Known limits

- The screen suggests the day of the browser for an electricity bill. In a browser of another time zone it may be tomorrow at the site; the server then
  refuses it and says which day it is.

## 5. Marks of older tests that confirm an early day now

Twelve places in five test files (`resident_bills_world.py`, `test_bill_corrected_building_2820.py`, `test_bill_paid_amount_2830.py`, `test_resident_bills_2790.py`,
`test_turnover_hour_2800.py`) mark a bill as paid on a day before its issue. They send `before_issue: true` now. The days they write are the same, and no expected
amount changed.

That the server refuses such a day without the confirmation is proved by `test_a_day_before_the_issue_is_written_only_when_it_is_confirmed`: electricity and water,
sent, paid without a sum and paid with one. Each gets 409 `bill_day_before_issue`, nothing is written and the version of the bill stays; with the confirmation the same
day is written.

## 6. What ran

| Check | Result |
|---|---|
| `test_bill_dates_check_2830.py` before the code (`5e5e8d847e`), the days that have not come and "until today" | 12 failed, all of days that have not come |
| The same file on `a8cbfe0a04`, workstation, 27.12: a day before the issue, and from the issue until today | 16 passed |
| The same file on `a8cbfe0a04`: the rest | 10 passed, 2 failed: the test had a day of sending without how it was sent. Corrected in `55c42456aa` |
| `test_water_billing_s3.py` on `a8cbfe0a04` | 20 passed |
| The older files with the twelve marks, before the marks were changed | failed with 409 `bill_day_before_issue`, as the rule says |
| Test server, `cc68a4f52d`, the six files of the payments stack (dates, amount paid, credit, message, restore count, backup) | 193 passed, 2 failed: `test_whoever_may_not_see_the_bills_is_told_how_many_and_not_how_much`, both kinds. The test wrote its second role by SQL after the first question, and roles are kept per permission revision. Corrected in the test; NOT_RUN since |
| Test server, `cc68a4f52d`: resident bills, turnover hour, corrected bills, void after paid, paid difference, whole story | 270 passed |
| Test server, `cc68a4f52d`: water billing, energy billing API, `test_energy_elecbill77.py`, customer payments and reports, change of customer | 420 passed |
| Workstation, 27.12, `fa5405977b`: `test_bill_dates_check_2830.py` | 28 passed |
| `test_bill_restore_count_2830.py` | On `fa5405977b` the two corrected expectations hold, and the last question of the same test failed: it gave a sensitive permission in the list of the ordinary ones, and the server refused the role. Corrected in `092f50021b`; after it all 21 passed |
| `test_bill_payment_tell_2830.py`, with the title of the message in the history of the bill only (`a532f86f06`) | The new test fails before the change; after it all 30 passed |
| `test_bill_ledger_lifecycle_b.py`, with the sum in the pretended computation (`29ce7c98ac`) | 19 passed, 6 failed: the recorded statements (a new draft, an automatic run, retention; electricity and water). They are renewed on the assembled version |
| Unit tests of the bills, the residents, electricity, water and customers, `fa5405977b` | 437 passed, 2 failed. Three new lines of the residents' page had no Arabic and no Russian, and `paidBefore` had a new key also where nothing was paid in part. Both corrected in the code, `b021ce6eef`; no expectation changed |
| Types of the tests, `fa5405977b` | One error, an example without four new fields. Corrected in `1af0d06344` |
| `test_bill_credit_2830.py` with BILL-CREDIT-ONCE-2830 (`9d360f7fdd`) | 75 passed, in three runs. The first form of the 22 new cases on the code before it: 14 failed, 8 passed |
| 4,000 random lines of bills on the services (new, paid, taken back, voided, corrected), `9d360f7fdd` | No money was lost or counted twice |
| `test_bill_credit_2830.py` with BILL-CREDIT-MARK-2830 | 97 passed, in three runs. Six of its cases on `48a9a11799`, electricity and water: 12 of 12 failed |
| 3,000 random lines with marks without a sum | `48a9a11799`: the money was not kept in 3. With the change: in none |
| Unit tests of the residents' languages and of a paid correction, `b021ce6eef` | 26 passed. ESLint on the files of the stack, `1af0d06344`: clean |
| `test_bill_restore_count_2830.py`, the copy from outside takes its name from the destination (2.82 gives such a copy another name) | NOT_RUN after the change |
| `test_bill_paid_amount_2830.py`, `test_bill_payments_backup_2830.py`, the corrections of 2.81 and 2.82, types of the corrected head, eslint, screens | NOT_RUN |
## 7. The merge over 2.82

Tried on `f3f1d15f65` with the other rows of the bills. 26 files are in conflict, nearly all where both sides added a line. What is not:

- `GUARDED_MIGRATIONS` in `db.py`: the list of 2.82 and the two migrations of this stack. 2.82 ends at 0275, and a gap is refused, so the numbers are to be given when the version is assembled.
- The late sum in `water_billing_store.py`: by `balances()`, late is `waits and not settling and due_date < today`. That is the rule of 2.82 in the words of this stack.
- `overpaid` in the settings of electricity moves into `business-form.ts`, over the shared edit of 2.82.
- The wire types, the API inventory and the recorded statements are generated again, and not merged.

## Waiting (27.12, until 2.82.0 is published)

- Head: the commit that adds these lines, on the payments stack (amount paid, credit, message, restore count, dates). Merge this top head only: the fixes are not in the lower branches. Pushed so far: `cc68a4f52d`.
- NOT_RUN: screens, pictures, size of the resident bundle.
- Over 2.82 two unit tests of `unit-bill-paid-amount-2830.spec.ts` fail: they expect a plain space before the shekel sign, and 2.82 writes one that does not break (METERS-WIDTH-2820). The sums are the same. The expected values wait for a yes.
