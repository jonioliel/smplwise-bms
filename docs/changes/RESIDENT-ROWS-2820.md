# RESIDENT-ROWS-2820 - "my bookings" of a resident does not flicker

Branch `pilot/RESIDENT-ROWS-2820`, base `pilot/TRIAL-2820` (5b2fb5d518). Version 2.82. Interface only, no migration.

## 1. The cause

The list is cut into pages, and the number of entries on a page followed the highest entry that was drawn. The entries are not equally high: a booking that can no longer be cancelled says so in
one more line (157 px and not 133). When such an entry comes after a lower one, two entries fit by the height of the first and one by the height of the second: the second was drawn, taken off and
drawn again, for as long as the page was open. It happens on phones, small and usual ones, when residents may cancel until 24 hours before. The screen is the same file in 2.80.0, 2.81.0 and 2.81.1.

## 2. The change

The list takes the count of `components/fit-rows.ts`, the file of SHIFT-SCREENS-2820 as it is there (dab8acc841). The first row is the measure, not less than the declared height as before. A page
that was cut lowers the count, and the lower count holds for every page of that list until its box is higher. The rooms and the start hours are cut by the same code.

## 3. Runs

On the PC, 26.12, `unit-resident-rows-2820.spec.ts`:

| What | Result |
|---|---|
| Before the change: 41 heights from 460 to 860 px, two pages each. The two orders in which a higher entry comes after a lower one, 390 and 360 px wide | 4 of 4 fell, at 540 to 560 px, and one of the orders also at 690 to 730 px: the number of entries changed 10 times in 20 frames |
| Before the change: five other orders, 390, 360 and 768 px wide | 15 of 15 passed |
| After the change: the two orders at 390 and 360 px, three others at 390 and one at 360 | 8 of 8 passed |
| Types on c6d3d902e8 | Two faults in the new test, corrected in c1ef047322; three in files of the base (`page-bills.ts`, `team-form.ts`), none in the changed source |
| eslint on the changed files of c6d3d902e8 | PASS |
| The calendar tests nearby and the pictures | NOT_RUN |

The committed test is a part of what ran: every second height, seven of the cases, and a longer limit of its own (120 s; the runs above had 240 s from the command line). It also asks that a higher screen holds more entries. In this shape, on c1ef047322: 7 of 7 passed, with the usual limits of the command line.

## 4. Open

* The lists that measure in the old way and were only read: `screens/live-wall.ts` and `screens/wiskey-stations.ts`. They are planned for 2.83.
* The neighbours (the calendar pictures and unit tests) run in the round of the merged tree.

## 5. Release notes

* HE: ברשימת "ההזמנות שלי" בטלפון, ההזמנות לא מהבהבות עוד כשהן שונות בגובה.
* EN: On a phone, the entries of "My bookings" no longer flicker when they differ in height.

## 6. Registry lines

`management/tasks.json`:

```json
{"id": "RESIDENT-ROWS-2820", "title": "My bookings of a resident does not flicker when the entries differ in height", "epic": "SECURITY",
 "phase": "V2", "dependencies": ["SHIFT-SCREENS-2820"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["At every height of the screen the number of entries on a page settles", "No entry is cut when more than one is drawn"],
 "requirement_ids": ["R-RESIDENT-ROWS-2820-1"], "test_ids": ["AT-RESIDENT-ROWS-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/calendars/resident.ts", "frontend/src/components/fit-rows.ts", "frontend/tests/unit-resident-rows-2820.spec.ts", "docs/changes/RESIDENT-ROWS-2820.md"],
 "evidence": ["docs/changes/RESIDENT-ROWS-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-RESIDENT-ROWS-2820-1", "requirement_ids": ["R-RESIDENT-ROWS-2820-1"], "task_ids": ["RESIDENT-ROWS-2820"],
 "title": "My bookings at 21 heights and two widths, with entries of unlike height: the list settles and cuts nothing", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-resident-rows-2820.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-26; the runs of the branch are in section 3 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
