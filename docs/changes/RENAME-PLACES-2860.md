# RENAME-PLACES-2860 - a name of our own for a floor or a room of the home system

Owner request of 29.12.2026; the window, its buttons and who may use them were approved by the owner on 30.12.2026.

## What was
The floors and the rooms come from the home system, and every refresh writes them again with its names. Only a sub-area could be renamed here.

## The rule
- The name is ours only. Nothing is written to the home system.
- It is kept by the id of the place (migration 0287, provisional: the train gives the final number) and decided in one place, `services/place_names.py`. `settle` puts the names on the mirror of the home system at the end of every write of its lists, when a name is given, and after a restore. So whatever reads the mirror shows our name with no change of its own.
- `source_name` of a floor or a room holds the name of the home system where `name` is ours, and is NULL elsewhere.
- One step gives the name of the home system back. A name that changed there meanwhile is told in the window and never takes ours away.
- A room that is gone keeps its name for when it is back.
- Control and direction signs are not kept in a name, and do not tell two names apart.
- The same name is refused in one floor and taken on another. Two floors of one name are refused. A pair that the home system itself has is neither refused nor changed, and giving a name back is never refused.
- A floor or a room that is linked to one place of the map can take the name there in the same step: both or none. `map.together` says whether the two names are the same today.
- Whoever may configure the content of every site, and of every floor of the map the place stands on, gives the names; the map takes the name by the same rules as its own editor. Audited as `home.place.rename` and `home.place.rename_reset`.
- The names are in the project backup. An archive from before them does not empty them.
- An older version writes the names of the home system again and ignores the rest; the way back to this version brings ours.
- Text that was written with a name (the audit log, old calls) stays as it was written.

## The server
| Route | |
|---|---|
| `GET /place-names/{floor or area}/{id}` | `name`, `source`, `source_was` (when it changed since), `renamed`, `floor_name`, `map` |
| `PUT /place-names/{floor or area}/{id}` | `{name or null, with_map, map_name}`; 409 `place_name_taken`, 409 `place_not_on_map`. `map_name` (only with `with_map`): what the map had before, when a change is taken back; as long as the editor of the map takes, and empty for a room |
| `GET /devices/tree`, `GET /devices/areas/{id}` | `can_rename: true` on a floor, a sub-area or a room that this person may name; absent elsewhere (`services/place_rights.py`, the same question the write asks) |
| `PATCH /sub-areas/{id}` | a name from the pages of the home as well; the order and the floor from the pages of the settings |

## What goes by a name
| | Reads |
|---|---|
| Which switches are suggested for protection (`switch_protection.py`) | the name of the home system |
| The mapping assistant, its job and the browser's (`home_mapping_store.py`, `mapping_auto.py`) | the name of the home system, still in the field `name` |
| The suggested room of the plan (`plan_area_links.py`) | the better of the two |
| The floor of a meter that was given a place (`meter_places.home_floors`) | the link of the two floors. Without a link, the name that is shown or the one of the home system, when they lead to one floor; when they lead to two, the floor is listed by itself. `place.home_floor_id` tells the browser (null: two), so the list and its totals agree |
| The floor of the section of the building that nobody linked (`xs-model.ts`) | the name that is shown, or `map_floors` of the tree: the ids of the floors of the map that have the name of the home system |

Two rooms may now have one name, so the screens go by the id of a room where they went by its name: the air conditioners of a building and of a floor (`home-site.ts`, `xs-model.ts`), the groups, the filter and the line of the schedules, the quick schedule, the devices of the layout editor and the filter of the meter picker. A list that holds two rooms of one name puts the floor before the name (`api/room-labels.ts`); any other list reads as before.

## The window
`screens/place-rename.ts`, its own chunk. It opens from the menu of a floor, a sub-area or a room in the tree, from the bottom of the card of the floor (or of the sub-area picked in it) and from the menu of the room's screen. Nothing of it is drawn without `can_rename`.
- It shows the name of the home system, with one press that takes it again, and tells when that name changed since.
- The mark "change the name on the map too" is there when the place is linked to one place of the map, and is on when the two names are one. The map is told and changed where its own editor is open to the person.
- The message after a change stays ten seconds with the way back, which returns the name of the map as well.
- A sub-area is ours already: one name, no map.
- A name already used is refused inside the window, and what was typed stays.

At an installation of several buildings the title of a floor on the home screen comes from the map, so there it changes with the mark.

## The sub-areas
The division of a floor goes by the same rule as its name: the content of every floor of the map the place stands on (`building_scope.PlaceScopes`). A write asks for each place it touches: the floor and the rooms of the sub-area, the rooms that move and the floors of the sub-areas that keep them, the floor it goes to. A refusal says in one sentence what stands in the way, where the person sees the sub-area or the room anyway; otherwise it is the general one. `tests/test_floor_sub_areas_places_2860.py`.

## Later
Many names on one screen; writing the name to the home system.

## Checks
`tests/test_place_names_2860.py`, `tests/test_place_names_who_2860.py` (every built-in role), and of the screens `unit-rooms-by-id-2860`, `unit-place-rename-2860` (a desktop, a tablet of 1024 by 768, a phone).
