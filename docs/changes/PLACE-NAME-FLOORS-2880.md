# PLACE-NAME-FLOORS-2880 - who names a floor that is linked to no floor of the map

A name of our own for a floor or a room (RENAME-PLACES-2860) is given by whoever manages the content of every site and of every floor of the map the place stands on. A floor of
the home system that is linked to no floor of the map now goes by the floors its rooms stand on: where they are drawn, or where the mapping puts them.

- What is offered (`can_rename` in the tree) and what the route takes are still one question: `PlaceScopes.of_name` in `services/building_scope.py`.
- A floor that is linked, a room, and a floor whose rooms stand nowhere on the map: as before. Whoever manages the whole installation: as before.
- Sub-areas keep their rule.
- No migration, no new text, no change of the API.

Tests: `test_place_names_who_2860.py` (new). One case of `test_place_names_2860.py` moved with the rule: a floor that is linked to none and has a room drawn on another floor.
