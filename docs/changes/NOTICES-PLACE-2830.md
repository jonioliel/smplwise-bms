# NOTICES-PLACE-2830 - a notice to a floor is decided on that floor

Release 2.83.

## The rule
Whoever writes, changes, publishes, archives or deletes a notice that names a floor, or an area of one, needs `notices.manage` on that floor. This is asked of
a manager of the whole installation too. A notice to everybody, to a group or to a role is addressed to people and asks no floor.

The managers' list holds the notices a person may change. Reading a notice follows its audience, as before.

## Where
`routers/notices.py`: `_may_manage`. No migration, no new route and no new text.

## Tests
`tests/test_notices_place_2830.py`, committed with the code and run on the former code first.

| Run on 27.12.2026 | Result |
| --- | --- |
| `test_notices_place_2830` on the former code | 5 failed, 3 passed (what stays as before) |
| `test_notices_place_2830` | 8 passed |
| `test_notices_106`, `test_notices_perm_295`, `test_notices_security_295`, `test_board_mgmt_2381`, `test_notice_delete_295` | 146 passed |

NOT_RUN: the rest of the server suite. The screens did not change.
