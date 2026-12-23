# METERS-A11Y-EXTREME-2790 - the meter pages with the numbers of real installations

Row `METERS-A11Y-EXTREME-2790`, version 2.79. Branch `pilot/METERS-A11Y-EXTREME-2790` on the published 2.78.0 (`release/2780-all`, `e7b0db713`).
Frontend only: no migration, no server code, no setting, no permission. No new text on a screen of the product; three names of the invented building are new.
Nothing was run against a site, a meter or the lab.

The meter control page (2.78) was built and checked on tidy data. This row gives it what installations have and looks at what breaks. Every fault was
first shown by a red test on the code before its change, then fixed with the smallest change. No approved design changed.

## The data

`/?mockup=meters&data=extreme` on the development server (never in a build): the same 107 invented meters with four basements, a tree five meters deep, a
main meter that gives power back (solar panels), counters of eight figures, names of 60 letters in two languages, a unit called "Room 304 / East wing", a
meter without a name, one that was connected and never read, one that is read once a day, and a new meter that waits for its transformer ratio.

## What broke, and the change

Only what shows a wrong number or keeps a person from what they need went into 2.79. Each has a commit of its own.

| # | What broke on 2.78.0 | The change |
|---|---|---|
| 1 | Power that is given back (a main meter at -2,007 kW). The boards of the diagram were "<1%" or "289%" of the building; six lines had no width; the heaviest line was the thinnest; the power triangle was drawn 145 units outside its frame; the line of the day of a solar meter was flat; two tiles had no colour; a comparison in percent ran to -12,500% | The size of the power sets the drawing and its number keeps the minus. A building that gives power back has no shares (a dash). `parts.ts`, `diagram.ts`, `meter-now.ts`, `compare.ts`, `overview.ts` |
| 2 | The tree of floors was cut without a word when the building has more floors than the screen is high: at 1366 x 768 with 15 floors, "floor 9" and "roof" could not be reached from it | The floors go in pages, "all the areas" on top of each; the page of the chosen floor comes first. `overview.ts` |
| 3 | Back from a meter began again at the first page of the list, of the alerts and of a board | The page is in the address, as the filters are; another filter or board begins at its first page. `overview.ts`, `alerts.ts`, `diagram.ts`, `control-page.ts` |
| 4 | On a phone (360 and 390) the thousands of the three phases ran into each other, and a counter of eight figures covered its neighbour or left the card and pushed the page 10 pixels sideways | The long numbers of such a meter are written smaller (the smallest text size of the style, never under 11 px; a long name and its unit may take two lines), with all their digits, and each column takes the room its number needs. The page moves neither sideways nor down. No value and no sum changes; a meter with short numbers keeps its size. `meter-now.ts` |
| 5 | On a tablet held upright (768 x 1024) the four values of a big meter were written with no space between them: "-5,802.21-1,910.38-2,054.47" | The same, by the width of the card and for such a meter only. At 1024 x 768 there was no overlap, and there nothing became smaller. `meter-now.ts` |

Commit 4 also holds one correction of the first commit of this row: two invented names had Hebrew inside the English
catalogue. They are now read as their installer typed them, in every language of the page (`typed()` in `i18n/meter-control.ts`), and the catalogue is
English only; `docs/i18n/EN_RATCHET.json` does not change.

By hand, row 1: a load of 5 kW under a main meter at -2,007 kW used to say "<1%". It says "-" now, and so does the board of the solar panels.

## Tests

`frontend/tests/unit-meters-a11y-extreme-2790.spec.ts`. It runs against a development server; on a build every test in it is skipped, as in the other specs
of the invented building.

The automatic entry check was paused this morning because of the load on the test server, so these runs stand in its place. All of 2026-12-23.

| Hour | What ran, on which code | Where | Result |
|---|---|---|---|
| 05:27 | The new spec on the code of 2.78.0 with the new data (`42a8b2ef0`; it ran on `fe609b741`, whose screens are the same) | test server | 4 failed of 4, each on the fault it is about |
| 05:37 | `unit-meter-control-pages-2780`, `unit-meter-control-tabs-2780`, changes 1 to 3 | test server | 23 passed of 23 |
| 05:38 | `unit-meter-control-2780` (rules, no page), changes 1 to 3 | test server | 33 passed of 33 |
| 05:57 | The new spec on `68ff13391` | test server | 4 passed of 4 |
| 06:14 | Lint of `src/meter-control`, its two catalogues and the new spec, on `68ff13391` | test server | passed |
| 06:15 | Types of the application, on `68ff13391` | test server | passed |
| 06:17 | Types of the tests, on `68ff13391` | test server | no error in a file of the branch; one in a temporary file of the copy that is not in it |
| 07:18 | Six specs of the catalogues (`unit-i18n-en-ratchet-2490`, `-arru-completeness-2550`, `-core`, `-lang-packs-2443`, `-cal-elec-lint`, `-cal-elec-completeness`) and `unit-meter-control-2780`, one step before `5363bc9e2`; the catalogues are the same | test server | 76 passed of 76 |
| 07:24 | The widths of the new spec (360 and 768 in Hebrew and English, 390, 1024) on the code before changes 4 and 5 | test server | 5 failed of 6; 1024 passed, as it should |
| 07:24 | The same with change 4 alone, `50f203324` | test server | the 3 of a phone passed, the 2 of an upright tablet failed, 1024 passed |
| 07:25 | The whole new spec on `5363bc9e2` | test server | 10 passed of 10 |
| 07:26 | `unit-meter-control-2780` and `unit-i18n-en-ratchet-2490` on `5363bc9e2` | test server | 39 passed of 39 |
| 07:26 | `node scripts/i18n_missing_keys.mjs --ratchet` on `5363bc9e2` | test server | exit code 0; no Hebrew in the English catalogue beside the 4 listed keys, `EN_RATCHET.json` not changed |
| 07:32 | `unit-meter-control-pages-2780`, `unit-meter-control-tabs-2780` on `5363bc9e2` | test server | 22 passed of 23. "every look of the tabs works: phone, en" failed: the page of a meter was still loading after 5 seconds, with a load average of 28 on the server |
| 07:35 | Lint of `src/meter-control`, its two catalogues and the new spec, on `5363bc9e2` | test server | passed |
| 07:39 | Types of the application and of the tests, on `5363bc9e2` | test server | passed |
| 07:45 | "every look of the tabs works" on a phone, Hebrew and English, again on `5363bc9e2`, nothing changed | test server, load average 35 | 2 passed of 2 |

The runs of 05:37 and 05:38 were made one step before the last wording of the share ("289%" became a dash); the runs from 07:24 on have it.

NOT_RUN on this branch: the full gate, the pixel comparison and the suites of the other modules (`electricity-*`, `meters-easy-connect-2780`,
`unit-meters-connect-2780`, `elec-existing-abilities-2780`, the other `unit-i18n-*`). They are to be covered by the full gate of 2.79. Also not run: a real
phone or tablet, a screen reader, the automatic accessibility check in light and dark, less motion, the tab rows in every tab style with this data, and the
numbers of a big meter in the other styles of the product, whose smallest text is up to 12 px.
Pixel baselines: none is expected to change, since the baselines hold no building with negative power or more floors than fit; not checked.

## What waits for 2.80

Found by reading the code. The tests are written, but have not run, so none of these is a proven fault yet:

- After one kind of alert was chosen on a phone, the way back to all the alerts. Not tested: the first try of the check pressed the wrong row of tabs and says nothing.
- A meter that is read once a day, and a meter without a name, on each screen.
- What a screen reader is told: a dash with its reason, a chart, the steps of the wizard, the tree and the limits of the alerts.
- The focus after a meter is opened and closed, and from board to board.
- Long names on a phone and in the comparison: a name of 60 letters takes a second line in the head of a meter and the page moves by about 30 pixels; seen in
  the pictures, not in a test.

## Evidence

`docs/design/evidence/METERS-A11Y-EXTREME-2790/`, before and after, at 1366 x 768, 768 x 1024 and 360 x 740. All the data in the pictures is invented. The
files are stored with 256 colours, so they are not a baseline for a pixel comparison.

| Picture | What to look at |
|---|---|
| `01-tree-of-floors-desktop-*` | The list of areas: cut at the bottom, then in two pages |
| `02-diagram-phone-*`, `02-diagram-desktop-after` | The share and the line of each board when the building gives power back |
| `03-solar-meter-tablet-*` | The values of each phase and the export counter of eight figures |
| `04-solar-meter-phone-*` | The same meter on a phone, in Hebrew and in English |

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "METERS-A11Y-EXTREME-2790", "title": "Meter control with the numbers of real installations: power given back, many floors, big meters on a phone and a tablet", "epic": "UX",
 "phase": "V2", "dependencies": ["METER-CONTROL-2780"], "chapters": [],
 "screens": ["#/infra/electricity/control"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["Power that is given back has a line, a triangle and a scale by its size, its number keeps the minus, and a building that gives back shows no shares", "Every floor of the tree can be reached in a building of 15 floors at 1366 x 768",
  "Back from a meter returns to the page of the list, of the alerts or of the board it was opened from", "At 360, 390, 768 and 1024 every number of a big meter stays in its card and covers no other, the page does not move, and no number is smaller than 11 px"],
 "requirement_ids": ["R-METERS-A11Y-EXTREME-2790-1"], "test_ids": ["AT-METERS-A11Y-EXTREME-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/meter-control/*", "frontend/tests/unit-meters-a11y-extreme-2790.spec.ts", "docs/changes/METERS-A11Y-EXTREME-2790.md"],
 "evidence": ["docs/design/evidence/METERS-A11Y-EXTREME-2790/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
[{"id": "AT-METERS-A11Y-EXTREME-2790-1", "requirement_ids": ["R-METERS-A11Y-EXTREME-2790-1"], "task_ids": ["METERS-A11Y-EXTREME-2790"],
  "title": "Meter control with extreme data: power given back, 15 floors, the page of a list, big meters at four widths", "kind": "ui", "preconditions": ["A development server; SW_UNIT_PAGES=1"],
  "procedure": ["SW_UNIT_PAGES=1 SW_BASE_URL=<dev server> npx playwright test -c playwright.unit.config.ts tests/unit-meters-a11y-extreme-2790.spec.ts"], "expected": "All 10 tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METERS-A11Y-EXTREME-2790.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null}]
```
