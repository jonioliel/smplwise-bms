# SENSOR-PICK-FAST-2810 - choosing a sensor for a meter is fast on a large site, and the lists by name count like a person

Release 2.81. Base: `pilot/TRAIN-2800` at `926fd5609f`. No migration, no setting, no text, no change of a screen or of an answer's fields. Three parts, a commit each.

## 1. The choice of a sensor

METER-NAME-ORDER-2800 put the sensors in counting order. The database cannot do that, so every sensor was read, with its attributes, and put in order by the
server: about a second on a site of 20,000 sensors, each time the window opened.

Now `services/sensor_pick.py` reads of every sensor only what the order needs (the id, the name, the kind), and reads whole only the sensors of the page. The kinds
that are likely to be a meter are read first. The others, most of the sensors, are read only when those are fewer than the page, and then by the letter their names
begin with, as far as is reached. `natural_name.name_key` itself does less for a name without a minus or a hidden mark. Electricity and water use the same code.

**The order and the answers are the same.** A test puts the former way beside the new one on random sensors, for both kinds of meter: with a search and without, of
an area, with and without what does not fit, and with several sizes of a page.

The list of what is not mapped yet asks for thousands and goes over nearly every sensor, so it still reads them all in one read.

20,000 sensors, 50 to a page, the shortest and the middle one of three measurements, before and after in the same process. The development PC was full of other work, and
the same measurement moved by up to a third from one run to the next; this is the slowest of the runs. All the names of the first site begin with the same letter,
which is the hard case.

| | Before | Now |
|---|---|---|
| Electricity, 8,930 likely sensors | 1,005 - 1,046 ms | 225 - 247 ms |
| Electricity, the same, with what does not fit (what the screen asks for) | 1,019 - 1,051 ms | 249 - 261 ms |
| Water, 7,019 likely sensors | 1,006 - 1,073 ms | 193 - 209 ms |
| Water, the same, with what does not fit | 1,163 - 1,221 ms | 174 - 178 ms |
| Electricity, 29 likely sensors | 1,352 - 1,406 ms | 186 - 204 ms |
| Electricity, the same, with what does not fit | 1,176 - 1,180 ms | 172 - 181 ms |
| Water, 23 likely sensors | 1,278 - 1,290 ms | 197 - 211 ms |
| Water, the same, with what does not fit | 1,096 - 1,097 ms | 165 - 183 ms |
| A search by name that finds more than a page | 161 - 206 ms | 96 - 119 ms |
| What is not mapped yet | 1,633 - 2,042 ms | 1,240 - 1,827 ms |

The aim was 200 ms without a search. On this PC it is about there, and not always under it.

## 2. Accounts and customers

A list that is in the order of the names is now in counting order too, "Shop 2" before "Shop 10":

- the accounts of electricity and of water, all of them, of a customer, of a meter, in a turnover and in the control screens;
- the customers, and their overview with the billing customers nobody matched yet;
- the bills no resident is shown: by customer, and the meters of each.

The search and the filters find what they found. The screens cut these lists into pages themselves, after the order. The list of billing customers by customer number,
which the server cuts into pages, is as it was, and so are lists by date and by amount. Tariffs and residents were not part of this.

A turnover window that was open during the upgrade may ask to be read again before it is saved, because the order of the accounts is part of what was shown.

## 3. Floors under the ground

"(-1)" and "קומה-1" are minus one, as "קומה -1" was: -2, -1, 0, 1. Also with a longer dash, and in square brackets.

After any other word a minus on the word is a dash: "Panel-1", "Panel-2". The words that make it a minus are "קומה", "קומת" and "מפלס", with a letter of relation before
them or without. The limit: whoever writes the floors above the ground as "קומה-1", "קומה-2" gets them from the highest to the lowest. "Floor-1" in English is a dash.

## Tests

`tests/test_sensor_pick_fast_2810.py`, `tests/test_account_name_order_2810.py`, new cases in `tests/test_meter_name_order_2800.py` and one in
`tests/test_resident_bills_office_2790.py`.

`tests/test_customers_speed_2790.py` compares every answer with a copy of the code of before (`tests/customers_before_2790.py`). The copy of the two lists of customers
has the new order now, with its rule beside it; everything else in them is compared as before. The order also does not tell capital letters apart, so "ofek" is before
"Ofek Ltd.".

2026-12-24, the first run, at `e041cac1c0`, on the development PC, cut by its limit of ten minutes: 50 passed and 7 failed. The reasons:

- 4 in `test_customers_speed_2790.py` (the lists of customers, and the same with a module switched off, two buildings each): only the new order against the old copy.
  The train of 2.80 without this row passes that file (21 of 21);
- 3 in `test_account_name_order_2810.py`: the test itself. Its accounts had an empty formula, which no account has, and it saved a second customer of one name without
  the answer that he is somebody else.

After the correction, on the development PC, at `f7d3f1e3d6`: `test_account_name_order_2810.py` 5 passed, `test_customers_speed_2790.py` 17, `test_sensor_pick_fast_2810.py` 4,
`test_meter_name_order_2800.py` 28. `test_resident_bills_office_2790.py`: one failed, the new one of this row. Its account added three meters up in one step, which no formula does. The helper writes it as
a sum of two sides now (`96d8e79d01`), and the test passes; the rest of that file passed in the same run before the correction, and the helper writes the same for two meters.

The wide run at `df71847350`, on the test server, 24.12: the row with the names, the customers and the resident bills 725 passed; the water and energy bills with the tests that scan the source
2144 passed, 11 skipped, 3 expected failures and one failed: `test_db_gate.py::test_writers_queued_longer_than_a_second_keep_their_order`, the order of five threads. This row does not touch that
code; alone it passed three times of three, beside a load of 23. ruff of the product code: clean. The strict backend lint (`scripts/gate/lint_backend.py`): 0 findings.
A wider run of the same head: 2798 passed, 3 skipped, one failed: `test_turnover_card_2800.py` counts seven sentences and the base has eight. 2.80 has it right since `615657ab42`.

Merging with 2.80 (`962b3f9180`): one place stops, the imports of `water_billing.py`. Both lines stay: `from .energy_provider import Back, backs, coverage_of, odd_events` and
`from .natural_name import by_name`.

## Rows for the register

`management/tasks.json`:

```json
{"id": "SENSOR-PICK-FAST-2810", "title": "Choosing a sensor for a meter is fast on a large site; accounts and customers by name are in counting order", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["METER-NAME-ORDER-2800"], "chapters": [], "screens": ["#/infra/electricity/meters", "#/infra/electricity/customers"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["The sensors to choose from are the same ones in the same order as before, and only the ones of the page are read whole", "Accounts and customers that are listed by name are in counting order, and the search, the filters and the pages are as they were", "Floors written (-1) and with the minus on the word are before floor 0"],
 "requirement_ids": ["R-SENSOR-PICK-FAST-2810-1"], "test_ids": ["AT-SENSOR-PICK-FAST-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/services/sensor_pick.py", "smplwise_vms/backend/smplwise/services/natural_name.py", "docs/changes/SENSOR-PICK-FAST-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SENSOR-PICK-FAST-2810-1", "requirement_ids": ["R-SENSOR-PICK-FAST-2810-1"], "task_ids": ["SENSOR-PICK-FAST-2810"],
 "title": "The choice of a sensor is the same and reads less; accounts and customers by name are in counting order", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest tests/test_sensor_pick_fast_2810.py tests/test_account_name_order_2810.py tests/test_meter_name_order_2800.py tests/test_resident_bills_office_2790.py -q"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
