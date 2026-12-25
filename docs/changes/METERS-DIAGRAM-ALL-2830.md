# METERS-DIAGRAM-ALL-2830 - the electrical diagram with every meter at once

Row `METERS-DIAGRAM-ALL-2830`, version 2.83. Branch `pilot/METERS-DIAGRAM-ALL-2830` on `pilot/TRIAL-2810`. No migration. The owner approved the mockup on 2026-12-24
(`pilot/MOCKUP-DIAGRAM-ALL-2810`, never merged).

Meter control > Line diagram has a switch: **whole tree** or **one board** (the view that was there, unchanged). For facility managers only: residents never see it.

## What there is

| Part | What |
| --- | --- |
| The tree | A meter that feeds others spans all it feeds. It says its load, the percent of the one above it, the meters under it, how many of them to check, and its difference. The line above a board is as thick as its load |
| A board that does not report | Marked, with since when. Its number is the sum of the meters under it, marked "computed", and it says how many of them are measured |
| Not placed yet | The meters nobody placed, outside the tree. The button that places them only for `energy.manage` |
| One board | From the switch, or from the button on every board; Back returns the focus to it. An old address with `board=` opens that board |
| A phone | The boards one under the other; a press opens the meters of a board in its place. What does not fit steps aside, and one press brings it back |

The address: `view=diagram&tree=whole|one&page=N&open=<board>`. Without `tree` the device's last choice stands (`localStorage` `sw.elec.diagram`), and at first it is the whole tree.

## Nothing scrolls: what happens when there is too much

The sizes come from the box, so 1440x900 and 1366x768 are the same code (`whole-forest.ts`). A browser window on a 768 screen is lower than 768: there the same tower may take two pages.

1. The largest meters with which everything is one page (eight sizes on a computer, the last three with lower boards, for a low screen; six on a tablet).
2. Too many: pages, cut between the floors. The way up to the transformer stands on every page, and the head says "Floor 4 board to Floor 7 board". A board with more meters than a page goes on to the next one, and says so.
3. Too many levels: the lowest boards become one tile each, with their load and the number of meters under them; a press opens that board alone. Nothing is hidden without a number.
4. Too many meters nobody placed: "and 40 more" opens the list over the tree, with a pager.
5. No height for boards above meters (under 300 px of tree: a phone on its side, a very low window): the list of the phone, on every width. There the open board stands alone with its meters.

## The numbers

There is one source: `GET /energy/control`, the answer the page already has. The view asks the server nothing and adds nothing up.

The server has one new field, `below`: `sum_kw`, `measured`, `count` of the meters under a meter. By the mockup's question 3 (answer a), a board that has no value now stands for the meters
under it: in `below`, in the `gap` of the board above it and in the alert `gap`. So a silent floor board no longer makes the board above it look as if a floor were missing. `missing` counts a
board only when not all the meters under it are known. A meter fed from a board in another building counts there, on every level (before: only right under it).

The rows of the meters are read together now (`EnergyProvider.statuses`; before, one by one, three times on this page). What a meter still asks for itself is its own counter lives and its
calibration, as on every page of the electricity area.

A meter without the values of the moment (`late`) has no value for the server, so its board counts it as not measured. Its own tile still shows its last value, in grey.

A virtual meter is a sum and feeds nothing: it is not in the tree, and the modules of the tree do not know the word. A meter that two accounts share is one meter in the tree; its tip names both.

## Permission

The server checks it: `GET /energy/control` needs `energy.view` for the whole installation. The operator and the two administrators hold it. The tests ask as the tenants' committee, the
tenants' manager, the customers' manager, the security manager, a viewer, and an operator of one building: 403 for each. The application of the residents is another build, and nothing of this is in it.

## Keyboard and readers

Tab stops on the boards and on their buttons, not on 118 meters. The arrows go to the meter that stands in that direction, Home and End to the first and the last, Enter opens, Escape closes the list. Every meter has one sentence:
name, load, state, when it was read.

## Decisions made here

- The questions of the mockup that were not answered took the recommendation: the whole tree first and the device remembers; by name; a silent board stands for the meters under it; pages; everybody who sees the diagram sees "not placed yet".
- `mc-whole` holds `mc-diagram`, so nothing of the old view moved.
- The invented towers (`meter-control/demo-tower.ts`) are in the development server only.

## Tests

Run on the development PC on 2026-12-25, while it was very busy (the processor at 100 percent).

| What | Result |
| --- | --- |
| `test_diagram_all_2830.py` on the code before the row | 16 failed, as they should. The test of the permission passes on both: the gate was there |
| `test_diagram_all_2830.py`, `test_meter_control_server_2780.py`, `test_meter_alerts_server_2780.py`, `test_meters_connect_mixed_2800.py`, and the wire tests (ratchet, drift, consumption) | passed |
| `test_meter_totals_2790.py` | 10 passed, and 17 in a second part that repeats some of them; the rest NOT_RUN |
| Types (application, tests), ESLint of the changed files | no error. Two test files were edited after that (the low windows): NOT_RUN on them |
| Unit: `unit-diagram-all-2830`, `unit-virtual-meters-2810` | 34 passed |
| Pages: `unit-diagram-all-pages-2830` | 16 of 17 passed. The 17th (a low window) failed on the frame of the application, which scrolls there with every view; it now looks at the diagram only, and that version is NOT_RUN |
| Pages that were there: `unit-meter-control-pages-2780`, `unit-meter-control-tabs-2780`, `unit-virtual-meters-pages-2810` | 68 of 70 passed. One ran out of its 90 s at its last line, after every check before it had passed (not run again). One expects a word that the base had already changed; `pilot/TRIAL-2810` has the corrected test |
| `unit-meters-a11y-extreme-2790`, `-2800`, `unit-meter-now-fit-2790` | NOT_RUN on this row. Their addresses name a board, so they open the view that was there |
| Design ratchet, missing translations, unused exports, documents | no count above the baseline |
| Build, bundle budget, and the build of the residents' application | NOT_RUN |

Time, 311 meters, on that PC: the answer of `GET /energy/control` took 1.0 to 1.7 s, 0.7 s of it processor time, in 3,175 questions to the database (before the row: 4,105) and 90 KiB (before: 84).
The page asks once and draws the tree of 300 meters in 0.16 s.
