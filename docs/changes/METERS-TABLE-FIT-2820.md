# METERS-TABLE-FIT-2820 - the table of the electricity meters is not wider than its card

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

## 2. The change

* `sw-table` has a new property, `fit`. The column whose text is cut (`truncate`) takes what the other columns leave, and not less than 8 rem. Without the property nothing changes, so the other
  tables of the product are as they were.
* The electricity meters page sets it below 1100 px, where the page already drops its secondary cells.
* There, the words of the mark break into a second line.

## 3. Runs

**Not ready to merge.** When this was written the branch had only the test that is to fail on the interface before the change; the change of section 2 is written and is pushed after it failed.

| What | Result |
|---|---|
| `unit-meters-table-fit-2820.spec.ts` before the change: nine widths from 900 to 1440 px, Hebrew and English, usual and longest names | NOT_RUN |
| The same after the change | NOT_RUN |
| Types and eslint | NOT_RUN |
| The other tables of the product and the pictures | NOT_RUN |

## 4. What is left

* Widths of 1100 px and more: the test reads them. If one of them is too wide, the condition of section 2 grows.
* The table of the water meters has the same columns and was not measured.

## 5. Release notes

* HE: בטאבלט לרוחב, טבלת מוני החשמל נכנסת במלואה למסך ולא נגללת לצדדים.
* EN: On a tablet that lies on its side, the table of the electricity meters fits the screen and does not scroll sideways.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "METERS-TABLE-FIT-2820", "title": "The table of the electricity meters is not wider than its card", "epic": "ENERGY",
 "phase": "V2", "dependencies": [], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["At every width from 900 to 1440 px the table is not wider than its card, in Hebrew and English, also with the longest names and the mark of an alert"],
 "requirement_ids": ["R-METERS-TABLE-FIT-2820-1"], "test_ids": ["AT-METERS-TABLE-FIT-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/components/sw-table.ts", "frontend/src/screens/electricity/page-meters.ts", "frontend/src/meter-control/touches.ts", "frontend/src/meter-control/live.ts", "frontend/tests/unit-meters-table-fit-2820.spec.ts", "docs/changes/METERS-TABLE-FIT-2820.md"],
 "evidence": ["docs/changes/METERS-TABLE-FIT-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METERS-TABLE-FIT-2820-1", "requirement_ids": ["R-METERS-TABLE-FIT-2820-1"], "task_ids": ["METERS-TABLE-FIT-2820"],
 "title": "The table of the electricity meters fits its card at every width", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && SW_UNIT_PAGES=1 npx playwright test -c playwright.unit.config.ts tests/unit-meters-table-fit-2820.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
