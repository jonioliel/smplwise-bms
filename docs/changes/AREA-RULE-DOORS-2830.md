# AREA-RULE-DOORS-2830 - opening a door has its own setting

Above AREA-RULE-NOTICE-2830. Approved by the owner on 28.12.2026, and in the 2.83 train.

`AREA-RULE-2830.md` says that by default the mark on the map decides over the area. For opening a door or a lock a second setting decides:

- **The area** (`area`, the default): a door is judged as in 2.82, for every kind of holder.
- **The mark on the map** (`map`): a door follows the mark, as every other device.

It counts only while the mapping of several buildings counts and the first setting is "map"; otherwise it changes nothing. Seeing a door, and every
action that does not open one, follow the first setting.

## Where
- `services/building_scope.py`: `doors_rule`, setting `security.area_rule_doors`, and `doors_by_area`.
- `services/door_authority.py`: the doors of intercom stations, whichever way they are opened. `services/ha_scope.py` (`_area_out`): every other lock, and what
  is opened by the general permission to operate: a cover of the class door, gate or garage, and whatever is marked on the door layer of the map (a cover goes
  there by itself), except a cover that says it is a shutter (`devices.SHUTTER_CLASSES`). A relay marked on another layer is an ordinary switch.
- `PUT /home/area-rule-doors` (needs `rbac.roles.manage` on the installation, audited, checked by `place_guard`); `area_rule_doors` in the mapping document.
- Settings, "How the mapping behaves", under the first setting; shown only while it changes something.
- `services/area_rule_notice.py`: the notice after the upgrade counts the doors that stayed closed apart; without a person who got something, there is no notice.
- The setting is not part of a backup (`SETTINGS_KEEP`).

## Tests
`tests/test_opening_table_2830.py`: the table of opening - a lock, a gate, the door of a station from its tile and from its page, and the rule as a remote
sign-in and as Home Assistant ask it, for seven kinds of holder (the ready-made role of doors and a wall display among them), in three states of the mapping.
The answers were recorded on 2.82.0 by the same file: a change of an answer is a change of the table.
`tests/test_area_rule_doors_2830.py`; the tests of the first setting set the doors to "map" where they ask about doors. Screen:
`frontend/tests/evidence-fix-sa4-2572.spec.ts`.

Run 28.12 on the workstation: `test_opening_table_2830` 12 passed on 2.82.0 (ca6a901159) and 12 on this branch; `test_area_rule_doors_2830` 8 passed. NOT_RUN there: the rest of the suite; it is on the list for the server.
