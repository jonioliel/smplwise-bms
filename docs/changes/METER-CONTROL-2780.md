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

- A value nobody read is a dash with its reason, never 0. A fresh 0 is 0. The writers of numbers turn null into a dash themselves, because `Intl` writes null as 0.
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

## Tests

TESTS_PLACEHOLDER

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
