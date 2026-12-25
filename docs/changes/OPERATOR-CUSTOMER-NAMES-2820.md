# OPERATOR-CUSTOMER-NAMES-2820 - an operator sees whose a meter is

Electricity, and water with it. Version 2.82. No migration. Built on `METERS-DIAGRAM-ALL-2830` (`1092fd0b62`).
The owner, 2026-12-25: an operator sees the names of the electricity customers "on both screens, with an option to limit it".

## 1. What was wrong

An operator saw the names in the list of the customers and in the list of the accounts, and not on the page of meter control: there the same customer was missing.

## 2. What it does now

- **Meter control says the name too**, to everyone with `energy.view`: `GET /energy/control` has `customer` and `customers_visible: true`. Every view of the page that had a place for the
  name shows it. The link from the name to the customer's bills is still only for `energy.bills`.
- **One setting limits it**: `energy.viewer_names`, `name` (the default) or `number`, changed with `energy.manage`. On the screen: Settings > the meters > "what the screens show" > "the name of a
  customer, for whoever only watches".
- **Limited, the number stands for the name**: "customer 1042". On meter control, in the lists of the accounts and of the customers, on the page of each, and in the last bill that an account
  names. The address of the customer in a water account goes with it.
- **A name that is not shown finds nobody**: the search in the customers and in the water accounts goes by number and by the name of the account only.
- Whoever holds `energy.bills`, `energy.manage`, `water.bills` or `water.manage`, for the installation or for the building of that customer, is never limited.

One module decides, `services/customer_names.py`.

## 3. Decisions made here

- The water is limited too. The customers are the same ones, and with a limit on one of them the name would be one page away.
- The number and not an empty place: the screens go on working, and an operator can say on the phone whom he means.
- The setting stands in the card that says how the meters are shown, and not among the permissions: it is of one kind of data and not of one person. To close the pages to a person there are the
  permissions of the pages, as before.

## 4. Known limits

- **The name of an account and the name of a meter are what the site typed.** When somebody wrote the name of the customer there, it is shown. The setting does not change typed names.
- Meter control judges the installation: somebody who keeps the customers of one building and watches the electricity of the installation gets the numbers there while it is limited, and the names in
  the lists of his building.
- Tickets, access people and residents have permissions of their own and are not touched.

## 5. Checks

| Check | Result |
| --- | --- |
| `test_operator_customer_names_2820.py`, `test_diagram_all_2830.py`, `test_meter_control_server_2780.py`, `test_meter_sum_settings_2800.py`, `test_energy_billing_api.py`, `test_customer_role_2800.py` | NOT_RUN |
| The new tests on the code before the row | NOT_RUN |
| `meter-sum-settings-2800.spec.ts` with the third choice, three sizes | NOT_RUN; the syntax was checked with esbuild |
| Types, eslint, units, the generated wire types | NOT_RUN |
| Pictures | NOT_RUN |

## 6. Release notes

- **עברית:** מפעיל רואה את שם הלקוח ליד המונה גם בבקרת המונים, כמו ברשימת הלקוחות. בהגדרות אפשר להגביל: מי שרק צופה יראה את מספר הלקוח במקום השם.
- **English:** An operator sees the name of the customer beside the meter in meter control too, as in the list of the customers. A setting limits it: whoever only watches gets the number of the customer
  instead of the name.
