# FLOOR-SUBAREAS-2850 - a level between a floor and its rooms

Owner request of 28.12.2026, approved with its mockup on 29.12.2026. The name on the screens is "תת אזור".

## What was
A floor of the home system lists its rooms in one row. A floor of twenty rooms and more is a long list, and there was no way to divide it.

## The rule
- A sub-area belongs to one floor. A room is in one sub-area at most, and may be in none. A floor that nobody divided is answered and drawn as before.
- The division is ours only (migration 0283, two new tables). Nothing is written to the home system.
- The home system's floors and rooms are written again on every refresh, so the division is kept by their ids and worked out when it is read. A renamed room or floor keeps it.
- A room that moved to another floor appears there without a sub-area. Its assignment is kept, the administrator is told, and it counts again when the room is back.
- A room or a floor that is gone keeps what was said about it until somebody clears it or gives the sub-areas to another floor. Nothing is removed by itself.
- Rooms and sub-areas are in the order of the number in their name, 9 before 12. The sub-areas of a floor may be given another order; one that is added later comes last.
- A row of a list names the sub-area beside the room of a thing that the person is given anyway, and only when the room itself is open to that person.
- An empty sub-area appears only on the screen that edits it.
- Whoever may configure the content of every site edits the division, as with the multi-building switch, and of every floor of the map that the place stands on (2.86). The list on the screen that edits it holds those places.
- The division is in the project backup. An archive from before it does not empty it. A full restore brings the division of the archive. A merge adds to the one that is here: a sub-area of the archive whose floor has one of that name gives its rooms to it, and a room that is in a sub-area here stays in it.

## The server
| Route | |
|---|---|
| `GET /sub-areas` | floors with their rooms and sub-areas; `detached`: the rooms that left their floor (`other_floor` / `gone`) and nobody read it yet; `lost_floors`, whose rooms are not in `detached` |
| `POST /sub-areas` | `{floor_id, name}`; 409 for a name that the floor has |
| `PATCH /sub-areas/{id}` | `name`, `position` (from 0), `floor_id` (only when its floor is gone) |
| `PUT /sub-areas/rooms` | `{sub_area_id or null, area_ids}`: all of them or none |
| `POST /sub-areas/detached/seen` | `{area_ids}`: the message about these rooms was read. Nothing is taken out of a sub-area; a room that comes back and leaves again is told again |
| `DELETE /sub-areas/{id}` | its rooms stay, in no sub-area |

`GET /devices/tree` carries `sub_areas` in a divided floor, and `GET /devices/areas/{id}` carries `sub_area` for the room and for its neighbours. All reads go through
`services/floor_sub_areas.py`: `Names(...).beside(area_id)` for a row of any list, and `areas_of_sub_area` for a target (None for a deleted one, never the whole floor).

## The settings screen and the filter trees
- "בניינים ומיפוי" in the settings holds `<sub-areas-editor>`, on a site of one building and of several. The rooms of a floor are marked (one by one, a run with Shift, or a range of numbers in the search such as 12-16) and moved together in one request, with an undo that puts each room back where it was. On a phone the sub-areas and the rooms are two tabs, and the destination is a sheet.
- The answer of a refused change is said in the server's words, and the screen shows what is saved. A room that left its floor and a sub-area whose floor is gone are told there; "הבנתי" hides the message about the rooms for everybody and changes nothing else.
- The shared places tree has a row for a sub-area between a floor and its rooms, folded at first: the stations, the live wall, the doors, the waste, the electricity and the water meters. The number beside it is what the list holds once it is chosen. `components/sub-area-rows.ts` builds the rows for all of them.
- A picker (a phone, the area list of the live wall, the two long lists of the devices tab) lists every sub-area and every room, also what is folded in the tree.
- What a person folded or opened in the trees of the stations, the live wall, the electricity and the water meters is remembered in the browser for each person alone, as on the home screen (`components/folded-places.ts`): the key of before with the person's id. The key of before is read until that person changes something and is not written again, so the floors that are folded today stay folded. Until it is known who looks nothing is read and nothing is written. The doors and the waste do not remember what is folded, as before; the same person in another browser starts from the beginning.
- On the live wall the rooms stand on our floors and a sub-area on a floor of the home system, so its rooms may fall on two of ours: the key of the row names the floor too (`sub:<floor>:<sub-area>`). An address of the kiosk with such a key works.
- A meter with a place of its own (a unit, the shared meters of a floor) is in no sub-area. The meter control, the maintenance, the tenants and the customer card list no rooms and are as they were.
- A filter on a sub-area that was deleted falls back to the whole list, never to an empty one.

The numbers above the electricity meters are of the sub-area that is chosen (`GET /energy/totals?area=sub:<id>`), of exactly the meters that the list shows. It is the only filter that goes to the server: the other lists filter what they have.

`GET /energy/meters`, `GET /infra/water/meters`, the `rooms` of `GET /cameras`, `GET /insights/doors` and `GET /insights/waste` carry `sub_area` beside the room of a row.

## The home screen and the room
- The sub-areas of a floor stand closed: in the tree, in the card of the floor and in its tiles, each a row with its name, the number of its rooms and of the lights that are on. What a person
  opened stays open, per user, in that browser, in all three together. The rooms in none are always in sight, under "בלי תת אזור". So a chosen floor of forty rooms fits a computer and a tablet
  without a scroll; opening several of them at once may scroll.
- A chosen sub-area shows its rooms only, in the card, in the tiles and in the list of the lights. Its counts are of those rooms. Nothing there acts on all of it at once: the group actions reach
  a room, a floor or the building, and the floor's own action would act on the whole floor.
- The tiles keep the order that was set for the floor, inside each sub-area. A tile that was hidden there is not counted in the row of its sub-area, and a sub-area whose tiles are all hidden has no row. The layout editor works on the whole floor, as before, also on a divided floor that was never arranged. A chosen sub-area whose tiles are all hidden is empty, with no words about it, as a floor is.
- The room's picker is grouped, and its caption names the sub-area. The list for moving a device to another room names it beside the room.
- With several buildings, a sub-area shows the rooms of the building that is open; one with no room there is left out.

## Not in this stage
Permissions by sub-area, turning a whole sub-area on or off, a schedule on a sub-area, reports and the map.

## Checks
`tests/test_floor_sub_areas_2850.py`, `tests/test_floor_sub_areas_rows_2850.py`, `tests/test_floor_sub_areas_review_2850.py`, and of the screens `unit-floor-sub-areas-home-2850`, `unit-floor-sub-areas-logic-2850`, `unit-floor-sub-areas-layout-2850`, `unit-floor-sub-areas-filters-2850`, `unit-floor-sub-areas-screens-2850` and `unit-floor-sub-areas-trees-2850`. The checks that ran are in the notes of the train.
