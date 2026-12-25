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

A deny takes only what its role gives. A second binding of another role still gives its own permissions there.

## Part 1: operating

`ha_scope.OPERATE`: device control, bulk control, locks, the alarm (arm, disarm, bypass) and screens and speakers.

- `ha_scope.refuse` writes the audited 403 of an action. The audit row names the place that decided; the answer names the installation, as
  for every other caller.
- A bulk action on an area or a floor leaves the denied devices out. The building as a whole is offered only to a holder of all of it.

## Verification

NOT_RUN yet. Tests: `tests/test_place_deny_2830.py`.
