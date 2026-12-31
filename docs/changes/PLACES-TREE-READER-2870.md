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

Run on a PC on 31.12.2026: the new file, 45 passed; `test_rbac` in a whole tree, 7 passed; 20 more files of the places, the events, the roles, the pages and the source checks, all passed.
A browser over a throwaway server with invented names: sites and buildings, the floor chooser and the first floor of the map, the home of several buildings, the filter of the events.
NOT_RUN: the full gate, a real device.

8 buildings, 100 floors, 400 platform links, shortest of 43 answers in milliseconds on a busy PC, two rounds of each:

| Answer | Reads everything, before | Now | Holds one floor, before | Now |
|---|---|---|---|---|
| `GET /sites` | 33 and 34 | 38 and 37 | 42 and 47 | 24 and 19 |
| `GET /home-links` | 20 and 18 | 25 and 26 | 220 and 158 | 21 and 29 |
| `GET /events/facets` | 17 and 16 | 16 and 16 | 66 and 46 | 34 and 29 |

## Release notes
Nothing to install or to set. Whether the release notes say a line is decided with the release.
