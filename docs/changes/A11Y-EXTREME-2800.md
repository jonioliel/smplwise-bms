# A11Y-EXTREME-2800 - the card of a customer, the turnover and the meter pages with the data of real installations

Row `A11Y-EXTREME-2800`, version 2.80. Branch `pilot/A11Y-EXTREME-2800` on the customers of 2.79 (`c9233b494`), with the train of 2.79 merged in
(`7fe7b947f`, through `pilot/METER-NOW-FIT-2790`), and since 2026-12-23 evening `pilot/EMPTY-DAYS-SUM-2800` with the train of 2.80 (`9c38334ef`).
The changes 1 to 3 and 5 to 10 board with that row; what this branch adds to the train is change 4 and the meter pages.
Frontend only: no migration, no server code, no setting, no permission. Nothing was run against a site, a meter or the lab. All the data is invented.

The second part of `METERS-A11Y-EXTREME-2790`, by the same method: the customer's card and the turnover get a customer of 17 places, names of 60 letters,
Latin names in Hebrew rows, sums of seven digits and several meters; the meter pages get what the first part left open. Every fault was first shown on the code
before its change, by a red test, a picture or the automatic accessibility check.

## What went into 2.79 from this row

| What broke | Where it went |
|---|---|
| A sum of seven digits was cut in the bills of the card and of the turnover | `customer-amounts-2790.spec.ts`, merged with the customers of 2.79 |
| A locked approval of a turnover with nothing on the screen that says why: three ordinary meters, two of them without a reading of that day, at 1366 x 768 and 1024 x 768 | `pilot/TURNOVER-LOCK-REASON-2790` (`edf5e995e`), row `TURNOVER-LOCK-REASON-2790` |
| The frequency and the counters of a meter with an alert went under the charts at 1366 x 768, and "imbalance" covered the values of L3 on an upright tablet in English | `pilot/METER-NOW-FIT-2790` (`7758ef843`), row `METER-NOW-FIT-2790` |

## What broke, and the change

### The turnover

| # | What broke on the customers of 2.79 | The change |
|---|---|---|
| 1 | With several meters the consumption of the empty days lay over the dates and pushed the next customer out of the window (360 and 768) | The middle column takes two fifths of the line at most, and its text wraps. `turnover-styles.ts` |
| 2 | The consumption of a final bill was cut on an upright tablet | It goes to a second line, whole. `turnover-styles.ts` |
| 3 | An international phone number was cut in the list of the customers, and the unit of the last consumption over the residents of a unit (768) | The list has three columns at most, and the figures wrap. `list-view.ts`, `unit-strip.ts` |
| 4 | Two pagers side by side had the same name for a screen reader; the name of a tariff was cut without its whole text | Each says which list it turns; the whole text is a hint. `turnover-dialog.ts` |

### The card of a customer

| # | What broke | The change |
|---|---|---|
| 5 | The number of the places said "7.." for 17, on a phone and at 1366 x 768 | The number keeps its room; the explanation beside it gives way first. `styles.ts` |
| 6 | A Latin name in a Hebrew row was cut at its start ("...y III of Northwind") | A name is read in its own direction and is cut at its end. `styles.ts` |
| 7 | A name of 60 letters could not be read whole on a phone | It takes the lines it needs there. `styles.ts` |
| 8 | With two long names of meters the chart of the consumption was gone at 1366 x 768 | The name gives way to the keys beside it, and in a low window they stand beside the title. `meter-use.ts`, `styles.ts` |
| 9 | A row of the inquiries was cut in its middle at 1366 x 768 | In a low window the pager of the shortest list stands beside its title. `styles.ts` |
| 10 | A bill was a list item for a screen reader and not a link; the key of the edit had another name than the one written on it; every pager had the same name | The link is inside the list item; the key is called what it says; a pager says which list it turns. `card-view.ts`, `base.ts`, `sw-pager.ts` |

### The meter pages

| # | What broke | The change |
|---|---|---|
| 11 | On a phone, after one kind of alert was chosen there was no way back to all of them | A second press on the chosen kind shows them all. `alerts.ts` |
| 12 | A meter that is read once a day had a chart with nothing in it | A reading that stands alone is a dot. `chart.ts` |
| 13 | A meter without a name was an empty row and an empty title | "Meter without a name" on every screen. `data.ts` |
| 14 | What a screen reader was told: a dash without its reason, a chart that told of its first line only, and the wizard, the tree and the limits with fields that did not say whose they are | Each says it. `parts.ts`, `chart.ts`, `connect-wizard.ts`, `settings-tree.ts`, `settings-alerts.ts` |
| 15 | The focus was lost when a meter was opened and closed, from board to board, and between the steps of the wizard | It goes to the name of what was opened, and on the way back to the link it came from. `control-page.ts`, `diagram.ts`, `connect-wizard.ts` |
| 16 | The numbers of the axis were written over each other in a low chart | Every line stays; only the numbers that have room are written. `chart.ts` |
| 17 | The table of all the meters was wider than its card: on an upright tablet the words of an alert were cut at its edge, and in English at 1366 x 768 and 1024 x 768 the hour of the reading was out of sight | The table is measured, and what gives way goes one step at a time: the words of an alert (its mark stays, and says them as a hint and to a reader), then the line of the day and the hour. `overview.ts` |
| 18 | Long names, areas and states were cut without their whole text: the alerts, the diagram of a phone, the tiles | The whole text is a hint; a state that does not fit in its tile ends with dots. `alerts.ts`, `diagram.ts`, `overview.ts` |
| 19 | On a phone, two headings of the comparison touched each other | They are as small as the unit beside them. `compare.ts` |
| 20 | On a phone (360 x 740) the frequency and the counters of a meter hung out of the bottom of their card | The rows and the paddings come closer, also under the large menu of the capsule look, and the card holds what is in it. `meter-now.ts` |
| 21 | On an upright tablet, with the tabs shown as a menu, the menu of a meter was pressed to its arrow without a word; the large menu of the capsule look lay on the two keys beside it and made the page wider than the screen | The menu keeps its words and the name of the meter gives way; where there is no room for both, the menu goes to a second line. `meter-page.ts` |
| 22 | The kvar beside the triangle of the powers was cut for a meter of thousands of kW | The triangle leaves the number its room, and keeps its true angle. `meter-now.ts` |
| 23 | "No readings" was written over the whole month of a meter that is read once a day | A reading that stands alone ends one gap and starts the next. `chart.ts` |

### After the review of `9c9ef65f1`

| # | What was found | The change |
|---|---|---|
| 24 | In the wizard, a meter that needs a correction and stands on another page of the list was not said out loud any more, and "next" was locked without a word | The line under the list is read out when none of the meters it speaks of is on the page, and it says on which page the first of them is. `connect-wizard.ts` |
| 25 | The list of the empty days stayed open when the keyboard went on to the keys of the window, and Escape there closed the whole window | It closes when the focus leaves it. `turnover-dialog.ts` |

### After the review of `5519b494c`

| # | What was found | The change |
|---|---|---|
| 26 | The page of change 24 was written in the line under the list of the wizard. On a phone, with names of some lengths, that line was one row higher while the meter was on another page. The meters of a page are counted from the room this line leaves, so the list could change its page again and again. The difference of the height was measured; such a loop was found by reading and was not seen for certain | The page is said to a reader only, in a text that takes no room: the height is the same with the meter in the page and out of it. `connect-wizard.ts` |
| 27 | A press on a name in the open list of the empty days closed the list, since the focus went to the window behind it | The list takes the focus itself. `turnover-dialog.ts` |

## The sum of the empty days

It was a commit apart until the owner saw it. It was approved on 2026-12-23 and is the row `EMPTY-DAYS-SUM-2800`, with a document of its own.

## Tests

All of 2026-12-23, on the test server, in the hour of the workstation.

| Hour | What ran, on which code | Result |
|---|---|---|
| 10:11 | `customer-turnover-room-2800` and `customer-figures-2800` with `customer-approval-2790`, before the changes 1 to 3 | 5 failed, 17 passed |
| 10:13 | The same, after them | 28 passed |
| 10:36 | `customer-card-room-2800`, before the changes 5 to 10 | 12 failed, 1 passed |
| 11:20 | The four new specs of the customers, `customer-approval-2790` and `customer-amounts-2790`, after the changes 1 to 3 and 5 to 10, with the sum of the empty days | 53 passed |
| 11:04 | `customer-turnover-2780` in three projects, the same code one step before the last tweak of the sum | 126 passed, 138 skipped |
| 11:04 | `unit-menu-lint`, `unit-customer-turnover-2780`, `unit-i18n-en-ratchet-2490`, the same code | 36 passed |
| 10:36 | `customer-card-care-2780`, `customer-card-on-2780`, `customers-2790`, `customer-review-2790`, `customer-fixups-2790` in three projects, the changes 5 to 10 one step before their last tweak | 201 passed |
| 10:45 | `unit-meters-a11y-extreme-2800`, before the changes of the meter pages | 23 failed, 2 passed |
| 10:52 | The same with the changes 11 to 15 | 11 passed, 14 failed: the wizard (the test was not exact, since corrected), and the sizes and the tab rows, which led to the changes 16 to 19 |
| 10:54 | `unit-meters-a11y-extreme-2790` with the changes 11 to 15 | 10 passed |
| 11:43 | `unit-meter-now-fit-2790` at 360 x 740, two languages, before change 20 | 2 failed |
| 11:15 - 11:26 | A survey of the card and the turnover with extreme data: English, dark, keyboard only and the automatic accessibility check, at 1366, 1024, 768 and 360, with the changes 1 to 3 and 5 to 10 | No stop of the keyboard without a name or out of sight, no pale word in the card or in the turnover. It led to change 4 |
| 10:47 (workstation) | Types of the application and of the tests, lint, on the working tree of that hour | passed |
| evening | The meter pages for the first time as a whole, on `f911ba69c` | `unit-meter-now-fit-2790` 2 failed, 12 passed; `unit-meters-a11y-extreme-2800` 10 failed, 15 passed; the pages, tabs and settings 36 passed; the unit specs 69 passed. The faults were real and led to the changes 17, 21, 22 and 23 and to the last part of 20; the one of the dark look was of the test, which did not ask for dark |
| 22:39 - 22:52 | The same on `a689cda33`: `unit-meter-now-fit-2790`; `unit-meters-a11y-extreme-2800` with the dark look; the pages, tabs and settings; the unit specs; the pictures | 14 passed; 25 passed; 36 passed; 69 passed; 17 taken |
| 22:52 | Types of the application and of the tests, lint of the changed files, on the same code | clean |
| 23:34 | The card, the turnover and the amounts on a desktop, on `9c9ef65f1` | 47 passed, 3 failed: `customer-amounts-2790` and `customer-figures-2800` at 360, `customer-approval-2790` at 1366. In all three the first content of the page did not come in five seconds, before the test itself began; the same files passed on `51f31c43d` |
| 23:45 | The neighbours of the card and the wizard in three projects, on `9c9ef65f1` | 347 passed, 175 skipped |
| 23:48 - 24.12 00:06 | The meter pages again, with the second group of the train (`9c9ef65f1`): the same five | 14, 25, 36 and 69 passed; 17 taken |
| 24.12 00:17 | Types of the application and lint, on `9c9ef65f1`; the types of the tests | clean; the types of the tests were killed for want of memory (137) and did not finish |
| 24.12 06:28 (workstation) | The test of change 25, `customer-turnover-room-2800` (the list of the empty days and the next control), before and after the change | 1 failed; 1 passed |
| 06:40 - 06:44 | Types of the application and of the tests, lint, on `c42ae75a7`: the changes 24 and 25 on the train of 2.80 (`5abd46cbc`) | clean |
| 06:47 - 07:04 | `unit-meter-now-fit-2790`; `unit-meters-a11y-extreme-2800` with the test of change 24; the pages, tabs and settings; the unit specs, the same head | 14, 26, 36 and 71 passed |
| 07:08 | The sum of the empty days, the room of the card and of the turnover with the test of change 25, the figures, the approval and the amounts on a desktop, the same head | 65 passed |
| 07:27 | `turnover-hour-2800`, `customer-turnover-2780`, `customer-card-care-2780`, `customer-card-on-2780`, `customers-2790`, `customer-review-2790`, `customer-fixups-2790`, `meters-easy-connect-2780` in three projects, the same head | 394 passed, 191 skipped |
| 08:10 | The test of change 24 on the wizard as it is in the train, without the change | 1 failed, as expected |
| by 08:53 | `customer-turnover-room-2800` with the test of change 27, on `37372c412` and then with the changes 26 and 27 | the new test failed, and so did one test at 360 x 740 that found nothing on the first load of the server; then 13 passed |
| by 08:53 | With the changes 26 and 27: `meters-easy-connect-2780`, `customer-empty-use-2800` and `customer-turnover-2780` on a desktop; `unit-meters-a11y-extreme-2800`; `unit-menu-lint` and `unit-i18n-en-ratchet-2490` | 131 passed, 1 skipped; 26 passed; 18 passed |
| 09:05, 09:11 | `connect-wizard-steady-2800` in a longer form of eight cases, without the changes and with them | 3 failed, 5 passed; 8 passed. The three did not fail again in the next run, so they may have been the load of the server |
| by 09:18 | Types of the application, with the changes 26 and 27 | clean |
| 09:22, 09:24 | `connect-wizard-steady-2800` as it is here, without the changes and with them | 3 passed; 3 passed. It keeps watch and does not prove change 26 |
| by 09:32 | Types of the tests, lint | clean |
| 09:57, 10:07 | A measure of the line under the list at 360, names of 12 to 90 letters, with the meter in the page and out of it, without the changes and with them | one row higher out of the page for 14 of 27 lengths (24 to 36, 51 to 66, 84 to 90); the same height for all 27 |

## What is left

NOT_RUN: the same measure at 390, and a count of how often the wizard draws itself (the run was cut by its time limit).

NOT_RUN: the full gate and the pixel comparison (they run on the train), a real phone and tablet, a real screen reader, Arabic and Russian. The test of change 4 was not
run before the change, so it was never seen red.

In the tiles of an upright tablet in English the names of the kinds of alerts end with dots; the whole name is a hint.

The commands, on a copy of this branch with a development server:

```bash
cd frontend
export SW_BASE_URL=<dev server>
SW_UNIT_PAGES=1 npx playwright test -c playwright.unit.config.ts tests/unit-meter-now-fit-2790.spec.ts tests/unit-meters-a11y-extreme-2800.spec.ts \
  tests/unit-meters-a11y-extreme-2790.spec.ts tests/unit-meter-control-pages-2780.spec.ts tests/unit-meter-control-tabs-2780.spec.ts tests/unit-meter-settings-pages-2790.spec.ts
npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-2780.spec.ts tests/unit-menu-lint.spec.ts tests/unit-i18n-en-ratchet-2490.spec.ts tests/unit-customer-turnover-2780.spec.ts
npx playwright test --project=desktop tests/customer-turnover-room-2800.spec.ts tests/customer-card-room-2800.spec.ts tests/customer-figures-2800.spec.ts \
  tests/customer-approval-2790.spec.ts tests/customer-amounts-2790.spec.ts
npx playwright test tests/customer-turnover-2780.spec.ts tests/customer-card-care-2780.spec.ts tests/customer-card-on-2780.spec.ts tests/customers-2790.spec.ts \
  tests/customer-review-2790.spec.ts tests/customer-fixups-2790.spec.ts tests/meters-easy-connect-2780.spec.ts
npx tsc --noEmit -p tsconfig.json; npx tsc --noEmit -p tsconfig.tests.json
```

Seen by the survey and not changed here, since it is outside the row: the keys of the filters and of a new card in the residents' screen have no name at 360 and
768; the numbers of the empty units in the picture of the residents are pale (2.4 in light, 2.8 in dark); the order of the headings in the window of a new customer.

## Evidence

`docs/design/evidence/A11Y-EXTREME-2800/`: the turnover on a phone and on a tablet, the card on a phone and on a laptop, before and after the changes 1 to 3 and 5 to 10.
The pictures 05 to 10 are the meter pages after the changes 11 to 23, with extreme data, on a phone, a tablet and a laptop; there are none of them from before. All the data is invented. The files are stored with 256 colours, so they are not a
baseline for a pixel comparison.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "A11Y-EXTREME-2800", "title": "The card of a customer, the turnover and the meter pages with the data of real installations", "epic": "UX",
 "phase": "V2", "dependencies": ["METERS-A11Y-EXTREME-2790", "CUSTOMERS-2790"], "chapters": [],
 "screens": ["#/infra/electricity/customers", "#/infra/electricity/control"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["Names, days and figures of a turnover with several meters do not lie on each other at 360, 390, 768, 1024 and 1366", "The number of the places, the names and the lists of a customer of 17 places are whole",
  "On a phone all the alerts can be reached after one kind was chosen", "The keyboard keeps its place in the meter pages and in the wizard, and a screen reader is told what each field, chart and pager is"],
 "requirement_ids": ["R-A11Y-EXTREME-2800-1"], "test_ids": ["AT-A11Y-EXTREME-2800-1", "AT-A11Y-EXTREME-2800-2"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/customer-card/*", "frontend/src/meter-control/*", "frontend/src/electricity/connect-wizard.ts", "docs/changes/A11Y-EXTREME-2800.md"],
 "evidence": ["docs/design/evidence/A11Y-EXTREME-2800/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
[{"id": "AT-A11Y-EXTREME-2800-1", "requirement_ids": ["R-A11Y-EXTREME-2800-1"], "task_ids": ["A11Y-EXTREME-2800"],
  "title": "The card and the turnover of a customer with several meters, 17 places and long names", "kind": "ui", "preconditions": ["A development server"],
  "procedure": ["npx playwright test --project=desktop tests/customer-turnover-room-2800.spec.ts tests/customer-card-room-2800.spec.ts tests/customer-figures-2800.spec.ts"], "expected": "All tests pass", "status": "PASS",
  "notes": "Earlier steps are in docs/changes/A11Y-EXTREME-2800.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null},
 {"id": "AT-A11Y-EXTREME-2800-2", "requirement_ids": ["R-A11Y-EXTREME-2800-1"], "task_ids": ["A11Y-EXTREME-2800"],
  "title": "The meter pages with extreme data: a reader, the focus, every size, light and dark, the tab rows", "kind": "ui", "preconditions": ["A development server; SW_UNIT_PAGES=1"],
  "procedure": ["SW_UNIT_PAGES=1 SW_BASE_URL=<dev server> npx playwright test -c playwright.unit.config.ts tests/unit-meters-a11y-extreme-2800.spec.ts tests/unit-meter-now-fit-2790.spec.ts"], "expected": "All tests pass", "status": "PASS",
  "notes": "Earlier steps are in docs/changes/A11Y-EXTREME-2800.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null}]
```
