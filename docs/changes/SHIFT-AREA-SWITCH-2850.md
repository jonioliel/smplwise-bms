# SHIFT-AREA-SWITCH-2850 - the page access screen reads the switch of the shift area

For 2.85. Screens only. No new text, no migration, no new route and no change of a permission.

`GET /shift/access` answers two things: whether the area is on in this installation (`enabled`) and which tabs the person has (`tabs`). `applyShiftAccess`
(`frontend/src/shell/nav.ts`) now keeps both. The page access screen (`pageSwitchedOff`) reads the switch, and the menu goes on reading the tabs.

| Page | On when |
| --- | --- |
| Now | the area is on, or the summary of the shift is on |
| Board, Team | the area is on |

The page access screen is drawn again when a switch is read after the page was drawn.

## Tests
On the workstation: `unit-shift-screens-2820`, `unit-shift-nav-2820`, `unit-shift-handover-2640`, `unit-page-access-2770` and `unit-page-gate-2770`, 69 pass together;
`page-access-screen-2770` on a dev server, 26 pass on a desktop and 26 on a phone. Both `tsc` projects and `eslint` of the changed files are clean.

NOT RUN: the rest of the browser suite.

## For the register
SHIFT-AREA-SWITCH-2850. To REVIEW once merged.
