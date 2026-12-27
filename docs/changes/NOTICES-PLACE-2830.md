# NOTICES-PLACE-2830 - a notice to a floor is decided on that floor

Release 2.83.

## The rule
Whoever writes, changes, publishes, archives or deletes a notice that names a floor, or an area of one, needs `notices.manage` on that floor. This is asked of
a manager of the whole installation too. A notice to everybody, to a group or to a role is addressed to people and asks no floor.

A notice that is shown on boards follows the rule of the slides: what it says (its text, times, severity, audience), publishing it, archiving it and deleting it
are of whoever may manage the notices at every board that shows it. A save that changes only which boards show it is asked at the boards put on or taken off,
and a save that changes nothing is asked nowhere. A notice that is added to a board from the board is one its editor manages; the ones that are there already stay.
Sending the push again is about the audience alone and is not asked at the boards.

A board that belongs to a building needs `notices.boards` at that building: its settings, address, preview and slides, and moving a board into the building.
The order of the notices on it needs `notices.manage` there. The list of the boards holds those a person may run, and for a person who only writes notices the
boards he may put one on. A manager of some floors uses the boards of the buildings those floors are in, and the boards of the whole site.

The managers' list holds the notices a person may change. Reading a notice follows its audience, as before.

## Where
`routers/notices.py`: `_may_manage`, `_need_boards`, `_need_shown`, `_kept_from`. `services/notices/store.py`: `says_other`, `set_board_items`. No migration, no new route and no new text.

## Tests
`tests/test_notices_place_2830.py`, committed with the code and run on the former code first.

| Run on 27.12.2026 | Result |
| --- | --- |
| `test_notices_place_2830` on the former code | 6 failed, 3 passed (what stays as before) |
| `test_notices_place_2830` | 9 passed |
| `test_notices_106`, `test_notices_perm_295`, `test_notices_security_295`, `test_board_mgmt_2381`, `test_notice_delete_295` | 146 passed, before the boards |
| With the boards: `test_notices_106`, `test_board_mgmt_2381`, `test_mb_home_2500`, `test_tenants_board_2690`, `test_notice_slides_295`, `test_notice_boardv2_297` | 102 passed, 1 failed: the vocabulary of the residents, two words the base of this branch lacks |

## The rule of the slides for a notice (d5900e4c89), 27.12.2026
Five tests were added or changed. One expectation of an earlier test, "an ordinary save is not refused for a board that stays", was replaced: it allowed new text
through a save that keeps the boards, which is not how a slide is changed. A save that changes nothing still passes.

| Run on 27.12.2026 | Result |
| --- | --- |
| The five on the code before | 4 failed as intended, 1 passed (the save that changes nothing) |
| `test_notices_place_2830` | 20 passed |

The walk over the routes of a board also meets the picture of a slide on the TV. That route knows no person and asks for the token of the board, so the walk expects
404 of it (ab5918c5e7).

Results on a local trial merge of this branch with the 2.82 train (f3f1d15f65) and `ROUTE-SCAN-2830`, workstation, one process per file:

| File | Result |
| --- | --- |
| `test_notices_place_2830` | 20 passed |
| `test_notices_106` | 43 passed |
| `test_notices_perm_295` | 8 passed |
| `test_notices_security_295` | 59 passed |
| `test_board_mgmt_2381` | 16 passed |
| `test_notice_delete_295` | 20 passed |
| `test_notice_remove_295` | 3 passed |
| `test_wire_notices_2470` | 4 passed |
| `test_tenants_board_2690` | 9 passed |
| `test_mb_home_2500` | 11 passed |
| `test_routers_table_2440` | 10 passed |
| `test_page_routes_2770`, with the two lines below | 28 passed |

Beside them, on the same merge, 27 files of the map, the areas, the buildings, page access, the permissions, the alerts and the source scans: 402 passed, 1 skipped,
none failed.

The two words of the residents' vocabulary that failed on the base of this branch are in 2.82. NOT_RUN: the rest of the server suite.

## At the merge with 2.82
- `services/shifts/alerts.py`, end of the file: both sides stay, the `alerts` line of `ALARM-PAGES-2830` and the `register_reset` of 2.82.
- `test_page_routes_2770.py`, `INCIDENTAL` gets two lines, as text of the trial merge:
  - `("routers.rules._refuse", "entity.state.read")`: the refusal of a device that is not shown to the reader, for the audit.
  - `("services.page_access_admin.document", "alarm.view")`: names of pages that show the alarm, not a check of the reader.
