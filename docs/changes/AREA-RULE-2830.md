# AREA-RULE-2830 - the mark or the area decides

Owner decision, 26.12.2026. Release 2.83.

## The rule
A device can be marked on the plan of one floor while its area belongs to another floor or building. When a person may use the first and the second is
denied to him, one setting of the installation decides:

- **The mark on the map** (`map`, the default): the device is his, by his permissions, as every device of that floor.
- **The area** (`area`): the device is not his, on any map or list.

The rule is the same for a person who holds the whole installation with a denied place, and for one who holds a building or single floors.
A device that is marked nowhere follows its area. A device that is marked on a denied floor as well follows that denial.

What is denied on a place counts by the area of a device always. The two settings of the mapping (several buildings, and "building permission by") say what
an area gives to a person who holds a building, and nothing else: with either of them off, an area gives nothing and a denial stays as it was.

| The mapping | A person with a denied place | A person without one |
| --- | --- | --- |
| counts for permissions | not his: what is marked there, and what belongs there by its area and is marked on no floor of his | his building: by the marks and by the areas |
| does not count | the same | his building: by the marks |

A mark is an item on the map, or the switch of a lighting circuit of a published plan. It is made by somebody who reaches the device already.

## Where
- `services/building_scope.py`: `area_rule`, setting `security.area_rule`.
- `services/ha_scope.py`: `FloorSet.area_out` and the questions that read it. `services/door_authority.py`: the same rule for unlocking.
- A mark: `services/place_guard.py` (`docs/changes/PLACE-GUARD-2830.md`).
- `PUT /home/area-rule` (needs `rbac.roles.manage` on the installation, audited as `security.area_rule`); `area_rule` in the mapping document. Open screens
  follow at once.
- Settings, "How the mapping behaves": the choice, changed after a confirmation.
- The setting is not part of a backup (`SETTINGS_KEEP`), as the other settings of who reaches what.

## What changes by itself after the upgrade
With one building, or with "building permission by" = map, a denied place counts by the area too. For a person without a denied place nothing changes.

With several buildings on, a device marked on an allowed floor whose area is denied is shown to those people and operated by their permissions. To keep it
closed, choose "The area".

## Tests
`tests/test_area_rule_2830.py`, `tests/test_place_guard_2830.py`, `tests/test_place_deny_2830.py`; screen: `frontend/tests/evidence-fix-sa4-2572.spec.ts`.

Run 27.12 on a trial merge of this branch (53249bb260) with the 2.82 train (57f6a9dee): `test_area_rule_2830` 28 passed, `test_place_guard_2830` 39 passed,
`test_place_deny_2830` 48 passed, `test_place_deny_notice_2830` 7 passed, `test_fix_sa4_2572` 14 passed. Again on a
trial merge of d5900e4c89 with f3f1d15f65: 28, 39, 48 and 7 passed. The screen spec `evidence-fix-sa4-2572` passed on this branch on desktop, tablet and phone.
NOT_RUN: the rest of the server suite.
