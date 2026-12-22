# METER-CONTROL-2780 - the meter control page

Row `METER-CONTROL-2780`, version 2.78. Branch `pilot/METER-CONTROL-2780` on `pilot/METERS-EASY-CONNECT-2780`, with the contract of
`METER-CONTROL-SERVER-2780`. No migration and no server code in this row.

**Status: developed, in the product.** The owner approved the development on 2026-12-22, after the mockup and its integration into the electricity
pages that exist. The mockup screen (`#/mockup/meter-control`) is gone. Nothing was installed at a site or in the lab: that needs its own approval.

A new electricity page, "meter control", shows every meter with every value it measures: all the meters, a line diagram, a comparison, alerts,
and one page for a meter. It joins the pages that exist and repeats none of them. Nothing is written to a meter.

## Where it stands

| Address | What | Permission |
| --- | --- | --- |
| `#/infra/electricity/control` | the page: all the meters, line diagram, compare, alerts, and the page of one meter | `energy.view` |
| `#/system/infra/meter-tree` | which meter feeds which | `energy.manage` |
| `#/system/infra/meter-alerts` | the limits of the alerts, and whether a message is sent | `energy.manage` |

The tabs of electricity: meters · **meter control** · accounts · bills · customers. The page asks `energy.view` for the whole installation, in the menu, in
the page catalogue and on the server.

**The one address of a meter's page** (`href.meter` / `route.meter` in `electricity/elec-routes.ts`; no other place builds it):

```
#/infra/electricity/control?meter=<energy_meters.id>&from=<meters | account:<id> | customer:<id>>&part=<now | charts | use | readings | manage>
```

`from` and `part` are optional. `from` says where Back goes. A customer's page is `#/infra/electricity/customers/<energy_customers.id>` (`href.customer`).

The address of the page keeps every choice: `view` (`diagram`, `compare`, `alerts`), `values`, `by`, `place`, `only`, `q`, `dense=1`, `board`, `direct=1`, `ids`, `scale=pct`, `kind`, `ended=1`,
`metric`, `range`.

## Tabs

The main tab is an entry of `INFRA_ELECTRICITY_PAGES`. The two inner rows are tab sections of level 2, like every other row: `infra.electricity.control` (all meters, line diagram, compare,
alerts) and `infra.electricity.meter` (now, charts, consumption, readings and calibration, management). Order, hidden tabs, look (capsule, underline, compact, dropdown), size and the tabs mode all apply; the default of the second row
is the underline, as on the other pages. `tests/unit-meter-control-tabs-2780.spec.ts` goes over 14 looks (three styles, the hybrid mode, eight styles and two sizes of the menu) on both rows, at three screen
sizes, in Hebrew and in English: every entry opens, the address says which, nothing scrolls on a desktop and neither row hides an entry. The main row of the area is the product's own: on a phone it slides under its
arrows when its names are long (English, capsule look), as every long row does.

## Where every number comes from

All under `/api/v1`. `api/electricity-control.ts` is the only module that asks for the new ones.

| On the page | From |
| --- | --- |
| values now, state, reading time | `GET /energy/measurements` |
| counter, today, month, place | `GET /energy/meters` |
| totals, yesterday until this hour, what feeds what, whose it is, differences, open alerts, limits | `GET /energy/control` |
| 24-hour lines | `GET /energy/control/lines` |
| charts, compare | `GET /energy/control/history` |
| alerts that ended | `GET /energy/control/alerts?state=ended` |
| which meter feeds which | `GET`, `PUT /energy/meter-tree` |
| the limits of the alerts | `GET`, `PATCH /energy/settings` (`energy.alert_*`) |
| a message for a kind of alert | `GET /notify/policies`, `PUT /notify/policies/meters.<kind>` |
| consumption, readings, calibration, management | the components of the meters page, unchanged (`electricity/meter-card.ts`) |

The page computes none of these a second time. What it does compute (imbalance, the sum of a floor or a tile group) carries the mark "computed", and a sum that lacks a meter says so.

- A value nobody read is a dash with its reason, never 0. A fresh 0 is 0. The writers of numbers turn null into a dash themselves, because `Intl` writes null as 0. The same for the use of today and of the month, here and
  on the meters page (`summarize`): when no meter has a number there is a dash and "no number for today".
- **Several main meters.** When a building has two main meters or more and the tree does not say which feeds which, there is no total: a dash, one sentence and a link to the tree for `energy.manage`. The load follows the
  server (`summary.power_reason` = `several_mains`); the use follows the same rule in `totalParts` (`api/electricity-meters.ts`), on both pages. A main meter that another one feeds is not added; main meters at the top of
  the tree, or in different buildings, are. The meters page learns the tree from the answer of `GET /energy/control`; until it comes the tiles say "loading", and when it does not come the sentence stands.
- The hours under a chart (`timesOf`, `meter-control/model.ts`) are hours of the clock, at whatever hour the chart begins and on the days the clock changes.
- One rule of time (`meter-control/rules.ts`), both numbers from the answer: up to `fresh_for_seconds` (20 minutes in this server) a value is fresh; up to `not_reporting_after_seconds` (the setting
  `energy.stale_after_minutes`, 60 minutes by default) it is late: it still shows, in the ordinary colour, with its hour; after that the meter is "not reporting" and its value is a dash with the last value beside it.
- The history starts when the server starts to collect it. Until then a chart says that there is no history yet.

### The alerts and their limits

The server decides when an alert begins and ends; the page only shows it. The defaults, each a setting:

| Kind | When |
| --- | --- |
| not reporting | no reading for longer than `energy.stale_after_minutes` (60) |
| voltage | a phase under 207 V or over 253 V (230 V, 10%) |
| imbalance | a phase current more than 40% from the mean of the three, when a phase carries 5 A or more |
| low power factor | under 0.92, when the load is 2 kVA or more |
| board difference | more than 5% between a meter and the sum of the meters it feeds, in either direction, when the load is 1 kW or more |
| never counted | the counter is 0 and no power flows, on a meter that answers; not in the number on the tab |

An alert opens after 10 minutes, closes after 10 minutes and is kept for 12 months. No message is sent until somebody turns it on.

### What the mockup had and the product has not

- A dash after 20 minutes without a reading. The product shows the late value with its hour until the meter is "not reporting" (60 minutes by default).
- Limits written in the page. They are settings now, and the server applies them.
- Bars of use by day that the page drew itself. The page of a meter holds the consumption chart of the meters page.
- A screen of its own with its own address.

### A server without the routes

A server that answers 501 `not_ready` gets one clear message on the page, and the other electricity pages work as before. Without `energy.view` nothing of this row is loaded. Tested
with the mocks of the electricity specs, which answer 501.

## Settings (`energy.manage`)

- **Which meter feeds which** (`#/system/infra/meter-tree`). The whole tree is read and saved at once with its revision. A suggestion is a suggestion until somebody accepts it; a circle cannot be chosen; a conflict keeps what
  was changed. Several meters can be placed together ("choose several meters" adds a switch to every row).
- **Meter alerts** (`#/system/infra/meter-alerts`). The limits by kind, the time an alert waits before it opens and closes, how long it is kept, and for each kind whether a message is sent as well. All the
  messages are off by default. They are the notification policies `meters.<kind>`; a person who may not manage notifications sees the limits alone.

`api/notifications.ts METER_SOURCES` lists the six sources in the notification matrix under the category `device_faults`, so the server's category must be the same.

## What changed in the existing electricity screens

Only what `INTEGRATION_HE.md` lists: the meters page shows an alert beside the state and the load of a meter; the side window has "All values"; the account and the customer link to the page of the meter. They get it from a small
part (`meter-control/start.ts`, `live.ts`) that is loaded only for `energy.view`.

## The invented building (development and tests)

A building of 107 meters, all invented. It is not in the product: `meter-control/boot.ts` is loaded by the development server alone, and the address changes nothing in a build (tested).

```
cd frontend
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5278 --strictPort
http://127.0.0.1:5278/?mockup=meters#/infra/electricity/control
```

`&data=worst` (long names, foreign codes, very large loads), `one` (one meter), `notree` (nobody placed the meters). `?mockup=meters-today` is the product without this row.

## Small changes outside the page

- `docs/i18n/EN_RATCHET.json`: `keptTotal` 953 -> 970. The 17 are the names of the new tabs in the Hebrew column of `i18n/nav-labels.ts`, whose English, Arabic and Russian are beside them.
- `electricity/meter-card.ts`: the card is cut into parts, so the page of a meter draws the same ones; the card itself looks and works as before. `api/electricity-meters.ts`, `api/electricity-readings.ts` and
  `api/electricity-billing-mock.ts`: their invented data can be the building of 107 meters.
- An account none of whose meters says its load has no column of loads.

## Not in this row

Harmonics, voltage angles, waveforms, the 15-minute peak demand. An installation at a site or in the lab needs its own approval.

## Known gaps, for the lead

1. `energy.stale_after_minutes` (when a meter is not reporting) has no field in any settings screen; it is changed only through the API. The alerts screen says so in words and offers no field.
2. `energy.measure_detail_days` and `energy.measure_summary_months` (how long the history is kept) have no field yet; they belong to the retention screen that exists.
3. `api/electricity-meters.ts` writes a missing interval of the consumption chart as 0 (`i.kwh ?? 0`). It was so before this row.
4. The contract names no gateway, so the communication block of a meter shows the address on the gateway without which gateway.

## Follow-up for 2.79 (not built here)

`METER-CONTROL-SETTINGS-2790`: in the settings of the electricity area, a field for the time after which a meter is "not reporting" (`energy.stale_after_minutes`), two fields for how long the measurements are kept
(`energy.measure_detail_days`, `energy.measure_summary_months`), and the estimate of their size that the server already gives (`storage.estimate`). The server side of all four exists; until then they are changed through the API.

```json
{"id": "METER-CONTROL-SETTINGS-2790", "title": "Meter control settings: the time of not reporting, how long the measurements are kept and the estimate of their size", "epic": "UX", "phase": "V2",
 "dependencies": ["METER-CONTROL-2780", "METER-CONTROL-SERVER-2780"], "chapters": [], "screens": ["#/system/infra"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["The three values are changed in the settings, within the limits of the server", "The estimate of the size follows the values before they are saved", "A person without the permission sees the values and cannot change them"],
 "requirement_ids": [], "test_ids": [], "status": "BACKLOG", "blocker": null, "priority": "P2", "deliverables": [], "evidence": [], "owner": null, "commit": null, "actual_cost_usd": null}
```

## Tests

All of these ran on the project's test server on 2026-12-22, in a checkout without the media files. `ff9cdf28a` is the last commit with code. What ran on an earlier commit only names it: `ba7bf8d70`, `07335f793` and `8d1a172db` differ from the
last one in the hours under a chart narrower than about 90 pixels, two inline styles, the sentence about several main meters on a phone, one type annotation and the server's own corrections (`0362e4c85`); `c42d02ac7` is the branch before the independent review.

| Check | Command (in `frontend/`) | Commit | Result |
| --- | --- | --- | --- |
| Types, source | `npx tsc --noEmit -p tsconfig.json` | `ff9cdf28a` | exit 0 |
| Types, tests | `npx tsc --noEmit -p tsconfig.tests.json` | `07335f793` | exit 0 |
| Lint | eslint on the files of this row | `27bea97c5` to `ba7bf8d70` (the checkout moved on while it ran) | exit 0 |
| Guards | `scripts/lazy-tags-check.mjs`, `scripts/unused-exports.mjs --enforce`, `scripts/design_ratchet.py` | `ff9cdf28a` | OK, no count above the baseline |
| English for every Hebrew text | `node ../scripts/i18n_missing_keys.mjs --ratchet` | `8d1a172db` | exit 0, no count above the baseline |
| Build | `npx vite build` | `07335f793` | built, exit 0 |
| Unit: electricity, meter control, tabs, page access | `npx playwright test -c playwright.unit.config.ts`, 11 files (`unit-meter-control*`, `unit-tab*`, `unit-page-*-2770`, `unit-nav-labels-2436`, `unit-meters-connect-2780`, `unit-electricity-*`) | `ff9cdf28a` | 126 passed |
| Unit: the rules of the repository | the same config, `unit-(entry-chunk, shell-lazy, mocks-lazy, i18n, token-lint, design-tokens, lang, no-ha, page-access-2770, texts, notif)*` | `07335f793` | 247 passed, 1 skipped (it judges a committed add-on build) |
| The two rows of tabs | `SW_UNIT_PAGES=1`, a development server, `tests/unit-meter-control-tabs-2780.spec.ts` | `07335f793` | 11 passed |
| The pages in the invented building | `SW_UNIT_PAGES=1`, a development server, `tests/unit-meter-control-pages-2780.spec.ts` | `ff9cdf28a` | 12 passed |
| Meters, readings, names, connecting several meters: desktop / tablet / phone | `electricity-meter*.spec.ts`, `electricity-readings.spec.ts`, `meters-easy-connect-2780.spec.ts`, on a preview of a build of the commit | `07335f793` | 49 passed / 36 passed, 13 skipped / 35 passed, 14 skipped |
| Accounts, bills, time of use, wizard: desktop / tablet / phone | `electricity-accounts`, `-bills`, `-tou`, `-wizard` `.spec.ts`, on a development server | `c42d02ac7` | 53 passed / 53 passed / 53 passed |
| Layout of the meters page, its card and dialogs | `LAYOUT_QUICK=1`, `tests/layout-electricity-meters.spec.ts` | `c42d02ac7`, before the tiles changed | 1 passed, 48 checks, 0 findings |
| Layout of the accounts and the bills, light and dark, ten widths | `tests/layout-electricity.spec.ts` | classic, domus, tesla: `c42d02ac7`; crystal: `07335f793` | each skin passed, 840 checks, 0 findings |
| The page against a running server with 23 invented meters | screenshots and a comparison with the answer of the server (a script outside the repository) | `c42d02ac7` | 16 pages opened; 54 cells of power, voltage and current equal the answer, 0 differ |

NOT_RUN on `ff9cdf28a`: the types of the tests, lint and the build (they run on the merged tree of the version), the two rows of tabs, the electricity suites and the layout guards.

NOT_RUN at all: the page against a running server that answers `several_mains` (the server sends it since `0362e4c85`; the page was tried with the invented building only, `&data=notree`).

An independent reading of the branch found three faults, all corrected with a test: the hours under a 24-hour chart were missing at most hours of the day (`timesOf`: 24 hours, four widths, the two days the clock changes, and one hour alone where two have no room); "used today" said 0 when
no meter had a number; several main meters without a tree were added up (300 that feeds 180 and 120 was 600).

Two things from the first round, for whoever repeats it:

- The specs of the accounts, bills, time of use and wizard open a harness page that only the development server has. Against a preview of the build they wait a minute and fail.
- Three phone tests failed once, when the server was loaded by several runs (load average 31): a page that was not ready in 15 seconds, a loading state that had passed before it was looked at, and a screenshot that took over a minute.
  The same three passed in the next run, with no change to the code.

NOT_RUN on this branch: the full gate, the pixel comparison, the suites of the other modules, the full layout sweep of the meters page (all skins, ten widths), and the server's own tests (they are in the server's row). Nothing was tried
with a real meter.

## Documentation

`docs/user-guide/he/53-meter-control_HE.md` and `docs/user-guide/en/53-meter-control_EN.md`, a row in `00-INDEX_HE.md`. `GUIDE_ALL_HE.html` is built at the release (`py -3.12 scripts/build_guide.py`).

## Evidence

`docs/design/evidence/METER-CONTROL-2780/`. All the data in the pictures is invented. The files are stored with 6 bits a channel, so they are not a baseline for a pixel comparison.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "METER-CONTROL-2780", "title": "Meter control: every meter with every value, a line diagram, compare, alerts and one page for a meter (owner approval 2026-12-22)", "epic": "UX",
 "phase": "V2", "dependencies": ["METERS-EASY-CONNECT-2780", "METER-CONTROL-SERVER-2780"], "chapters": [],
 "screens": ["#/infra/electricity/control", "#/system/infra/meter-tree", "#/system/infra/meter-alerts"], "owner_role": "frontend", "requires_hardware": false,
 "acceptance": ["The page is a tab of electricity and its two inner rows follow the tab settings in every style, mode and size", "A fresh 0 is 0, a missing value is a dash with a reason, a late value shows its hour, a computed value is marked",
  "One address for the page of a meter, opened from the meters, the account and the customer", "The tree and the limits are set by energy.manage; messages are off until turned on", "A server without the routes gets one clear message", "No scroll on a desktop with 107 meters; Hebrew and English; light and dark"],
 "requirement_ids": ["R-METER-CONTROL-2780-1"], "test_ids": ["AT-METER-CONTROL-2780-1", "AT-METER-CONTROL-2780-2", "AT-METER-CONTROL-2780-3"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/meter-control/*", "frontend/src/screens/electricity/settings-tree.ts", "frontend/src/screens/electricity/settings-alerts.ts", "docs/user-guide/he/53-meter-control_HE.md", "docs/changes/METER-CONTROL-2780.md"],
 "evidence": ["docs/design/evidence/METER-CONTROL-2780/"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
[{"id": "AT-METER-CONTROL-2780-1", "requirement_ids": ["R-METER-CONTROL-2780-1"], "task_ids": ["METER-CONTROL-2780"],
  "title": "Meter control: the rules of a value, the alerts, the tree, the examples of the contract", "kind": "unit", "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-2780.spec.ts --workers=1"], "expected": "All tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METER-CONTROL-2780.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null},
 {"id": "AT-METER-CONTROL-2780-2", "requirement_ids": ["R-METER-CONTROL-2780-1"], "task_ids": ["METER-CONTROL-2780"],
  "title": "Meter control: the two rows of tabs in every style and mode, at three screen sizes, in Hebrew and English", "kind": "ui", "preconditions": ["A development server; SW_UNIT_PAGES=1"],
  "procedure": ["SW_UNIT_PAGES=1 SW_BASE_URL=<dev server> npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-tabs-2780.spec.ts"], "expected": "All tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METER-CONTROL-2780.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null},
 {"id": "AT-METER-CONTROL-2780-3", "requirement_ids": ["R-METER-CONTROL-2780-1"], "task_ids": ["METER-CONTROL-2780"],
  "title": "Meter control: the pages in the invented building, no scroll with 107 meters, the settings", "kind": "ui", "preconditions": ["A development server; SW_UNIT_PAGES=1"],
  "procedure": ["SW_UNIT_PAGES=1 SW_BASE_URL=<dev server> npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-pages-2780.spec.ts"], "expected": "All tests pass", "status": "NOT_RUN",
  "notes": "The branch run is in docs/changes/METER-CONTROL-2780.md.", "commit": null, "environment": null, "evidence": [], "executed_at": null}]
```
