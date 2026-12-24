# CUSTOMER-CARD-RESIDENT-VIEW-2810 - on a customer's card, what the residents' app shows each of his people

## State and next step

| | |
|---|---|
| Branch | `pilot/CUSTOMER-CARD-RESIDENT-VIEW-2810`, with `pilot/TRAIN-2800` of 24.12 07:20; target version 2.81 |
| Status | server and contract; the screen is on `pilot/CUSTOMER-CARD-RESIDENT-VIEW-UI-2810` ; the design was approved on 2026-12-24 and both board with `CUSTOMER-RESIDENT-VIEW-2830.md` |
| Data | no migration, nothing is written |

## The rules

1. **The app's own answer.** Whose bills and of which days is `gate_bills.Known.stays`; which bills those days show is `resident_bills.seen`; the
   list and the consumption of one person are `resident_bills.bills` and `resident_bills.usage`. The resident's own routes call the same four.
   There is no second calculation: a rule that changes there changes here.
2. **A reason is found by asking the same functions again with one thing changed**: as if he were marked, as if his number were confirmed, as if
   the days after leaving never ended. So a reason is said only when it really stands in the way, and `with_mark` and `waiting` are what would open.
3. **One customer.** Only his stays at this customer. A resident who also has a place of another customer sees those bills in his app, and they
   are said on that customer's card.
4. **By the number, not by the card.** A phone signs in to every card of its number. When two of the customer's contacts have one number, both
   see what either of them is marked for.
5. **Nobody is written to and nothing is opened from here.** The word about a new number, the mark and the days are given where they always were,
   with the permission that they always asked for.

## Who is told what

The server leaves out what the caller may not see. It is not sent and hidden by the screen.

| The caller | Gets |
|---|---|
| sees the bills of neither kind | 403, in the audit log. Nothing about the people, not even how many |
| sees the bills of one kind | that kind only: in the counts, in the reasons, in the bills of one person |
| sees bills, not the residents of a contact's building | that contact is not in `people`; `elsewhere` is true. Opening it answers 404, as a card that does not exist |
| sees bills, not the consumption on the card (`Reach.reads_use`) | `usage_kinds` and `usage` without that kind |
| does not manage the residents of the building, or has not their page | the reason `new_number` and how many bills wait, and `new_number` null: no digits, no names of whoever wrote or confirmed |
| anybody, while residents get no bills here or the customers are off | 404 |

By role (`tests/test_customer_resident_view_2810.py` asks for each of them, and for each kind by itself):

| Role | The card | The bills of one person | Consumption |
|---|---|---|---|
| system administrator, or `energy.bills` / `water.bills` with `tenants.view` | yes | yes | with `energy.view` / `water.view` |
| customer management (`customers.bills`, `customers.manage`, `tenants.view`) | yes | yes | by the pages of the bills, as on the card itself |
| `tenants.manage` without a permission for bills | 403 | 403 | - |
| `energy.view`, `energy.manage` without bills | 403 | 403 | - |
| the administrator of a site, or anybody else with bills and without `tenants.view` | the figures of the customer, no person | 404 | - |
| a page of the bills that was closed to him | 403 | 403 | - |

## The contract (`wire/customer_resident_view.py`)

`GET /customers/{customer_id}/resident-view` - one request for the whole card:

```json
{"customer_id": "c1", "kinds": ["electricity", "water"], "app_on": true, "issued": 3, "elsewhere": false, "hidden": [],
 "people": [{"card_id": "0123456789abcdef", "app": true, "starts_on": null, "since": "2026-11-01", "until": null,
   "bills": {"count": 2, "first": "2026-11-01", "last": "2026-11-30"}, "with_mark": null,
   "waiting": {"count": 1, "first": "2026-10-01", "last": "2026-10-31"}, "opens_on": null, "why": ["new_number"], "new_number": null}]}
```

`GET /customers/{customer_id}/resident-view/{card_id}` - one person, when somebody opens him:

```json
{"card_id": "0123456789abcdef", "kinds": ["electricity", "water"], "usage_kinds": ["electricity"], "bills": null, "usage": []}
```

`bills` is `ResidentBills` and `usage` a list of `ResidentUsageKind`, the models of the resident's own routes. `hidden` is `BillsHidden`, of
`GET /resident-bills/hidden`, this customer's rows only.

| `why` | It means | It is put right by |
|---|---|---|
| `left` | his days here are over | - |
| `not_yet` | his first day here has not come, by his card or by the customer's entry (`starts_on`, RESIDENT-FIRST-DAY-2800) | - |
| `not_marked` | not marked as receiving bills; `with_mark` says what the mark would open | the mark, on the customer's people |
| `no_number` | his card has no telephone number | the resident's card |
| `no_app` | no device of his number is connected | the resident, with an invitation |
| `new_number` | bills of the days before a new number wait; `opens_on` when they open by themselves | the office's word (RESIDENT-BILLS-PHONE-OK-2800) |
| `no_bills` | no bill was issued to this customer yet | - |
| `no_days` | nobody wrote since when the place is held, or his card is in a unit that is not of this customer | the entry day |
| `no_unit` | bills of his days are shown to nobody: their meter has no unit, or another one (`hidden`) | the meter's unit |
| `other_days` | every bill is of days that are not his | - |

In that order; more than one may hold at once. `no_app` and `new_number` may be said beside bills that are shown.

## Where it is

| What | Where |
|---|---|
| The two answers | `services/customer_resident_view.py`, `routers/customer_resident_view.py` |
| Whose bills, for one phone and for many cards | `services/tenants/gate_bills.py`, `Known` |
| Which bills | `services/resident_bills.py`, `issued`, `seen`, `count`, `bills`, `usage` |
| The new numbers of a whole card | `services/tenants/new_number.py`, `views`; the route of one card uses the same |
| Generated types | `frontend/src/api/generated/wire-customer-resident-view.ts` |

## One request instead of one for each contact

The card asked `GET /resident-bills/new-number/{card_id}` once for each contact who receives bills. It asks `GET /customers/{id}/resident-view` once.
The other requests of the card are as they were. Before is the code of the train (`25c834307`), after is this branch (`537db797b`). A quarter of
the invented people have a new number; one process, a loaded Windows computer, the median of 7 readings (3 for 200 people):

| Contacts who receive bills | Requests | Database statements | Time | Bytes |
|---|---|---|---|---|
| 1 | 1, then 1 | 62, then 71 | 80 ms, then 56 ms | 357, then 770 |
| 20 | 20, then 1 | 715, then 79 | 1,238 ms, then 119 ms | 6,405, then 7,314 |
| 200 | 200, then 1 | 7,150, then 169 | 10,866 ms, then 356 ms | 64,050, then 72,024 |

The time before is of requests one after the other; a browser sends a few of them together. What still grows is two short reads of the log for
each new number (the last digits of the number before it), not for each person.

The request for one card is still there, for the card of a resident. The measuring showed that it had begun to read the bills also of a card without
a new number; it does so no more (`new_number.Told` reads when it is asked).

## Limits

1. `app` says that a device is connected, not that he opened a bill. Whether a bill was looked at is not kept anywhere.
2. The figures are of the moment of the request. The card reads them again after something was put right from it, not by itself.
3. The one-person answer has the last bills that the app itself lists (`more` says that there are earlier ones).

## Tests

On the Linux test server and on a Windows computer, SQLite in files. Red first: `25c8343071` has the tests without the answer, and there 78 of
them fail (Linux, 24.12); with it all 89 pass.

| What | Head | Result |
|---|---|---|
| `test_customer_resident_view_2810.py`, Linux | `17fa69453` | 89 passed |
| `test_customer_resident_view_2810.py` on Windows: the tests of the app itself with each answer compared, every reason, every role, one request; `test_resident_bills_new_number_2800.py` | `17fa69453` | 129 passed |
| `test_resident_bills_2790.py`, `test_resident_first_day_2800.py` | `537db797b` | 136 passed |
| `test_resident_bills_office_2790.py`, `test_turnover_card_2800.py` | `537db797b` | 67 passed |
| `test_customer_resident_view_2810.py`, in the run before that | `537db797b` | 88 passed, 1 failed: the test did not name `starts_on` |
| `test_resident_bills_2790.py`, `test_resident_bills_office_2790.py`, `test_resident_bills_new_number_2800.py`, `test_resident_first_day_2800.py`, `test_turnover_card_2800.py`, Linux | `17fa69453` | 243 passed |
| Linux: `test_customer_role_2800.py`, `test_customer_role_pages_2800.py`, `test_customer_page_access_2800.py`, `test_page_routes_2770.py`, SQL in routers, wire models, route coverage, read connections, `test_docs_settings_2550.py`, `test_singletons_registered.py` | `17fa69453` | 982 passed, 3 skipped, 1 failed: the next line |
| `test_every_module_level_singleton_is_registered_or_recorded` | `17fa69453` | fails here, and not because of this branch: the train of 24.12 07:20 that is merged in it had `services/meter_discovery.py`, `_left_out`, without a reset. The test failed on that train with that one name, the train put it right in `95c43e8f1`, and it passes there since |
| The gate's attack tests (`test_tenants_gate_attacks_2690.py`, `test_tenants_gate_2690.py`), the sweep of page access (`test_page_access_sweep_2770.py`), Linux | `17fa69453` | 152 passed |
| Generated types (`gen_wire_types.py --check`) | `17fa69453` | passed |
| ruff, undefined and unused names, of the changed files | `17fa69453` | one finding: `gate_payments.local_date` named `ZoneInfo` in a type and did not import it (nothing fails from it at run time). Imported after it; ruff was not run again |
| The full gate | - | NOT_RUN |

## Registry lines

`management/tasks.json`:

```json
{"id": "CUSTOMER-CARD-RESIDENT-VIEW-2810", "title": "On a customer's card: what the residents' app shows each of his people, and why somebody sees nothing", "epic": "TENANTS",
 "phase": "V2", "dependencies": ["RESIDENT-BILLS-2790", "RESIDENT-BILLS-PHONE-OK-2800", "CUSTOMER-ROLE-2800"], "chapters": [], "screens": [], "owner_role": "fullstack",
 "requires_hardware": false,
 "acceptance": ["The answer for each person is the one his own app gets, by the same functions", "Whoever may not see the residents or the bills does not get them from the server", "One request for the whole card, whatever the number of its people"],
 "requirement_ids": ["R-CUSTOMER-CARD-RESIDENT-VIEW-2810-1"], "test_ids": ["AT-CUSTOMER-CARD-RESIDENT-VIEW-2810-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/customer_resident_view.py", "smplwise_vms/backend/smplwise/routers/customer_resident_view.py", "docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md"],
 "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CUSTOMER-CARD-RESIDENT-VIEW-2810-1", "requirement_ids": ["R-CUSTOMER-CARD-RESIDENT-VIEW-2810-1"], "task_ids": ["CUSTOMER-CARD-RESIDENT-VIEW-2810"],
 "title": "What the residents' app shows each person of a customer: the app's own answer, every reason, every role, one request", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_customer_resident_view_2810.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-24.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
