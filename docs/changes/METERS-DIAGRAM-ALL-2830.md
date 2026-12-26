# METERS-DIAGRAM-ALL-2830 - the electrical diagram with every meter at once

Row `METERS-DIAGRAM-ALL-2830`, version 2.81.2. Branch `pilot/METERS-DIAGRAM-ALL-2830` on `release/2810-all`. No migration. The owner approved the mockup on 2026-12-24
(`pilot/MOCKUP-DIAGRAM-ALL-2810`, never merged).

Meter control > Line diagram has a switch: **whole tree** or **one board** (the view that was there). Whoever sees the energy of the
installation has both, an operator too (the owner, 2026-12-25, instead of facility managers only). Residents never see any of it.

## What there is

| Part | What |
| --- | --- |
| The tree | A meter that feeds others spans all it feeds. It says its load, the percent of the one above it, the meters under it, how many of them to check, and its difference. The line above a board is as thick as its load |
| A board that does not report | Marked, with since when. Its number is the sum of the meters under it, and it says how many of them are measured |
| A sum | Every number that was added up from the meters under a board says "computed", on every board, folded tile and phone row, whatever the reason: the board does not report, does not measure its load, or is paused and not read |
| A sum with a part missing | When not all the meters under the board are measured, the sum says how many of how many are, whatever the reason that the board has no load of its own: in words where there is room, else as `3/10` in the mark of the sum. On a board, a folded tile and a phone row, and in the sentence for a reader |
| A narrow board | Every number, unit, hour, date, percent and mark in a board or a folded tile is on the screen whole or it is not there: a part of a number is another number. What gives way first: the hour, the date, the unit and the word, the number. In a board of one line the hour of a reading goes first, then the difference; what is missing from the sum is said before both. A sum never stands without its mark; a warning sign takes the place of what has no room, with the words in its title and in the name a reader hears (`whole-fit.ts`, and the style of the line for a letter that is wider than it is counted) |
| A difference | In red only past the limits of its alert (percent and kW). When meters are missing from it, it says how many beside it |
| Not placed yet | The meters nobody placed, outside the tree. With the button that places them |
| One board | From the switch, or from the button on every board; Back returns the focus to it. An old address with `board=` opens that board |
| A phone | The boards one under the other; a press opens the meters of a board in its place. What does not fit steps aside, one press brings it back, and "and 12 more" counts meters, not rows |

The address: `view=diagram&tree=whole|one&page=N&open=<board>`. Without `tree` the device's last choice stands (`localStorage` `sw.elec.diagram`), and at first it is the whole tree.

## Nothing scrolls: what happens when there is too much

The sizes come from the box, so 1440x900 and 1366x768 are the same code (`whole-forest.ts`). A browser window on a 768 screen is lower than 768: there the same tower may take two pages.

1. The largest meters with which everything is one page (eight sizes on a computer, the last three with lower boards, for a low screen; six on a tablet).
2. Too many: pages, cut between the floors. The way up to the transformer stands on every page, and the head says "Floor 4 board to Floor 7 board". A board with more meters than a page goes on to the next one, and says so.
3. Too many levels: the lowest boards become one tile each, with their load and the number of meters under them; a press opens that board alone. Nothing is hidden without a number.
4. The box of the meters nobody placed takes lower meters, down to the size the tree was measured with, when only so all of them are on the screen. Still too many: "and 40 more" opens the list over the tree, with a pager.
5. No height for boards above meters (under 300 px of tree: a phone on its side, a very low window): the list of the phone, on every width. There the open board stands alone with its meters, and the last tile of the list says how many are not on the screen.
   The same on a phone where the way up to a deep board leaves no height for its meters; from 300 px up the row of the meters nobody placed stays beside it. Which rows stay beside an open board is worked out with no DOM (`whole-rows.ts`): the open list always has its height.

## The numbers

There is one source: `GET /energy/control`, the answer the page already has. The view asks the server nothing and adds nothing up.

The server has two new fields. `whole_tree` says whether this person may see the whole tree. `below` is a board as the board above it counts it: `load_kw`, its own load or - `worked` - the
sum of the meters under it, and `measured` of the `count` meters under it. The screen shows that number, so a board never has two. By the mockup's question 3 (answer a), a board that has no value now stands for the meters
under it: in `below`, in the `gap` of the board above it and in the alert `gap`. So a silent floor board no longer makes the board above it look as if a floor were missing. `missing` counts a
board only when not all the meters under it are known. A meter fed from a board in another building counts there, on every level (before: only right under it).

The rows of the meters are read together now (`EnergyProvider.statuses`; before, one by one, three times on this page). What a meter still asks for itself is its own counter lives and its
calibration, as on every page of the electricity area.

A meter without the values of the moment (`late`) has no value for the server, so its board counts it as not measured. Its own tile still shows its last value, in grey.

A paused meter that is still read keeps its load in the sums, so pausing it opens no difference and no alert, but it is not counted as measured. The look every five minutes (`meter_watch.run`) works
out the loads from every meter in use, as the page does; it still judges and keeps the readings of the active ones only. A board whose counter is not counted (its unit
changed) and whose load is read shows that load, with its state beside it.

"To check" counts every meter under the board, on all levels, in both views (`toCheck(underOf(...))`). Until 2.81.2 one board counted the meters right under it only.

A virtual meter is a sum and feeds nothing: it is not in the tree, and the modules of the tree do not know the word. A meter that two accounts share is one meter in the tree; its tip names both.

## Permission

| Who | What |
| --- | --- |
| Whoever holds `energy.view` for the installation: of the built-in roles the operator and the two administrators, and a role a site made for itself with this permission | The whole tree and one board |
| The same person, when the page of meter control (`#/infra/electricity/control`) is closed to them or to their role by the page permissions | That page is not there. The other pages that read `GET /energy/control` keep their answer with `whole_tree: false` and `below: null` |
| Every other role (residents' committee, tenants, customers, security, viewer), and an operator of one building | 403, as before |
| Placing the meters (the setting "which meter feeds which") | `energy.manage`, as before. Whoever does not hold it has no button for it in the tree |

The server decides (`meter_control.sees_whole_tree`), and the screen follows its answer. The limit is the page permission that was there (`services/page_access.py`), of a person or of a role; there is no
new permission and no new setting. It closes the page of meter control with all its views, not the tree alone. The page is closed only when no role of the person opens it. A test asks as every role of the catalogue.

There is no money in the tree and in its answer: loads, energy and differences only. The name of a customer is sent as before, only for `energy.bills` or `energy.manage`; an operator gets `customer: null`. The
name of an account is in the answer of the page for everyone with `energy.view`, as before this row; the tree does not show it. The name of a meter is what the site wrote.

## Keyboard and readers

Tab stops on the boards and on their buttons, not on 118 meters. The arrows go to the meter that stands in that direction, Home and End to the first and the last, Enter opens, Escape closes the list. Every meter has one sentence:
name, load, state, when it was read.

## Decisions made here

- The questions of the mockup that were not answered took the recommendation: the whole tree first and the device remembers; by name; a silent board stands for the meters under it; pages.
- The owner, 2026-12-25: an operator sees everything, and may be limited. "Not placed yet" is shown to everybody who sees the tree; the button that places is for `energy.manage`.
- `mc-whole` holds `mc-diagram`, so nothing of the old view moved.
- The invented towers (`meter-control/demo-tower.ts`) are in the development server only.

## Not done here

- The layout is worked out again when the page reads its numbers, once a minute (`McWhole.fitOf` remembers it by the answer). With sixty boards that took up to 1.4 s on a busy PC, with twenty up to 0.2 s.
  To remember it by the shape of the tree, only the sizes may be kept: the meters in it carry the numbers of the answer.
- On the page of one building the number of meters under a board is of that building, and "3 of 10 are measured" counts the meters it feeds in other buildings too.
- The way back from one board to the whole tree begins at the first page.
- The page of meter control is at least 480 px high, as it was, so in a window or on a phone under about 600 px the page scrolls. It is no higher with the whole tree than with one board.
- Under 300 px of tree the row of the meters nobody placed steps aside with the others, and is counted.

## Tests

Of the code of 9c6c3c97af8babdbe51004d067cd69e60213ed88 (with v2.81.1 in it), on 26.12.2026, on a workstation; the pages in a build of the development mode. What ran on earlier code only
says so. The commit after it changes this file only.

| What | Result |
| --- | --- |
| `test_diagram_all_2830.py` | PASS, 30 |
| The tests of paused meters in it, on the code before the reviews | they fail, as they should: 2 (run with the tests of bb58b2eaed; the file is the same) |
| Near: meter control, alerts, wire, translations, page access | PASS, 888; skipped, 1 |
| Every test of the server about meters and energy | NOT_RUN on this code. PASS on bb58b2eaed; since then the server has only what v2.81.1 brings. It runs with the assembled 2.81.2, before its gate |
| Types (application, tests), ESLint of the changed files, wire types, design ratchet, unused exports | PASS |
| Unit tests of the client: the layout of the tree, the count forms, the English texts | PASS, 31 |
| Unit tests of the client, all | NOT_RUN on this code. On bb58b2eaed 7,760 passed and 1 failed, the count forms, which are corrected and pass now. All of them run with the assembled 2.81.2, before its gate |
| Pages: `unit-diagram-all-pages-2830` | PASS, 42: every width of a board in two languages, 2; the sums and the alert of a difference, 16; the others, 24 |
| The new ones among them on the code before the reviews | NOT_RUN. It asks about the tests, not about this code |
| Pages that were there: `unit-meter-control-pages-2780`, `unit-virtual-meters-pages-2810` | PASS, 58. One is BLOCKED here: "the last choice wins" loads a source file, which only the development server gives; it passed on bb58b2eaed |
| `unit-meter-control-tabs-2780` | NOT_RUN on this code. PASS on bb58b2eaed; it runs with the assembled 2.81.2 |
| `unit-meters-a11y-extreme-2800`: nothing is cut, 8; every control has a name, light and dark, 2 | PASS |
| `unit-meters-a11y-extreme-2790`, `unit-meter-now-fit-2790`, `unit-meter-settings-pages-2790` | PASS, 27 |
| Pictures, three sizes, two languages, light and dark | PASS, 12 |
| Build, bundle budget, and the build of the residents' application | PASS; no invented building in the product, no diagram in the residents' application |
| Time with 311 meters | median 357 ms, least 304 ms, 90 KiB, on the test server with bb58b2eaed; NOT_RUN on this code, whose answer is made by the same lines |
