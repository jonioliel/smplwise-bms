# MAP-STATION-DOOR-2850 - a station's door on the floor map waits as long as everywhere else

It stands on OPERATE-ONCE-2850.

## What was
OPERATE-ONCE-2850 lets the opening of a station's door be answered for 36 seconds, and every other command for 20: the server itself may wait up to 30 seconds for the station.
On the floor map the door ended after 20 seconds, with "it is not known whether the door was opened", though the answer could still come. The map's answer did not say that
the lock is the door of a station.

## The change
- `GET /floors/{id}/map`: the entity of a lock that is a station's door carries `wiskey_door: true`, the same mark and the same rule as in the devices list and on the entity's own
  page. It is absent on everything else. Display only: who may open the door, and how, did not change.
- The floor map waits 36 seconds for the answer about such a door.
- The answer's type did not change (`entity` is a free object there): the generated types are the same, and no route was added or changed.

## Release notes
- עברית: פתיחה של דלת עם אינטרקום מתוך מפת הקומה מחכה לתשובה עד 36 שניות, כמו בשאר המסכים.
- English: Opening a door with an intercom from the floor map waits up to 36 seconds for the answer, as on the other screens.

## Tests
On the workstation:
- `test_map_station_door_2850.py` (new) and `test_wire_plans_anchors_2450.py`, with SW_WIRE_STRICT=1: 2 passed.
- `unit-operate-once-2850.spec.ts`, phone, tablet and desktop: "floor map: the wait for its answer ends after 20 / 36 seconds" (new), 6 passed; the other map and wait cases, 36 passed.
- `gen_wire_types.py --check`: no difference.
- Types and eslint on this branch merged with FIRE-BAR-ON-TOP-2850 and INTAKE-SAVE-LIMIT-2850: 0 errors.

NOT RUN: the whole server suite, the whole unit run, a build, the evidence specs on a built application.

## For the register
To REVIEW once merged.
