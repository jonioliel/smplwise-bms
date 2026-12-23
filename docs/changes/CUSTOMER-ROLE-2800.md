# CUSTOMER-ROLE-2800 - the built-in role "customer management"

A person who keeps the customers - the residents' side and the electricity and water side together - and nothing else of the installation.
Base: CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780, CUSTOMER-FIXUPS-2790. No migration.
Rules: `services/customer_rights.py`. Tests: `tests/test_customer_role_2800.py`.

Two stages. **Stage 1 (this document):** the role for the whole installation. **Stage 2:** the role for one building; until it is in, the
server refuses to give the role for less than the whole installation.

## 1. The rules

### 1.1 Two permissions and one role

| | |
|---|---|
| `customers.manage` | customers with their places and contacts, the match with a resident, the turnover and its undo, electricity and water accounts |
| `customers.bills` | amounts, and a bill until it was sent: draft, recalculate, delete a draft, issue, mark as sent, the PDF |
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
| Meters, readings, manual readings | the same; the form of an account gets the names of the meters, and the check of its formula says whether it can be computed, without what was counted (`preview` null) |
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

### 1.4 The whole installation

A role with one of the two permissions is given for the whole installation only: 422 `scope_not_allowed_for_role` for a site, a building, a
floor or anything smaller, for an allow and for a block alike, for the built-in role and for a custom one. A custom role that is already given
for less cannot take one of the two in.

## 2. The screens

- Electricity and water: the pages of accounts, bills and customers open for the role; the meters, the usage, the alerts and the settings do
  not. The tab opens on the first page that is allowed.
- The form of an account shows the tariffs by name, without "new tariff" and without automatic issue.
- The card of a customer: what the last bill counted instead of the chart of the meters, and the name of a meter leads nowhere.
- The residents' screen: the customer beside the unit, with the turnover. The residents' telephones and their file stay closed.
- The roles screen: one sentence under the name of the role.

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
