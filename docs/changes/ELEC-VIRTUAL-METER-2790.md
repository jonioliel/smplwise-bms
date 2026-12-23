# ELEC-VIRTUAL-METER-2790 - a main meter that does not report is a dash, and its units a virtual meter

Row `ELEC-VIRTUAL-METER-2790`, version 2.79. Branch `pilot/ELEC-VIRTUAL-METER-2790`, cut from `pilot/TRAIN-2790` at `4c372dfd1`. It follows `ELEC-ONE-PLACE-2790` and
`METER-TOTALS-2790`. No migration, no permission changed. All data in the tests is invented; no site and no device was touched.

## Why

`ELEC-ONE-PLACE-2790` put the sum of the units in the place of a main meter that does not report, and said so in words. On 2026-12-23 the owner chose the other way: a
dash, and under it the sum of the units as a virtual meter, so that nobody takes it for a measurement.

## What a person sees

| page | the number | under it |
|---|---|---|
| the meters page, a tile | "–" | "הראשי לא מדווח מאז 22:14", and "מונה וירטואלי · סכום היחידות 2,384 קוט״ש" |
| the control page, the use of today | "–" | the same two lines; yesterday is not compared with a dash |
| the home page, energy, today | "–" | the same two lines; the estimate of the cost is of the virtual meter |
| the home page, the tile of electricity | "–" | "מונה וירטואלי 2,384 קוט״ש" |
| the home page, the button of electricity | "לא מדווח": a sum would be cut there; the whole of it is its hint | |

An hour of another day is written with its date: "22.12 22:14". A main meter that never reported has no hour: "הראשי לא מדווח".

When it is so: the server answers `of: "units"`, there is a main meter, it is not `several_mains` and not `late`. That is a main meter without a number for the period, and one that
ceased in the middle of it and measured less than its units. One rule for all the pages: `saidOf` in `frontend/src/electricity/totals.ts`.

What did not change:

- Several main meters that nobody placed, and a main meter that was connected in the middle of the period: the sum of the units, and the screen says that it is one.
- A main meter that ceased in the middle and still measured more than its units (the month, a day after it went silent): what it measured, and "המונה הראשי הפסיק לדווח".
- A site with several buildings in which one main meter is silent: the sum, and "יש מונה ראשי שלא מדווח". With that building chosen: the dash and the virtual meter.
- The load on the control page: without its main meter it is added up from the units and marked as worked out, as in 2.78. The name of a virtual meter there: 2.80.
- The monthly report: the sum of the units and the reason in a sentence. Its words do not contradict the screens, but it has no dash and no virtual meter: 2.80.

On a phone the two lines take the height of one row of the list of the control page, only while the main meter is silent. Nothing scrolls that did not scroll before.

## The answer of the server

`EnergyTotals` (`GET /energy/totals`, `summary.totals` of `GET /energy/control`) has one more field, `main_silent_since`: the last report of a main meter that ceased to report, the
first to cease when there are several; null when they all report or one never did. It may be left out. The home page needs it: it reads no list of meters.

## Tests

- `smplwise_vms/backend/tests/test_meter_totals_2790.py` - the field while the main reports, after it ceased, and for each building of two.
- `frontend/tests/unit-energy-totals-2790.spec.ts`, `unit-home-energy-2790.spec.ts` - the words, the hour and the date, two silent main meters, the states that did not change.
- `frontend/tests/elec-one-number-2790.spec.ts` - the same dash, reason and virtual meter on the meters page and the control page; the home page; the lines at every width of a phone in both
  languages; the band of the control page takes no row from its table and adds no scrolling; the button and the tile of the home page cut no number.

## Runs

On `80f897167`, on the test server, 2026-12-23. After it only documents changed.

| what | result |
|---|---|
| types, lint of the changed files, build | 0 errors, 0 errors, exit 0 |
| `elec-one-number-2790.spec.ts` | desktop 13 passed 4 skipped, tablet 12 passed 5 skipped, phone 16 passed 1 skipped |
| `elec-existing-abilities-2780.spec.ts` (what the pages of the meters could do before) | desktop 22 passed, tablet 21 passed 1 skipped, phone 21 passed 1 skipped |
| the home page and the meters page (4 specs) | desktop 69 passed, tablet 23 passed 46 skipped, phone 22 passed 47 skipped |
| the unit specs of the sums, the home, the control and the connection | 58 passed |
| the pages of the control, apart | 12 passed |
| the catalogue of the texts and the design rules | 51 passed |
| the server: sums, parts, bills, control, wire | 164 passed on `263b04862`; no file of the server changed after it |

The skipped tests are for another size of a screen. NOT_RUN: the pixel baselines (`npx playwright test tests/pixel-*.spec.ts` on the runner), the full check of 2.79, a real site.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "ELEC-VIRTUAL-METER-2790", "title": "A main meter that does not report is a dash, with the sum of the units under it as a virtual meter", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["ELEC-ONE-PLACE-2790", "METER-TOTALS-2790"], "chapters": [], "screens": ["#/infra/electricity/meters", "#/infra/electricity/control", "#/home/energy"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["When the main meter does not report, its number is a dash and the screen says since when", "Under it stands the sum of the units, named a virtual meter", "The meters page, the control page and the home page say the same"],
 "requirement_ids": ["R-ELEC-VIRTUAL-METER-2790-1"], "test_ids": ["AT-ELEC-VIRTUAL-METER-2790-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/electricity/totals.ts", "smplwise_vms/backend/smplwise/services/meter_totals.py", "docs/changes/ELEC-VIRTUAL-METER-2790.md"],
 "evidence": [],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-ELEC-VIRTUAL-METER-2790-1", "requirement_ids": ["R-ELEC-VIRTUAL-METER-2790-1"], "task_ids": ["ELEC-VIRTUAL-METER-2790"],
 "title": "A main meter that does not report is a dash with a virtual meter under it, on every page", "kind": "e2e",
 "preconditions": ["Build tied to a recorded commit", "The development server for the invented building"],
 "procedure": ["cd frontend && npx playwright test tests/elec-one-number-2790.spec.ts tests/unit-energy-totals-2790.spec.ts tests/unit-home-energy-2790.spec.ts", "cd smplwise_vms/backend && pytest tests/test_meter_totals_2790.py"],
 "expected": "All tests pass on the desktop, tablet and mobile projects", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
