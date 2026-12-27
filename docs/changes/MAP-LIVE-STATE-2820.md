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

The note of a new plan lies over the level bar and the floor chip until its button is pressed (`MAP-NOTE-TOP-2820`, 2026-12-27). They lay over it, and after a plan that could not be read the button could not be
pressed again. A place of its own for the notes, above the map, is a later row: it makes the map lower while a note shows.

The plan in the band of the portrait wall (`sw-wall-plan`) already read its floor again every 30 seconds and draws no cameras; it was not changed.

## 2. The server

`services/map_live.py` looks every 5 seconds at `cameras.status` and at the published version and structure of each floor, and tells what changed on `/ha/ws`.

- **One rule.** `cameras.status` is the column that `GET /floors/{id}/map` answers with. There is no other judgement of a camera here.
- **No flood.** The first change of a camera is told at once, then at most one word in 30 seconds for each camera; many cameras are one message. The last word is always the true one, and a camera that
  changed inside those 30 seconds is told at their end also when it is back where it was: a map opened in between read the other state.
- **Who hears.** `camera_health_changed` carries only the cameras in the person's `map.read` scope, `plan_published` only the floors he may open. Nothing for him: no message.
- **The wall role.** It holds `map.read` and no device states, and `/ha/ws` refuses it. The map now asks for `/ha/ws?for=map`: who sees a map is let in, and without device states hears the two
  messages of the map alone (and the heartbeat, with nothing but whether the platform is connected). Without `for=map` the refusal is as before.
- **The heartbeat** of `/ha/ws` counts 30 seconds from the last frame that was sent to this person. It counted from the last message in the queue, so on a busy site a person who sees little (the wall
  account, or somebody with a few floors) got none, and his browser replaced the line and read the floor again, over and over. `/events/ws` had the same fault; it is fixed in `STREAM-HEARTBEAT-2820`, with one function for all these sockets.
- While no socket is open nothing is read, and the first look after that tells the state of every camera. `SW_MAP_LIVE=0` switches it off. No migration, no setting.

## 3. One state for a camera everywhere

Decided by the coordinator on 2026-12-25 (separate commit). `cameras.status` was written by the discovery only, every 10 minutes, while the alert "camera unavailable" also reads the recorder's health
once a minute: the alert came and the map, the list and the home screen stayed green, also after a reload.

- `notify_sources.cameras_tick` now writes the column too. When its condition has held for the policy's `after_s`, but for 120 seconds at most, the camera becomes `offline`; the reading that ends the
  condition makes it `online`. Also when the policy of the alert is switched off. The alert itself keeps its whole `after_s` (it can be a day), on a timer of its own.
- While that check judges a camera by a fresh reading of its recorder, a discovery does not move it between online and offline (`settled_status`): it is one more look without the hold, and would blink
  against the alert. Without a fresh reading, for a disabled camera, or when the check stopped for 90 seconds, the discovery decides as before.
- Nothing more is asked of any device. No migration, no setting.

**How long it takes.** The hold is 120 seconds by default, so a camera that fell is shown as offline 2 to 3.5 minutes after the fall (a reading up to 60 s, the hold, a check up to 30 s), and an open map
hears it up to 5 seconds later. The return has no hold: up to 1.5 minutes. A shorter hold in the settings of the alert shortens the state too; a longer one delays the alert only, and the map
then shows the camera as offline before the alert comes.

**Who reads the column.** The map, the camera list, the live wall, the camera cards of the home screen, readiness, the emergency readiness (a marked emergency camera), the setup wizard, the site handover
and the technical support file: all say the new state sooner, with no code of their own. The alert reads it as well: a stored `offline` is the same key, so there is no second alert, and it ends only by a
reading that says connected (or by a discovery, when there is no reading). `recorder_health` moves cameras of a silent recorder from `online` to `unknown` and back; a camera that was already off stays off.
The self repair, the recording proof and the reports of the building do not read it (they use the readings and the alerts).

After "read the cameras now" a camera that was just repaired can stay offline until the next reading of the recorder, up to a minute and a half.

## 4. Tests

- `tests/test_camera_one_state_2820.py` (the one state).
- `tests/test_map_live_state_2820.py` (server), `tests/unit-map-live-2820.spec.ts` (logic), `tests/evidence-map-live-2820.spec.ts` (screen, three sizes, Hebrew light and English dark).
- Changed: `test_contract_schemas_2820.py` (two gaps fewer), `unit-floor-map-state.spec.ts` (the key of the markers), and the socket mocks of `perf-3d-mocks.ts` and
  `evidence-plan-studio-4.spec.ts` (the map's address now has a query).
