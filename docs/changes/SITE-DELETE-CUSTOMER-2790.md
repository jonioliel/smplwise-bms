# SITE-DELETE-CUSTOMER-2790 - a floor is deleted from the tree of the site while customers have places in it

Base: the train of 2.79 (`pilot/TRAIN-2790`, 0d3dc8c98). No migration. No screen changes: the tree shows the sentence of the server.
Rules: `services/customer_places.py`. Tests: `tests/test_site_delete_customer_2790.py`.

## 1. The rules

| What is done | The customers are on | The customers are off |
|---|---|---|
| A floor is deleted in the tree (`DELETE /floors/{id}`, with `force=true` as well), and somebody holds the floor or a unit in it, today or later | 409 `floor_held`; `details.customers` are the names. Nothing is written | The floor goes. The stay ends yesterday; one that would have begun today or later is removed. One line in the log for each |
| An empty floor is removed on the structure screen (`DELETE /tenants/floors/{id}`), and somebody holds all of it | 409 `floor_held`, with the name | 409 `tenants_floor_in_use`, as before: it is removed in the tree |
| A building or a site is deleted | 409 `has_children` until its floors are gone, as before | the same |

- A name is given only to whoever may see that customer. Anyone else is told that a customer is registered there.
- A stay that is over does not keep a floor. It stays on the card with the name of the place, and so does the final bill, a draft as well.
- **Accounts, bills, drafts and readings are not touched in any of these cases**, on or off.
- The stay ends on the customer's card, or by a turnover where usage is counted: there the last reading is taken.

Nothing brings a stay back to a place that was removed - a unit, a floor or a building:

| | |
|---|---|
| The undo of a turnover after which nobody entered | 409 `turnover_kept`, `changed_since` |
| The next customer of a place somebody left | `place_gone` in the preview, which is then not ready; saving is refused |
| A date by hand that reaches today or later | 409 `customer_place_gone`. A day in the past can still be corrected |
| A backup that is merged | the stay is left out and counted in `customers_left_out.holdings`; the customer comes in |
| A backup from before the customers, in which the place was already removed | the stay ends yesterday |

## 2. Checked

On the server, over 0d3dc8c98:

| | On the train head | With the change |
|---|---|---|
| `test_site_delete_customer_2790.py` | 26 of 30 fail | 32 pass (two were added for the older backup) |
| The customers' review, corrections and card on the train | | 96 pass |
| The turnover | | 131 pass |
| The two doors, the parts, both restores, the meters and bill numbers in a restore, the speed | | 187 pass; one of the speed tests fails, see below |
| The tree, its pictures and plans, the structure screen, the types of units, shared spaces, backups, texts | | 300 pass |

`test_customers_speed_2790.py::test_more_meters_do_not_mean_more_openings_of_the_counters` fails, and fails in the same way on the train head
without this change (5 openings for two meters, 11 for eight): the answer of `/energy/consumption` asks for the jumps of each meter apart. It is
reported, not changed here. The checks that read `scripts/` pass: `test_i18n_errors_en_2520.py`, `test_wire_ratchet_2480.py`,
`test_wire_route_coverage_2460.py`. The static check of the backend (pyflakes) is clean.

Not run: the full gate, the screens (nothing in them changed), an installation with real customers.

## 3. Registry

| Row | Status | What |
|---|---|---|
| SITE-DELETE-CUSTOMER-2790 | REVIEW | The rules above |

Tests for the catalogue: `test_site_delete_customer_2790.py` (backend, S).
