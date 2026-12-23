# CUSTOMER-REVIEW-2790 - a customer lets go of a place when the place, or the customer, goes

Behind `customers.enabled` (off). Base: CUSTOMERS-2790 and CUSTOMER-FIXUPS-2790. No migration.
Rules: `services/customer_places.py`, `services/customers.py`. Tests: `tests/test_customer_review_2790.py`, `tests/test_hours_of_meters_2790.py`,
`frontend/tests/customer-review-2790.spec.ts`, `frontend/tests/customer-review-structure-2790.spec.ts`.

## 1. The rules

A stay that ends by one of the rules below ends yesterday, so the place is free today. One that would have begun today or later is taken
away: it never was.

### 1.1 The billing customer is removed

`DELETE /energy/customers/{id}` and `DELETE /infra/water/customers/{id}` (refused, as before, while he has an account):

- his stays end, and he is no longer in the lists, in the parts of a place and in the question "is it the same customer?". His card still
  opens at its address, with the places and the days that were;
- where residents who live there are registered with him, and the residents are in use, he stays their customer, with his places, his
  telephone and his mail. When he gets bills again (from the card, or from the creation form) he has the number he had, beside his old bills.

What a match with the residents had kept aside (`before_bills`) goes by the same rule: of a customer who stays theirs only the name, the
telephone and the mail are left, of the others nothing. From a number that was removed there is nothing to separate (`may.separate`, and 409
`customer_nothing_to_separate`).

The log of the removal has `stays_ended`. The question before the removal says it.

### 1.2 Two units become one

`POST /tenants/units/{id}/merge`:

- the customer of the unit that closes holds it until yesterday, and the unit that stays from today. A stay that begins later goes over whole;
- one customer in both units: his stay in the unit that stays goes on, and is made longer when the other one was longer;
- two different customers on the same days: 409 `tenants_merge_customers`, `details`: `units` (two names) and `customers` (the names of each).
  One of the stays is ended first, or the customer is replaced (the turnover);
- a customer of the whole floor holds both already and stays as he is. When his part joins a unit of another floor he gets that unit too.

Whoever merges a unit that has a customer needs the right to change the customers of the place, beside the structure.

### 1.3 A unit is removed

`DELETE /tenants/units/{id}`:

- a unit with a customer: 409 `tenants_unit_held` with the name (`details`: `unit`, `unit_name`, `customers`). The same request with
  `customer_leaves=true` removes it and ends the stay. Also with `move_to`: the residents move, the customer does not;
- while usage is counted for him there (a meter that is not paused, or an account): 409 `customer_turnover_needed`, as when the last day is
  written in the card. The last day asks for a last reading, and the turnover takes it;
- the quick start and the copy of a floor leave such a unit in place, as they do with a unit that has cards (`blocked`).

While the customers are switched off nobody is asked, and no stay is left on a unit that is gone.

### 1.4 Who keeps the details of a customer

The details of a customer are kept by the buildings where he holds a place, now or later. After he left all of them, by the last one. Every
building he was in keeps his name and the days he was there.

### 1.5 A backup from before the unit types

A restored archive that does not know the types of the units gets them as migration 0264 gives them, after its floors and its settings are
back. In a restore that merges, only the units the archive brought are touched.

### 1.6 The form of a new customer

- A save waits for the answer about what is chosen, so the account and the contact the form shows are the ones that are saved. When the answer
  does not come the form says so and saves nothing.
- "Is it the same customer?": "no, another customer" is about who is shown. With more than one the next one is shown, and only after the last
  one is it the answer about all of them. The question closes when the page behind it is left.
- An account from a day in the past: the form says which days are over already, because the automatic run makes no bill for them
  (`accounts[].by_hand` of `POST /customers/preview`: `from`, `to`, both included).

### 1.7 The hours of several meters

`EnergyStore.hours` answers each meter by itself. The chart of the electricity compares the main meter with the units; the chart of the water
adds up what its meters measured, and an hour in which none of them was read stays empty (`tests/test_hours_of_meters_2790.py`).

## 2. Limits

- The turnover still refuses a customer whose number was closed (409 `customer_closed`).
- A unit marked vacant while a customer holds it stays held.

## 3. Tests

@@RESULTS@@

## 4. Register rows

`management/tasks.json`:

```json
{"id": "CUSTOMER-REVIEW-2790", "title": "A customer lets go of a place when the place, or the customer, goes; the creation form saves what it shows (off)", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMERS-2790", "CUSTOMER-FIXUPS-2790", "UNIT-TYPES-2780"], "chapters": [], "screens": ["#/infra/electricity/customers", "#/infra/water/customers", "#/tenants/structure"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["Removing the billing customer ends his stays and takes him off the lists; where his residents live he stays their customer, and bills again have the same number", "Merging two units carries the customer over and refuses two different ones; removing a unit that has a customer asks with his name first, and nothing is left on a unit that is gone", "His details are kept by the buildings where he holds a place; an older backup gets the unit types as the migration gives them", "The creation form waits for the answer it shows, asks about everybody who may be the same customer, and says which days wait for a bill made by hand"],
 "requirement_ids": ["R-CUSTOMER-REVIEW-2790-1"], "test_ids": ["AT-CUSTOMER-REVIEW-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_places.py", "smplwise_vms/backend/smplwise/services/tenants/structure.py", "frontend/src/tenants/tenants-structure.ts", "frontend/src/customer-card/create-dialog.ts", "frontend/src/customer-card/same-dialog.ts", "docs/changes/CUSTOMER-REVIEW-2790.md"],
 "evidence": ["docs/design/evidence/CUSTOMER-REVIEW-2790"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-REVIEW-2790-1", "requirement_ids": ["R-CUSTOMER-REVIEW-2790-1"], "task_ids": ["CUSTOMER-REVIEW-2790"],
 "title": "What becomes of a stay when the customer, the unit or the backup it stands on goes; the creation form and the structure screen", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_review_2790.py", "npx playwright test tests/customer-review-2790.spec.ts tests/customer-review-structure-2790.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
