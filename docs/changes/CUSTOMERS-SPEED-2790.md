# CUSTOMERS-SPEED-2790 - the customers and the counters of a period in a few questions

Row `CUSTOMERS-SPEED-2790`, version 2.79. Branch `pilot/CUSTOMERS-SPEED-2790` on `pilot/CUSTOMERS-2790` (merged up to `aaffda955`; measured against `35bdfd921`) with `METER-READ-SPEED-2790` (`75e7f6704`).
No migration, no change in any answer, no new text.

The rule of the row is the one of `METER-READ-SPEED-2790`: a list may be faster, and it says exactly what it said before.

## What was asked again for every row

| where | asked again for | for whom |
|---|---|---|
| `GET /customers`, `GET /customers/overview` | the places of each customer, once to know whether he is seen and up to three times more for his details | whoever has no part in the bills (a manager of the residents, a committee member) |
| `POST /customers/preview` ("is it the same customer?") and the check of a turnover | the same, and the typed name, telephone and number were made comparable again for every customer | everybody; the places only for the callers above |
| `POST /customers/preview` | the customers of each resident of the place; whoever holds the place, one by one; the places of each match; all the meters of the building for each chosen unit | everybody |
| `GET /customers/suggestions` | all the residents of the installation, and the customer who waits in the unit, for each suggestion | the bills manager |
| `GET /infra/water/meters` | two openings of the counters for each meter (today, the month) | everybody |
| `GET /infra/water/consumption` and its CSV | two for each meter (the period and the one before), and one more with `bucket` | everybody |
| `GET /energy/consumption` | two for each meter (the consumption and the events) | everybody |
| `GET /energy/accounts` | the names of all the meters of the installation (107 rows for each of 160 accounts), the tariff and its versions | everybody |
| `GET /infra/water/accounts` | the same twice, the VAT, the setting of a silent meter, and one opening of the counters for each meter | everybody |

## What changed

- `customers.Reach.every_customer()`: around a read of all the customers, the buildings of their places are read once. Outside of it every question is asked as before, so
  a place that was written a moment ago is always seen.
- `customers.facts()` / `shared()` replace `_reasons()`: the typed side is made comparable once.
- `customer_doors`: `_customers_of()` answers for all the residents of the place together, `_holder_views()` and `_held_now()` for all the customers, and `offers()` reads the
  places of the meters once.
- `energy_billing.account_dicts()` and `water_billing.account_dicts()` are the ones that ask, and `account_dict()` is a list of one. An account keeps three questions about itself
  (its customer, its last bill, the name on it).
- `EnergyStore.daily_many()`, `events_many()` and `hours()`, beside `reading()` of the row before: several meters in one opening. `daily()` and `events()` ask them for one.
- `EnergyProvider.consumption_many()` was a loop that only a test double knew; it is now the one that asks, and `consumption()` is one question to it.
- `routers/water.py` reads today and the month of all the meters, and a period with the one before it, in one opening each.

## Measured

An invented building: 300 units, 500 customers, 107 electricity meters and 80 water meters with 62 days of quarter hours, 280 accounts, two years of bills (2,557 of electricity and
1,912 of water) and 2,000 inquiries. The test server, one process a version, 20 rounds with the versions in turn, the median in milliseconds of a whole request. The server was
**not free**: its load was between 20 and 35 on the way, with other work beside, so the numbers are high and the ratio is the result. "Before" is `35bdfd921`.

| route | 2.77.0 | before | after |
|---|---:|---:|---:|
| customers, the administrator | - | 36 | 36 |
| customers, a manager of the residents | - | 69 | 46 |
| customers, a committee member | - | 74 | 45 |
| customers with places and debts, the administrator | - | 61 | 58 |
| the same, a manager of the residents / a committee member | - | 83 / 84 | 74 / 69 |
| one customer / the parts of his card | - | 27 / 57 | 28 / 55 |
| "is it the same customer?" | - | 42 | 37 |
| the same before anything was matched (15 rounds) | - | 70 | 52 |
| the form of a customer, a name | - | 52 | 44 |
| the form of a customer, twenty units | - | 107 | 52 |
| the form of a resident | - | 33 | 33 |
| the check of a turnover | - | 94 | 80 |
| units of the building / the same for editing | 35 / 37 | 44 / 46 | 44 / 47 |
| accounts of electricity | 393 | 420 | **107** |
| accounts of water | 434 | 434 | **86** |
| water meters | 1,127 | 332 | **140** |
| consumption of the water of a month | 1,225 | 286 | **122** |
| consumption of fifty electricity meters of a month | 491 | 170 | **75** |
| electricity meters (the row before) | 1,325 | 161 | 157 |

Every median is under the goal of 200 ms. The goal was set for a free server, which there was none of; the check of a turnover alone, three times in a row at a load of 44, once had a
median of 249 (130 before, at a load of 30), and that is noise of the server and not of the row: in turn it is 80 against 94.

The final code was measured again when the load was lower (17 to 21, 15 rounds, before and after in turn): the accounts of electricity 302 and 87, of water 371 and 72, the water meters
272 and 110, the water of a month 219 and 105, fifty electricity meters 101 and 47, the form of twenty units 78 and 43, the customers of a manager 44 and 29; the slowest median after is
112. In both measurements all 35 answers were the same.

The questions of one request, before and after: customers of a manager 934 and 15, with places 517 and 18, the suggestions 118 and 19, the form of twenty units 483 and 330, the
accounts of electricity 919 and 442 and of water 1,174 and 419. Openings of the counters: the water meters 161 and at most 3, the water of a period 160 and at most 3, the electricity of a
period 101 and at most 3.

For the administrator the lists of the customers did not get faster: he sees everybody, so nothing was asked again for him.

## The same answers

`tests/customers_before_2790.py` holds the functions of before, copied as they were. `tests/test_customers_speed_2790.py` puts them in place of the product's, asks a route, takes
them away, asks again, and compares the bytes:

- the list (also with a search), the overview and the suggestions, for nine callers: the administrator, a manager of each building, a committee member, a reader of the bills,
  a reader of the bills and the residents, a manager of the bills, a manager of the water and the residents, and somebody without a role;
- the accounts of both kinds, also filtered, with a price that changes, a tariff without a price, a retired meter and water meters that do not report, for the same callers;
- 50 forms at the three doors for each of them: nobody typed yet, somebody who is there by name, by telephone or by number, one unit, four units, a floor, an answer "no", an
  answer "yes";
- two invented installations of customers of every kind who share names, numbers and units, with residents of two units and of three customers, places that ended, places
  that will begin and units that are gone;
- the same with the water module and with the residents module switched off;
- the water meters and the consumption of a period in eight ranges (today, the month, a whole month, the day of 25 hours, thirty days, before the quarter hours that are kept,
  and a refused one), by day and by hour, with a meter that was reset, one that was silent for a week, one that never reported and one with four days that only a daily total
  is left of; `GET /energy/consumption` over the same ranges, with a replaced meter.

The other half counts the questions: thirty customers ask no more than six, twenty-four people of a place no more than four, eighteen suggestions no more than three, and eight
meters open the counters as often as two.

`35bdfd921` changed five of the functions of before, so the copy was taken again from it; the comparison is with that code and not with an older one.

## Tests

On the test server, one process, each file named (no gate):

| what | on what | result |
|---|---|---|
| `tests/test_customers_speed_2790.py` | `35bdfd921`, before the row | the 6 tests that count fail, the 11 that compare or look at one answer pass |
| the same, `test_customers_2790.py`, `test_customer_restore_2790.py` | the row, with `aaffda955` | all pass |
| `test_customers_2780.py`, `test_customer_doors_2780.py`, `test_customer_parts_2780.py`, `test_unit_types_2780.py`, `test_customer_turnover_2780.py`, `test_bill_ledger_lifecycle_b.py`, `test_meter_control_upgrade_2780.py`, `test_meter_read_speed_2790.py` | the row, with `3d378603f` | all pass |
| every file of the energy, the water, the meters and the bills | the row, with `35bdfd921` | pass, but for 3 tests that failed on the branch without the row too and pass with `3d378603f` |
| the wire models (`test_wire*.py`) and the routes that must not hold a connection | the row, with `35bdfd921` | no failure in the 92% that ran; the run was cut by its time limit |
| the rest of that group (`test_get_routes_read_conn.py`, `test_page_routes_2770.py`, `test_singletons_registered.py`, `test_request_strict_f123_2520.py`, `test_async_routes_no_inline_db.py`) | the row, with `3d378603f` | one failure: `GET /nvr/stream-batches` answered `database_busy` at a load of 30. The row does not touch it, and it passes by itself |
| `scripts/gate/lint_backend.py --strict`, `ruff check` | the row, with `3d378603f` | 0 findings; one unused import in the copy of the old reads, removed |

NOT_RUN: the full suite, the screens (nothing in them changed), a small computer, a real installation.

## Not changed

- The customers lists of the electricity and of the water (`GET /energy/customers`, `GET /infra/water/customers`) still count the accounts and add the open balance of each customer. A page
  is 200 at most and takes 28 and 50 ms.
- An account of a list still asks three questions about itself, and the form of a customer about fifteen for each unit of the place.
- The meters pages of `METER-READ-SPEED-2790`.
- `energy_bills` and `water_bills` have no index on the customer. With two years of bills it is not felt (the parts of a card: 55 ms), so no migration is asked for.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`:

```json
{
  "id": "CUSTOMERS-SPEED-2790",
  "title": "The customers, their form, the accounts and the water of a period are read in a few questions, however many there are",
  "epic": "PERF",
  "phase": "V2",
  "dependencies": ["CUSTOMER-CARD-2780", "CUSTOMER-TWO-DOORS-2780", "CUSTOMER-TURNOVER-2780", "METER-READ-SPEED-2790"],
  "chapters": [],
  "screens": [],
  "owner_role": "backend",
  "requires_hardware": false,
  "acceptance": ["With 500 customers, 187 meters and two years of bills every list of the customers, the accounts and the meters answers under 200 ms (median), and every answer is the same"],
  "requirement_ids": ["R-CUSTOMERS-SPEED-2790-1"],
  "test_ids": ["AT-CUSTOMERS-SPEED-2790-1"],
  "status": "REVIEW",
  "blocker": null,
  "priority": "P2",
  "deliverables": ["docs/changes/CUSTOMERS-SPEED-2790.md"],
  "evidence": ["docs/changes/CUSTOMERS-SPEED-2790.md"],
  "owner": null
}
```

`management/test_catalog.json`:

```json
{
  "id": "AT-CUSTOMERS-SPEED-2790-1",
  "requirement_ids": ["R-CUSTOMERS-SPEED-2790-1"],
  "task_ids": ["CUSTOMERS-SPEED-2790"],
  "title": "The customers, the form, the accounts and the water of a period are answered with the same bytes as before to every kind of caller, and a longer list asks no more questions",
  "kind": "unit/integration",
  "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["python -m pytest tests/test_customers_speed_2790.py"],
  "expected": "No byte differs from the reads of before; the number of questions and of openings does not grow with the list",
  "status": "NOT_RUN",
  "notes": "The runs of the branch are in the change document; the release gate is the proof."
}
```
