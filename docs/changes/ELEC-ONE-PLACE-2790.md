# ELEC-ONE-PLACE-2790 - how much a building used is one number

## State and next step

- **State:** in 2.79 since `fb02b5c4e` (`4ba5b6f60`), together with `METER-TOTALS-2790`. The owner answered section 3 on 2026-12-23.
  The branch `pilot/ELEC-ONE-PLACE-2790-PHONE` corrects how the words under a number break into lines on a phone (section 5, "The lines of a phone").
- **Next step:** the full check of 2.79. That branch is in the train since `1ccbb3fd1`.

No migration, no permission changed. All data in the tests is invented; no site and no device was touched.

## 1. Why

2.78 left four rules for one question. A building whose main meter measured 300 and whose units measured 290 was:

| screen | what it said | why |
|---|---|---|
| the meters page | 290 | a main meter was left out of the sum |
| the control page | 290 beside a load of the main meter | two bases in one band |
| the home page | less than either | it added the twelve biggest meters only |
| the monthly report | 300, the units not mentioned | the main meter |

The home page was a defect and not only a difference: fifteen meters of 10 kWh were 120.

## 2. The rule

One rule, worked out on the server (`docs/changes/METER-TOTALS-2790.md`), read by every screen:

- the number is what the meter at the top measured;
- beside it: "ביחידות 290, הפרש 10";
- without a main meter the number is the sum of the units, and nothing stands beside it.

The difference on the screen is of the two numbers as they are written, so the reader's own sum agrees. Units that measured more than the main meter (it
was connected in the middle of the month) are said in words, not as a number below zero. A unit without a number is said beside the difference.

When the main meter cannot give the number, the units behind it stand for it and the screen says why:

| what happened | what stands beside the number |
|---|---|
| the main meter is silent | since `ELEC-VIRTUAL-METER-2790` a dash, "הראשי לא מדווח מאז 22:14", and under it "מונה וירטואלי · סכום היחידות 2,384 קוט״ש" |
| it was connected in the middle of the period and measured less than the units | "סכום היחידות. הראשי חובר באמצע התקופה" |
| several main meters that nobody placed | "סכום היחידות", and the line that leads to the tree |
| the same in one building of a site, while another building has its main meter | the units and the difference of the site, and "יש מונה ראשי שלא מדווח" |

| screen | what it reads | where |
|---|---|---|
| the meters page | `GET /energy/totals?building=&area=` | the two tiles, for the building and the place that are chosen |
| the control page | `summary.totals` of `GET /energy/control`; a chosen place: `GET /energy/totals` | the use of today in the band |
| the home page, energy | `GET /energy/totals` twice: eight days by hour, the weeks by day | the head, the chart, the rooms, the estimate of the cost |
| the monthly report | `energy.totals` of the report | a sentence under the total (written in `METER-TOTALS-2790`) |

`src/electricity/totals-read.ts` asks again when the choice changes. Until the answer of the new choice came there is a dash: the number of the choice before
is never said about this one, and a late answer is dropped. `src/electricity/totals.ts` has the words. `src/electricity/totals-mock.ts` is the same rule for
the demo without a backend; no screen adds up what meters used. The load of a chosen place on the control page is still added there (`totalParts`): the same
meters are the lines of its chart, and the answer of the server does not name them. The shapes are the generated ones (`wire-consumption.ts`).

Also corrected:

- The usual hour and the usual day of the home page are the mean of what was measured. A missing hour was a 0 in them.
- The home page asks two questions; it asked two for every meter.
- The home page writes a building whole ("2,617"), as the pages of electricity do; below 100 kWh it keeps one decimal.
- The scale of its chart has at most seven lines. The step stopped at 5 kWh, so a building had tens of lines, one over another.
- The band of the control page says it in one short line ("ביחידות 290, הפרש 10"), so the table under it keeps its rows. What is not whole in the number is the hint of the line there, and stands beside it on the meters page. The words are the same on every page.
- A main meter that stopped in the middle of the period is said beside the difference: its number is of the days until then while the units go on.
- The control page: the units of a floor that nobody gave a kind (`place=floor:<id>|`) were the whole floor.

## 3. What the owner was asked

| question | written here (recommended) | the other way |
|---|---|---|
| the main meter is silent | the sum of the units, and it says so | a dash: **chosen on 2026-12-23**, with the sum of the units under it as a virtual meter (`ELEC-VIRTUAL-METER-2790.md`) |
| several main meters that nobody placed in the tree | the sum of the units, and it says so: **stays**; a setting in 2.80 | a dash, as in 2.78 |
| the numbers over the list follow the chosen area | yes: **stays**; a setting in 2.80 | always the whole building |

The first two are two constants on the server. In 2.78 the control page followed the chosen place already, and the meters page did not: with a floor chosen
its list was of the floor and its tiles were of the whole building.

## 4. Tests

- `frontend/tests/unit-energy-totals-2790.spec.ts` - the rule and the words: a main meter, a board nobody marked, three levels, two buildings, a silent main meter, a place.
- `frontend/tests/unit-home-energy-2790.spec.ts` - fifteen meters are 150 and not 120; the means without the missing hours.
- `frontend/tests/elec-one-number-2790.spec.ts` - the meters page and the control page say the same number and the same words in six states; the marks of the alerts and the way to the silent meters stay on the list; the line in the band takes no row from the table; a late answer; the home page. On a phone, at every width
  from 340 to 428 in steps of 4 and at 360 and 390, in Hebrew and in English: no line begins with the dot that parts the words, and no words leave their tile.
- `unit-meter-control-pages-2780.spec.ts` expects the sum of the units, and not a dash, for several unplaced main meters.
- The mocks of the home page and of the electricity screens answer `GET /energy/totals`.

## 5. Runs

Test server, 2026-12-23, on this branch with 2.78.0, the server side (`03b8d0ae0`) and `pilot/TRAIN-2790` at `cc85430f2`. After the commit that is named only test files and documents changed.

| check | commit | result |
|---|---|---|
| types of the product and of the tests | `78afeeec3` | 0 errors, 0 errors |
| lint of the changed files | `78afeeec3` | 0 errors |
| build | `54faf28f1` | exit 0 |
| `elec-one-number-2790.spec.ts`, desktop | `54faf28f1` (1) | 11 passed |
| `elec-existing-abilities-2780.spec.ts`, desktop | `54faf28f1` | 22 passed |
| home page, its evidence and the meters page (`home-simple-2420`, `home-v3-p3`, `evidence-mb-home-2500`, `electricity-meters`), desktop | `54faf28f1` | 67 passed |
| `unit-meter-control-pages-2780.spec.ts` | `78afeeec3` | 12 passed (2) |
| the catalogue of the words (`unit-i18n-*`) and `scripts/design_ratchet.py` | - | NOT_RUN when this was written; part of the full check |

(1) It started on `436a21e4b`, about a minute before the merge of `cc85430f2`, which changed no page of electricity.

(2) The third run. The first had 11 passed and 1 failed: the changed test read today's use where it meant the load. In the second the browser was closed twice in the middle, and a test
looked for the lists of a meter before they came; 9 passed, 3 failed. The two tests are corrected; the product did not change.

On a workstation, before the merge with 2.79 (`c155c8150`, the longer words): `elec-one-number-2790.spec.ts` in three sizes, 28 passed and 2 failed. The two were the first tests on a cold
server (time), and passed on the tablet and the phone; they passed on the test server later. The words, icons, links and hints of 31 pictures, today and after, were compared: only the
totals, what stands beside them, the comparison with yesterday, the counts of a chosen floor and the scale of the chart of the home page differ.

### The lines of a phone (`pilot/ELEC-ONE-PLACE-2790-PHONE`, on `ecf2f8d9b` of `pilot/TRAIN-2790`)

Three corrections: a line under a number could begin with the dot that parts its words; seven figures twice ("1,207,719, 670,340") could not break and left the tile; and "The sum did not
load" had no English. The dot now stands in the gap before its part and is not drawn at the start of a line. On the home page the dot stays with the words before it; no phone width
showed the fault there, before or after.

| check | commit | result |
|---|---|---|
| the lines at every width, with the source before the corrections | `79e643a9f` (3) | 2 failed (both languages of the meters page: the dot at 9 widths, out of the tile at 28), 2 passed (the home page) |
| `elec-one-number-2790.spec.ts`, phone | `79e643a9f` | 15 passed, 1 skipped |
| the same, desktop and tablet | `79e643a9f` | 12 passed, 4 skipped; 11 passed, 5 skipped |
| `unit-energy-totals-2790`, `unit-home-energy-2790`, `unit-meter-control-2780`, `unit-meters-connect-2780` | `79e643a9f` | 56 passed |
| `unit-meter-control-pages-2780.spec.ts` | `79e643a9f` | 12 passed |
| types of the product and of the tests; lint of the changed files | `79e643a9f` | 0 errors, 0 errors; 0 errors |
| build | `8c8065bb2` | exit 0 |
| the catalogue of the words (`unit-i18n-*`) | `8c8065bb2` | 49 passed |
| `elec-existing-abilities-2780.spec.ts`, tablet and phone | `0ba989548` | 21 passed and 1 skipped on each |
| home page, its evidence and the meters page, tablet and phone | `0ba989548` | 21 passed; 20 passed |

(3) The folder held `src/electricity`, `page-meters.ts` and `sw-home.ts` as they were at `c5eef8131`.

`scripts/design_ratchet.py` was red by one pixel value of another row in `ecf2f8d9b`; the train corrected it in `c4856d36a`. This branch adds none.

NOT_RUN: the page of the monthly report, pixel baselines, the full check, a real
site. They are left to the full check of 2.79. The runs of the server side are in `METER-TOTALS-2790.md`.

## 6. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "ELEC-ONE-PLACE-2790", "title": "How much a building used is one number on the meters page, the control page, the home page and the monthly report, with the units and the difference beside it", "epic": "ENERGY",
 "phase": "V2", "dependencies": ["METER-TOTALS-2790", "ELEC-ONE-PLACE-2780"], "chapters": [], "screens": ["#/infra/electricity/meters", "#/infra/electricity/control", "#/home/energy"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The same building and the same place are the same number on every screen", "Beside the number of a main meter stand what the units measured and the difference", "The home page counts every meter the person may see", "Without a main meter, or when it has no number, the screen says the sum of the units and why"],
 "requirement_ids": ["R-ELEC-ONE-PLACE-2790-1"], "test_ids": ["AT-ELEC-ONE-PLACE-2790-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/electricity/totals-read.ts", "frontend/src/electricity/totals.ts", "frontend/src/api/electricity-totals.ts", "frontend/tests/elec-one-number-2790.spec.ts", "docs/changes/ELEC-ONE-PLACE-2790.md"],
 "evidence": [],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-ELEC-ONE-PLACE-2790-1", "requirement_ids": ["R-ELEC-ONE-PLACE-2790-1"], "task_ids": ["ELEC-ONE-PLACE-2790"],
 "title": "The use of a building is one number on every screen, with the units and the difference beside it", "kind": "e2e",
 "preconditions": ["Build tied to a recorded commit", "The server side of METER-TOTALS-2790", "The development server for the invented building"],
 "procedure": ["cd frontend && npx playwright test tests/elec-one-number-2790.spec.ts tests/unit-energy-totals-2790.spec.ts tests/unit-home-energy-2790.spec.ts", "cd smplwise_vms/backend && pytest tests/test_meter_totals_2790.py"],
 "expected": "All tests pass on the desktop, tablet and mobile projects", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 5 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
