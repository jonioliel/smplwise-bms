# SHIFT-NAV-2820 - the shift as an area of the main menu

Owner decisions of 2026-12-24: the area is called "משמרת" and stands in the main menu; the shift leaves Security; old links lead to the
new place; a phone shows the main areas and "עוד", and a setting shows every area in one row instead.

## What changed

- **Area `shift`** (`shell/nav.ts`), right after Security, with the page `#/shift/now` ("עכשיו"), the address of the contract
  (SHIFT-AREA-2820). Shown while the shift module is on to holders of `reports.shift`, never in the static demo; `GET /shift/access`
  replaces that rule in SHIFT-SCREENS-2820. The board and the team join its tab row with their screens: no tab leads to a page that does
  not exist yet. One tab alone draws no row, as in every area. The row is a section of `ui.tabs`.
- **Old address**: `#/live/shift` leads to `#/shift/now` and keeps its query. New delivery messages carry the new address.
- **Waiting handover**: an amber dot on the area icon, as on the tab before.
- **Page access**: `#/live/shift` is an old name (`also`) of `#/shift/now` in `page_catalogue.json`. A saved choice keeps its meaning; the
  pages an administrator already decided about are read through the same names, so the page is not announced as new.
- **Phone menu** (`shell/phone-bar.ts`): up to six areas stand in the bar; with more, the first five of the user's own order and "עוד". The
  button is marked on the pages behind it and carries the mark of a hidden area. The sheet closes with Escape, Back and a page change.
- **Setting** `ui.mobile.menu_one_row` (off by default), in Settings > General > phone options.

- **What was chosen before 2.82**: an order of the areas, a person's own or the installation's, gets the shift right after security. An
  administrator who hid the shift tab of the live pages keeps it hidden: the area is hidden instead, until it is shown in the areas list.

## Tests

`unit-shift-nav-2820.spec.ts`, `evidence-shift-nav-2820.spec.ts`, `test_shift_nav_2820.py`. No migration.
