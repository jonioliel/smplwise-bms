# METER-SUM-SETTINGS-2800 - how a sum of meters is shown is a choice, and a virtual meter has its name everywhere

Row `METER-SUM-SETTINGS-2800`, version 2.80. Branch `pilot/METER-SUM-SETTINGS-2800`, cut from `pilot/ELEC-VIRTUAL-METER-2790` at `d64be9d52`. It follows `ELEC-VIRTUAL-METER-2790`
and `METER-TOTALS-2790`. On 2026-12-24 the train of 2.80 (`pilot/TRAIN-2800` at `1e7831abe`) was merged in. No migration, no permission changed. All data in the tests is invented; no site and no device was touched.

## Why

On 2026-12-23 the owner took the recommendations about the sums of the meters and asked that two of them can be changed in the settings. The load of the control page and the
monthly report were left out of `ELEC-VIRTUAL-METER-2790`, and there a sum of the units still stood in the place of a measurement.

## The two settings

Settings, "איזה מונה מזין איזה", the card "סכומים במסכים". A choice is saved as it is made (`PATCH /energy/settings`, `energy.manage`).

| key | the default | the other choice |
|---|---|---|
| `energy.unplaced_mains`: several main meters that nobody placed | `units`: the sum of the units, as in 2.79 | `dash`: a dash, "כמה מונים ראשיים שלא סודרו", and the sum of the units as a virtual meter |
| `energy.place_sums`: the numbers above the list of the meters page when a floor, a unit or an area is chosen | `place`: of what was chosen, as in 2.79 | `building`: of the whole building; each number says "כל האזורים". The list, the control page and the home page are not changed by it |

So that both are on the first screen of a desktop, under the list, a page of the list "which meter feeds which" has 9 meters (13 before). Approved.

**Until somebody chooses**, every page and every report is the one of 2.79, except: the nine meters on a page, and a main meter that has no number (below). A report whose number stands
is said to the letter as in 2.79, in Hebrew and in English; a dash that was chosen has sentences of its own (`energy_several_mains_dash`).

They change what is written and never what is counted: the sums, the history and the bills are the same with every choice.

## A virtual meter where a sum of the units was shown as a measurement

- **The load on the control page.** A main meter that does not report: a dash, and "מונה וירטואלי · סכום היחידות 216.7 kW". So too for several main meters when a dash was chosen. It
  stays a number with "מחושב" when there is no main meter, and when the main meter reports and has no sensor of its load.
- **The monthly report**, in Hebrew and in English, in the page, the PDF, the cover, the summary and the preview: `total_kwh` is null, the total is a dash, and a sentence says that the
  main meter has no number for the whole of the month and names the virtual meter with its sum. The month before has the same rule (`prev_virtual_kwh`). A main meter that was
  connected after that month is not missing from it: the sum of the others stays a number.
- **The home page**: the button of electricity says "לא סודר" when the dash is of several main meters, and "לא מדווח" when the main meter is silent.

## The answers of the server

- `EnergyTotals.unplaced_dash`: the choice `dash`. A screen applies it only together with `reason: "several_mains"`.
- `GET /energy/totals?as_set=true`: the page whose numbers may stay of the whole building asks with it. `whole_building: true` says that the place was left out.
- `EnergySettings.values` may hold text beside numbers and booleans.
- The report: `virtual_kwh` and `prev_virtual_kwh`, only when there is one.

The demo without a server now adds up the load of several unplaced main meters, as the server does since 2.79; it showed a dash there.

## Tests

- `smplwise_vms/backend/tests/test_meter_sum_settings_2800.py` - the defaults, a wrong value, the sums do not change with the choice, the place and the whole building, the report in both
  languages and all its forms, several main meters by the setting, the month before; five buildings whose report is, until somebody chooses, to the letter the one of 2.79.
- `frontend/tests/meter-sum-settings-2800.spec.ts` - the choices are made in the settings and seen on the pages; the load; the numbers of the whole building; the pages before a choice;
  the words beside the number of the control page, in every frame. Three sizes.
- `frontend/tests/elec-one-number-2790.spec.ts` waits for the words beside the number of the control page, where it read them once.
- `frontend/tests/unit-energy-totals-2790.spec.ts` - the rule of the two states, and of the load.
- Changed with the rule: `test_a_month_before_the_main_meter_was_there...` now has a main meter that was connected after that month, as its name says;
  `unit-meter-control-pages-2780.spec.ts` expects the load the server gives for several main meters.

## Beside the rows of 2.80 that are not in the train yet

A trial merge of 2026-12-24 (local, not pushed), on this branch:

| Row | Head read | Result |
|---|---|---|
| `METER-NAME-ORDER-2800` | `359eb317c` | no conflict |
| `METER-TREE-ONLY-MAIN-2800` | `968d72510` | one, in `frontend/src/screens/electricity/settings-tree.ts`, two constants on the same lines. Both stay: `PER = 9` with its comment from here, `NAMED = 12` with its comment from there; `PER = 13` goes |
| `A11Y-EXTREME-2800` | `9c9ef65f1` | none with this branch. Three with the train itself, in `customer-card/turnover-{dialog,logic,styles}.ts`, which this branch does not touch |

## Runs

State on 23.12.2026, 13:05: **not finished**. No check ran on the head of the branch (`65ff8b118`, the train of 2.79 at `9cd107a82` merged in, and the commit of this table). The rows below are of earlier commits of the branch.

| Check | Commit | Result |
|---|---|---|
| types, lint, build | `37b4bbe53` | 0 errors, 0 errors, built |
| units (`unit-energy-totals-2790`, `unit-home-energy-2790`, `unit-meter-control-2780`, `unit-meters-connect-2780`) | `37b4bbe53`, `675dcb0d7` | 60 passed, 60 passed |
| `unit-meter-control-pages-2780` | `37b4bbe53` | 12 passed |
| `meter-sum-settings-2800` desktop, tablet, phone | `37b4bbe53` | 4, 4, 4 passed |
| `elec-one-number-2790` desktop, tablet | `37b4bbe53` | 13 passed 4 skipped, 12 passed 5 skipped |
| `elec-one-number-2790` phone | `37b4bbe53` | 15 passed, 1 skipped, **1 failed**: the band of the control page was 123 px high against 62, 46 more are allowed. Changed in `675dcb0d7` (the load ends the line of the virtual meter); that test did not fail there |
| reports (`insights`) | `37b4bbe53` | 95 passed, 7 skipped |
| server tests | `37b4bbe53` | about 930 passed, **1 failed**: `test_energy_api.py::test_settings_values_ranges_and_estimate`, which the train had fixed in `637ab95f1`; that commit came in with the merge |
| words catalogue, design rules | `37b4bbe53` | 52 passed **1 failed**, exit 1. Fixed in `52ffc2140` |
| words catalogue, design rules | `675dcb0d7` | 53 passed, exit 0 |
| types, lint | `675dcb0d7` | source 0 errors; the types of the tests hit the time limit, no result; lint 0 errors |
| `meter-sum-settings-2800` desktop, tablet, phone | `675dcb0d7` | 3 passed **1 failed**, 4 passed, 4 passed. The failure: the card of the two choices ended at 925 px of 900. Changed in `65ff8b118` (9 meters on a page of the tree), not run since |
| `unit-meter-control-pages-2780` | `675dcb0d7` | 9 passed, **3 failed**, all at the time limit of 90 s |
| `elec-one-number-2790` desktop, tablet | `675dcb0d7` | 8 passed 4 skipped **5 failed**, 5 passed 5 skipped **7 failed**, all at the time limit of 60 s |
| `elec-one-number-2790` phone | `675dcb0d7` | 12 passed, 1 skipped, **4 failed**. Three: a time limit or a closed page. One is not a time limit: "one number: the whole building", where the line "ביחידות 2,384, הפרש 233" of the control page was read empty |

The failures on `675dcb0d7` came while the test server was heavily loaded, and the same tests had passed on `37b4bbe53`. That the load is the cause is an assumption: it was not proven by a second run, and the empty line of the phone is to be looked at first if it comes back.

NOT_RUN on the head of the branch, each with its command (in `frontend/`, on a dev server, unless said otherwise):

- `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`, and the same with `tsconfig.tests.json`; `eslint` on the changed files; `vite build`
- `npx playwright test tests/meter-sum-settings-2800.spec.ts` and `npx playwright test tests/elec-one-number-2790.spec.ts`, in three sizes
- `npx playwright test tests/elec-existing-abilities-2780.spec.ts` in three sizes: never run on this branch
- the home page specs in three sizes: never run on this branch
- `SW_UNIT_PAGES=1 npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-pages-2780.spec.ts`, the units, the words catalogue and the design rules, the reports
- in `smplwise_vms/backend`: `python -m pytest tests/test_meter_sum_settings_2800.py tests/test_meter_totals_2790.py tests/test_meter_control_review_2780.py tests/test_energy_api.py` and the rest of the energy and report tests
- `meter-sum-settings-2800` has one more assertion since `cda7be80e` (the words of the tiles keep off the arrow): it has never run
- pictures: the ones that were looked at are of `37b4bbe53`; the phone band, the heads of the tiles and the settings page changed after them

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "METER-SUM-SETTINGS-2800", "title": "How a sum of meters is shown is a choice in the settings, and a virtual meter is named in the load now and in the monthly report", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["ELEC-VIRTUAL-METER-2790", "METER-TOTALS-2790"], "chapters": [], "screens": ["#/system/infra/meter-tree", "#/infra/electricity/meters", "#/infra/electricity/control"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The sum of several main meters nobody placed is the units or a dash, as chosen in the settings", "The numbers of the meters page are of the chosen place or of the whole building, as chosen in the settings", "The defaults are what 2.79 shows", "The load now and the monthly report show a dash and a virtual meter when the main meter has no number"],
 "requirement_ids": ["R-METER-SUM-SETTINGS-2800-1"], "test_ids": ["AT-METER-SUM-SETTINGS-2800-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/screens/electricity/settings-sums.ts", "smplwise_vms/backend/smplwise/services/meter_totals.py", "docs/changes/METER-SUM-SETTINGS-2800.md"],
 "evidence": [],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-SUM-SETTINGS-2800-1", "requirement_ids": ["R-METER-SUM-SETTINGS-2800-1"], "task_ids": ["METER-SUM-SETTINGS-2800"],
 "title": "The two choices of how a sum is shown, and the virtual meter in the load and in the report", "kind": "e2e",
 "preconditions": ["Build tied to a recorded commit", "The development server for the invented building"],
 "procedure": ["cd frontend && npx playwright test tests/meter-sum-settings-2800.spec.ts tests/unit-energy-totals-2790.spec.ts", "cd smplwise_vms/backend && pytest tests/test_meter_sum_settings_2800.py"],
 "expected": "All tests pass on the desktop, tablet and mobile projects", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
