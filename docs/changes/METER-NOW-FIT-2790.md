# METER-NOW-FIT-2790 - every value of a meter can be read on its first screen

Row `METER-NOW-FIT-2790`, version 2.79. Branch `pilot/METER-NOW-FIT-2790` on the train of 2.79 (`7fe7b947f`), one commit.
Styles only, in one file: no new text, no migration, no server code, no setting, no permission. Nothing was run against a site, a meter or the lab.

## What broke, and the change

Found with the invented building as it is; the same code is in the published 2.78.0.

| # | What broke | The change in `meter-now.ts` |
|---|---|---|
| 1 | Laptop, 1366 x 768, a meter with an alert: the band of the alert takes a line, and the last row of "Values by phase" (frequency, consumption counter, export counter) went under the charts | In a window up to 860 px high the rows of the table come closer (from 24 px and not from 34 px), and the row of cards is never lower than what is in it; the charts below give the room |
| 2 | The same in English, and worse: "0.2% imbalance" broke in two lines, which made every row 47 px high, so the apparent power and the power factor were hidden too | In the same window the words are one size smaller and stay on one line |
| 3 | Tablet held upright, 768 x 1024, English: "0.2% imbalance" was written over the voltage and the current of L3 | In a narrow card the words are written small, in two lines, in their own column. In Hebrew there was no overlap; the same words take two lines and not three |

The order, the colours and the numbers do not change. This card is on the page of an electricity meter only; a water meter has no values by phase.

## Tests

`frontend/tests/unit-meter-now-fit-2790.spec.ts`: a meter with an alert and one without, Hebrew and English, at 1366 x 768, 1440 x 900, 1920 x 1080,
1024 x 768 and 768 x 1024. No word leaves the card, none is covered, no two lie on each other, and the page does not scroll. It runs against a development
server; on a build every test in it is skipped, as in the other specs of the invented building.

All of 2026-12-23, on the test server, on a copy of `7fe7b947f`.

| Hour | What ran | Result |
|---|---|---|
| 11:53 | The new spec before the change | 3 failed, 7 passed: 1366 x 768 in both languages, 768 x 1024 in English, each on the fault it is about |
| 11:54 | The new spec after the change | 10 passed of 10 |
| 12:00 | `unit-meter-control-pages-2780`, `unit-meter-control-tabs-2780`, `unit-meters-a11y-extreme-2790`, after the change | 33 passed of 33 |
| 12:01 | Pictures of three meters (an alert, no alert, the main meter) before and after, at 360 x 740, 390 x 844, 1024 x 768, 1440 x 900 and 1920 x 1080, both languages | The same in 25 of 30; in the other 5 up to 4 pixels differ, all in the head of the page and none in the meter |
| 12:07 | Types of the application and of the tests, lint of the two files | passed |

NOT_RUN: the full gate, the pixel comparison, the suites of the other modules, a real tablet, the other languages (Arabic, Russian), the other styles of the
product.

Pixel baselines: none is expected to change, since no baseline shows the page of a meter; the pixel comparison itself was not run.

## Waits for 2.80

At 360 x 740 the same last row hangs out of the bottom of the card. The page scrolls there and the row can be read, so it is not in this branch.

## Evidence

`docs/design/evidence/METER-NOW-FIT-2790/`, before and after, one pair for each row of the table above, and the tablet in Hebrew. All the data in the pictures is invented. The files
are stored with 256 colours, so they are not a baseline for a pixel comparison.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "METER-NOW-FIT-2790", "title": "Every value of a meter can be read on its first screen: a laptop with an alert, a tablet in English", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-CONTROL-2780"], "chapters": [],
 "screens": ["#/infra/electricity/control"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["At 1366 x 768 the frequency and both counters of a meter with an alert are in their card, in Hebrew and in English", "At 768 x 1024 in English no word covers a value of a phase",
  "At 1440 x 900, 1920 x 1080 and on a phone nothing changes"],
 "requirement_ids": ["R-METER-NOW-FIT-2790-1"], "test_ids": ["AT-METER-NOW-FIT-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/meter-control/meter-now.ts", "frontend/tests/unit-meter-now-fit-2790.spec.ts", "docs/changes/METER-NOW-FIT-2790.md"],
 "evidence": ["docs/design/evidence/METER-NOW-FIT-2790/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
[{"id": "AT-METER-NOW-FIT-2790-1", "requirement_ids": ["R-METER-NOW-FIT-2790-1"], "task_ids": ["METER-NOW-FIT-2790"],
  "title": "The first screen of a meter with an alert and of one without, five sizes, two languages", "kind": "ui", "preconditions": ["A development server; SW_UNIT_PAGES=1"],
  "procedure": ["SW_UNIT_PAGES=1 SW_BASE_URL=<dev server> npx playwright test -c playwright.unit.config.ts tests/unit-meter-now-fit-2790.spec.ts"], "expected": "All 10 tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METER-NOW-FIT-2790.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null}]
```
