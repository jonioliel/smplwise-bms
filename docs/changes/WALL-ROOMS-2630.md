# WALL-ROOMS-2630 - each camera's room, for the camera wall's area tree (backend part)

Branch `pilot/WALL-ROOMS-2630` from `origin/release/2620-all` (006b32f5b), worktree `C:\cloude\smplwise-wallrooms-2630`. Target 2.63.
Not merged. Source: `docs/changes/CAMWALL-REDESIGN-2630.md` (branch `pilot/CAMWALL-REDESIGN-2630`), open question 1 - "rooms in the
area tree: the tree lists floors (and recorders); rooms per camera need a small additive backend field". The owner approved adding
rooms (lead, 11.12). This branch is the backend and the generated types only; the wall screen itself is the wall agent's (no wall file
is touched here - see "Frontend hook").

## DRAFT CHANGELOG (doc only - the release assembly writes the real line and the registry rows)

- EN: Cameras know their room: the camera list names each camera's room (the home system's area of the camera, or the area chosen for a
  camera without a recorder), and an administrator can set a camera's room by hand or "no room"; the camera wall's area tree can show the
  rooms under each floor.
- HE: למצלמות יש חדר: רשימת המצלמות מציינת את החדר של כל מצלמה (האזור של המצלמה במערכת הבית, או האזור שנבחר למצלמה ללא מקליט), ומנהל יכול
  לקבוע ידנית את החדר של מצלמה או "ללא חדר"; עץ האזורים של קיר המצלמות יכול להציג את החדרים תחת כל קומה.

## What a room is

A room is a **home-platform area** (`ha_areas`): the same ids the device screens, the home mapping (`home_area_links`, 0187), the plan
rooms' links (`spatial_zones.ha_area_id`, 0056) and the cameras without a recorder (`camera_stream_sources.area_id`, 0209) already use.
Nothing is written to the home platform.

## Which room a camera is in (`services/camera_rooms.py`), in this order

1. **manual** - an administrator's choice, stored in the new table `camera_rooms` (migration 0232): a row with an area = that room; a
   row with `area_id` NULL = "no room", chosen by hand. A row whose area is no longer known (the home platform deleted the area) is
   ignored and the next rules answer - the same rule the home mapping follows for a dangling row.
2. **standalone** - a camera without a recorder: the area chosen when it was added (`camera_stream_sources.area_id`, unchanged).
3. **home** - the area of the camera's own home-platform camera entity. The entity is found by the existing link
   `camera_cards.link_ha_cameras` (the Hikvision integration's channel entities, the same link EVENTS-NONHIK-2600's "device" rule
   uses); the main stream's entity first, then the sub stream's. The mirror (`ha_entities.area_id`) holds the entity's EFFECTIVE area
   (its own, else its device's). So:
   - on a device that carries **one** catalogue camera (an IP camera) the device's area is the camera's room;
   - on a device that carries **several** (a recorder - all of an NVR's channel entities sit on the NVR's one device) only an area set
     on the entity itself counts: an area equal to the device's own area (`ha_devices.area_id`) is where the recorder stands, not where
     the camera looks, and names no room. Without a device row, an area that every linked camera entity of that device shares is taken
     as the device's.
   This is the same "a wrong room is worse than none" stance as EVENTS-NONHIK-2600's area rule.
4. None of them: no room.

An area counts only when it is known (in the area registry mirror `ha_areas`, or named by a live entity the area mirror has not got
yet - the rule of `building_scope._light`): a room without a name cannot be shown. Known limit: a camera entity whose own area was set
to exactly the recorder's area is read as "inherited" (no room); the manual choice covers it.

## API

### `GET /api/v1/cameras` (the wall's list) - additive

| Key | Where | Meaning |
| --- | --- | --- |
| `room_id` | each camera (`CameraListed`) | the camera's room, an id of `rooms`; **absent** when the camera is in no room |
| `rooms` | the list (`CameraList`) | `[{id, name, floor_id}]` - the rooms of the listed (visible) cameras, in the area registry's order; **absent** when no listed camera is in a room |
| `rooms[].floor_id` | | our floor the home mapping puts the room on (`building_scope.area_targets`: a plan room linked to the area, the area's row, the platform floor's row) - only when that floor is one of `floors` of the same answer (a floor the caller was already given), else `null`. Never the id of a floor the caller does not read. |

Nothing existing changes: `area_id` (cameras without a recorder), `floor_ids`, `floors`, every other key are byte-for-byte as before
(test `test_older_code_reading_the_camera_list_ignores_the_new_keys`). Scope: a caller sees only the rooms of the cameras he sees (the
list is already scoped by `map.read`); the room of a camera he may see is shown to him.

### `GET / PUT / DELETE /api/v1/cameras/{camera_id}/room` - new, the manual override

Permission: `sources.configure` on the installation - the permission of every camera edit (`PATCH /cameras/{id}`, `POST /cameras`,
`POST /cameras/sync`). Checked before the 404 (an unknown id tells a refused caller nothing). GET runs on the read connection.

- `PUT` body `{"area_id": "<area id>" | null}` (the key is required: an empty body is not "no room"; unknown keys 422 per ADR-019 D2;
  `area_id` up to 120 characters). `null` = "no room" by hand. An area that is not known: **422 `area_unknown`**,
  `details.fields: ["area_id"]` ("האזור לא נמצא ברשימת האזורים." / "The area was not found in the area list." - an existing text of
  `error_text_en.json`). Audited `camera.room` (`{area_id, manual: true}`).
- `DELETE` forgets the manual choice (back to the automatic room). Nothing stored is not an error (200, no audit row).
- Every answer (`CameraRoom`):

```json
{"camera_id": "...",
 "room": {"id": "lobby", "name": "לובי"} | null,          // what the lists show
 "source": "manual" | "standalone" | "home" | null,       // manual also for "no room" by hand (room null)
 "automatic": {"id": "...", "name": "...", "source": "standalone" | "home"} | null,   // what "automatic" would give
 "manual": true | false,                                   // a manual choice is stored (a dangling one too: source is then the automatic one)
 "choices": [{"id": "...", "name": "...", "floor_name": "<home-platform floor>" | null}, ...]}   // every known area, registry order
```

## Database

`smplwise_vms/backend/smplwise/migrations/0232_camera_rooms.sql` - one new table, nothing else:

```sql
CREATE TABLE IF NOT EXISTS camera_rooms (camera_id TEXT PRIMARY KEY, area_id TEXT, updated_at TEXT NOT NULL, updated_by TEXT);
```

- Number 0232: the next free number on `release/2620-all` and on every pushed 2.62 / 2.63 branch and every local 2.63 worktree checked
  on 11.12; renumber at the train if another branch took it (the content does not depend on the number).
- Downgrade-safe (the repo's rule, `scripts/migration_downgrade_check.py`): a new table older code never reads - classified
  `compatible`, no rollback note needed (test `test_the_migration_is_downgrade_safe` runs the checker on this tree). Idempotent
  (`IF NOT EXISTS`). The readers survive a database without the table (no manual choice; test).
- Backup: `camera_rooms` joins `PROJECT_TABLES` (travels with `cameras`) and `KEEP_WHEN_ABSENT` (restoring an archive written before
  the table keeps the current choices; a row of a camera the archive lacks is ignored on read).
- The automatic room is never stored: it is worked out on each read (a handful of small queries; the list already runs several).

## Files

| File | Change |
| --- | --- |
| `smplwise_vms/backend/smplwise/migrations/0232_camera_rooms.sql` | new table |
| `smplwise_vms/backend/smplwise/services/camera_rooms.py` | new: the three rules, the list's rooms, the editor's answer, set / clear (all SQL here; the router has none - CR-ROUTER-SQL ratchet) |
| `smplwise_vms/backend/smplwise/routers/cameras.py` | `GET /cameras`: `room_id`, `rooms` (`_camera_rooms`); `GET / PUT / DELETE /cameras/{camera_id}/room` |
| `smplwise_vms/backend/smplwise/wire/cameras.py` | `CameraListed.room_id`, `CameraList.rooms`, `CameraRoomRef`, `CameraRoom` (+ `CameraRoomName`, `CameraRoomAuto`, `CameraRoomChoice`) |
| `smplwise_vms/backend/smplwise/services/backup.py` | `camera_rooms` in `PROJECT_TABLES` and `KEEP_WHEN_ABSENT` |
| `frontend/src/api/generated/wire-cameras.ts` | regenerated (`scripts/gen_wire_types.py`) |
| `frontend/src/api/types.ts` | `Camera` picks `room_id` (one word; not a wall file - the wall reads `c.room_id` typed) |
| `contracts/API_INVENTORY.md` | regenerated (`scripts/api_inventory.py`): the three new routes |
| `smplwise_vms/backend/tests/test_wall_rooms_2630.py` | new |

## Frontend hook (for the wall agent, after its step 2)

Everything the wall needs is already in the answer it loads. No new request for the tree.

1. **Read.** `listCameras()` (`frontend/src/api/maps.ts`, `GET /api/v1/cameras`) - the call `live-wall.ts` `load()` and its refresh
   already make. New: `list.rooms?: CamWire.CameraRoomRef[]` (`{id, name, floor_id: string | null}`, area-registry order) and
   `c.room_id?: string` on each `Camera` (typed through `api/types.ts`, done on this branch). Keep `this.rooms = list.rooms ?? []` beside
   `this.floors` (and `mergeById` it on refresh as the floors / recorders are). A camera row from `PATCH /cameras/{id}` (`updateCamera`,
   the arrangement dialog) has no `room_id` - merge it over the listed camera, do not replace it.
2. **Tree rows** (`screens/wall-layout.ts` `wallTreeRows`, today "a floor is a flat row: the cameras list carries no rooms"):
   - Under each floor F of `floors` that holds a camera: one depth-1 row per room R of `rooms` (keep the order) that holds a camera
     anchored on F - `cams.filter((c) => (c.floor_ids ?? []).includes(F.id) && c.room_id === R.id)`: its count and `dotOf(...)`.
     The floor row becomes `kind: 'floor'` with `open` (sw-place-tree draws the fold button and fires `place-toggle`) when it has room
     rows, else stays the flat `kind: 'area'` row it is now. Cameras on F with no room are counted on F only (no "no room" row needed).
     Row id (= the filter value) suggestion: `room:<F.id>:<R.id>` (ids are server ids without `:` in practice; split on the first and
     last `:` to be safe).
   - Cameras in a room but on no floor of `floors` (no map anchor): after the floors, one depth-0 row per such room, id `room::<R.id>`,
     `cams.filter((c) => !(c.floor_ids ?? []).some((id) => floorIds.has(id)) && c.room_id === R.id)`. With no `floors` at all (a site
     whose cameras are not on the map) these rows ARE the tree. Optional: when `R.floor_id` is a listed floor, the row may sit under
     that floor instead (it still counts only the cameras without an anchor).
   - `treeUseful(floors, recorders)` -> also true for two or more rooms (`rooms.length >= 2`), so a map-less site gets the tree.
3. **Filter** (`screens/wall-filter.ts` `filterWallCameras`, `WallFilter.area`): today `area` = a floor id and the test is
   `(c.floor_ids ?? []).includes(f.area)`. Add: `area` = `room:<F>:<R>` -> `floor_ids` includes F and `room_id === R`; `room::<R>` ->
   on no listed floor and `room_id === R`. `filterParams` (kiosk address) carries the value unchanged. The two places in `live-wall.ts`
   `load()` that drop a stored `areaFilter` whose floor is gone (`!this.floors.some((f) => f.id === this.areaFilter)`) must also keep a
   room key whose room is still in `rooms` (and whose floor, if any, is still in `floors`).
4. **Area dropdown** (`areaItems()`, laptop / phone / folded tree): optional - the rooms as items in a group per floor (`group: F.name`,
   id as above), or leave the dropdown at floors + recorders.
5. **Manual room (optional, not needed for the tree)** - for a "room" control in a camera's settings, shown only with
   `sources.configure` (the same gate as the other camera edits). Client calls to add to `api/maps.ts` beside `updateCamera`:

```ts
// `path` is the client's tagged template (encodes each id), as updateCamera uses it; CamWire is already imported in maps.ts
export const cameraRoom = (id: string) => get<CamWire.CameraRoom>(path`cameras/${id}/room`);
export const setCameraRoom = (id: string, areaId: string | null) => put<CamWire.CameraRoom>(path`cameras/${id}/room`, { area_id: areaId });
// client.ts `del` answers void; the DELETE answers the CameraRoom too - either re-read with cameraRoom() or call api<T>() directly
export const clearCameraRoom = (id: string) => api<CamWire.CameraRoom>(path`cameras/${id}/room`, { method: 'DELETE' });
```

   Picker: `choices` (group by `floor_name`), "אוטומטי (<automatic.name>)" = DELETE, "ללא חדר" = PUT `null`. A 422 `area_unknown`
   means the area list changed - reload `choices`. After a change, re-read `listCameras()` (the wall's refresh) to move the tile.
6. **Demo mode**: `demoCameras` have no `room_id` and the demo list no `rooms` - the tree stays floors-only there unless the wall agent
   adds demo rooms.
7. **English**: any new tree / dropdown text (e.g. "ללא קומה", "חדר", "אוטומטי", "ללא חדר") goes to the en pack (i18n ratchet).

## Tests (PC only - the runner is busy with a gate)

All on the workstation (Windows, Python 3.12 venv, Node 24), at f8eac72e7, PC heavily loaded by other agents (slow runs). Real runs, no
device: the home-platform mirror rows are written by the tests.

| Run | Result |
| --- | --- |
| `pytest tests/test_wall_rooms_2630.py` (new, 17 tests: entity area / recorder area / main before sub / one-camera device / no device row / unknown area / standalone / no area / manual wins / "no room" / back to automatic / body checks / dangling choice / permissions and 403-before-404 / floor named only for the caller's floors / migration columns + idempotent / fresh install + backup lists / downgrade check / readers without the table / older keys unchanged) | **17 passed** |
| `test_wire_routers_b_2450` (runs `gen_wire_types.py --check`), `test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_request_strict_f123_2520`, `test_error_contract_inventory_2490`, `test_i18n_errors_en_2520`, `test_router_sql_ratchet_2620` | **126 passed** (same run as the 17 above: 143 passed) |
| `test_get_routes_read_conn` | the same run reached 424 of 757 (all passed) when the 50-minute cap I gave the run stopped it; then the new route's case `[GET /api/v1/cameras/{camera_id}/room]` and the file's two other tests: **3 passed** (754 deselected). The other ~330 route cases: NOT_RUN here (routes this row does not touch). |
| `test_migrations`, `test_migration_downgrade_check`, `test_mfa_stepup_gates_2490`, `test_singletons_registered`, `test_plan_routes_unique`, `test_secfix2_pub07_guard_first`, `test_local_auth_inventory` | **98 passed** |
| `test_camwall_scale_2590`, `test_camwall_fill_2620`, `test_camera_sources_2410`, `test_events_nonhik_2600`, `test_camera_card`, `test_backup` | **146 passed** |
| `scripts/gen_wire_types.py` (regenerated `wire-cameras.ts`), `scripts/api_inventory.py` (1992 -> 1995 routes) | written, committed |
| `npx tsc --noEmit -p tsconfig.json` (app) / `npm run typecheck` (tests + scripts) | exit 0 / exit 0 |
| `npx eslint src/api/types.ts src/api/generated/wire-cameras.ts` | exit 0 |
| staged private-data scan | 0 |

## Not run / limits

- NOT_RUN: the runner gate, the full backend suite, the rest of `test_get_routes_read_conn` (see above), a browser run (no screen
  changed), the lab (nothing is sent to the home platform or a recorder). Not registered in `management/tasks.json` (the release
  assembly adds the registry rows, as for the 2.62 rows).
- The automatic room covers the cameras the existing entity link names (NVR channels through the Hikvision integration) and the
  cameras without a recorder. A Frigate camera or a camera of another make on a recorder has no entity link today: it gets a room by
  hand only.

## Rollback

Revert the commits. The table stays in the database and is ignored by the older code (drop it by hand to forget the choices); the list
loses `room_id` / `rooms`, which older screens never read.
