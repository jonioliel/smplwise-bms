# MAP-LIVE-STATE-2820 - an open floor map stays true

Decided by the coordinator on 2026-12-25, from the first two gaps of `CONTRACT-SCHEMAS-CATCH-UP-2820.md` (MASTER_SPEC chapter 32: `camera_health_changed`, `plan_published`).
Until now the map read the cameras and the plan only when it was loaded, so a camera that fell stayed green in front of the guard.

## 1. What the user sees

| Case | The open map |
| --- | --- |
| A camera falls or comes back | its mark, its row in the list and its card change by themselves |
| A plan or a structure is published for this floor (or for a floor whose shared room it shows) | a note "There is a new plan" with the button "Load the plan". The map is not replaced under the viewer |
| The same, at a wall display (`?display=wall`) or with an account whose only role is the wall display, or on a floor that had no plan | the new plan comes in by itself |
| The new plan cannot be read | the map that was there stays, the note says so, and the button tries again |
| The live connection is lost for 15 seconds | "The map is not up to date", with the time of the last word. No camera, device or lamp is drawn as live; a camera that was known as offline stays offline |
| The connection returns | the map reads the floor once more by itself, and the note goes |

The plan in the band of the portrait wall (`sw-wall-plan`) already read its floor again every 30 seconds and draws no cameras; it was not changed.

## 2. The server

`services/map_live.py` looks every 5 seconds at `cameras.status` and at the published version and structure of each floor, and tells what changed on `/ha/ws`.

- **One rule.** `cameras.status` is the column that `GET /floors/{id}/map` answers with. There is no other judgement of a camera here.
- **No flood.** The first change of a camera is told at once, then at most one word in 30 seconds for each camera; many cameras are one message. The last word is always the true one.
- **Who hears.** `camera_health_changed` carries only the cameras in the person's `map.read` scope, `plan_published` only the floors he may open. Nothing for him: no message.
- **The wall role.** It holds `map.read` and no device states, and `/ha/ws` refuses it. The map now asks for `/ha/ws?for=map`: who sees a map is let in, and without device states hears the two
  messages of the map alone (and the heartbeat, with nothing but whether the platform is connected). Without `for=map` the refusal is as before.
- While no socket is open nothing is read. `SW_MAP_LIVE=0` switches it off. No migration, no setting.

## 3. What is left

`cameras.status` itself is late: the discovery writes it every 10 minutes, while the alert "camera unavailable" also reads the recorder's health once a minute. So between the fall and the next
discovery the map is green - at load as well, before and after this row - although the alert may have come. Closing it means changing the rule of the map at load, which this row was told not to do.

## 4. Tests

- `tests/test_map_live_state_2820.py` (server), `tests/unit-map-live-2820.spec.ts` (logic), `tests/evidence-map-live-2820.spec.ts` (screen, three sizes, Hebrew light and English dark).
- Changed: `test_contract_schemas_2820.py` (two gaps fewer), `unit-floor-map-state.spec.ts` (the key of the markers), and the socket mocks of `perf-3d-mocks.ts` and
  `evidence-plan-studio-4.spec.ts` (the map's address now has a query).
