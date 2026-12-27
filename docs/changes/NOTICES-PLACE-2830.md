# NOTICES-PLACE-2830 - a notice to a floor is decided on that floor (one test to correct, see State)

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

NOT_RUN: the rest of the server suite. The screens did not change.

## State, 27.12.2026 (paused)
- Head: the last commit of `pilot/ALARM-AREA-RULES-2830` (local, not pushed); the code of this row is written, nothing more is added.
- NOT_RUN: the test of all the routes to its end (it stops at the first route of the TV); the whole server suite; the last four commits merged with 2.82.
- Left: write the results here, a second read of `1ca7bd1ad8..head`, then the merge.
- At the merge: in `test_page_routes_2770.py`, INCIDENTAL gets `services.page_access_admin.document` / `alarm.view` and `routers.rules._refuse` / `entity.state.read`.
- n47, 27.12.2026: former code 8 failed as intended; new code 45 passed, 1 skipped, 1 failed; beside it 46 passed. The failure is in the test: `test_every_route_of_a_board_or_a_slide_asks_the_building` meets `/notices/display/{slug}/slide/{slide_id}`, a route of the TV's token; it leaves out `/notices/display/` when the work goes on.
- n48, 27.12.2026 (the boards of a notice): former code 2 failed as intended; new code 14 passed, 1 failed (the same test of the routes); beside it 99 passed, 1 failed (two words of the residents' vocabulary that the base of this branch lacks).
- n49, 27.12.2026 (a notice of a board alone): former code 1 failed as intended; new code 15 passed, 1 failed (the same test of the routes); beside it 93 passed, 1 failed (the same two words).
