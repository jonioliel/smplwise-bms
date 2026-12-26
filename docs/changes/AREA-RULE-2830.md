# AREA-RULE-2830 - the mark or the area decides

Owner decision, 26.12.2026. Release 2.83.

## The rule
A device can be marked on the plan of one floor while its area belongs to another floor or building. When a person may use the first and the second is
denied to him, one setting of the installation decides:

- **The mark on the map** (`map`, the default): the device is his, by his permissions, as every device of that floor.
- **The area** (`area`): the device is not his, on any map or list.

The rule is the same for a person who holds the whole installation with a denied place, and for one who holds a building or single floors.
A device that is marked nowhere follows its area. A device that is marked on a denied floor as well follows that denial. The setting counts only while the
mapping of the areas counts for permissions (several buildings on, and "building permission by" = map and mapping).

A mark is an item on the map, or the switch of a lighting circuit of a published plan. It is made by somebody who reaches the device already: a device
whose area is denied to a person, and that stands on no floor of his, is marked for him by somebody else.

## Where
- `services/building_scope.py`: `area_rule`, setting `security.area_rule`.
- `services/ha_scope.py`: `FloorSet.area_out` and the questions that read it. `services/door_authority.py`: the same rule for unlocking.
- `services/ha_scope.py` `area_kept`, asked by `services/access.py` and `services/circuit_placement.py` when a mark is made.
- `PUT /home/area-rule` (needs `rbac.roles.manage` on the installation, audited as `security.area_rule`); `area_rule` in the mapping document. Open screens
  follow at once.
- Settings, "How the mapping behaves": the choice, changed after a confirmation.
- The setting is not part of a backup (`SETTINGS_KEEP`), as the other settings of who reaches what.

## What changes by itself after the upgrade
With several buildings on, a device marked on an allowed floor whose area is denied is shown to those people and operated by their permissions. To keep it
closed, choose "The area".

## Tests
`tests/test_area_rule_2830.py`, `tests/test_place_deny_2830.py`; screen: `frontend/tests/evidence-fix-sa4-2572.spec.ts`.
