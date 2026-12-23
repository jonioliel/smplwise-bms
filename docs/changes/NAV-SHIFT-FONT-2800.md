# NAV-SHIFT-FONT-2800 - the marked tab, and the titles of the pages without a web font

## State and next step
- **State:** built; the runs are in section 5. Branch `pilot/NAV-SHIFT-FONT-2800`, cut from `pilot/TRAIN-2790` at `dcd083f29`.
- **Next step:** merge into the 2.80 train. No migration, no route, no permission, no new word on any screen. `www`, `www-public` and `www-resident` are not built here:
  the train builds them, and the two pages change only after that build.

All data in the tests and the pictures is invented. No site and no device was touched.

| # | What was reported | Checked | Outcome |
|---|---|---|---|
| 1 | On the shift page the tab "תמונת מצב" is marked | true. Every tab of every area was checked, and two more are wrong: the announcements page ("הכרזות") marks "מבט על", and the map opened from the "מפה" button of the home (`#/explore`) marks "אתרים ומבנים" while the floor map is on the screen | fixed by one rule for all of them |
| 2 | On Windows the Hebrew titles of the residents' app and of the public page are drawn in another typeface | true: Times New Roman, in 14 places | fixed; no font file was added |

## 1. The marked tab

`activeAreaTab` (`shell/nav.ts`) listed pages by name, area by area, and a page it did not know was given to the first tab. A tab that joined a row therefore marked the first one until
somebody added it to that list as well: the shift tab (2.64) and the announcements tab were never added. The path line above the page reads the same function and named the wrong page too.

The rule now is the tabs' own addresses: **a page belongs to the tab whose address it shares the most leading parts with** - the whole address of the tab, or at least the area and the
page (`explore/floors/f3` belongs to the tab that opens `explore/floors/f0`). A tab that joins a row is marked with no further line; a test adds one to each of seven rows and looks.

What stays written by hand, because an address cannot say it:

| Page | Tab | Why |
|---|---|---|
| `live/cameras/<id>` | כל המצלמות (or the saved views, for a person whose wall page is closed) | a camera has no tab |
| `explore/buildings/<id>` | מפת קומה | the same screen under another address |
| `devices/automations/...` | קברניט | the tab opens on the schedules |
| the bare address of an area, and a page no tab claims | the page that opens there: the floor map, the recordings, the building, the electricity meters, the screens | a test compares the bare addresses with the table of the page gate (`page-gate.ts`), so the two cannot part |
| `system/readiness?tab=handover` | מסירה | the tab is named in the query |
| WisKey, service management, the notice board | as before | the panel's confirmed location, the section, the board's own address |

Compared with the old function over 15,960 addresses (every segment the shell knows, in every area, with and without a query): of the addresses that exist, the marks that changed are
`live/shift`, `devices/announce`, and the bare `explore`, `investigate` (its page is the recordings; it marked "מרכז אירועים") and `tenants` (it marked nothing for the moment before it moves to its first
page). The rest are addresses no page has, and they now mark the page the shell shows for them.

Pages that belong to no tab mark none, before and after: the first steps page and the station acceptance page in the settings, WisKey conflicts and alerts, and the screen catalogue.

## 2. The titles

- **Why:** the two pages may load no font (their security header allows none), so the letters are the device's own. On Windows that is Segoe UI. Its Hebrew letters exist up to
  bold (700). At 800 the browser takes "Segoe UI Black", which has no Hebrew letter, and each letter falls to the browser's last resort, Times New Roman. The browser was asked
  which typeface drew each word: `800: Times New Roman (24) + Segoe UI Black (4)` for a request's title, `700: Segoe UI` for the headings beside it. No file is missing and no letter range is
  wrong.
- **The rule:** on these pages nothing is heavier than bold. 14 places went from 800 to 700: the building's name and the section titles, the committee's bar and its two large values,
  the organisation, the request's title and its states, the messages, the round initials, the step numbers and the code field.
- **`<b>` and `<strong>`** are 700 on both pages. The browser's own rule is "bolder than the text around", which is 900 inside a text of 600 or more: the same fault, waiting.
- **On a phone** a title is a little lighter than it was where the device has a heavier Hebrew face (iPhone, new Android); an older Android has only regular and bold and does not
  change. Sizes and places are the same.
- **Not chosen:** a font file (the header forbids it, and Hebrew alone at one more weight is about 12 KB), and `@font-face` with the device's own bold (`local()`): it keeps the phones as they are, but
  the residents' app has a test that forbids `@font-face`, and a page would then have two rules for one weight.
- The operator's screens are not affected: they carry their own Heebo, whose heaviest face (700) has Hebrew.

## 3. Pictures

`docs/design/evidence/NAV-SHIFT-FONT-2800/`: `pairs-*.png` put today beside after (Windows, Chromium); the single pictures are "after" at three sizes.

## 4. Pixel baselines

**None changes.** The 82 specs that compare pixels were searched for the shift page, the announcements page, the residents' app and the public pages. None opens one of them, and none opens the bare
`#/explore` or `#/investigate`. Eight use a
similar word and were read: they open the shift's settings page, the notice board, the calendar's resident role and the announcement dialog of a station, where the marked tab is the same as before.
The picture folders of the residents' app and of the public page (`docs/design/evidence/resident-*`, `tickets-ui5` and others) are not compared by any
test and were not refreshed; they are redrawn when their own specs run.

## 5. Runs

"Base" is `dcd083f29`; the fix is `67e37342d`. PC: Windows 11, Chromium, the dev server. Server: the Linux runner, the built app.

| Where | What | Result |
|---|---|---|
| PC, base | `unit-nav-active-tab-2800` | red as expected: 3 failed (shift, announcements, the tab that joins a row), 4 passed |
| PC, base | `unit-system-font-weight-2800` | red as expected: 4 failed, 1 passed |
| PC, base | `evidence-nav-shift-font-2800`, desktop | red as expected: 4 failed (two tabs, the typeface of the residents' app and of the public page) |
| PC, old `nav.ts` under the new test | the map from the home | red as expected: "מפת קומה" expected, "אתרים ומבנים" marked |
| PC, fix | the two new unit files and ten that read the same functions (tabs, tab settings, residents' pages) | 151 passed |
| PC, fix | `evidence-nav-shift-font-2800` | desktop 5 passed, tablet 5, mobile 5 |
| PC, fix | every tab of the registry opened in the browser (122 addresses) | none marked wrong; 16 draw no tab row in the static demo and are covered by the unit test |
| Server, fix | `tsc`, `vite build`, `build:public`, `build:resident` | passed; the first file of the residents' app is 41.40 KB gzip of the 44 allowed |
| Server, fix | `tsc -p tsconfig.tests.json` | passed |
| Server, fix | `eslint` over the changed files | passed |
| Server, fix | the two new unit files and the 117 that touch the shell, the tabs and the two pages | 1,218 passed |
| Server, fix | the browser round: `evidence-nav-shift-font-2800` and 24 neighbouring specs, desktop, mobile, tablet | NOT_RUN yet: it waits in the ordinary line of the server behind the 2.79 work. `SW_BASE_URL=http://127.0.0.1:4879/ npx playwright test --project=<size> --workers=3 tests/evidence-nav-shift-font-2800.spec.ts <the 24 specs>` |

The 24: `evidence-announce-297`, `evidence-announceb-295`, `evidence-evidence-links-2680`, `evidence-grants3-295`, `evidence-kavarnit`, `evidence-presence-2280-layout`, `evidence-public-ticket`, `evidence-resident-2690`, `evidence-resident-answers-a-2690`, `evidence-resident-committee-2740`, `evidence-resident-committee-items-picked-2760`, `evidence-resident-committee-redraw-2750`, `evidence-resident-committee-schedules-2750`, `evidence-resident-frame-redraw-2760`, `evidence-resident-inquiries-2690`, `evidence-resident-lang-2750`, `evidence-resident-notice-link-2730`, `evidence-resident-payments-2690`, `evidence-resident-privacy-2690`, `evidence-resident-same-person-2780`, `evidence-shift-handover-2640`, `evidence-tenants-privacy-behalf`, `evidence-tickets-map`, `page-access-worst-2770`.

## 6. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "NAV-SHIFT-FONT-2800", "title": "The tab row marks the page that is open; the titles of the pages without a web font keep one typeface", "epic": "PLATFORM",
 "phase": "V2", "dependencies": ["SHIFT-HANDOVER-2640", "TENANTS-PAGE-2690"], "chapters": [], "screens": ["#/live/shift", "#/devices/announce", "#/explore", "resident.html", "public-ticket.html"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["Every tab of every area is the marked one at its own address, below it and with a query, and the path line names the same page", "The bare address of an area marks the page that opens there", "A tab that joins a row is marked without a change in the function that marks", "In the residents' app and on the public pages no text is heavier than bold, and on Windows one typeface draws every Hebrew word", "No font file is added"],
 "requirement_ids": ["R-NAV-SHIFT-FONT-2800-1"], "test_ids": ["AT-NAV-SHIFT-FONT-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P3", "deliverables": ["frontend/src/shell/nav.ts", "frontend/src/resident/styles.css", "frontend/src/public-ticket/styles.css", "docs/changes/NAV-SHIFT-FONT-2800.md"],
 "evidence": ["docs/design/evidence/NAV-SHIFT-FONT-2800"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-NAV-SHIFT-FONT-2800-1", "requirement_ids": ["R-NAV-SHIFT-FONT-2800-1"], "task_ids": ["NAV-SHIFT-FONT-2800"],
 "title": "Every tab marks itself; no text of the pages without a web font is heavier than bold", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-nav-active-tab-2800.spec.ts tests/unit-system-font-weight-2800.spec.ts", "cd frontend && npx playwright test tests/evidence-nav-shift-font-2800.spec.ts", "on Windows, with the dev server: SW_EVIDENCE=1 SW_BASE_URL=http://127.0.0.1:<port>/ npx playwright test tests/evidence-nav-shift-font-2800.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23; the runs of the branch are in section 5 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
