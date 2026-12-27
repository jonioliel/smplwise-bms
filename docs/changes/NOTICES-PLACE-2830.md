# NOTICES-PLACE-2830 - a notice to a floor is decided on that floor (NOT_RUN: the last commits)

Release 2.83.

## The rule
Whoever writes, changes, publishes, archives or deletes a notice that names a floor, or an area of one, needs `notices.manage` on that floor. This is asked of
a manager of the whole installation too. A notice to everybody, to a group or to a role is addressed to people and asks no floor.

A board that belongs to a building needs `notices.boards` at that building: its settings, address, preview and slides, and moving a board into the building.
The order of the notices on it needs `notices.manage` there. The list of the boards holds those a person may run.

The managers' list holds the notices a person may change. Reading a notice follows its audience, as before.

## Where
`routers/notices.py`: `_may_manage`, `_need_boards`, `_kept_from`. No migration, no new route and no new text.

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
- NOT_RUN: the slides, the boards of a notice, a notice of a board alone: `test_notices_place_2830` (n47 to n49 of the light queue) and the tests beside it; the whole server suite; the merge with 2.82.
- Left: write the results here, a second read of `1ca7bd1ad8..head`, then the merge.
- At the merge: in `test_page_routes_2770.py`, INCIDENTAL gets `services.page_access_admin.document` / `alarm.view` and `routers.rules._refuse` / `entity.state.read`.
