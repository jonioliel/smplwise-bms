# ELEC-ONE-PLACE-2780 - everything new in the electricity screens joins what is there

## State and next step

- **State:** the inventory and the permanent spec are green on 2.77.0 and on the merge of the meters alone (`pilot/ELEC-METERS-2780`); the runs are in
  section 6. Branch `pilot/ELEC-ONE-PLACE-2780`, cut from `pilot/TRAIN-2770` at `41c165cc5`.
- **Next step:** the same spec on the merge of all eight rows (`pilot/ELEC-MERGE-2780`).

No migration, no new route, no permission changed. All data in the spec is invented; no site and no device was touched.

## 1. The rule

2.78 brings meter control, the easy connection of meters, the customer card, the turnover of a tenant and the types of units. The owner asked
that all of it joins the electricity screens of today: no ability disappears, and nothing is built a second time.

- **The ledger** is `frontend/tests/helpers/elec-abilities-2780.ts`: one row for each ability of today, with its screen, its permission and its place
  in the code. Section 2 is the same table.
- **The claim** is `frontend/tests/elec-existing-abilities-2780.spec.ts`: each row is claimed once, at a desktop, a tablet and a phone. A lost
  ability is reported by its row, and the claims after it still run. The spec also fails when a row has no claim, or is not in this note.
- **A move** is allowed, a loss is not: an ability that lives elsewhere now gets `moved` in its row - where to, the control of the *same* screen that
  leads there, and why - and appears in section 3. The spec looks on the old screen first and then follows that control.

What only one size shows is claimed for that size: the rows of a phone, the choice between a table and cards (a desktop and a tablet), the
columns that a narrow table leaves out.

## 2. What the screens can do today

<!-- table -->

### Electricity (the frame)

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EN-01 | Electricity is a tab of Infrastructure and opens on the meters | `energy.view` | `shell/nav.ts, screens/infra-electricity.ts` |
| EN-02 | One row of pages holds meters, accounts, bills and customers, and is a section of the tab settings (`infra.electricity`) | `energy.view` | `shell/nav.ts` |
| EN-03 | Without the bills permission the bills and the customers are not in the row, and their address says that the permission is missing | `energy.view` | `screens/infra-electricity.ts` |
| EN-04 | An address opens its page, account, bill, customer or meter directly | `energy.view` | `electricity/elec-routes.ts` |

### Meters

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EM-01 | Four figures over the list: today, month to date, meters that report, meters that do not | `energy.view` | `screens/electricity/page-meters.ts` |
| EM-02 | A table with the name, area and floor, reading, today, month to date, state and accounts of each meter | `energy.view` | `screens/electricity/page-meters.ts` |
| EM-03 | Cards in place of the table, and the choice is remembered | `energy.view` | `screens/meters-page-base.ts` |
| EM-04 | A phone shows the meters as rows with the reading, today and the state | `energy.view` | `screens/electricity/page-meters.ts` |
| EM-05 | Search by the name of a meter, its sensor or its area; nothing found says so | `energy.view` | `screens/meters-page-base.ts` |
| EM-06 | The areas by floor, with a count, narrow the list (a tree on a wide screen, a menu on a narrow one) | `energy.view` | `screens/meters-page-base.ts` |
| EM-07 | On a site of several buildings a building filter narrows the list | `energy.view` | `screens/meters-page-base.ts` |
| EM-08 | A meter opens from its row, by a click and by the keyboard, and the address keeps it | `energy.view` | `screens/meters-page-base.ts` |
| EM-09 | A meter that does not report says since when | `energy.view` | `screens/electricity/page-meters.ts` |
| EM-10 | The name of the sensor stands under a name that was given by hand | `energy.view` | `electricity/meter-name.ts` |
| EM-11 | Add meters: a sensor is chosen by hand, with a search and the areas (moved, section 3) | `energy.manage` | `electricity/meter-picker.ts` |
| EM-12 | Add meters: a sensor that cannot be a meter is refused with the reason (moved, section 3) | `energy.manage` | `electricity/meter-picker.ts` |
| EM-13 | Add meters: several at once, a name for each, and a name that is taken is refused (moved, section 3) | `energy.manage` | `screens/electricity/page-meters.ts` |
| EM-14 | Without the manage permission nothing is offered for adding | `energy.view` | `screens/electricity/page-meters.ts` |
| EM-15 | An empty list and a failed one say so, and a failed one can be tried again | `energy.view` | `screens/meters-page-base.ts` |

### Meter card

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EC-01 | State, area and floor, current reading, last report, unit and the accounts that use the meter | `energy.view` | `electricity/meter-card.ts` |
| EC-02 | The consumption chart: 24 hours, 30 days, 12 months | `energy.view` | `electricity/meter-card.ts` |
| EC-03 | The lives of the counter: since when, the opening reading, the active one | `energy.view` | `electricity/meter-card.ts` |
| EC-04 | The manual readings and the calibrations, and what each of them did | `energy.view` | `electricity/meter-readings.ts` |
| EC-05 | Add a manual reading: time, value, note, and what it will do before it is saved | `energy.manage` | `electricity/meter-card.ts` |
| EC-06 | Undo a manual reading | `energy.manage` | `electricity/meter-readings.ts` |
| EC-07 | Calibrate: from a date, a factor and an offset, and what it will do before it is saved | `energy.manage` | `electricity/meter-card.ts` |
| EC-08 | Replace the meter: the closing and the opening reading, a note, and what it will do before it is saved | `energy.manage` | `electricity/meter-card.ts` |
| EC-09 | Pause the meter and resume it | `energy.manage` | `electricity/meter-card.ts` |
| EC-10 | Rename the meter; a name that is taken is refused | `energy.manage` | `electricity/meter-card.ts` |
| EC-11 | Remove the meter, after a question | `energy.manage` | `electricity/meter-card.ts` |
| EC-12 | Without the manage permission the card shows everything and offers no action | `energy.view` | `electricity/meter-card.ts` |

### Accounts

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EA-01 | The accounts with the customer, the formula, the period, the consumption and the state | `energy.view` | `electricity/elec-account-list.ts` |
| EA-02 | The amount so far and the last bill, only with the bills permission | `energy.bills` | `electricity/elec-account-list.ts` |
| EA-03 | Search by account or customer; nothing found says so | `energy.view` | `electricity/elec-account-list.ts` |
| EA-04 | Cards in place of the table (a desktop and a tablet) | `energy.view` | `electricity/elec-account-list.ts` |
| EA-05 | An account whose meter does not report is marked | `energy.view` | `electricity/elec-account-list.ts` |
| EA-06 | A new account | `energy.manage` | `electricity/elec-account-list.ts` |
| EA-07 | An account opens from its row | `energy.view` | `electricity/elec-account-list.ts` |

### Account

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EP-01 | Three parts: state, consumption history, bills | `energy.view` | `electricity/elec-account-page.ts` |
| EP-02 | Four figures: consumption in the period, the day of the period, the forecast, and the amount so far (the daily average without the bills permission) | `energy.view` | `electricity/elec-account-page.ts` |
| EP-03 | The working of the formula, meter by meter: opening and current reading, consumption, share, charge and the total | `energy.view` | `electricity/elec-account-page.ts` |
| EP-04 | A meter that does not report is said on the account | `energy.view` | `electricity/elec-account-page.ts` |
| EP-05 | The customer, with a way to the customer card | `energy.bills` | `electricity/elec-account-page.ts` |
| EP-06 | The price of the account, before and with VAT | `energy.bills` | `electricity/elec-account-page.ts` |
| EP-07 | The next bill | `energy.view` | `electricity/elec-account-page.ts` |
| EP-08 | History: a chart of 12 or 24 periods and a table with the bill of each | `energy.view` | `electricity/elec-account-page.ts, electricity/elec-chart.ts` |
| EP-09 | The bills of the account | `energy.bills` | `electricity/elec-account-page.ts` |
| EP-10 | Make a bill: the last period, the current one, or a range of dates | `energy.bills` | `electricity/elec-bill-create.ts` |
| EP-11 | Edit the account | `energy.manage` | `electricity/elec-account-page.ts` |
| EP-12 | Without the bills permission there is no money anywhere on the account | `energy.view` | `electricity/elec-account-page.ts` |

### Account wizard

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EW-01 | Six steps: meters, formula, price and VAT, billing period, customer card, summary | `energy.manage` | `electricity/elec-wizard.ts` |
| EW-02 | Choose meters, with a search | `energy.manage` | `electricity/elec-wizard.ts` |
| EW-03 | The formula: ready ones, or built from meters, numbers and signs, with a sentence and a worked example | `energy.manage` | `electricity/elec-formula-editor.ts` |
| EW-04 | Choose a price, or make a new one on the spot | `energy.manage` | `electricity/elec-wizard.ts` |
| EW-05 | The billing period and the day it starts, with the coming periods | `energy.manage` | `electricity/elec-wizard.ts` |
| EW-06 | A new customer, or one that exists found by a search | `energy.manage` | `electricity/elec-wizard.ts` |
| EW-07 | The name, a summary, and how bills are made | `energy.manage` | `electricity/elec-wizard.ts` |
| EW-08 | An existing account is edited in the same steps | `energy.manage` | `electricity/elec-wizard.ts` |

### Bills

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EB-01 | The bills with the number, account, period, amount and state | `energy.bills` | `electricity/elec-bills-table.ts` |
| EB-02 | Narrow by state, with a count for each | `energy.bills` | `electricity/elec-bills-list.ts` |
| EB-03 | Narrow by month | `energy.bills` | `electricity/elec-bills-list.ts` |
| EB-04 | Search by number or customer; nothing found says so | `energy.bills` | `electricity/elec-bills-list.ts` |
| EB-05 | A bill opens from its row | `energy.bills` | `electricity/elec-bills-table.ts` |

### Bill

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| ED-01 | The paper of the bill: number, customer, period, readings, total | `energy.bills` | `electricity/elec-bill-paper.ts` |
| ED-02 | Issue a draft, after a question | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-03 | Work a draft out again | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-04 | Delete a draft, after a question | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-05 | Correct the opening reading of a draft | `energy.manage` | `electricity/elec-bill-page.ts` |
| ED-06 | Mark as sent: how and when | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-07 | Mark as paid: how, when and a reference | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-08 | Correct an issued bill, with a reason | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-09 | Void a bill, with a reason | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-10 | The PDF of the bill; when it cannot be made the bill says so and it can be tried again | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-11 | The log of the bill, and a way to its account | `energy.bills` | `electricity/elec-bill-page.ts` |
| ED-12 | A time-of-use bill shows its split and its days | `energy.bills` | `electricity/elec-bill-page.ts, electricity/elec-tou.ts` |

### Customers

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| EK-01 | The customers with the number, telephone, email and how many accounts | `energy.bills` | `electricity/elec-customers.ts` |
| EK-02 | Search; nothing found says so | `energy.bills` | `electricity/elec-customers.ts` |
| EK-03 | A new customer | `energy.manage` | `electricity/elec-customers.ts` |
| EK-04 | The card: name, number, tax number, address, telephone, email, notes | `energy.bills` | `components/customer-form.ts` |
| EK-05 | Save the card; a missing name and a wrong email are said beside the field | `energy.manage` | `electricity/elec-customers.ts` |
| EK-06 | The accounts and the last bills of the customer, each with a way to it | `energy.bills` | `electricity/elec-customers.ts` |
| EK-07 | Delete a customer, after a question | `energy.manage` | `electricity/elec-customers.ts` |
| EK-08 | Without the manage permission the card is read only | `energy.bills` | `electricity/elec-customers.ts` |

### Settings: prices, calendar, business, retention

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| ES-01 | The prices and what each was over time; a new price and an update of one | `energy.manage` | `electricity/elec-settings.ts` |
| ES-02 | A time-of-use price | `energy.manage` | `electricity/elec-tou-editor.ts` |
| ES-03 | VAT: the rate now, a new rate from a date, the past ones | `energy.manage` | `electricity/elec-settings.ts` |
| ES-04 | How prices are typed by default: before or with VAT | `energy.manage` | `electricity/elec-settings.ts` |
| ES-05 | The time-of-use calendar of a year: the kind of a day is changed, added and restored | `energy.manage` | `electricity/elec-settings-calendar.ts` |
| ES-06 | The business on the bill: details, logo, colour, numbering, terms, with a preview | `energy.manage` | `electricity/elec-settings.ts` |
| ES-07 | How long the readings are kept, and what that takes | `system.configure` (drafts: energy.manage) | `screens/electricity/settings-retention.ts` |

### Water (the frame)

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WN-01 | Water is a tab of Infrastructure; its row holds meters, consumption, alerts, accounts, bills, customers and settings (`infra.water`) | `water.view` | `shell/nav.ts, screens/infra-water.ts` |
| WN-02 | The bills, the customers and the settings are in the row only for who may use them | `water.view` | `screens/infra-water.ts` |
| WN-03 | The number of open alerts stands on the tab of the alerts | `water.view` | `screens/infra-water.ts` |

### Water: meters

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WM-01 | Four figures: today, month to date, meters that report, suspected leaks | `water.view` | `screens/water/page-meters.ts` |
| WM-02 | The meters with the area, reading, today, month to date and state (a table, cards, or rows on a phone) | `water.view` | `screens/water/page-meters.ts` |
| WM-03 | Search, and the areas by floor | `water.view` | `screens/meters-page-base.ts` |
| WM-04 | Add meters: search the sensors, a name and a kind for each | `water.manage` | `screens/water/page-meters.ts` |
| WM-05 | Without the manage permission nothing is offered for adding | `water.view` | `screens/water/page-meters.ts` |

### Water: meter card

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WC-01 | State, area, reading, last report, kind and the night flow | `water.view` | `water/meter-card.ts` |
| WC-02 | The consumption chart in three ranges | `water.view` | `water/meter-card.ts` |
| WC-03 | The open alerts of the meter, each with "handled" and "remind me later" | `water.ack` | `water/meter-card.ts` |
| WC-04 | The lives of the counter and the manual readings; add a reading and undo one | `water.manage` | `water/meter-card.ts` |
| WC-05 | Rename, replace, pause and remove | `water.manage` | `water/meter-card.ts` |
| WC-06 | Without the manage permission the card offers none of them | `water.view` | `water/meter-card.ts` |

### Water: consumption

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WU-01 | Today, 7 days, 30 days or the previous month: total, against the time before, daily average, night flow | `water.view` | `screens/water/page-usage.ts` |
| WU-02 | A chart, and the consumption meter by meter | `water.view` | `screens/water/page-usage.ts` |
| WU-03 | Export to a file | `water.view` | `screens/water/page-usage.ts` |

### Water: alerts

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WL-01 | The open alerts or all of them, with the figures over them | `water.view` | `screens/water/page-alerts.ts` |
| WL-02 | "Handled" on an alert | `water.ack` | `screens/water/page-alerts.ts` |
| WL-03 | The meter of an alert opens from it | `water.view` | `screens/water/page-alerts.ts` |
| WL-04 | Export to a file | `water.view` | `screens/water/page-alerts.ts` |

### Water: accounts

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WA-01 | The accounts, with a search | `water.view` | `screens/water/page-accounts.ts` |
| WA-02 | An account: its meters, history and bills | `water.view` | `screens/water/page-accounts.ts` |
| WA-03 | Make a bill | `water.bills` | `screens/water/page-accounts.ts` |
| WA-04 | A new account and an edit: meters added and taken off, and a share of the loss | `water.manage` | `screens/water/page-accounts.ts` |

### Water: bills

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WB-01 | The bills with four figures, narrowed by state and by a search | `water.bills` | `screens/water/page-bills.ts` |
| WB-02 | Export to a file | `water.bills` | `screens/water/page-bills.ts` |
| WB-03 | A bill: its paper, its actions and its log | `water.bills` | `screens/water/page-bills.ts` |

### Water: customers

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WK-01 | The customers, with a search, and a new customer | `water.bills` | `screens/water/page-customers.ts` |
| WK-02 | The card of a customer with the accounts, saved and deleted | `water.manage` | `screens/water/page-customers.ts` |

### Water: settings

| Row | Ability | Permission | Code (frontend/src) |
|---|---|---|---|
| WS-01 | The prices and a new version of one | `water.manage` | `screens/water/page-settings.ts` |
| WS-02 | The rules of the leak alerts, and how long an alert can wait | `system.configure` | `screens/water/page-settings.ts` |
| WS-03 | How long the log of the alerts is kept | `water.manage` | `screens/water/page-settings.ts` |

<!-- /table -->

## 3. Moves

<!-- moves -->

| Row | From | To | How it is reached from the same screen | Why |
|---|---|---|---|---|
| EM-11 | Meters | Choose by hand, on the first step of connecting meters | `[data-connect-manual]` | The system finds the meters by itself, so choosing a sensor by hand is the second way and not the first. One click more. |
| EM-12 | Meters | Choose by hand, on the first step of connecting meters | `[data-connect-manual]` | The system finds the meters by itself, so choosing a sensor by hand is the second way and not the first. One click more. |
| EM-13 | Meters | Choose by hand, on the first step of connecting meters | `[data-connect-manual]` | The system finds the meters by itself, so choosing a sensor by hand is the second way and not the first. One click more. |

<!-- /moves -->

**While the customer card is on (`customers.enabled`, off by default).** With the switch off nothing of the customers moves. With it on, each row EK-01 to
EK-08 is claimed a second time, and one of them is made in another form:

| Row | Today | With the customer card on | How it is reached from the same screen | Why |
|---|---|---|---|---|
| EK-03 | The form of a customer, opened by "new customer" | The form of the two doors, opened by the same "new customer" | `[data-new-customer]`; name, telephone, registration number and email are on it at once. **The next number, the address and the notes are there after one more press** (`[data-more]`) | A customer is created once, whether from the bills or from the residents, with his unit and his meters |

The form of today stays for every existing customer: from his card by "edit" (one press), or straight from the list while he is not matched to a unit.

## 4. One place, not two

The same spec, after the ledger:

- **One number:** the reading and the state of a meter in the list and on its card; the totals over the list and the sum of its rows (a main meter
  is not in the sum); the consumption and the amount of an account in the list and on the account; the number, the amount and the state of a
  bill in the list, on the bill, on its account and on the card of its customer.
- **One word for a state:** reporting, not reporting and paused are each one word on the list, the card and the accounts, and an alert is called
  an alert.
- **One page of a meter, one card of a customer:** every link to one goes to one address. Once meter control is there, each link to a meter
  also carries the screen it came from, and "back" returns there.
- **Every row of tabs is a section of the tab settings.** Four rows of 2.77 were not, and joined by the one mechanism (`TAB_SECTIONS`,
  `shell/tab-row.ts`): the parts of an electricity account (`infra.electricity.account`), the parts of a water account (`infra.water.account`), the
  water settings (`infra.water.settings`) and the infrastructure settings (`system.infra`). Order, hidden entries, look, and tabs or a list now
  follow the settings. The look of today stays until somebody chooses another (`look` of a section). The spec holds no exception.

The home page shows the bill and the water of a building from the same sources; it is not in the ledger, which holds the electricity and the
water screens and their settings.

## 5. The merges, once

Two branches, both on 2.77.0 as published (`97669d080`), so that each conflict is solved once. Merges only; no code of a branch is changed there except
inside a conflict, and the few lines that only the merge makes necessary (below). A later commit of a branch is merged again.

- **`pilot/ELEC-METERS-2780`** - the meters alone, able to leave before the customer card: no customer card, no two doors, no turnover, no types of units.
  Nothing in it leads to a page that is not there: the code it adds names no route, permission or word of those rows.
- **`pilot/ELEC-MERGE-2780`** - all eight rows.

| Branch | In the meters alone, up to | In the full merge, up to |
|---|---|---|
| METERS-EASY-CONNECT-2780 | `e8ccaa589` | `e8ccaa589` |
| METER-CONTROL-SERVER-2780 | `0362e4c85` | `f370c791b` |
| METER-CONTROL-2780 | `ff9cdf28a` | `ff9cdf28a` |
| CUSTOMER-CARD-2780 | not in it | `8ce978e49` |
| CUSTOMER-TWO-DOORS-2780 | not in it | `78dedda4e` |
| CUSTOMER-TURNOVER-2780 | not in it | `f7f767624` |
| CUSTOMER-TURNOVER-UI-2780 | not in it | `9afffd649` |
| UNIT-TYPES-2780 | not in it | `5222a44b4` |

Migrations, by the order of release: `0261_meters_easy_connect`, `0262_meter_control`, `0263_customers`, `0264_tenants_unit_types`. Each row numbers its own
file; a merge never renames one.

**The meters alone.** Conflicts between METER-CONTROL-2780 and this row, all of them "both sides": `shell/nav.ts`, `i18n/nav-labels.ts`, `screens/system-infra.ts`
and `tests/unit-tabs-config.spec.ts`. The sections stand in the order `infra.electricity`, `infra.electricity.control`, `infra.electricity.meter`,
`infra.electricity.account`; the two settings of meter control (the tree and the alerts of the meters) are entries of `system.infra` as the others are.
After the review two more, also "both sides": the imports of `routers/energy_meters.py` and the change log of `ELECTRICITY_INTERFACES.md`.

**The full merge.**

| File | What was kept |
|---|---|
| `shell/nav.ts`, `i18n/nav-labels.ts` | All sections. After `tenants.structure`: `customers.card`, `customers.match`, `customers.place` (locked) |
| `electricity/elec-customers.ts`, `screens/infra-electricity.ts` | Both: the live values of a meter, the mark of the mockup, and the customer card with the body that fills the page while it is on |
| `tenants/tenants-residents.ts`, `tenants/system-tenants.ts` | The words of UNIT-TYPES-2780 with the strip of the customer over the residents. A line of the list of units: the name of its customer; without one, the name of the unit by its type, and under it how many live there, the number first |
| `customer-card/customer-card-mockup.ts` | The creation form as the card has it now, with the dialog of the turnover beside it |
| `i18n/lang/en.ts`, `i18n/lang/en/i18n/msg/electricity.ts` | Every table once; two rows had taken the same import name (`t183`), one is `t185` now |
| `electricity/connect-mock.ts` | The invented floors and units with their words in `electricity/fixtures.ts` |
| `routers/__init__.py`, `routers/energy_billing.py`, `routers/tenants.py` | The routers and the imports of both |
| `db.py` | One list of guarded migrations with the numbers above |
| `scripts/gen_wire_types.py`, `api/generated/*` | Every family (`CustomerParts`, `Customers`, `CustomerTurnover`, the meters). The generated files are written again after the last merge, never solved by hand |
| `tests/unit-tabs-config.spec.ts`, `tests/unit-tabset-registry.spec.ts` | One list with every section |
| `tests/evidence-tenants-shell-2690`, `unit-tenants-residents-2690`, `unit-tenants-structure-2690`, `customer-card/fixtures.ts` | The invented units carry the fields that UNIT-TYPES-2780 added (`type`, `unit_name`) |

## 6. Runs

All on the test server, on a build of the commit named, `tests/elec-existing-abilities-2780.spec.ts` with `--fully-parallel --workers=3`. "Asked" is the
number of the 123 abilities whose claim really ran (`LEDGER_OUT`), so a claim that a time limit cut off cannot hide.

| What | Commit | Desktop | Tablet | Phone |
|---|---|---|---|---|
| 2.77.0 as published, no change to the product | `97669d080` (code), the spec of this branch | 21 passed | 20 passed, 1 skipped | 20 passed, 1 skipped |
| The meters alone | `12cbb8d64` (product), the spec of `e154000fb` | 22 passed, asked 123, lost none | 21 passed, 1 skipped, asked 123, lost none | 21 passed, 1 skipped, asked 123, lost none |
| The meters alone, after the independent review | `062badbec` (product), the spec of `f29cd1057` on the phone | 22 passed, asked 123, lost none | 21 passed, 1 skipped, asked 123, lost none | 21 passed, 1 skipped, asked 123, lost none |

The skipped test compares the ledger with this document and needs one project only.

**What failed on the way, and why.**

- On 2.77.0 nine claims of the first run; each was a mistake of the spec (a rounded total read as two decimals, a shared table read from outside its
  tree, a file route that the mock did not answer), not a missing ability.
- EC-07 on the tablet, twice, on the meters alone: two calibrations where the claim asked for one. The claim had counted the list before the log of the meter
  arrived (0 instead of 1). It states the numbers now, and a second claim holds the answer of the server, presses the key three times and counts the
  requests: one, with the key locked meanwhile; the same for a reading by hand. Five of five on a tablet.
- After the review, the first run on the phone, with a load of 50 on the server: 19 passed, 2 failed for time (WK-01, and the link of a meter that comes with
  a later answer). Each passed three of three alone; the waits are longer now (`f29cd1057`) and the whole size passed.
- The pictures of the merge showed the cards / table switch of the meters without its look: the tab rows of this row had taken its rules away. They are
  back, and EM-03 asks for the look.
- On the full merge (an earlier commit, desktop): EK-05 and EK-07 of the customer card, corrected in its branch, and EN-04, a mistake of the spec.

**The other checks on `062badbec`.** Build, types (product and tests) and lint (92 files): no error. Server: page routes, page access and error texts 170 passed,
1 skipped; migrations and their numbers 21; the meters (easy connect, ratio, control, history, alerts) 231; energy and bills 228 passed, 1 skipped. The wire types
written again: no difference. `release_check.py`: one failure, the shipped UI bundle, which the release builds. The bills and accounts screens on a development
server 20 passed.

**Not closed there.** `unit-meter-control-pages-2780.spec.ts` on a development server: 3 of 12 out of time in one run and 4 of 12 in another, while the server was
overloaded; its own branch reports 12 of 12 on the same product code. "RTL, no horizontal overflow" of the meters failed once in a shared run and passed three
of three alone. Pixel baselines: NOT_RUN. The spec on the full merge after its last merges: NOT_RUN.

**Pictures**, before and after with the same invented data, in three sizes: `docs/design/evidence/ELEC-ONE-PLACE-2780/` (`pair-01` to `pair-09` the
demonstration building, `pair-10` to `pair-16` a building whose meters measure power).

## 7. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "ELEC-ONE-PLACE-2780", "title": "Everything new in the electricity screens joins what is there: the ledger of the abilities of today and its permanent spec", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["CUSTOMER-CARD-2780", "CUSTOMER-TWO-DOORS-2780", "CUSTOMER-TURNOVER-2780", "METERS-EASY-CONNECT-2780", "UNIT-TYPES-2780", "METER-CONTROL-SERVER-2780", "METER-CONTROL-2780"], "chapters": [], "screens": ["#/infra/electricity", "#/infra/water", "#/system/infra"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Each ability of the electricity and water screens of 2.77 is there at a desktop, a tablet and a phone, or its move is registered with a way from the same screen", "A meter, an account and a bill show the same number and the same word for a state everywhere", "One page of a meter and one card of a customer open from every screen that names them", "Every row of tabs of these screens is a section of the tab settings"],
 "requirement_ids": ["R-ELEC-ONE-PLACE-2780-1"], "test_ids": ["AT-ELEC-ONE-PLACE-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/tests/helpers/elec-abilities-2780.ts", "frontend/tests/elec-existing-abilities-2780.spec.ts", "docs/changes/ELEC-ONE-PLACE-2780.md"],
 "evidence": [],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-ELEC-ONE-PLACE-2780-1", "requirement_ids": ["R-ELEC-ONE-PLACE-2780-1"], "task_ids": ["ELEC-ONE-PLACE-2780"],
 "title": "No ability of the electricity and water screens of 2.77 is lost, and nothing is there twice", "kind": "e2e",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npm run build && npx playwright test tests/elec-existing-abilities-2780.spec.ts"],
 "expected": "All tests pass on the desktop, tablet and mobile projects", "status": "NOT_RUN", "notes": "Registered 2026-12-22; the runs of the branch are in section 6 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
