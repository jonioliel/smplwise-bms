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
- Whoever may configure the content of every site edits the division, as with the multi-building switch.
- The division is in the project backup. An archive from before it does not empty it.

## The server
| Route | |
|---|---|
| `GET /sub-areas` | floors with their rooms and sub-areas; `detached` rooms (`other_floor` / `gone`); `lost_floors` |
| `POST /sub-areas` | `{floor_id, name}`; 409 for a name that the floor has |
| `PATCH /sub-areas/{id}` | `name`, `position` (from 0), `floor_id` (only when its floor is gone) |
| `PUT /sub-areas/rooms` | `{sub_area_id or null, area_ids}`: all of them or none |
| `DELETE /sub-areas/{id}` | its rooms stay, in no sub-area |

`GET /devices/tree` carries `sub_areas` in a divided floor, and `GET /devices/areas/{id}` carries `sub_area` for the room and for its neighbours. All reads go through
`services/floor_sub_areas.py`: `Names(...).beside(area_id)` for a row of any list, and `areas_of_sub_area` for a target (None for a deleted one, never the whole floor).

## The home screen and the room
- The sub-areas of a floor stand closed: in the tree, in the card of the floor and in its tiles, each a row with its name, the number of its rooms and of the lights that are on. What a person
  opened stays open, per user, in that browser, in all three together. The rooms in none are always in sight, under "בלי תת אזור". So a chosen floor of forty rooms fits a computer and a tablet
  without a scroll; opening several of them at once may scroll.
- A chosen sub-area shows its rooms only, in the card, in the tiles and in the list of the lights. Its counts are of those rooms. Nothing there acts on all of it at once: the group actions reach
  a room, a floor or the building, and the floor's own action would act on the whole floor.
- The tiles keep the order that was set for the floor, inside each sub-area. The layout editor works on the whole floor, as before.
- The room's picker is grouped, and its caption names the sub-area. The list for moving a device to another room names it beside the room.
- With several buildings, a sub-area shows the rooms of the building that is open; one with no room there is left out.

## Not in this stage
Permissions by sub-area, turning a whole sub-area on or off, a schedule on a sub-area, reports and the map.

## Checks
`tests/test_floor_sub_areas_2850.py`, `unit-floor-sub-areas-home-2850`, `unit-floor-sub-areas-logic-2850`. The checks that ran are in the notes of the train.
