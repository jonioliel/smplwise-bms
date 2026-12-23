# CUSTOMER-FIXUPS-2790 - what was typed wrong about a customer can be put right

Behind `customers.enabled` (off). Base: CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780 and CUSTOMER-TURNOVER-2780. One column in the
unreleased migration 0263 (`customers.before_bills`).
Rules: `services/customer_corrections.py`, `services/customers.py`. Tests: `tests/test_customer_corrections_2790.py`.

## 1. The rules

### 1.1 Two customers in one place

"They are both there together" is said about the two who are there. After one of them left it lets in nobody else, and nobody back.

- A new stay over another one is saved only when it says `together` itself (`POST /customers/{id}/holdings`, and `place.together` of the
  creation form). Otherwise 409 `customer_unit_held`, or `customer_turnover_needed` from the creation form, as for any held place.
- The days of a saved stay may change beside whoever it already had days with, when one of the two was marked.
- The mark is saved only when somebody else is in the place on those days, and the form takes it off when another place is chosen.

### 1.2 Who gives somebody the bills

`sees_bills: true` on a contact asks for `energy.bills`, and for `water.bills` while the water is on: one mark opens both. Taking the mark
away asks for nothing more than the contact itself. Who does not see that a customer has bills is not told who receives them either:
`contacts[].sees_bills` is null, and the window of the contacts has no such mark. The table of the contacts is new in this version, so no installation has a mark
that was given without this check.

### 1.3 The days of a stay: `PATCH /customers/{id}/holdings/{holding_id}`

Body: `revision`, `starts_on`, `ends_on`, `accounts` (see below). Once the installation has billing customers, `energy.manage` is asked for
beside the place itself, for every customer: a refusal that came only for a customer with bills would tell who has them.

| What | Answer |
|---|---|
| `ends_on` changes, and a meter counts there: one that stands in the place and does not rest, or an open account of his that may belong to it | 409 `customer_turnover_needed`, with the place and the stay the screen opens the turnover with |
| `ends_on` changes, no meter | saved |
| The day was recorded by a turnover | 409 `customer_day_by_turnover`: undo the turnover and record it again |
| `starts_on` changes, and a bill was made for one of the days that move, to him or to whoever was there | 409 `customer_entry_billed`, `details.bills`: `medium`, `id`, `number`, `starts_on`, `ends_on`, `state` (`draft`, `issued`, `sent`, `paid`). `id` and `number` are null without the permission of the bills |
| `starts_on` changes, and accounts nobody can place may have to move with it | 409 `customer_accounts_needed`, `details.accounts`: `medium`, `id`, `name`, `first_day`. The same request again with `accounts: [{medium, id}]`, those that belong to the place |
| `starts_on` changes otherwise | saved, together with the first day of his accounts |

Which accounts move:

- a later day: every account of the place that began before it. When a bill was issued from an account that began with the stay the
  correction is refused, also when that bill is of later days: the account cannot follow, and its history would open on the days of
  whoever was there before;
- an earlier day: the account that began with the old day. When a bill was already issued from it, it stays as it is, and the days that
  were added are on no bill;
- which place an account belongs to: where its meters stand (`services/meter_places.py`), else the only stay he had on its first day.

### 1.4 It is not the same customer: `POST /customers/{id}/separate`

Body: `revision`, `name` (whoever stays in the unit), `kind`. Asks for `energy.manage` and for managing the residents of every building
he has a place or a person in. Answer: `customer` (the card as it is now) and `billing` (`id`, `customer_number`, `name`).

He keeps the card, the places, the people and the inquiries. The billing customer is by itself again with its number, accounts, bills,
readings and details. Nothing is deleted. The contacts stop receiving the bills, and the first matching does not propose the same two
again. The log has ids only (`customers.separate`).

Refused: 409 `customer_nothing_to_separate` (one side only), 409 `customer_separate_turnover` (he was part of a turnover with accounts;
undo it first).

### 1.5 What the residents' side sees

Without a part in the bills, every customer looks alike: the telephone and the mail are shown (to whoever may see telephones in his
building) and may be changed, whether or not he has bills. The tax number, the identity number and the billing address are not shown, of
anybody. The name and the kind may be changed only while the installation has no billing customer. A billing customer that nobody matched
is not seen.

`GET /customers/{id}` has two more keys: `may` (`details`: the fields this caller may change; `gives_bills`, `entry_day`, `separate`) and
`partial`, true for everybody without the bills side, about every customer, or when he also has parts elsewhere.

### 1.6 A meter that nobody pays for

The creation form offers a meter whose account was closed with a last day before the first day of the new customer.

### 1.7 "Yes, the same customer" loses nothing

When a customer of the residents' side is matched with a billing customer that is there already (`POST /customers/suggestions`, and
`same_as` of the creation forms):

- a telephone, mail, tax number or address that the billing customer does not have goes over to it;
- where the two differ, the one of the bills stays. The other one is kept in `customers.before_bills` (migration 0263), which no answer
  shows, is in the backup with the rest of the row, and goes with the person when he is erased. The log (`customers.details.joined`) has the names of the fields, never a value;
- `GET /customers/suggestions` says it before the answer: `adds` (field names) and `differs` (`field`, `bills`, `residents`). A
  suggestion with a detail that differs is not `sure`, so it is not approved together with others. A name alone does not count;
- `POST /customers/{id}/separate` gives each side its own again: the customer of the unit gets what he had, and what the match put on the
  billing customer is taken off it, unless it was changed since;
- what was typed in a creation form and the existing customer did not have is filled in from the residents' door too, by whoever keeps his
  telephone and mail there.

## 2. Limits

- A turnover is undone only when nobody else entered the place since; also a customer who is to come later, marked as sharing.
- Whoever has the water's permissions alone keeps the form of the water, and not the customer card.
- An account of a medium that is turned off does not move with the first day.
- Details that were equal on both sides, with none that differed or was missing, are kept once, by the bills. After such a match is taken
  apart the customer of the unit has the telephone of his resident card, and the rest is typed again.
- A detail that somebody changed after the match stays with the bills when the two are taken apart, and the customer of the unit gets the
  one from before it: nothing says whose the change was. The guide asks to look at both cards.

## 3. The screens

| Where | What |
|---|---|
| The card, "Units" | "Correct the start date" (an icon on a wide screen, with "Start date" on a tablet and a phone), for whoever has `may.entry_day` |
| The card, beside the customer number | "Not the same customer?", for whoever has `may.separate`: what stays and what goes, then the name of who stays |
| The card, its head | "Some details are not open to you" when `partial`; then no word about a customer number |
| "Customer details" | only the fields of `may.details` |
| "The customer's contacts" | "Receives bills" is closed without `may.gives_bills`, and says why. Whoever sees a mark can take it off |
| Water › Customers › a customer | the same `<customer-card-page>`; its "Edit" opens the form of the water over it (`?edit=1`). The list is the table of before |
| The matching | what is added to the bills, and of two values which one stays |

Two sentences say why a save was refused in words of the server: the bill in the way with a link to it, and which accounts belong to the
place (they are marked in the same window).

## 4. Results

On a workstation, one process at a time. The full set on the test server runs on `pilot/CUSTOMERS-2790`, and its results are in the document
of that branch.

| What | Result |
|---|---|
| Red, before the code: the details of a match; what is left after an erase or a restore; the mark of the bills told to the residents' side | 4, 2 and 1 failed, as expected |
| `test_customer_corrections_2790.py`, e556f0cab, against the real `services/meter_places.py` | 45 passed |
| `test_customer_restore_2790.py`, on the code of 2c6a7749e | 12 passed |
| `test_customers_2780.py`, `test_customer_doors_2780.py`, `test_customer_parts_2780.py` | 110 passed, 5 failed: four contract examples without `bills_until`, and one test of the rule before 1.5. After f544f137b the 5 passed; the three files were not run whole again |
| `test_customer_turnover_2780.py`, on f544f137b | 126 passed, 5 failed: expectations of the tests, corrected in 61f126f4d. NOT_RUN after it on this branch |
| `tsc` of the screens and the browser tests, 9ad7ef293 | clean |
| `scripts/i18n_missing_keys.mjs` | nothing missing in the customer screens |
| `tests/customer-fixups-2790.spec.ts`, Hebrew and English, desktop, tablet and phone, f544f137b | 54 passed |

NOT_RUN on this branch: the billing of the electricity and the water, residents, privacy, backup, page routes, `gen_wire_types.py --check`,
`test_migration_numbers_2750.py`, the unit specs, the other browser specs of the customers, ruff and eslint.

## 5. For the register

`management/tasks.json`:

```json
{"id": "CUSTOMER-FIXUPS-2790", "title": "What was typed wrong about a customer can be put right; a match loses no detail; the same card in the water (off)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780", "CUSTOMER-TWO-DOORS-2780", "CUSTOMER-TURNOVER-2780"], "chapters": [], "screens": ["#/infra/electricity/customers", "#/infra/water/customers", "#/tenants/residents"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["Two who share a place let in nobody else after one of them left; the last day of a stay in a place with a meter is set by the turnover alone", "The first day is corrected with the accounts of the place, or the bill in the way is named", "A wrong match is taken apart without deleting a bill, a reading or an inquiry, and a right one loses no detail", "The residents' side sees every customer alike", "The customer card opens in the water"],
 "requirement_ids": ["R-CUSTOMER-FIXUPS-2790-1"], "test_ids": ["AT-CUSTOMER-FIXUPS-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_corrections.py", "frontend/src/customer-card/card-corrections.ts", "docs/changes/CUSTOMER-FIXUPS-2790.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-FIXUPS-2790-1", "requirement_ids": ["R-CUSTOMER-FIXUPS-2790-1"], "task_ids": ["CUSTOMER-FIXUPS-2790"],
 "title": "Corrections of a customer: who shares a place, the days of a stay, a wrong match, the details of a match, what the residents' side sees, the card in the water", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_corrections_2790.py smplwise_vms/backend/tests/test_customer_restore_2790.py", "npx playwright test tests/customer-fixups-2790.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
