# CUSTOMERS-2790 - the customers' rows of 2.79 on one branch

One branch for everything about a customer, so that 2.79 is built from one head: the customer card (`CUSTOMER-CARD-2780`), the two doors
(`CUSTOMER-TWO-DOORS-2780`), one customer leaving and the next one entering (`CUSTOMER-TURNOVER-2780`, `CUSTOMER-TURNOVER-UI-2780`) and the
unit types (`UNIT-TYPES-2780`), on the train of 2.78. Each row keeps its own change document; this one says what the parts needed from each
other. Everything about customers stays behind `customers.enabled` (off), except what section 4 names.

Migrations: 0263 (customers) and 0264 (unit types), after 0262 of 2.78, with no gap. A database of 2.78 as published (up to 0262), with data, goes up in
one start: every row stays as it was, a unit of a commercial building keeps the word "unit", the customers stay off, and a second start changes nothing
(`test_a_278_database_with_data_becomes_279_and_a_second_start_does_nothing`). 0265 belongs to another row.

## 1. What was added between the parts

| What | How it works now |
|---|---|
| A turnover can be undone after its window was closed | The card has a row "Turnover of (date)" under the place, on the card of whoever left and on the card of whoever entered. On the card of whoever left it has "Undo the turnover" as long as the server allows it, and the reason when it does not. On the card of whoever entered it says that the undo is made from the card of whoever left, without a name: neither customer reads who the other one is |
| The next customer is entered later | The same row, on a place that was left empty: "Choose the next customer" opens the dialog at that step. The dialog says the same sentence: from the card of whoever left |
| A turnover told late | Days that belong to nobody's bill are in the row too, with the key that drafts them |
| A unit has one name | Every answer about a customer's place carries `unit_name`, as the residents' answers do (`wire/unit_name.py`), and the screens show it: "Room 5", or the site's own word such as "Studio 304". The fixed table of words in `customer-card/words.ts` is gone, and the guard of the unit types reads this folder too. The account of the next customer is named by the unit |
| The customers page opens to whoever may keep customers | With the card on, `energy.manage` / `water.manage` open the customers page in electricity and in water, as the server already allowed. No role got a permission it did not have |
| One word for one thing | "Customer turnover", "Open bill", "Customer type", "Company or VAT number", "Try again", "From" (the first day in a place), "Usage": the same in the card, the forms of both doors and the turnover, in Hebrew and in English |
| Who moves on, and who receives the bills | The turnover says before the approval which contact moves to the next customer and which stays with both, and up to which day the bills of whoever left stay open to them. The card says "Receives bills up to (date)"; "Remove the limit" in the list of contacts opens the next bills again, for whoever may give bills |
| The turnover window keeps the reader's place | A refusal is focused and brought into view, a field to mend is focused and described by its message, and a key that its own press took away leaves the focus in the step |

`CUSTOMER-FIXUPS-2790` (its own change document) came in the same branch: a start date and a wrong match can be corrected, and the same card opens
in the water. The branch also has the three rows `TRAIN-2790` already had, so that a restore of an old backup is checked for the meters and
the customers together.

Added to the turnover while it was joined (`CUSTOMER-TURNOVER-2780`, second review): when whoever enters already has an account on the same
meter, that account goes on and no second one is opened; a paused account of whoever leaves is closed without a bill; an earlier draft that
was not issued is named. The dialog shows each, with a link to the account or the draft and "Check again".

## 2. What the merge itself had to settle

- `shell/nav.ts`: the tab of the unit types stands before the rows of the customer screens.
- `services/backup` guards: the numbers of all three migrations.
- The list of units at the residents: the customer first and the unit's name under him; a unit without a customer shows its name and the
  number of its residents; in a mixed building the number of residents comes first.
- `i18n/lang/en.ts`: the packs of the customer card and of the meter control had one name after the merge, which left the whole customer card
  in Hebrew on the English screen. Found by the count of missing keys.
- `docs/i18n/EN_RATCHET.json`: 1000 texts are kept in Hebrew on purpose, 993 of them on the train of 2.78. The seven came
  with the customer card: labels of `i18n/nav-labels.ts`, each with its English beside it.
- Generated again, not merged by hand: the wire types, the API inventory, `GUIDE_ALL_HE.html`.

## 3. Defects of the parts that are closed here

| Defect | Where it was mended |
|---|---|
| The meter on the card of whoever left kept counting after his last day | `CUSTOMER-CARD-2780` 637b3ce5d and `CUSTOMER-TURNOVER-2780` b3ced543d: a meter counts for each customer only in his own days |
| A cancelled bill held the undo of a turnover | `CUSTOMER-TURNOVER-2780` b3ced543d |
| The hint about replacing a customer took the room of a unit on a wide screen | `CUSTOMER-CARD-2780` 8eac6fd2a. This was one of the three failures of `customer-card-on-2780`; the other two were steps of the test (four rows on a tablet, and the chart's tab was never opened), and not load |

Found by the first run on the runner, and by walking through the whole flow as one person on a real server:

| Defect | Mended in |
|---|---|
| Back from a customer showed another page of the list on a tablet and a phone | `customer-card/base.ts`, `list-view.ts`: a page holds the same customers when he comes back |
| Two people of one name in two units of a floor had boxes that sound the same | `card-changes.ts`: the box says the unit |
| The preview of a turnover scrolled on a tablet when something was missing and somebody moved on | `turnover-dialog.ts`: what is not undone and what is said about the contacts share one box with a pager there |
| The customers of the water had an empty "address / unit", and whoever has no bills yet was not in the list | `screens/water/page-customers.ts`: the same customers and places as in the list of the electricity |
| In a turnover of a place without accounts the final bill was called a draft, and accounts were said to be opened | `turnover-dialog.ts` |
| A unit that a customer holds and nobody lives in was called empty at the residents, while a turnover calls a place empty when nobody holds it | `tenants/tenants-residents.ts`: "No residents" |
| One customer, employee, office, invitation or bill was counted in the plural | `i18n/count-words.ts` |
| A database that had already counted 0264 for another file did not start | `db.py`: the repair at the start adds the column of 0264 before it fills it. Nobody has such a database from a release; it came out when the numbering test of 2.78 met the unit types |
| The mockup of the card carried the sheet and the icons of the residents' page into the product's bundle | the picture "what the resident sees" is gone from the mockup (`customer-card/app-view.ts`, last in 6f9a8f136). It moves to 2.80, together with the resident's own screen of his bills |
| The hint over a bar of the consumption stood in the wrong place on an English screen in Safari and Firefox | `use-bars.ts`: `:host(:dir(ltr))` |

### 3.1 A backup that is restored over a turnover

Found by the second independent review. A restore writes what the archive says; what it says of a place, of the days of an account or of a
turnover may not be so any more. Today wins, and the person who restores is told what stayed out (`customers_left_out` in the answer and in
the log, one sentence on the backup screen).

| Restore | What happens now (`services/customer_restore.py`) |
|---|---|
| Merge, after a turnover | A draft over days that passed to the next customer does not come back, and neither does one of the same days as the final bill. A resident who moved on with the next customer is not put back on the card of whoever left. |
| Merge, after a turnover was undone | The turnover stays out with everything it made: the stay and the account of the next customer, his card when it was made for the turnover, the final draft. |
| Merge, while somebody else is in the place | The stay does not come back. `together` counts only for the two who were there together. The customer comes back with his bills, and an account of his on a meter that somebody else is charged for today comes back paused. |
| Merge into an installation that went back to before the turnover | The turnover stays out, because a merge changes no row that is here. A bill of the next customer that was issued is a document: it comes back with him, and his account is paused. The turnover is made again by a person. |
| Merge, when the number of a customer without accounts was given to another one since | He comes back with his name, details and places, without the number, and the person who restores reads how many came back so (`numbers` in the answer and in the log). Before, his row pointed at a billing customer that was not there, and he had no name. |
| Replace, with a backup from before the customers (2.78 and older) | The customers stay, and now the days of the accounts and the turnovers stay with them. The account of whoever left is closed again, a draft over the days of the next customer goes, and the undo still works. |

After every restore in the tests: one customer in a place on any day unless they are there together, no day of a meter on the bills of two
customers, and no two customers with an open account on one meter.

Known, for 2.80:

- A merge is refused as a whole when a billing customer of the archive with accounts has a number that was given to another one since.
  Nothing is written, and the person reads which number it is.
- An issued bill of whoever left comes back as it was in the archive, also when it reaches over his last day (it was cancelled after the
  backup and before the turnover). Nobody is charged by itself: his account comes back paused. The way out is to cancel it and to make a
  bill of his own days.
- The board of the residents, when the card was opened from it for a customer without bills and something was changed there, may show what it had
  before until a unit is chosen (read in the code, not seen).

### 3.2 What the check of the days costs in the bills

One statement was added to the recorded ones (`bill_ledger_sql_golden.json`, `bill_ledger_b_sql_golden.json`), and none was changed or taken away:
`SELECT value FROM settings WHERE key = 'customers.account.<medium>.<account>'`, a read by the primary key.

| What is done | Statements before | After |
|---|---|---|
| A draft is made | 7 | 8 |
| A draft is counted again | 5 | 6 |
| A bill is issued (energy / water) | 12 / 13 | 13 / 14 |
| A correction is issued | 16 | 17 |
| The recorded automatic run, five accounts (energy / water) | 482 / 477 | 496 / 491 |

So a run that makes and issues a bill reads it twice for each bill.

## 4. What changes with the switch off

Two mended details of the residents' screens stay also when the customer card is off. They are named as fixes in the guide (chapter 54) and
belong in the release notes:

1. In a mixed building the list of units shows the number of residents of each unit first, so that it is not cut on a wide screen.
2. The resident's form has a title over the fields for the role, the language of the messages and the consent to WhatsApp.

## 5. Tests

The new ones of this branch:

- `smplwise_vms/backend/tests/test_customers_2790.py`: one name for a unit in every answer; one person from a new customer in the electricity,
  through the water, the residents, a unit of the site's own type, a turnover in the middle of a month, an empty place, the next customer and
  the final bill, to the card of whoever left; and the bills with the switch turned off again.
- `smplwise_vms/backend/tests/test_customer_restore_merge_2790.py`: a backup from before a turnover, merged and replaced: no draft over the last
  day of whoever left, one customer in a place, an undone turnover stays undone, half a row of an archive, and the refusal in words. On the code
  before the fix the cases of the three findings fail.
- `smplwise_vms/backend/tests/test_turnover_seal_2790.py` (row TURNOVER-SEAL-2790): the issue of a bill checks the days of its customer by itself, and
  a draft over the last day stops the turnover.
- `frontend/tests/customers-2790.spec.ts`, `frontend/tests/unit-customers-2790.spec.ts`: the row of a turnover on the card, and the key of the
  turnover on a phone for a customer with one unit (it was missing there; found by the walk through the screens as one person).
- `frontend/tests/unit-restore-left-out-2790.spec.ts`: the sentence of the backup screen about what a merge left out.
- `frontend/tests/customer-turnover-2780.spec.ts`, "where the reader is", and what the end of a turnover says about the final bill when whoever left
  had it already.
- `smplwise_vms/backend/tests/test_tickets_naming.py`: the customers group of texts is held to the naming rule.

Four defects were found by going through the screens as one person and by looking at the pictures, and not by a test. Each has a test now that
failed before the fix:

- A turnover from the card was not in the list around it until the page was loaded again: whoever came in was missing there, and his address opened
  the old form. The card now tells the screen around it (`customers-changed`), in the electricity and in the water.
- The end of a turnover said that no final bill was made when it had been made on the day the customer left.
- On a phone the name of a contact whose bills are limited to a day was cut to one letter by the key beside it.
- While a turnover was saved or undone, the X and Escape were held but some keys inside the window were not: a manual reading, the next customer, the
  way to a bill, and "close". Pressed before the server answered they left the window, and the card and the list kept what they had. Now one rule
  holds all of them (`turnover-dialog.ts` `locked`). The writing on the server does not depend on it.

### 5.1 The migration

A start of the add-on repairs a missing table of a migration that is already recorded. 0264 also writes rows, so the repair writes them only together
with the column they fill, in one step, and never over a type that somebody chose (`db.py` `_repair_guarded`; `test_customers_2790.py`).

### 5.2 What was run

All on 23 December 2026, on the test server unless a line says otherwise. The head is the one the part ran on. The server
parts were not run again here on `d0e380a20`: what was joined to the server's code after them (among it the account that does not pass to another
customer, `b6a633ba3`) was checked in its own row and in CUSTOMER-REVIEW-2790.

| Part | Head | Result |
|---|---|---|
| Migrations, the repair of 0264, restore, the seal, the recorded statements | `289aaa7e9` | 347 passed |
| Upgrade and the start of the database, ten parts | `beedcc266` | all passed |
| Customers, turnover, corrections, restore | `14439cb36` | 650 passed |
| Backup | `14439cb36` | 207 passed |
| Electricity and water billing, nine parts | `14439cb36` | passed, except the two recorded statements re-recorded in `8de12a9f7` (section 3.2) |
| Unit | `14439cb36` | 7,482 passed, 1 failed on three texts of the 2.79 branch without an English version, corrected there |
| Card, list and new customer, three sizes | `beedcc266` | 177 passed, 9 skipped |
| Card, list, water and residents, three sizes | `5d7ad847b` | 167 passed, 9 skipped, 4 failed: one test in three sizes, broken by a helper of the tests in `5d30c8450` and corrected in `pilot/CUSTOMER-REVIEW-2790`; and the close key above |
| Turnover, the list after it, the reason of a locked approval, three sizes | `d0e380a20` | 188 passed, 154 skipped (written for one size), none failed; the four above among them |
| Build, types, style of the customers' files | `d0e380a20` | passed |
| One person through all the screens on a real server, Hebrew: desktop, tablet, phone | `beedcc266` | no errors; it showed the first two defects above |
| The same in English, desktop | `5d7ad847b` | no errors; both are corrected in it |

NOT_RUN: the screens beside the customers (residents board, join codes, tab rows, the existing electricity screens) on tablet and phone; they are
covered by the full gate of 2.79. The whole suite was not run on this branch.

## 6. For the register

`management/tasks.json`:

```json
{"id": "CUSTOMERS-2790", "title": "One customer everywhere: the card, both doors, the turnover and the unit types on one branch, with the undo of a closed turnover and one name for a unit (off)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780", "CUSTOMER-TWO-DOORS-2780", "CUSTOMER-TURNOVER-2780", "CUSTOMER-TURNOVER-UI-2780", "UNIT-TYPES-2780", "CUSTOMER-FIXUPS-2790"], "chapters": [], "screens": ["#/infra/electricity/customers", "#/infra/water/customers", "#/tenants/residents"],
 "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["One person goes from a new customer in the electricity to the card of whoever left, and reads the same names and words all the way", "A turnover is undone, and the next customer is entered, after its window was closed", "A unit has the name of its type on every customer screen", "Before the approval it is said who moves to the next customer, and up to which day somebody receives the bills", "With the switch off nothing of this is on the screens, except the two details named in the release notes"],
 "requirement_ids": ["R-CUSTOMERS-2790-1"], "test_ids": ["AT-CUSTOMERS-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/customer-card/turned-row.ts", "smplwise_vms/backend/smplwise/wire/unit_name.py", "docs/changes/CUSTOMERS-2790.md"],
 "evidence": ["docs/design/evidence/CUSTOMERS-2790/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMERS-2790-1", "requirement_ids": ["R-CUSTOMERS-2790-1"], "task_ids": ["CUSTOMERS-2790"],
 "title": "One person from a new customer to the card of whoever left; the row of a turnover on the card; one name for a unit; who receives the bills after a turnover", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customers_2790.py smplwise_vms/backend/tests/test_customer_restore_merge_2790.py", "npx playwright test tests/customers-2790.spec.ts", "npx playwright test -c playwright.unit.config.ts unit-customers-2790"],
 "expected": "All tests pass on desktop, tablet and phone", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
