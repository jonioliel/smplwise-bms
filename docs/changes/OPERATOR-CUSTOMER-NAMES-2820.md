# OPERATOR-CUSTOMER-NAMES-2820 - an operator sees whose a meter is

Electricity, and water with it. Version 2.82. No migration. Built on `METERS-DIAGRAM-ALL-2830` (`1092fd0b62`).
The owner, 2026-12-25: an operator sees the names of the electricity customers "on both screens, with an option to limit it".

## 1. What was wrong

An operator saw the names in the list of the customers and in the list of the accounts, and not on the page of meter control: there the same customer was missing.

## 2. What it does now

- **Meter control says the name too**, to everyone with `energy.view`: `GET /energy/control` has `customer` and `customers_visible: true`. Every view of the page that had a place for the
  name shows it. The link from the name to the customer's bills is still only for `energy.bills`.
- **One setting limits it**: `energy.viewer_names`, `name` (the default) or `number`, changed with `energy.manage`. On the screen: Settings > the meters > "what the screens show" > "the name of a
  customer, for whoever only watches". The line under it says that it holds for the electricity and the water.
- **Limited, the number stands for the name**: "customer 1042", or "customer" alone for whoever has no number. It holds on every read of the electricity, the water and the customers: meter
  control, the lists and the page of an account and of a customer, the bills an account names (the last one, the periods, the history), the customer card with its overview and turnovers, and the
  customers that the creation form offers as the same one. The address of the customer in a water account goes with it.
- **A name that is not shown finds nobody and orders nothing**: a search and the order of the customer cards go by what the reader is told.
- Whoever keeps the residents of a building (`tenants.view`) goes on seeing on the customer card the names of who has, or had, a place in it. That is a permission of its own.
- Whoever holds `energy.bills`, `energy.manage`, `water.bills` or `water.manage`, for the installation or for the building of that customer, is never limited.
- A backup that does not have the choice keeps the choice of today when it is restored. One that has it brings it, like every other setting.

One module decides, `services/customer_names.py`; the customer card asks it in `Reach.named`. `test_no_read_says_a_name_that_is_limited` walks over the application's own list of routes,
so a new read that says a name fails it until it is decided.

## 3. Decisions made here

- The water is limited too. The customers are the same ones, and with a limit on one of them the name would be one page away.
- The number and not an empty place: the screens go on working, and an operator can say on the phone whom he means.
- The setting stands in the card that says how the meters are shown, and not among the permissions: it is of one kind of data and not of one person. To close the pages to a person there are the
  permissions of the pages, as before.

## 4. Known limits

- **The name of an account and the name of a meter are what the site typed.** When somebody wrote the name of the customer there, it is shown. The setting does not change typed names.
  An account that is opened without a name while it is limited gets the name of the place.
- Meter control judges the installation: somebody who keeps the customers of one building and watches the electricity of the installation gets the numbers there while it is limited, and the names in
  the lists of his building.
- Tickets, access people and residents have permissions of their own and are not touched.
- Whoever sees a customer only as a resident of his building gets the name on the customer card, and the number in the lists of the electricity.
- While it is limited, whoever keeps the customers of one building searches the lists of the electricity and the water by number; the customer cards he finds by name too.

## 5. Checks

| Check | Result |
| --- | --- |
| `test_operator_customer_names_everywhere_2820.py` (every read, by the list of routes) | 11 passed, each at least once. One failed first: the test asked about a unit that somebody holds, where nobody is asked; the test takes a free unit now |
| `test_operator_customer_names_2820.py` | 13 passed, each at least once. One failed first: the test looked for the name in a page that also has the id of the customer; the test leaves the id out now |
| `test_operator_customer_names_restore_2820.py` | 3 passed; on the code before it the backup that does not say failed, as it should, and 2 passed |
| `test_customer_doors_2780.py` | 66 passed |
| `test_water_billing_s3.py` | 20 passed |
| `test_diagram_all_2830.py` | 24 passed, the last 4 NOT_RUN: the run was cut at ten minutes |
| The new tests on the code before the row, but those of the restore | NOT_RUN |
| `test_customers_speed_2790.py`, `test_customer_role_building_2800.py`, `test_customer_role_2800.py`, `test_customer_turnover_2780.py`, `test_meter_control_server_2780.py`, `test_meter_sum_settings_2800.py`, `test_energy_billing_api.py` | NOT_RUN |
| `meter-sum-settings-2800.spec.ts` with the third choice, three sizes | NOT_RUN; the syntax was checked with esbuild |
| The generated wire types | up to date (`gen_wire_types.py --check`) |
| Types, eslint, ruff, units | NOT_RUN |
| Pictures | NOT_RUN |

## 6. Release notes

- **עברית:** מפעיל רואה את שם הלקוח ליד המונה גם בבקרת המונים, כמו ברשימת הלקוחות. בהגדרות אפשר להגביל: מי שרק צופה יראה את מספר הלקוח במקום השם.
- **English:** An operator sees the name of the customer beside the meter in meter control too, as in the list of the customers. A setting limits it: whoever only watches gets the number of the customer
  instead of the name.
