# METER-SUM-SETTINGS-2800 - how a sum of meters is shown is a choice, and a virtual meter has its name everywhere

Row `METER-SUM-SETTINGS-2800`, version 2.80. Branch `pilot/METER-SUM-SETTINGS-2800`, cut from `pilot/ELEC-VIRTUAL-METER-2790` at `d64be9d52`. It follows `ELEC-VIRTUAL-METER-2790`
and `METER-TOTALS-2790`. No migration, no permission changed. All data in the tests is invented; no site and no device was touched.

## Why

On 2026-12-23 the owner took the recommendations about the sums of the meters and asked that two of them can be changed in the settings. The load of the control page and the
monthly report were left out of `ELEC-VIRTUAL-METER-2790`, and there a sum of the units still stood in the place of a measurement.

## The two settings

Settings, "איזה מונה מזין איזה", the card "סכומים במסכים". A choice is saved as it is made (`PATCH /energy/settings`, `energy.manage`).

| key | the default | the other choice |
|---|---|---|
| `energy.unplaced_mains`: several main meters that nobody placed | `units`: the sum of the units, as in 2.79 | `dash`: a dash, "כמה מונים ראשיים שלא סודרו", and the sum of the units as a virtual meter |
| `energy.place_sums`: the numbers above the list of the meters page when a floor, a unit or an area is chosen | `place`: of what was chosen, as in 2.79 | `building`: of the whole building; each number says "כל האזורים". The list, the control page and the home page are not changed by it |

So that both are on the first screen of a desktop, under the list, a page of the list "which meter feeds which" has 9 meters (13 before).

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
  languages and all its forms, several main meters by the setting, the month before.
- `frontend/tests/meter-sum-settings-2800.spec.ts` - the choices are made in the settings and seen on the pages; the load; the numbers of the whole building. Three sizes.
- `frontend/tests/unit-energy-totals-2790.spec.ts` - the rule of the two states, and of the load.
- Changed with the rule: `test_a_month_before_the_main_meter_was_there...` now has a main meter that was connected after that month, as its name says;
  `unit-meter-control-pages-2780.spec.ts` expects the load the server gives for several main meters.

## Runs

@RUNS@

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
