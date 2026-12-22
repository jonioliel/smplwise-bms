# METER-CONTROL-2780 - the meter control screen (MOCKUP)

Row `METER-CONTROL-2780`. Branch `pilot/METER-CONTROL-2780` on `pilot/PAGE-ACCESS-2770`.

Status: **mockup, waits for the owner's approval**. Nothing here reads a meter, saves anything or calls the server. Development starts only after
the approval.

## How to open it

```
cd frontend
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5278 --strictPort
```

`http://127.0.0.1:5278/#/mockup/meter-control`. No server is needed. No menu and no tab of the product leads there; the chunk is lazy
(`shell/lazy-screens.ts`, one route line in `shell/sw-app.ts`). A badge on the page says that it is a mockup with invented data. `?scheme=dark`,
`?skin=classic|domus|tesla|infra|soft|crystal|bubble` go before the `#`.

The address keeps every choice, so a view can be sent as a link:

| Word | Values |
| --- | --- |
| `view` | (none) all meters, `diagram`, `compare`, `alerts` |
| `meter` | the page of one meter; `metric`, `range` (`hour` `day` `week` `month`), `part` (tablet and phone) |
| `values`, `by`, `place`, `only`, `q`, `dense=1` | the value group, the grouping, the floor or area, the state, the search, the tiles |
| `board`, `ids`, `scale=pct`, `kind` | the open board, the compared meters, percent of the peak, one kind of alert |
| `data` | `worst` (long names, foreign codes, very large loads), `one` (a building with one meter) |

## What is built

The page has the look of the product and its components (sw-page, sw-table, sw-segmented, sw-dropdown, sw-field, sw-pager, sw-place-tree, sw-button,
sw-icon, sw-state-panel) and an invented building of 107 meters: a main meter, seven boards, shops, offices, apartments, hotel rooms, storage
rooms, car chargers and shared equipment.

1. **All meters** (`overview.ts`). A band: load now with the last 24 hours, use today against yesterday at the same hour, how many answer (one cell per
   meter), alerts by kind. Under it the floors and areas tree and the table: load / phases / energy / quality, grouped by floor, unit type or board,
   filtered by place, state and words. Pages, never a scroll. **Tiles** (desktop and tablet) put all 107 meters on one desktop screen.
2. **One meter** (`meter-page.ts`). The 25 values and the state of the reading: the three phases side by side with the whole meter in the fourth
   column, balance, power triangle, a chart by hour, day, week or month with lowest, average and highest, use by day, place, customer, what feeds it,
   the state of the communication and when each group of values was read.
3. **Diagram** (`diagram.ts`). Main meter, boards, the meters of the open board; with room for it, the last day and the current of each phase. The
   width of a line is its load. The difference between a meter and the sum under it is a node of its own, marked as computed, and says when a meter
   under it does not answer.
4. **Compare** (`compare.ts`). Up to four meters in one chart, in kW or as percent of each one's own peak, with a table under it. A meter keeps its
   colour when another is removed.
5. **Alerts** (`alerts.ts`). No answer, voltage out of range, phase imbalance, low power factor, a difference under a board, never counted. The last
   one is not counted in the number on the tab: it is a check of the wiring and not a fault of today.

### What the screen says about a value

- A fresh 0 is drawn as 0. A value that is missing or older than 20 minutes is a dash with the reason and the last value, never 0. The writers of
  numbers (`fixed`, `show`, `showLoad`) turn a null into a dash themselves, because `Intl` writes null as 0. A silent meter leaves a gap in the
  chart, and a day it fell silent in has no bar.
- What the product computes (imbalance, use by day, a difference, the load of a floor) carries the mark "computed". A sum that lacks a meter says so.
- Every live value has the time of its reading next to it. Power and the other values are read apart, so each has its own time.
- A negative power factor is capacitive and is not an alert; the alert looks at its size.
- Not shown, because the meters' integration does not read them: harmonics, voltage angles, sags, 15-minute demand.

### Limits used for the alerts (`model.ts LIMITS`)

| Alert | Limit |
| --- | --- |
| No answer | no reading for 20 minutes (four intervals of 5 minutes; the same number as the server's `fresh_for_seconds`) |
| Voltage | under 207 V or over 253 V (230 V, 10%) |
| Imbalance | a phase current more than 40% from the mean, when a phase carries 5 A or more |
| Power factor | under 0.92, when the load is 2 kVA or more |
| Difference | more than 5% between a board and the sum under it, in either direction |
| Never counted | the counter is 0 and there is no load, on a meter that answers |

They are a starting point and not a standard; the owner is asked about them.

### Colours of the lines

Three phases and four compared meters use four tones mixed from the product's circuit tokens (`styles.ts`). They were checked by the validator of the
dataviz skill, light on `#ffffff` and dark on `#151c2c`: lightness, chroma, distance for colour-blind viewers, distance for full-colour viewers and
contrast all pass. A line is also named at its end or in the legend, so colour never carries the identity alone. Time runs from left to right in Hebrew
too, as on the product's other charts.

## What development needs

| Part of the screen | Where it comes from |
| --- | --- |
| live values, state, reason, reading times | `GET /api/v1/energy/measurements` (METERS-EASY-CONNECT-2780); `model.ts` has the same shape. The mockup knows two reasons and the route has thirteen, so the words for the others are to be written |
| place and unit | `place` of the same answer. The type of a unit is free text there too (UNIT-TYPES-2780) |
| customer and the link to the card | the unit's customer (CUSTOMER-CARD-2780), only for a person who may see customers; without the permission the name is not sent |
| **which meter feeds which** | **does not exist.** Today a meter has only the mark "main". The diagram and the differences need a parent for each meter, and a place to set it |
| **history of power, voltage, current, power factor** | **does not exist per phase.** The product keeps the energy samples. The charts need stored samples (5 minutes for days, hourly lowest, average and highest for months) with a time to delete |
| use by day | the samples of the energy counter, which exist |
| the time an alert began | to be stored by the server when it starts; a browser that opens later cannot know |
| the limits | constants now; a setting if the owner asks |
| the page's permission | `energy.view`, and a row in the page access tree and in `page_routes.json` |

Load: 107 meters of 25 values is one answer of about 2,700 values; one read a minute is enough for a reading of 5 minutes.

## Tests

The first round (mockup as a separate screen) is replaced by the run at the end of this branch; see below.

## Evidence

`docs/design/evidence/METER-CONTROL-2780/`: every view on desktop (1440 x 900), tablet (1024 x 768) and phone (390 x 844), light and dark; three in
English; the worst data; a silent meter; the meters that never counted. All data in the pictures is invented. The files are stored with 6 bits a
channel (a colour is off by 3 of 255 at the most), so they are not a baseline for a pixel comparison.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "METER-CONTROL-2780", "title": "Meter control screen in the electricity area: mockup for the owner's approval", "epic": "UX",
 "phase": "V2", "dependencies": ["METERS-EASY-CONNECT-2780"], "chapters": [], "screens": ["#/mockup/meter-control"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["A mockup screen outside the menu, lazy, from the product's components, with invented data: all meters, one meter with every value, single-line diagram, compare, alerts; no scroll on desktop, tablet and phone; Hebrew, English, light and dark", "A fresh 0 is 0, a missing or an old value is never drawn as 0, a computed value is marked (unit spec)"],
 "requirement_ids": ["R-METER-CONTROL-2780-1"], "test_ids": ["AT-METER-CONTROL-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["frontend/src/meter-control/*", "frontend/src/i18n/meter-control.ts", "docs/changes/METER-CONTROL-2780.md"],
 "evidence": ["2026-12-22: mockup built on pilot/METER-CONTROL-2780; waits for the owner's approval before any development"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-METER-CONTROL-2780-1", "requirement_ids": ["R-METER-CONTROL-2780-1"], "task_ids": ["METER-CONTROL-2780"],
 "title": "Meter control mockup: the rules of a value, the alerts, the difference under a board, the pages and the tiles", "kind": "unit",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["npx playwright test -c playwright.unit.config.ts tests/unit-meter-control-2780.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22; the branch run is in docs/changes/METER-CONTROL-2780.md.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
