# CUSTOMER-ROLE-BUILDING-2810 - "customer management" for a site or a building

Stage 2 of CUSTOMER-ROLE-2800. The role, and each of its two permissions in a custom role, is given for the whole installation, a site or a
building. Whoever holds it for a building reads and changes the customers, units, meters, accounts and bills of that building, and nothing tells
them about another one. No migration. Rules: `services/customer_span.py`, `services/customer_rights.py`, `services/customers.py` (`Reach`).
Tests: `tests/test_customer_role_building_2800.py`, `tests/test_customer_role_routes_2810.py`.

Everything section 1 of `CUSTOMER-ROLE-2800.md` keeps outside the role stays outside: an issued bill is not changed, no customer, account
or issued bill is deleted (a draft can be, as there), and no permission is given. Section 1.4 there (the whole installation only) is replaced by this document.

## 1. What belongs to a building

| Thing | Belongs where |
|---|---|
| Meter | the building of its unit or its floor, today |
| Account | the buildings of all the meters it counts. It is in the caller's part only when **all** of them are |
| Bill | where its account belongs today, also when the bill was made while a meter stood elsewhere |
| Stay of a customer | the building of the unit or the floor |
| Customer | every building he has or had a stay or an account in |

- An account over a meter that was not placed belongs where its customer is, when all his stays and contacts are in one building. Otherwise, like
  an unplaced meter and a customer who was never placed, it belongs to whoever holds the permission for the whole installation, and is not
  blocked in a building of that customer.
- A customer who was not placed yet is shown to whoever created him as well, so that the work can be finished.
- A meter that moves takes its account and its bills along: from that day they belong to the new building.
- A block in a building wins over a permission for the whole installation, and a block on `energy.*` / `water.*` / `tenants.manage` over the role.
- The forms of a new customer and of a new resident offer a meter, and open an account over it, by the building of the meter: the same rule as the
  list of the accounts, whatever else the caller may do with the residents of that building.
- A site is its buildings, also one that is added later. A floor or anything smaller is refused with 422 `scope_not_allowed_for_role`, for an
  allow and for a block.

## 2. A customer who is in two buildings (decided)

The careful rule: what is of the other building is not shown, and nothing that reaches it can be done.

| | Whoever keeps one of the two | Whoever keeps both |
|---|---|---|
| The customer | shown, with the stays, contacts, accounts, bills and sums of this building alone. `elsewhere: true` says that there is more, without a name or a number | everything |
| Name, telephone, email, id number, address | read only | changed |
| Notes (one free text for all his places) | not given: `notes_hidden: true` says that there are some | read and changed |
| Match with the bills, separating it, opening or reopening a customer number, the first day of a stay, "receives bills" of a contact | refused, 403 | allowed |
| A new stay or a contact in this building | allowed | allowed |
| Turnover of the stay in this building, and its undo | allowed when no account counts a meter of both buildings, else 403 | allowed |
| An account that counts meters of both | is nowhere: 404, and in no list or sum | shown |

- **The buttons of the card follow the answer of the server.** "Edit" is there when `may.details` has a field to change: with `name` in it the whole
  form opens, otherwise only what may be changed; on the pages of the water `may.water_details` says it. Whoever reads the bills and keeps no
  customer anywhere (`energy.bills` without `energy.manage`) has the key too, as before: it opens the whole form, read only. "Open an electricity account" is there for
  whoever may change him, and also when he already has a customer number: the number belongs to all his places, an account to this building.
- **The form of his details, electricity and water,** has `can_edit` in the answer (one field, in the list too). When it is false the form is read only and
  has no save, also when it is opened by its address.
- **The notes** are given to whoever keeps all of his buildings. Anybody else reads in their place "There are notes. Only whoever manages all of this
  customer's buildings can see them."
- A stay that is over counts as well: whoever kept the past of a customer has a say in what is written on him today.
- When a customer who leaves has an open account that nobody could place, the preview of the turnover says so before anything is saved
  (`account_unplaced`), without naming it. The account stays open until whoever keeps the whole installation closes it.
- An account that would count a meter twice is refused as always (`account_exists`). When the other account is not the caller's, the refusal
  does not name it.

## 3. The routes

Every route the role opens says how it keeps to the building; `HOW` in `test_customer_role_routes_2810.py` is this table, and a route that is
opened and is not in it fails.

| Word | Meaning |
|---|---|
| id | what the path names is of the caller's buildings, or the answer is the one of an id that does not exist |
| part | lists, counts and sums are of the caller's buildings alone |
| body | what is sent may name the caller's buildings alone; an id of another one is an id of nothing |
| whole | only whoever keeps every building of this customer |
| installation | one for the whole installation, and says nothing of a customer |

### 3.1 Customers

| Route | Decision |
|---|---|
| `GET /customers` | part |
| `POST /customers` | body |
| `GET /customers/{customer_id}` | id, part |
| `PATCH /customers/{customer_id}` | id, whole |
| `GET /customers/overview` | part |
| `GET /customers/units/{unit_id}` | id, part |
| `GET /customers/{customer_id}/parts` | id, part |
| `GET /customers/account-choices` | part |
| `POST /customers/preview` | body |
| `GET /customers/suggestions` | part |
| `POST /customers/suggestions` | body |
| `POST /customers/{customer_id}/billing` | id, whole |
| `POST /customers/{customer_id}/separate` | id, whole |
| `POST /customers/{customer_id}/holdings` | id, body |
| `PATCH /customers/{customer_id}/holdings/{holding_id}` | id, whole |
| `POST /customers/{customer_id}/contacts` | id, body |
| `DELETE /customers/{customer_id}/contacts/{card_id}` | id, body |
| `GET /customers/{customer_id}/turnovers` | id, part |
| `POST /customers/{customer_id}/turnovers/preview` | id, body |
| `POST /customers/{customer_id}/turnovers` | id, body |
| `POST /customers/{customer_id}/turnovers/{turnover_id}/undo` | id |

### 3.2 Electricity

| Route | Decision |
|---|---|
| `GET /energy/customers` | part |
| `GET /energy/customers/{cid}` | id, part |
| `GET /energy/customers/next-number` | installation |
| `POST /energy/customers` | body |
| `PATCH /energy/customers/{cid}` | id, whole |
| `GET /energy/accounts` | part |
| `GET /energy/accounts/{aid}` | id |
| `GET /energy/accounts/{aid}/periods` | id |
| `GET /energy/accounts/{aid}/history` | id |
| `GET /energy/accounts/{aid}/status` | id |
| `POST /energy/accounts` | body |
| `PATCH /energy/accounts/{aid}` | id, body |
| `POST /energy/formula/check` | body |
| `POST /energy/formula/preset` | body |
| `GET /energy/accounts/{aid}/bills` | id |
| `POST /energy/accounts/{aid}/bills` | id |
| `GET /energy/bills` | part |
| `GET /energy/bills/state` | part |
| `GET /energy/bills/{bid}` | id |
| `GET /energy/bills/{bid}/events` | id |
| `GET /energy/bills/{bid}/pdf` | id |
| `POST /energy/bills/{bid}/recalculate` | id |
| `DELETE /energy/bills/{bid}` | id |
| `POST /energy/bills/{bid}/issue` | id |
| `POST /energy/bills/{bid}/sent` | id |
| `GET /energy/billing-settings/logo` | installation |

### 3.3 Water

| Route | Decision |
|---|---|
| `GET /infra/water/status` | installation |
| `GET /infra/water/customers` | part |
| `GET /infra/water/customers/{cid}` | id, part |
| `GET /infra/water/customers/next-number` | installation |
| `POST /infra/water/customers` | body |
| `PATCH /infra/water/customers/{cid}` | id, whole |
| `GET /infra/water/accounts` | part |
| `GET /infra/water/accounts/{aid}` | id |
| `GET /infra/water/accounts/{aid}/status` | id |
| `GET /infra/water/accounts/{aid}/history` | id |
| `POST /infra/water/accounts` | body |
| `PATCH /infra/water/accounts/{aid}` | id, body |
| `POST /infra/water/formula/preset` | body |
| `GET /infra/water/accounts/{aid}/bills` | id |
| `POST /infra/water/accounts/{aid}/bills` | id |
| `GET /infra/water/bills` | part |
| `GET /infra/water/bills/{bid}` | id |
| `GET /infra/water/bills/{bid}/events` | id |
| `GET /infra/water/bills/{bid}/pdf` | id |
| `POST /infra/water/bills/{bid}/recalculate` | id |
| `DELETE /infra/water/bills/{bid}` | id |
| `POST /infra/water/bills/{bid}/issue` | id |
| `POST /infra/water/bills/{bid}/sent` | id |

### 3.4 Closed

| What | Decision |
|---|---|
| `DELETE` of a customer or an account; `paid`, `void`, `correct` of a bill, and every act on the draft of a correction; `GET /energy/auto-runs`; days without a bill | closed, as in stage 1 |
| Tariffs, VAT, the calendar, billing settings, meters, readings, consumption, the meter tree, the control pages, the water settings, events and alerts, `consumption.csv` | closed, as in stage 1 |
| Residents (`/tenants/...`) | what `tenants.view` opens in that building, as before. On a resident's card the mark "receives bills" is told only where the caller reads the bills of the card's building |
| Reports, exports, the audit log, searches of other modules, the bills on the home interface, the messages about drafts | cannot be cut by building for this role: closed |

The sweep in `test_no_read_of_the_application_tells_the_role_about_another_building` asks every read of the application, with ids of the other
building, as three people, and compares: the role opens nothing outside the three families, and adds nothing of the other building.

### 3.5 What is the same for everybody

`next-number` and "this number is taken" go over all the customers, because a customer number is unique in the installation; so are the names of
the tariffs, the logo, whether the water module is on, and how to pay: one text for the whole installation, on every bill. None of them names a customer.

## 4. Known limits

- Give every meter a unit or a floor before the role is given for a building: an unplaced meter is offered to nobody but whoever keeps the whole
  installation, and so is an account over it when its customer is not in one building alone.
- Next numbers are given in order over the whole installation, of customers and of bills, so somebody who opens customers or issues bills can tell
  that others were opened or issued in between.
- The forms that give a role (an Arx user, a user of the home system, a permission of a person or a group) offer the installation, a site and a building for a role
  over the customers (`frontend/src/api/role-scope.ts`, as `GIVEN_FOR` of the server). When another role is picked, the scope stays if the role can be
  given for it, and otherwise the form waits for a choice.
- A mix where an account is read by `energy.view` and may not be changed gets 403 or 404 on a write. Nothing is written in either case.

## 5. For whoever adds a route

A route under `/customers`, `/energy` or `/infra/water` is closed until it is written in `OPENS` (`test_customer_role_2800.py`). One that is opened
has to say in `HOW` how it keeps to the building. In the code:

- the gate of a billing route is `_part(...)`: it asks for the permission and for the account, bill or customer of the path;
- a list or a sum takes the accounts from `Span.accounts(medium, permission)` or `Span.read_accounts(medium)`; `None` means all of them;
- what changes a customer himself asks `Reach.needs_whole(c)`, and what stands in a building `Reach.needs_at(building, permission)`.

## 6. Tests

At `ab886f7796` (the code, over the train of 2.80 at `d30c961aaa`), on the server, unless another place is named. The copy was compared with the commit
file by file before the round.

| What | Result |
|---|---|
| Red first, before the corrections of `ed58ac8014`: the cases of the first review (kept outside the repository) | 10 failed, 8 of them for the reason they were written for; 2 because of the case itself, corrected |
| Red first, the same code: `test_customer_turnover_2780.py` | 1 failed: a water account was left out of a turnover without a word. Corrected |
| Red first, before `e2a35b2dae`: the new tests of the independent review, and its own cases (kept outside the repository) | 5 of the building, 2 of the button and 10 of its cases failed, each for its reason |
| `test_customer_role_routes_2810.py`, `test_customer_role_building_2800.py`, the cases of both reviews | 37, 33 and 49 passed |
| `test_customer_role_2800.py`, `test_customer_role_pages_2800.py`, `test_customer_page_access_2800.py` | 67 passed |
| `test_customer_turnover_2780.py`; `test_customer_doors_2780.py` with `test_customer_corrections_2790.py` | 133 and 113 passed |
| `test_turnover_hour_2800.py`, `test_turnover_hour_beside_2800.py`, `test_turnover_card_2800.py` | 66 passed, 3 skipped |
| `test_customer_parts_2780.py`, `test_customers_2780.py`, `test_customers_2790.py`, `test_customers_speed_2790.py` | 78 passed |
| `test_customer_review_2790.py`, `test_account_customer_change_2790.py`, four files of the permissions | 100 passed |
| Bills of residents (3 files), correction of the customer of a bill | 171 passed |
| Bringing a customer back (3 files), erasing a site, the hour after a restore | 79 passed |
| `test_energy_billing_api.py`, `test_water_billing_s3.py`, `test_bill_hours_2800.py` | 82 passed |
| Payment details, how to pay on the paper, notices (6 files), because `energy_notify.py` was merged by hand | passed |
| `test_page_routes_2770.py`; three files of the page access | 29 passed; 136 passed, 1 skipped |
| `test_get_routes_read_conn.py` | 855 passed |
| Wire drift, ratchet and coverage, `test_docs_settings_2550.py`, `test_error_contract_inventory_2490.py` | 48 passed |
| Generated types, types of the application and of the tests, eslint on the changed files | clean |
| ruff on the server code and the changed tests | clean but for two lines the train has too: an unused import in `customer_turnover.py`, an unused name in `energy_billing.py` |
| Unit specs of the customer, the residents, the hour, the payment details and the languages (11 files) | 187 passed |
| Thirteen screen specs of the customer, the role and the turnover, three sizes | 459 passed, 255 skipped (written for one size) |

At `769d1e2fd6`, before the two merges and the corrections of the independent review, a second ring of 27 more files of bills, water, residents, home
and notices passed (1 skipped), and eight screen specs in three sizes gave 371 passed, 161 skipped (written for one size) and 2 failed. The two:
`customer-approval-2790.spec.ts` "three meters, two without a reading, 360x740", and `customer-turnover-2780.spec.ts` "somebody of the leaving side can
stay, and an account can stay behind". Each failed once, while the server was busy, passed eight times of eight afterwards, and passed in the round above. The
cause was not found.

NOT_RUN: the second ring again on this code, the wide round of the backend and of the screens (after 2.80), the full gate, the build of the add-on, mypy
(not installed there), a real installation, and a look at the screens by eye: nothing is drawn differently, only shown or not.

**The buttons, the form and the notes of a customer of two buildings** (written after the round above, `f3d7c87def`): their new tests of the server passed on a workstation (5 passed).
NOT_RUN: the same tests on the code before, the other tests of the server on this code, the types, the unit and the screen tests. These wait in the queue of the test server.

## 7. The merge with the train of 2.80

Compared with `pilot/TRAIN-2800` at `aef8844e6c`, by a trial merge; nothing was merged. Two files conflict:

- `services/customer_parts.py`: keep the building filter of this row (`{1}` in `_METERS`, `.format(module, only)`, `(eid, *ids)`) and the order of the train: no `ORDER BY` in the statement, and
  `sorted(..., key=lambda r: (name_key(r[0]["display_name"]), r[0]["id"], r[1]))`.
- `services/customer_turnover.py`, the imports: `before_issue` of the train, `INSTALLATION, require` and `placed_meters` of this row, and no `between`, which nothing uses.

CUSTOMER-PHONE-SCOPE-2800 is in that train. Its rule, that a telephone of a resident's card is copied or compared only for whoever sees telephones in that building, holds here too: the one place that
this row added (`customers.Reach`, the details of a card without bills) asks `viewer.sees_phones(building)` for each building. After the merge: `customer_corrections.separate` returns a pair, and
`turnover_card._no_room` gets `reach`. Then `scripts/gen_wire_types.py --check`, and the wide round.

### With the other customers' rows of 2.81

`pilot/CUSTOMERS-MERGE2-2810`, on `3970af4e3d`, has `CUSTOMER-RESTORE-ACCESS-2800`, `RESTORE-KEEPS-REMOVED-2810` and this row, in this order, with the conflicts
resolved. `CUSTOMER-CARD-ONE-REQUEST-2810` is not in it: its one request is the route of a screen that is not approved, so it waits for 2.82. The older
`pilot/CUSTOMERS-MERGE-2810` has both and is not for the train.

2.80 also opened six routes to the role after this row was cut: `before-issue`, `jumps` and `jumps/preview` of a bill, electricity and water. They stand
behind the same gate, and that branch adds them to `HOW`. What is said before an issue may speak of a bill of another
building; there the meter and the days are told, and not the customer, the account or the number (`before_issue.Found.named`, `as_read` for the history of the
bill). Take `services/before_issue.py`, both billing routers, `before-issue-text.ts` and the tests from that branch (`6e3d1f2073`, and the water in `7b92a05cb2`).

## 8. For the register

`management/tasks.json`:

```json
{"id": "CUSTOMER-ROLE-BUILDING-2810", "title": "The role of customer management for a site or a building", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["CUSTOMER-ROLE-2800"], "chapters": [], "screens": [], "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["Whoever holds the role for a building reads and changes the customers, units, meters, accounts and bills of that building alone; An id of another building answers as an id that does not exist; Of a customer of two buildings only the part of this one is shown, and nothing that reaches the other can be done; A route that is opened and does not say how it keeps to a building fails the tests"],
 "requirement_ids": ["R-CUSTOMER-ROLE-BUILDING-2810-1"], "test_ids": ["AT-CUSTOMER-ROLE-BUILDING-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_span.py", "docs/security/HA_IDENTITY_RBAC_HE.md", "docs/changes/CUSTOMER-ROLE-BUILDING-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-ROLE-BUILDING-2810-1", "requirement_ids": ["R-CUSTOMER-ROLE-BUILDING-2810-1"], "task_ids": ["CUSTOMER-ROLE-BUILDING-2810"],
 "title": "The role of customer management for one building: every route, a customer of two buildings, a mix of permissions", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_role_building_2800.py smplwise_vms/backend/tests/test_customer_role_routes_2810.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

`CUSTOMER-ROLE-MIXED-RIGHTS-2810` is registered already; its status may go to REVIEW with `docs/changes/CUSTOMER-ROLE-MIXED-RIGHTS-2810.md`.
