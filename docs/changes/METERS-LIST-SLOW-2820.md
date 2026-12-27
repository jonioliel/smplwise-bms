# METERS-LIST-SLOW-2820 - the list of the meters is drawn when the meters came

Branch `pilot/METERS-LIST-SLOW-2820`, base `pilot/TRIAL-2810` (925480bf55). Version 2.82. No migration, no change of an answer of the server. Found in TEST-LOAD-SENSITIVE-2820.

## 1. The cause

Read from the code. The time of the reads on a real installation was not measured.

| List | What it waited for | What a slow read did |
|---|---|---|
| Electricity | the meters, the tree of the devices (for the floors), and after both the consumption since the start of the month | the whole page stood in its loading state, up to 60 s for each of the two steps |
| Water | the meters and the open alerts | the same |

"Try again" did not always help: a plain read joins another one of the same address that is still on its way, also one that is stuck.

A second fault was in the same step. The consumption was asked about all the meters in one question, and the server refuses more than 50. The refusal was read as "no number", so with more
than 50 meters the column of the month was a dash for every meter (found by the agent of METER-QUERIES-2830, confirmed here in `routers/energy_meters.py`).

## 2. The change

### Electricity: one read

The server already answers the floor and the use of the month with every meter, and the page did not use them. Now it does, and the other two reads are gone. Nothing is completed later, so
nothing moves, and there is no moment in which a floor or a month is missing.

| | Before | Now |
|---|---|---|
| The month begins | at midnight of the browser | at midnight of the installation, as every sum of the server |
| The month ends | now | with the last reading, as every sum of the server |
| More than 50 meters | a dash for all | a number |
| A person without the permission of the devices | no floors | the floors, which the server already sent with the meters |
| A floor given to a meter by hand | the floor of the devices with that name, else its own id | the same, but only the floors of the devices of these meters are known, as water does since 2.79 |

The last line has one result: when no device of a meter is on such a floor, its address is now `floor:place:<id>`. The server's sum of a place understands both forms (`standing` in
`services/meter_totals.py`). An address of such a floor that somebody saved before shows "no meters found" until the floor is chosen again. When two floors of the devices have the same
name, the first one in the list of the meters is taken; the server takes the first by its own order.

The same read serves the other screens that ask for the meters (meter control, the accounts, the settings of the alerts), so they no longer wait for the two reads either.

### Water: the alerts complete the list

| What | On its way | Not loaded |
|---|---|---|
| The tile of the leaks | `…`, "loading" | `–`, "not loaded"; never 0 |
| The state of a meter | the chip, with `…` beside it | the chip, with a warning sign beside it |
| The night flow | `…` | a warning sign; the dash stays for "no number" |
| Under the list | nothing | one line that says that leaks are not marked now, with "try again" |

The line is under the list and not above it, so the rows do not move. The order of the rows is the server's and does not depend on the alerts. A round that fails later keeps the
alerts that are known, and the same line says that they were not updated, until a round succeeds: a page that stays open does not go on saying "0 leaks" in silence.

The night flows (from the second review):

* The leak rules name the night. When their read failed at first, it was not tried again as long as the page was open, and no meter had a night flow. Now every round tries until it succeeds.
* A meter whose read of the night failed kept the number of an earlier night. Now it is marked as not loaded; a number of the same night stays.

`components/late-read.ts` is the shared part: a read that completes a page, with its own state, 30 s (`LATE_MS`), and a new read for every "try again". The meters themselves keep 60 s.

### "Try again"

It opens a read of its own for the meters (both lists) and for the alerts, and never joins one that may be stuck.

## 3. Other rows in the same files

| Row | Result of a dry merge |
|---|---|
| METERS-TABLE-FIT-2820 (afc761e169) | one conflict, in `src/api/water.ts`. It is with METER-GAP-CAUGHT-UP-2820, which that branch holds: keep `series` with `opts` from here, and `use` from there |
| TEST-LOAD-SENSITIVE-2820 (43ffbd099e) | none |
| METER-QUERIES-2830 | not tried; its author says that no file, address or answer is shared |

On a tablet the marks beside the chips make the water table a little wider while the alerts are not known. METERS-TABLE-FIT-2820 gives the table the room; look at the two together after the merge.

`GET /energy/consumption` has no caller in the app now. It is a documented address and stays.

## 4. Runs

| What | Result |
|---|---|
| The new tests on the old code, and the server's sums | NOT_RUN: not run on the PC, and no result of the test server was handed to this row |
| The tests nearby, types and eslint, 413961d9f0 (PC, 27.12) | see METERS-TABLE-FIT-2820, section 3 |
| Python syntax of the two changed files | PASS (compiled only) |
| The new file in the round of the merged tree (7689dbf6c6), desktop and tablet | five cases failed on both sizes, explained below |
| The file with 7ba64b58e7, in the night's tree 57f6a9dee4 | 23 passed, 12 skipped, 1 failed: on the tablet the rows under w4 moved up by 4 or 5 px when the alerts came |
| The file with 9c087311fb, PC, desktop and tablet | 23 passed, 1 failed: the same row on the tablet |
| The file with 9da90abe57, in 44a7f844cb on the test server | 20 passed, 4 failed: two cases of the test, below, on a desktop and on a tablet |
| Where every row stands in every drawing, the same build, four runs | the table comes in with a move of 6 px, about 250 ms long; after it no row moved, neither with the night flows nor with the alerts |
| The file after the test was mended (413961d9f0, PC, built app, 27.12), desktop and tablet | 24 passed |

The five, by reading the code:

* The month of a meter (two cases): the test expected a whole number, and the page writes two digits after the point, as it did before this row. The test expects what the page writes.
* The night flow (two cases): the test looked for the number inside the sign `data-night`, and the page takes that sign away when the number comes. The test now reads the cell, and also demands that no
  sign stands beside a number. In the page, `…` no longer stays when a round of the night flows ends with a fault.
* The rows moved by a pixel when the alerts came (one case). The cause is not proven. On the old build, five seconds after the page opened, no row moved by any part of a pixel when the alerts came
  (desktop, 41.5 px each), so it is likely to be the letters of the page, which arrive once. The test waits for them now. The sign `…` has a line height of its own as well.

That explanation was wrong, or not the whole of it: the rows were measured while the table was still coming in with its move of 6 px. The test waits for the end of the move and then compares exactly.

The other case of 44a7f844cb: the first press of "try again" is to fail. The test let the server answer well before that press had asked, so it succeeded, and the line went before the second press. The
page is right to take the line away then. The test waits until the first press has asked.

The tablet, by reading: w4 has the longest state, "not reporting since", and there the sign `…` went to a line under the chip. The row was higher until the alerts came: a move that the user sees. The
sign now stays on the line of its chip. The test also asks that no row moves when the night flows come.

Planned, in the new file: 10 cases on a desktop and on a tablet. On the old code 9 of them are to fail; "a round that fails later keeps the alerts" passes on both and guards.

The demo server of the electricity tests did not answer the floor and the month with a meter, though the real one does. It does now, and so do two tests that have a list of their own.

Merged into the tree of 2.82. What did not run is marked above.

## 5. Registry lines

`management/tasks.json`:

```json
{"id": "METERS-LIST-SLOW-2820", "title": "The meters lists are drawn when the meters came, and say what is still missing", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["TEST-LOAD-SENSITIVE-2820"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A read of the floors, the month or the alerts that never answers does not hold the list", "What is not known is a sign of loading or of failure, never 0, a dash or an empty list", "Try again opens a new read", "More than 50 meters have the number of their month"],
 "requirement_ids": ["R-METERS-LIST-SLOW-2820-1"], "test_ids": ["AT-METERS-LIST-SLOW-2820-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/components/late-read.ts", "frontend/src/api/electricity-meters.ts", "frontend/src/api/water.ts", "frontend/src/screens/meters-page-base.ts", "frontend/src/screens/water/page-meters.ts", "smplwise_vms/backend/smplwise/services/meter_totals.py", "frontend/tests/meters-list-slow-2820.spec.ts", "docs/changes/METERS-LIST-SLOW-2820.md"],
 "evidence": ["docs/changes/METERS-LIST-SLOW-2820.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METERS-LIST-SLOW-2820-1", "requirement_ids": ["R-METERS-LIST-SLOW-2820-1"], "task_ids": ["METERS-LIST-SLOW-2820"],
 "title": "The meters lists with a companion read that never answers, that fails, and that is tried again", "kind": "e2e",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/meters-list-slow-2820.spec.ts --project=desktop --project=tablet", "cd smplwise_vms/backend && python -m pytest tests/test_meter_totals_2790.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

## 6. Release notes

- HE: רשימות המונים, בחשמל ובמים, נפתחות מיד כשהמונים מגיעים, גם אם מידע נלווה מתעכב. במים, כל עוד ההתראות לא הגיעו או לא נטענו, זה כתוב במפורש ולא מוצג כאילו אין דליפות. "נסה שוב" מתחיל קריאה חדשה. במתקן עם יותר מ־50 מוני חשמל מוצגת עכשיו הצריכה מתחילת החודש לכל מונה.
- EN: The lists of the electricity and the water meters open as soon as the meters arrive, also when other data is late. In water, while the alerts are on their way or did not load, the page says so and does not show that there are no leaks. "Try again" starts a new read. An installation with more than 50 electricity meters now shows the use since the start of the month for every meter.
