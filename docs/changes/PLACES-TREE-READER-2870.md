# PLACES-TREE-READER-2870 - the tree of places is read with one evaluator

Release 2.87, branch `local/PLACES-TREE-READ-2870` over `pilot/TRAIN-2870` (db73f3c6ce). Server only: no migration, no new route, no new text, no change in a contract.

## What
Three answers describe the places of the installation. They now ask about each place the way the routes of that place ask, with one `rbac.Evaluator` for the whole answer:

| Answer | Before | Now |
|---|---|---|
| `GET /sites` | one reading of the person's roles for each site, building or floor that was asked | one evaluator, each site, building and floor asked by itself |
| `GET /home-links` | the same, and the reach through cameras worked out again for each floor | the same reader as the tree (`catalog._place_reader`): the reach through cameras is read once, and only when it is needed |
| `places` of `GET /events/facets` | a loop of its own over the floors | `ha_scope.visible_floors`, the same helper as the rest of the event search |

The rule is unchanged: a floor is listed when `GET /floors/{id}` opens it, or when a camera of the person stands on it. A person who reads every place gets the same tree, byte for byte.
`events_store.live_floor_ids` had no other caller and is removed.

## Tests
`tests/test_places_tree_reader_2870.py`: viewer, operator and site administrator, a role given on the installation and on the site; the tree, the platform links and the places of the event
search; a role on one floor; two system administrators; the number of readings does not grow with the number of floors.

The runs are in the report of the row; the full gate of 2.87 has not run on it.

## Release notes
None: nothing to do and nothing new on a screen.
