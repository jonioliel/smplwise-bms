# CUSTOMER-TWO-DOORS-2780 - one creation form, two doors

A customer who is created in the electricity or the water bills, or in the residents and businesses screen, is the same customer from the
moment he is created: the customer, his place, his billing number, his contact and his accounts are saved together or not at all.
Behind `customers.enabled` (off). Base: CUSTOMER-CARD-2780 (tables of migration 0263); no migration here.

## 1. The contract

Examples, picture by picture of the approved mockup (06 to 11): `contracts/examples/customer-two-doors.example.json`. Answer types:
`frontend/src/api/generated/wire-customer-doors.ts` (`CustomerPreview`, `CustomerSame`) and, for a save, `CustomerDone` inside the answers of
the three routes (`wire-consumption.ts`, `wire-tenants.ts`). Requests: `routers/customer_doors.py`.

### 1.1 Saving: the three routes of today, with one more key

| Door | Route | The key | The place |
|---|---|---|---|
| Electricity | `POST /energy/customers` | `customer` (`BillsSaid`) | `customer.place` |
| Water | `POST /infra/water/customers` | `customer` (`BillsSaid`) | `customer.place` |
| Residents and businesses | `POST /tenants/cards` | `customer` (`ResidentSaid`) | the card's `unit_id`, from its `lives_from` |

Every other field is as it is today, and so is the answer, with one more key `customer` (`CustomerDone`: the whole customer card, `did`,
`made`). While the switch is off the key is unknown (the 422 of any unknown key) and no answer carries it.

| In the form | In the request |
|---|---|
| Business / private person | `customer.kind`: `company` / `person` |
| Name, telephone, tax number, e-mail | the route's own `name`, `phone`, `tax_id`, `email` |
| A unit, several units | `customer.place.unit_ids` |
| A whole floor | `customer.place.floor_id` (one stay on the floor: a unit added later is his too) |
| No unit | no `customer.place` |
| From (day) | `customer.place.starts_on`; from the residents `lives_from`. Null: nobody knows |
| "This is the customer" on a registered resident | `customer.contacts: [card_id]` |
| A new contact (from the bills) | `customer.contact: {}` (his own name and number), or `{name, phone, role}` |
| Open an account | `customer.accounts: [{medium, meter_ids, tariff_id, name}]`; one item = one account that sums its meters |
| Joins the unit's customer | nothing (one customer in the unit), or `customer.join: id` when several share it |
| A new customer instead | Not made here: the screen opens the turnover (CUSTOMER-TURNOVER-2780). `customer.replace: id` is always refused, also in the preview |
| "Yes, the same customer" | `customer.same_as: id` |
| "No, another customer" | `customer.not_same: [id, ...]` (everybody the question named) |
| Two customers share the place | `customer.place.together: true` |

An account starts on the first day (today when it is unknown), monthly, with automatic drafts, as the account wizard proposes. `name` is
the site's own words for the place; without it the customer's name.

### 1.2 Before saving: `POST /customers/preview`

The same choices (`door`, what was typed, `customer`), at any moment of filling in the form. It saves nothing and answers:

- `makes`: the list "will be created", in its order: `customer`, `place` (a known customer gets one more), `contact`, `resident` (a link to
  a registered resident), `electricity_account`, `water_account`. A choice this caller may not make is not in the list.
- `customers`: who holds the place from the first day on, with the stay (`holding_id`). `people`: who is registered there, and to which customers they belong.
  `more`: this caller may not see the residents there (it does not say whether there are any). `can_contact`: a new contact may be
  registered there.
- `accounts`: one line for each medium - the meters one account would sum (with the last reading), the meters it leaves out and why, the
  tariffs and the proposed one. Empty for a caller who may not open accounts, and until the unit of a meter is known
  (METERS-EASY-CONNECT-2780).
- `same`: who may already be this customer.

### 1.3 Refusals

| Code | When |
|---|---|
| 409 `customer_same` | Somebody who may be this customer was not answered about (`details.same`). Nothing was saved |
| 409 `customer_turnover_needed` | A new or another customer in a unit that a customer holds in the same period, from any door and without `together`. `details`: `unit_id`, `floor_id` and `floor_name` (null for a unit), `customer_id`, `holding_id`, `held_by` - what the turnover opens with. The last three are null for a customer this caller may not see |
| 409 `customer_holds_floor` | The same, when the one who holds the unit has the whole floor: a turnover would pass all of it. The same `details` |
| 409 `customer_choose` | Several customers share the unit: `join` has to name one (`details.customers`) |
| 409 `customer_moved` | `join` or `replace` names somebody who does not hold the unit any more |
| 409 `customer_meter_taken` | A meter of `accounts` is not offered in this place any more (`details.meter_ids`) |
| 409 `customer_closed` | "Yes" to a customer whose number was closed, from the bills (`can_link` is false for him) |
| 422 `customer_start_needed` | The first day is needed: another customer held the place before |
| 422 `customer_tariff_needed` | There is no tariff, or more than one and none was chosen |
| 422 `customer_contact_unit` | A new contact without a unit: a resident card is always in a unit |

Every refusal of today's routes stays as it is (a used customer number, a telephone that is already in the unit and so on).

## 2. The rules

- **Whole or nothing.** The customer, his places, his billing number, the resident card, the links and the accounts are one savepoint.
  Permissions are asked before it, so that a denial stays in the log.
- **An empty body key is a choice too.** While the switch is on, a creation without `customer` still makes the customer (without a place
  from the bills, in the card's unit from the residents), and may be answered with the question.
- **A person in a unit with a customer** becomes his contact and sees no bills until somebody says so. No second customer is made, so
  nothing is asked.
- **Nobody's stay is ended here.** Only the turnover (CUSTOMER-TURNOVER-2780) passes a unit from one customer to the next. A creation with
  another customer in a held unit saves nothing and is refused with the unit and the stay.
- **Two customers in one unit at the same time** (partners with separate accounts) are made from the bills with `place.together`; the second
  one's resident card joins him with `join`, or is named in `contacts`. A form offers a meter to
  one account only, so each needs a meter of his own. The read of a unit names all of them (`GET /customers/units/{id}`: `customer`, `also`).
- **Limitation: a unit of a floor that one customer holds.** No screen splits a stay on a floor into stays on its units, so one unit of such a
  floor cannot pass to another customer; only the whole floor can. The refusal `customer_holds_floor` says so. Not built in this row.
- **A unit with residents and no customer yet** (from before the switch): the new person becomes the customer, and the residents who are
  there are his contacts only when `contacts` names them. The preview lists them (`people`, `customer_ids` empty).
- **Who may be the same customer**: the tax number, the telephone (also of a contact), the name without its legal form; from the bills also
  the one customer who holds the chosen place, and the customer of a resident who was marked. Asked about are customers, billing customers
  nobody linked yet, and residents of no customer. After "yes" to a resident his home comes with him when nobody holds it.
- **After "yes" from the bills** what was typed fills in what is missing. What the customer has already stays: it is changed on his card.
- **A new contact** is one card in each building; the first apartment, office or shop of the place is his home, and the others (up to 20)
  are his extra units.
- **The accounts** count the meters of the place that no account counts. A shared meter of a floor is left out beside its units' meters;
  when it is the only one there, it is the one that counts.
- **The place of a meter** comes through one function, `customer_doors.placed_meters`. Until `services/meter_places.py`
  (METERS-EASY-CONNECT-2780) is merged it answers an empty list, and no account is offered.

### 2.1 Who sees what

| Caller | Does not get |
|---|---|
| Residents only (`tenants.*`) | A customer number, an account, a detail of the customer, a billing customer nobody linked. In the question a customer with bills and one without look the same |
| Bills only (`energy.*`, `water.*`) | A resident: not in `people`, not as a candidate, not through his telephone. `more` is the same for a place with residents and without |
| Whoever may not change a private customer | His identity number, and that the typed one fits it. The number of a business is shown as on its bills |
| Water only | Accounts of the electricity; the contact details follow `water.bills`, as on the water's own screens |

A detail that is not shown is not compared either. One exception: the number of a business that was typed is said to fit also to a
residents' manager, for a customer with bills and for one without, so that a business is not saved twice.

## 3. Tests

`tests/test_customer_doors_2780.py`: the switch off (the same bytes as for an unknown key), a refusal in the middle, every choice of the
form, the question, the preview against the save, the permissions of both sides, the log, the examples of the contract.
`tests/test_customers_2780.py`: its billing customers and residents "of no customer" are now made with the switch off, because with the
switch on each of them is made with his customer.

Results: see section 5.

## 4. Not in this row

The form itself (CUSTOMER-CARD-2780, `frontend/src/customer-card/create-dialog.ts`, `same-dialog.ts`); the final bill when a customer is
replaced; the file import of residents and the demo building, which make resident cards as before.

## 5. Results

One process for each part, on the test server unless another place is named. "Code" is 78dedda4e; the commit after it changes this document only.

| What | Result |
|---|---|
| Red, 32d387c9e (PC): `test_customer_doors_2780.py`, the switch off, bad choices, the contract examples | 26 passed, 8 failed (the preview answers 404). The rest of that red run was stopped in the queue: NOT_RUN |
| Red, the tests of c063bb943 on the code of ab9987378: `test_customer_doors_2780.py` | 52 passed, 14 failed (a creation ended the customer of a unit, the second customer of a unit was not named) |
| Code: `test_customer_doors_2780.py` | 66 passed |
| Code: `test_customers_2780.py`, `test_customer_parts_2780.py` | 49 passed |
| Code: electricity billing and meters | 128 passed, 1 skipped |
| Code: water | 84 passed, 1 failed: `test_migration_numbers_contiguous` (below) |
| Code: residents (core, structure, several units, residents, file, board, demo building) | 169 passed |
| Code: import and privacy | 234 passed, 1 failed: `test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous` (below) |
| Code: backup | 63 passed |
| Code: page routes and page access, the router tables, read connections, asynchronous routes, route characterization | 37 + 94 (1 skipped) + 10 + 30 + 7 + 10 + 853 (in four parts) |
| Code: `test_wire_*`, `test_i18n_*`, count forms, ratchets | 867 passed, 1 failed: `test_no_ip_literals.py` asks git for the files and the test copy has no repository. Run again with a git index of the same commit: 2 passed |
| Code: `tsc` of the screens / of the browser tests | clean / 1 error in `tests/customer-card-wire.ts` (CUSTOMER-CARD-2780, told to its row) |

Waiting for the merge: the migration of the customers is 0263, and 0261 and 0262 are on other branches. The tests that ask for a sequence
without a gap are red here until the branches meet; `test_migration_numbers_2750.py`, which asks the same, was NOT_RUN.

NOT_RUN: browser specs (no screen is built in this row), and the offer of accounts against the real `services/meter_places.py`, which is not in
this branch (a stand-in answers in the tests).

## 6. Register rows

`management/tasks.json`:

```json
{"id": "CUSTOMER-TWO-DOORS-2780", "title": "One creation form, two doors: a customer of the bills and of the residents is one customer from the start (off)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780"], "chapters": [], "screens": ["#/infra/electricity/customers", "#/infra/water/customers", "#/tenants/residents"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["The electricity's, the water's and the residents' creation save the customer, his place, his number, his contact and his accounts together or not at all; one account for the meters of a whole floor", "The same customer is asked about before every save, and nobody is joined without an answer; the form shows what will be created before it is saved", "Each side sees its own part only, also in the question; while customers.enabled is off the three routes answer as before"],
 "requirement_ids": ["R-CUSTOMER-TWO-DOORS-2780-1"], "test_ids": ["AT-CUSTOMER-TWO-DOORS-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_doors.py", "smplwise_vms/backend/smplwise/routers/customer_doors.py", "smplwise_vms/backend/smplwise/wire/customer_doors.py", "contracts/examples/customer-two-doors.example.json", "docs/changes/CUSTOMER-TWO-DOORS-2780.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-TWO-DOORS-2780-1", "requirement_ids": ["R-CUSTOMER-TWO-DOORS-2780-1"], "task_ids": ["CUSTOMER-TWO-DOORS-2780"],
 "title": "One creation form behind three routes: whole or nothing, the same-customer question, the preview, the permissions of both sides, the switch off", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_doors_2780.py smplwise_vms/backend/tests/test_customers_2780.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
