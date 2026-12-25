# CUSTOMER-ROLE-2800 - the built-in role "customer management"

A person who keeps the customers - the residents' side and the electricity and water side together - and nothing else of the installation.
Base: CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780, CUSTOMER-FIXUPS-2790, BILLS-PAGE-ACCESS-2800. No migration.
Rules: `services/customer_rights.py`. Tests: `tests/test_customer_role_2800.py`, `tests/test_customer_role_pages_2800.py`.

Two stages. **Stage 1 (this document):** the role for the whole installation. **Stage 2, `CUSTOMER-ROLE-BUILDING-2810.md`:** the role for a site or a building.
With it section 1.4 below is no longer in force.

## 1. The rules

### 1.1 Two permissions and one role

| | |
|---|---|
| `customers.manage` | customers with their places and contacts, the match with a resident, the turnover and its undo, electricity and water accounts |
| `customers.bills` | amounts, and a bill until it was sent: draft, recalculate, take a false jump of a meter off it (BILL-JUMP-REMOVE-2800), delete a draft, issue, mark as sent, the PDF |
| role `customers_manager` ("ניהול לקוחות", "Customer management") | the two, and `tenants.view` |

- Both are sensitive: a custom role carries them only when they are named. No other built-in role holds them, the system administrator's
  included; whoever holds `energy.manage`, `water.manage`, `tenants.manage`, `energy.bills` or `water.bills` keeps exactly what they had.
- After an update nobody holds the role until somebody gives it. It is not in the default list of roles that can be delegated.
- A route asks for the permission it always asked for; `customer_rights.INSTEAD` names the one that opens it as well. **A route that is not
  decided stays closed**: the new permissions open nothing by themselves. The refusal, and its line in the log, name the old permission.
- The residents' side of a customer (contacts, match, separate, turnover) asks for `tenants.manage` in the building, or for
  `customers.manage` together with seeing the residents of that building.

### 1.2 What stays outside

| Outside | Where it stays |
|---|---|
| Marking a bill as paid, voiding and correcting an issued bill, and the draft of a correction whatever is done to it | `energy.bills`, `water.bills` |
| Deleting a customer or an account | `energy.manage`, `water.manage` |
| Automatic issue of an account | the same; an account that issues by itself already can be edited and can be stopped, and one that was stopped goes on with drafts |
| Tariffs, VAT, the calendar, the billing settings | the same; the form of an account gets the names of the tariffs |
| Meters, readings, manual readings | the same; the form of an account gets the names of the meters, and the check of its formula says whether it can be computed, without what was counted (`preview` null). One value is shown: the last reading of each meter of the place chosen for a customer, where an account is opened over them |
| Residents: registering a new one (at both doors of a new customer), telephones, files, payments, messages, inquiries, structure | the `tenants.*` permissions |
| Settings, roles, users, cameras, recordings, doors | not touched |

- The next customer's account after a turnover by this role starts with drafts, also when the account before it issued by itself. The preview
  says so. A missing reading is said in the preview, and typing one is not offered: whoever keeps the meters does it.
- What a tariff costs is not in the answer of an account for this role either: its tariff is `id`, `name` and `kind` (`customer_rights.by_name`). A bill
  shows the price it was worked out with, as the customer gets it.
- A bill's `actions` hold only what the caller may do, so the screen draws no button that would be refused. So does `can_contact` in the preview
  of a new customer: true only for whoever may register a resident there. A resident who is registered already is linked by this role.
- A block wins: somebody who was blocked from a permission does not get it back from what stands instead of it, in the installation or, for
  `tenants.manage`, in the building. Each permission is judged by itself.
- While the customers are switched off (`customers.enabled`) the two permissions open nothing, in the electricity and the water too, and their
  tabs are not offered to the role.

### 1.3 `GET /customers/account-choices?medium=electricity|water`

What an account is made of, by name: `tariffs: [{id, name}]`, `meters: [{id, name}]`. Asks for `energy.manage` / `water.manage`, or
`customers.manage`. No prices, no readings, no source of a meter: the form needs none of them. 404 for the water while its module is off.

### 1.4 The whole installation (2.80; replaced by CUSTOMER-ROLE-BUILDING-2810)

A role with one of the two permissions is given for the whole installation only: 422 `scope_not_allowed_for_role` for a site, a building, a
floor or anything smaller, for an allow and for a block alike, for the built-in role and for a custom one. A custom role that is already given
for less cannot take one of the two in.

### 1.5 The pages a person was limited to

The permission first, and then the page (PAGE-ACCESS-2770, BILLS-PAGE-ACCESS-2800): `Reach.holds` and `Reach.needs` ask for the permission, or for
what stands instead of it, and for an open page of the bills. With the pages of the bills closed the role sees no amount, no meter and no usage
on a customer's card, and a write that belongs to the bills is refused. The electricity and the water are asked apart: while the pages of one of them
are open, the places and the people of a customer are still kept by the role. With the pages of both closed the two permissions are withdrawn with
them, like every permission whose pages are all closed (`page_access.Choice.withdrawn`): what is left is `tenants.view`, and nothing is changed.

The same holds on every route of the electricity and the water, whichever other page a route is served to as well: one of the two permissions
stands instead of `energy.*` or `water.*` only while a page of the bills of that utility is open to the person (`customer_rights.instead`). Whoever
holds the permission itself is not asked this. `test_a_closed_utility_is_closed_on_every_route_of_it` goes over the application's own routes.

The role has no page of the meters. What it reads of them on a card, their names and what the last bill counted, goes by the pages of the bills
(`Reach.reads_use`). Whoever holds `energy.view` or `water.view` goes by the pages of the meters, as before.

## 2. The screens

- Electricity and water: the pages of accounts, bills and customers open for the role; the meters, the usage, the alerts and the settings do
  not. The tab opens on the first page that is allowed.
- The form of an account shows the tariffs by name, without "new tariff" and without automatic issue.
- The card of a customer: what the last bill counted instead of the chart of the meters, and the name of a meter leads nowhere.
- The residents' screen: the customer beside the unit, with the turnover. The residents' telephones and their file stay closed.
- The roles screen: two sentences under the name of the role: what it opens, and what is left of it when all the pages of the bills are closed.

## 3. For whoever adds a route

`test_every_route_is_decided_here` goes over the application's own routes under `/customers`, `/energy` and `/infra/water`. A new one is
closed to the role, and the test fails until it is written in the table `OPENS` as open (with which of the two) or as closed. To open one,
ask with `customer_rights.need` / `has` (or `Reach.needs` / `holds` inside the customers' services) instead of `rbac.require`.
`before_customer_role_2800.json` is what 14 kinds of people got from each of these routes before the role was there;
`test_nobody_else_gets_more_or_less_than_before` compares.

## 4. Limits

- The role is given by a system administrator. Whoever manages users without holding the two permissions cannot give it, as with every sensitive
  permission, and it is not in the list of roles that may be handed on.
- A person who holds `energy.manage` and the like beside the role keeps everything these open.
- "Paid", void and a correction of a bill are asked of whoever holds `energy.bills` / `water.bills`. To open one of them to the role: take it out of
  `ISSUED_ACTS` and ask with `rights.need` in its route (services/customer_rights.py), and move the route in `OPENS`.

## 5. Tests

State of 2026-12-23, evening. Three heads: `b78ccdc97` (the screens and the scripts), `60b958ace` (the last change of a permission) and `a51fef79b` (texts, the guide and the test of
the text). Each row says at which of them it was run.

| What | Where | Result |
|---|---|---|
| `gen_wire_types.py --check`, `i18n_missing_keys.mjs`, `tsc -p tsconfig.json`, `tsc -p tsconfig.tests.json`, eslint on the changed screens, `vite build` | server, `b78ccdc97` | passed |
| unit specs of the pages, the customers, electricity, water, the meters, the menu and the translations | server, `b78ccdc97` | 382 passed |
| `customer-role-2800.spec.ts`: Hebrew and English, desktop, tablet and phone | server, `b78ccdc97` | 30 passed |
| the pages, the permissions and the contracts, 53 files | server, by the independent reviewer, `b78ccdc97` | 1,954 passed, 1 skipped |
| `test_customer_role_2800.py` 43, `test_customer_role_pages_2800.py` 9, `test_customer_page_access_2800.py` 7, `test_customers_speed_2790.py` 17, `test_page_routes_2770.py` 27, `test_page_access_2770.py` 94 | workstation, `60b958ace` | 197 passed, 1 skipped |
| the customers, the roles, the pages, the reviewer's own tests of the role and the permissions of the residents, 34 files | server, by the independent reviewer, `60b958ace` | 1,047 passed, 2 skipped, 1 failed (1) |
| the bills, electricity and water, 22 files | server, by the independent reviewer, `60b958ace` | 442 passed, 1 skipped |
| the permissions, the contracts and the residents, 71 files | server, by the independent reviewer, `60b958ace` | 1,327 passed, 1 failed (2) |
| the permissions, the contracts and the residents, the other 25 files | server, by the independent reviewer, `a51fef79b` | 772 passed, 1 skipped |
| `test_customer_role_2800.py` 43, `test_customer_role_pages_2800.py` 9, `test_docs_settings_2550.py` 12 | server, by the independent reviewer, `a51fef79b` | 64 passed |
| `test_get_routes_read_conn.py` | server, by the independent reviewer, `a51fef79b` | 849 passed (3) |

1. `test_tenants_android_2690.py::test_no_key_or_package_is_tracked` asks git which files are tracked, and the reviewer's copy is not a git repository.
2. `test_tenants_board_2690.py::test_no_other_server_module_reads_the_site_kind` was corrected in 2.79.0 (`c6c8ab271`, a change of the test alone), which is not in the base of this branch.
3. An earlier run at `60b958ace` had 242 failures, all of them `database or disk is full`: the temporary storage of the server was full. Not a result of the code.

The independent reviewer read `60b958ace` and `a51fef79b` in full and approved the merge at `a51fef79b`. The reviewer's own tests of the role ran at `60b958ace` only; the one
difference in the code of the server after it is the text of the role in `rbac_text.py`. The commit after `a51fef79b` changes documents only; `test_docs_settings_2550.py` was run on it on the
workstation, 12 passed.

NOT_RUN at `60b958ace` and later: the front end (nothing in it changed after `b78ccdc97`). NOT_RUN at all: a real installation, and the full gate, which runs on the merged train.

## 6. For the register

`management/tasks.json`:

```json
{"id": "CUSTOMER-ROLE-2800", "title": "The built-in role \"customer management\": customers, matching, turnover, accounts and bills, for the whole installation", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780", "CUSTOMER-TWO-DOORS-2780", "CUSTOMER-TURNOVER-2780", "CUSTOMER-FIXUPS-2790"], "chapters": [],
 "screens": ["#/infra/electricity/accounts", "#/infra/electricity/customers", "#/infra/water/accounts", "#/infra/water/customers", "#/tenants/residents"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["The role opens the routes of the table and no other; a new route is closed until it is decided", "Nobody holds it after an update, and nobody else gets more or less than before", "Paid, void, corrections, automatic issue, tariffs, meters, new residents and settings stay with whoever held them", "It is given for the whole installation; less is refused with a sentence"],
 "requirement_ids": ["R-CUSTOMER-ROLE-2800-1"], "test_ids": ["AT-CUSTOMER-ROLE-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_rights.py", "docs/security/HA_IDENTITY_RBAC_HE.md", "docs/changes/CUSTOMER-ROLE-2800.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-ROLE-2800-1", "requirement_ids": ["R-CUSTOMER-ROLE-2800-1"], "task_ids": ["CUSTOMER-ROLE-2800"],
 "title": "The role \"customer management\": every route, what stays outside, who else is not touched, and its screens", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_role_2800.py", "npx playwright test tests/customer-role-2800.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
