# PLACE-DENY-2830: a deny on a place, for a holder of the whole installation

A deny binding on a floor, a building or a site takes the permissions of its role away there, also from a person whose other binding covers
the whole installation. The rule is one: `services/ha_scope.visible_floors`.

## The rule

| The person | The device | Result |
|---|---|---|
| holds the permission on the installation, no deny | any | as before |
| holds it on the installation, a deny on a place | stands in that place | not his |
| the same | stands in a room two floors share, one of them denied | not his |
| the same | on no map; its area belongs to the denied place through the home mapping, while the mapping counts | not his |
| the same | anywhere else, or nowhere | as before |
| holds it on floors or a building only | any | as before |

The alarm looks at the place where the panel itself stands: a room that two floors share widens or narrows no alarm permission.

A deny on a place that was deleted takes nothing. A deny takes only what its role gives. A second binding of another role still gives its own permissions there.

## Part 1: operating

`ha_scope.OPERATE`: device control, bulk control, locks, the alarm (arm, disarm, bypass), screens and speakers, and showing a camera on a screen.

- `ha_scope.refuse` writes the audited 403 of an action. The audit row names the place that decided; the answer names the installation, as
  for every other caller.
- A bulk action on an area or a floor leaves the denied devices out. The building as a whole is offered only to a holder of all of it: with several
  buildings, a deny in one of them closes it for the others too.
- A scene, a script or an automation that also drives a device of the denied place is refused whole, never run in part, from a tile, the map and
  the automations screen alike (`automation_scope.denied_place_reasons`). What it reaches through other items and through groups counts. When it
  is not known what it drives it is refused as well, unless an administrator marked the script as allowed. The answer names no device; the
  audit row does.

## What stays as it was

- A device that stands on no map and belongs to no place through the home mapping stays open. The access screen has to say so; its wording is
  a separate commit.
- An announcement on speakers is asked on the installation only (2.83).
- A script whose content is not held, while the automations module is off, keeps the rule of its tile.
- A group of devices that is operated directly is one device: it follows its own place, not the places of its members.

## Verification

NOT_RUN yet. Tests: `tests/test_place_deny_2830.py`.
