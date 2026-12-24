# METER-SUM-SETTINGS-2800 - how a sum of meters is shown is a choice, and a virtual meter has its name everywhere

Row `METER-SUM-SETTINGS-2800`, version 2.80. Branch `pilot/METER-SUM-SETTINGS-2800`, cut from `pilot/ELEC-VIRTUAL-METER-2790` at `d64be9d52`. It follows `ELEC-VIRTUAL-METER-2790`
and `METER-TOTALS-2790`. On 2026-12-24 the train of 2.80 was merged in (`pilot/TRAIN-2800` at `1e7831abe`, `d30c961aa` and `5abd46cbc`). No migration, no permission changed. All data in the tests is invented; no site and no device was touched.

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

The server names no main meter (`main_ids` is empty) while nobody said what each of several feeds, so the screens show the dash by the `reason` alone. The review of 2026-12-24 found that they asked for a
main meter first: the monthly report showed the dash and the pages did not, and the demo hid it because it named them. The demo now answers as the server does, and one test on each side holds that answer.
"There is no measured number" is written only where a dash is shown: when the main meter of another building of the site measures, the number stays.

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
- `frontend/tests/unit-energy-totals-2790.spec.ts` - the rule of the two states, and of the load; the answer of the server for main meters nobody placed, as it is.
- Changed with the rule: `test_a_month_before_the_main_meter_was_there...` now has a main meter that was connected after that month, as its name says;
  `unit-meter-control-pages-2780.spec.ts` expects the load the server gives for several main meters.

## Beside the other rows of 2.80 on the same screens

`METER-NAME-ORDER-2800`, `METER-TREE-ONLY-MAIN-2800` and `A11Y-EXTREME-2800` came in with the train. One conflict, in `frontend/src/screens/electricity/settings-tree.ts`, two constants on the same lines, and both stay:
`PER = 9` from here, `NAMED = 12` from the train. `GUIDE_ALL_HE.html` is built again after every merge.

## Beside the report of 2.79

The monthly report was made by the code of the tag `v2.79.0` and by the code of this branch, over the same fifteen invented buildings, in Hebrew and in English (the sentences, the section, the
layout, the summary, the figure). In ten they are the same to the last letter, the four with several main meters that nobody placed among them. The five that differ are the ones with a main meter that has no
number for the month or for the month before, as said above. `test_until_somebody_chooses_the_report_is_the_one_of_2_79` holds five of the ten to the sentences that 2.79 printed.

## Runs

2026-12-24. `7fa4b4394` stands on the train at `1e7831abe`; `db7abcf04` adds only tests to it; `69a8071cd` is that with the train at `d30c961aa`. `66582f78a` is the correction after the review, and `a1ccdd9a2` is
that with the train at `5abd46cbc`.

| Check | Commit | Result |
|---|---|---|
| `unit-energy-totals-2790` over the source before the correction | the source of `69a8071cd`, the test of `66582f78a` | **1 failed**, 8 passed: 70 and "the sum of the units" where the dash was chosen. The failure the test was written for |
| units: `unit-energy-totals-2790`, `unit-home-energy-2790`, `unit-meter-control-2780`, `unit-meters-connect-2780`, `unit-insights` | `a1ccdd9a2` | 80 passed |
| types of the source, types of the tests, lint of the changed files | `a1ccdd9a2` | 0, 0, 0 errors |
| words catalogues (`unit-i18n-arru-completeness-2550`, `unit-i18n-core`, `unit-i18n-api-2442`), design rules | `a1ccdd9a2` | 42 passed; no count above the baseline |
| `meter-sum-settings-2800` desktop, tablet, phone | `a1ccdd9a2` | 18 passed |
| `elec-one-number-2790` desktop, tablet, phone | `a1ccdd9a2` | 41 passed, 10 skipped |
| `meter-tree-weak-offers-2800` desktop | `a1ccdd9a2` | 4 passed |
| pictures of five pages in three sizes, looked at: the tree, both choices, the main meter that is silent | `a1ccdd9a2` | on a desktop of 1440 x 900 the card of the two choices ends at 890 px, under nine meters, without scrolling |
| server: `test_meter_sum_settings_2800` | `a1ccdd9a2` | 15 passed |
| server: `test_meter_totals_2790` | `7fa4b4394` | 33 passed |
| server: `test_energy_api`, `test_wire_consumption_2450` | `7fa4b4394` | 28 passed |
| server: `test_insight215_report`, `test_count_forms_2660`, `test_wire_drift_2550`, `test_docs_settings_2550`, `test_rbac_matrix`, `test_monthly_report_email_2650` | `7fa4b4394` | 157 passed, 1 skipped, **2 failed**: `test_a_real_pdf_renders_through_the_child_with_hebrew`, `pdf_unavailable`. The code of `v2.79.0` fails the same two on this workstation: it cannot draw a PDF |
| server: `test_page_routes_2770`, `test_i18n_backend_2490c` | `db7abcf04` | 27, 19 passed |
| server: `test_monthly_report_review_2650` | `db7abcf04` | not finished: 27 passed, and the time limit stopped it |
| `unit-meter-control-pages-2780` | `7fa4b4394` | 12 passed |
| `elec-existing-abilities-2780` in three sizes | `7fa4b4394` | 72 passed, 2 skipped, and the one that reads a document failed for want of it in the copy; it passed on `69a8071cd` |
| `home-simple-2420` in three sizes | `7fa4b4394` | 22 passed, 44 skipped |

The pages of the meters before a choice, beside the ones of the train at `5abd46cbc`, word by word and pixel by pixel (five invented buildings, four pages, three sizes): 33 of 60 the same. In the other 27: the load of a
main meter that is silent and the load of several main meters in the demo, both as said above; up to 154 faint pixels of drawing, mostly of the logo; and the alerts of the list, which the train had not loaded yet when its
picture was taken. The last is a reading and not a proof; the comparison is in the queue again, with a wait for the alerts.

The line "ביחידות 2,384" that was read empty on the phone on 2026-12-23: it is not a fault of the screen. The number and the words beside it are drawn in one step, and the new test that looks at every frame finds no
frame with the one and without the other, in three sizes. The old test read the words once, on a development server that was reloading its pages; it now waits for them.

NOT_RUN:

- `unit-meter-control-pages-2780`, `elec-existing-abilities-2780` and `home-simple-2420` on `a1ccdd9a2`: in the queue of the workstation.
- the rest of the energy, report, permission, contract and text tests of the server on `a1ccdd9a2`, and the two PDF tests: in the queue of the runner.
- the pixel baselines on the runner. One of them shows a page of this row (`layout-audit30-e-infra`, the electricity meters at 1440), and before a choice this row does not change it.
- a real site or a real device: not touched, by the rules of the row.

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
