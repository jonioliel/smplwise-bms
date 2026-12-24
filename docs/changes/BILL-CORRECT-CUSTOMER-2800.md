# BILL-CORRECT-CUSTOMER-2800 - a draft has one customer, in the record and on the paper

Target 2.80. Branch `pilot/BILL-CORRECT-CUSTOMER-2800-DETAILS`, on `074a0f5c2` (the first part: whose a correction is) and on
`BILL-DRAFT-CLEANUP-2800`. Electricity and water, one rule in `services/bill_ledger.py`.

**No migration.** Two optional fields are added to a bill in the state of a draft. Permissions unchanged. An edit that gives an account to another
customer writes the day in one settings row, `billing.account_moved.<energy|water>.<account id>`; `billing.account_since…` and the functions that
write and read it are the lines of `RESIDENT-BILLS-2790`, letter for letter.

## What was wrong

An account can pass to another customer by an edit while the customers module is off.

- A correction of a bill that was issued before the edit was computed for the customer who has the account now. Fixed in `074a0f5c2`.
- An ordinary draft made before the edit and computed again after it (by a person, at issue, or after a price was corrected) kept the first customer in
  its record and printed the second one on the paper.
- A correction for a customer whose card was deleted lost the address, the telephone, the e-mail and the number that the first bill has.
- Nobody was told that the details on a correction are not the ones of the bill it corrects.

## The rule

1. **A draft stays with the customer it was made for**, whoever has the account today (`bill_ledger.owned`). The name of the account on the paper stays too,
   when the edit gave the account a new one. To bill the new customer, delete the draft and prepare a new one; the page says so.
2. **The details are of today**: address, telephone, e-mail and number come from his card, also in a correction. When the card was deleted they are
   the printed ones (`bill_ledger.details_of`).
3. **A draft of a correction lists what changed** in the details against the bill it corrects.
4. An issued bill is never touched, and neither are the bills of the customer who has the account now.
5. **The past on a paper is of the customer whose paper it is** (`account_span.told`): the days since the account is his, and before them only the
   periods that were billed to him. A period that is partly his begins with his first day. The chart of an electricity bill follows it, in a new
   bill and in a correction; a water bill has no chart. The residents' file has the same rule and is to ask the same function when the two rows
   meet. It holds with the customers module on and off.
6. **The history on the page of an account is of the customer named there** (`account_span.told_office`), for electricity and water. The bills of
   whoever had the account before stay in the list of its bills. An edit of the formula does not shorten this page.

## API

On `GET …/bills/{bid}` and on every answer that carries a draft, electricity and water:

| field | when |
|---|---|
| `changed_details: [{field, was, now}]` | a draft that corrects a bill; empty when nothing changed |
| `account_customer: {id, name}` | a draft whose account belongs to another customer today |

## Files

`services/bill_ledger.py` (`owned`, `details_of`, `about_customer`), `services/account_span.py` (`told`, `told_office`), `services/energy_billing.py`, `services/water_billing.py`, both billing routers, `wire/`,
`frontend/src/electricity/bill-customer-note.ts` (new, on both bill pages), `elec-bill-page.ts`, `screens/water/page-bills.ts`, the electricity
mock, English texts.

## Known limits

An account that passed on before this version has no `account_moved` row. The page of the account then begins after the last period that was billed to
somebody else. The paper also reads the log, where an older version named every field of the form, so a paper may leave out a period that has no bill
though the account did not pass on. A period that has a bill is never lost.

There is no merge that moves bills from one billing card to another, so no case of a correction after such a merge exists. When one is
built, the correction has to follow the card that stays.

## Tests

`tests/test_bill_correct_details_2800.py` (electricity and water), `tests/test_bill_correct_customer_2800.py` (from the first part) and the pages in
`frontend/tests/bill-gaps-2800.spec.ts`. On the runner, 23 December, on this branch:

| what | result |
|---|---|
| the new tests before the change (`074a0f5c2` with the clean-up) | 16 failed |
| the new tests, the first part, the clean-up, the turnover with a correction | 49 passed |
| the ledger, both billing APIs, the data rules, the time tariffs, the history | 137 passed |
| the turnover, the seal, the change of an account's customer, the corrections by the customer, the opening reading | 238 passed |
| contracts, routes, error texts | 138 passed, 1 failed: `test_count_forms_2660`, on four texts of other rows; it fails the same without this change |
| the pages on desktop, tablet and phone | 24 passed |
| pixels of the two account pages | 12 passed, no baseline changed |
| the accounts, the bills and the water pages | 50 passed, 1 skipped |
| types of the application and of the tests, lint, the static checks | no error |

The rule of the past (points 5 and 6) was added after that, and ran on a workstation, because the runner was busy with a gate:

| what | result |
|---|---|
| `tests/test_bill_history_passed_2800.py`, the paper and one rule for both, before the change | 3 of the paper failed, 2 passed (2 more need the new function) |
| the same file with the page of the account, after it, and the history tests of both billing APIs | 22 passed |
| the correction and its details, the past of an account that went on, the clean-up, the typed readings | 60 passed |
| accounts and corrections in both billing APIs, the routes of consumption, the size of a history, the integration | 51 passed; 3 that count the reads of the bills failed, and pass since (one read more for a whole page, and the tests say so); 2 needed files that were not in that checkout, and pass with them |
| the corrections by the customer, the data rules of the bills | 50 passed |
| ten unit files of the billing pages and of the texts; types of the application | passed; one file and one test needed a second run (a file that was not in the checkout, and more time to build the page) |

The full gate did not run (NOT_RUN).
