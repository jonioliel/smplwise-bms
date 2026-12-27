# METERS-TABLE-FIT-2820 - the tables of the electricity and water meters are not wider than their cards

Branch `pilot/METERS-TABLE-FIT-2820`, base `pilot/TRIAL-2820` (a82638b889). Version 2.82. Interface only, no migration.

The meters page (`#/infra/electricity/meters`) on a tablet that lies on its side, 1024 px: the table was wider than its card and scrolled sideways. A control screen does not scroll.

## 1. The cause

Every column of the shared table is as wide as its words. The mark of an alert ("a difference in the board") joins a row a moment after the rows are drawn, stands in one line, and widens its
column. Nothing gives way for it. Measured at 1024 px on the test server, before the change:

| Page | Too wide by |
|---|---|
| Hebrew | 18 px |
| English, before the mark and after it | 70 px, 152 px |
| The longest names, before the mark and after it | 192 px, 225 px |

The table of the water meters (`#/infra/water/meters`) has no mark of an alert, and has the same fault in another way. This is read from the code and was not measured: a cell of the shared table
stands in one line, and there the name and the place were not cut at any length, so one long name widens the table without a limit.

## 2. The change

* `sw-table` has a new property, `fit`. The column whose text is cut (`truncate`) takes what the other columns leave, and not less than 8 rem. Without the property nothing changes, so the other
  tables of the product are as they were.
* The electricity meters page sets it below 1100 px, where the page already drops its secondary cells.
* There, the words of the mark break into a second line.
* The water meters page: the name and the place are cut with an ellipsis and say the whole of it in their title, as the name in the electricity table does. Below 1100 px it sets `fit` too.
* After the first round of the merged tree (27.12) the table of the water meters was still wider than its card: 246 px at 900, 186 at 960, 122 at 1024, 47 at 1099, 171 at 1100 and 91 at 1180,
  with usual names too. Two columns were cut and each kept its least width, and from 1100 px `fit` was off. Below 1366 px the place now stands under the name, in the same cell, both cut with an
  ellipsis and whole in the title; `fit` is on in all of that range, the cells have less space at their sides, and below 1024 px the tree of the places is 180 px wide. The floor, which was left
  out below 1100 px, is said again.
* With the longest names it was too wide from 1280 px as well: 192 px (English 233) at 1280, 106 (147) at 1366 and 32 (73) at 1440. From 1366 px, where the name and the place have a column each,
  both are now cut at half of what is left, and not at 260 px each.
* The table of the electricity meters ran for the first time on 27.12, on the merged tree, and was too wide as well. Usual names, Hebrew: 80 px at 900, 20 at 960, 82 at 1100, 2 at 1180; English: 121,
  61, 181, 101. The longest names: up to 228 px in Hebrew and 321 in English, and up to 1366 px (55, English). Below 1366 px it now sets `fit` too, with less space at the sides of the cells and the
  marks in their short form. The first form of this (da40034eb5) fitted from 1100 px and not at 900 (up to 68 px, English, the longest names), 960 (8) and 1024 (4); there the name took all that the
  place did not need for its longest word, and a place of three words stood in three lines. Now the place has a width of its own that grows with the screen, takes up to two lines and is cut there,
  with the whole of it in the title. Below 1024 px it stands under the name, with the floor, and the tree is narrower. From 1366 to 1439 px the name is cut at 240 px and not at 320. From 1366 px
  the place is not wider than 240 px, and is not cut: it takes the lines it needs, as before.

### The list of meter control (`#/infra/electricity/control`)

The number of rows on a page followed the height of the highest row that was drawn, and which rows are drawn follows that number. One row that is higher than the others could be drawn, taken off
and drawn again without an end, and as that happens before the browser paints, the browser stopped answering. With the invented building, names of every kind and larger letters no row was higher
than another by more than half a pixel, so it was seen only when a test made one row higher.

The list now takes the count of `components/fit-rows.ts`, the file of SHIFT-SCREENS-2820 as it is there (dab8acc841): a page that was cut lowers the count, and the lower count holds for every page
of the list until its box is higher, or the width, the language or the filter is another. The width of the table is settled first, and the rows are measured after it.

## 3. Runs

The list of meter control ran on the PC, 26.12, on the development server with the invented building. The two tables of section 1 did not run: their first run is on the test server, or in the round
of the merged tree.

| What | Result |
|---|---|
| `unit-meters-table-fit-2820.spec.ts` on the merged tree (7689dbf6c6, test server, 27.12): nine widths from 900 to 1440 px, Hebrew and English, usual and longest names | 4 of 4 failed: the widths of section 2 |
| The same on da40034eb5 (PC, 27.12) | 1 of 4 passed (Hebrew, usual names); the other three were too wide at 900, and English with the longest names at 960 and 1024 too |
| The same on 413961d9f0, with the places and the mark of a new meter in the test (PC, 27.12) | 6 of 6 passed: 0 px too wide at every width, not less than 105 px for the name |
| The same on the merged tree with 413961d9f0 (test server, 27.12, reported by the agent of the merge) | 6 of 6 passed; on the code of 2.81.2 the same file fails 6 of 6 |
| Types, and eslint on the changed files, 413961d9f0 (PC, 27.12) | PASS |
| `elec-existing-abilities-2780`, `electricity-meters`, `water-meters-table-fit-2820`, desktop and tablet, only the tests whose name has "table", "EM-", "electricity" or "meters", 413961d9f0 (PC, 27.12) | 95 passed, 5 skipped |
| `unit-meters-rows-tall-2820.spec.ts` before the change, one row made 88 px high: first, middle and last on the second page, three sizes | 8 of 9 fell, the browser did not answer |
| The same before the change, names of every kind and letters of 100, 125 and 150%, Hebrew and English, three sizes | 20 of 21 passed, no two rows of a page differed by more than half a pixel. The first one timed out while the development server started, and passed after the change |
| The same after the change: the nine with a higher row, and two of the 21 | 11 of 11 passed |
| The pages of meter control nearby: unit-meter-control-pages-2780, -tabs-2780, unit-virtual-meters-pages-2810, unit-meters-a11y-extreme-2790 and -2800 (development server) | NOT_RUN |
| `water-meters-table-fit-2820.spec.ts` in the round of the merged tree (7689dbf6c6) | 4 of 4 failed: the widths of section 2 |
| The same after the place moved under the name below 1280 px (9c087311fb, PC, 27.12) | usual names passed in Hebrew and English at every width; the longest names fit up to 1180 px and were too wide from 1280 px |
| The same after the last point of section 2 (413961d9f0, PC, built app, 27.12) | 4 of 4 passed |
| `scripts/design_ratchet.py` with the widths written in the spacing tokens (PC, 27.12) | PASS: 25493 fixed px, the baseline is 25506 |
| Types on efc63000f8 | Three faults, all in files of the base (`page-bills.ts`, `team-form.ts`); none in what this row changed |
| eslint on the changed files of efc63000f8 | PASS |
| All the pictures on the merged tree (test server, 27.12, reported by the agent of the merge) | 72 of 72 without a difference |
| The other tables of the product | NOT_RUN |

## 4. What is left

* When the alerts failed to load, a sign stands beside each state, and the table of the water meters is a little too wide in English (PC, 27.12, six widths from 900 to 1366 px): 4 px at 900 with
  usual names; 39 px at 900 and 35 px at 1366 with the longest names and large numbers. There the end of "Not reporting since 04:40" is cut. No number of a meter is cut, and Hebrew fits at each of
  the six. For 2.83.

## 5. Release notes

* HE: בטאבלט לרוחב, טבלאות מוני החשמל והמים נכנסות במלואן למסך ולא נגללות לצדדים.
* EN: On a tablet that lies on its side, the tables of the electricity and water meters fit the screen and do not scroll sideways.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "METERS-TABLE-FIT-2820", "title": "The tables of the electricity and water meters are not wider than their cards", "epic": "ENERGY",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["At every width from 900 to 1440 px the table is not wider than its card, in Hebrew and English, also with the longest names and the mark of an alert", "A row that is higher than the others does not stop the browser in the list of meter control"],
 "requirement_ids": ["R-METERS-TABLE-FIT-2820-1"], "test_ids": ["AT-METERS-TABLE-FIT-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/components/sw-table.ts", "frontend/src/components/fit-rows.ts", "frontend/src/meter-control/overview.ts", "frontend/tests/unit-meters-rows-tall-2820.spec.ts", "frontend/src/screens/electricity/page-meters.ts", "frontend/src/screens/water/page-meters.ts", "frontend/src/meter-control/touches.ts", "frontend/src/meter-control/live.ts", "frontend/tests/unit-meters-table-fit-2820.spec.ts", "frontend/tests/water-meters-table-fit-2820.spec.ts", "docs/changes/METERS-TABLE-FIT-2820.md"],
 "evidence": ["docs/changes/METERS-TABLE-FIT-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METERS-TABLE-FIT-2820-1", "requirement_ids": ["R-METERS-TABLE-FIT-2820-1"], "task_ids": ["METERS-TABLE-FIT-2820"],
 "title": "The tables of the electricity and water meters fit their cards at every width", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && SW_UNIT_PAGES=1 npx playwright test -c playwright.unit.config.ts tests/unit-meters-table-fit-2820.spec.ts tests/unit-meters-rows-tall-2820.spec.ts", "npx playwright test --project=desktop tests/water-meters-table-fit-2820.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
