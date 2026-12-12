# CAMWALL-FOLLOWUP-2631 - the camera wall's follow-ups after 2.63 (the room control, the kiosk's room address, demo rooms, dead CSS)

Branch `pilot/CAMWALL-FOLLOWUP-2631` from `origin/release/2630-all` (4f964ee0a), worktree `C:\cloude\wt-camwall-followup`. Target: after 2.63.0
(the next train). Not merged. Source: `docs/changes/CAMWALL-REDESIGN-2630.md` step 4 "Left (not in this row)" and
`docs/changes/WALL-ROOMS-2630.md` "Frontend hook" items 5 and 6. Frontend only: no backend, wire, migration or setting change.

## DRAFT CHANGELOG (doc only - the release assembly writes the real line)

- EN: Camera screen: an administrator (camera configuration permission) sets a camera's room in its settings drawer - a room of the
  camera's floor first, the other rooms, "no room", or back to the automatic room; the choice shows at once and is put back with the reason
  when the server refuses it. A kiosk address for a room shows exactly the wall's cameras of that room, names it in the title and says so
  when the room is gone. The demo shows rooms in the camera wall's area tree and area list.
- HE: מסך המצלמה: מנהל (הרשאת הגדרת מצלמות) קובע את החדר של המצלמה במגירת ההגדרות - חדרי הקומה של המצלמה תחילה, שאר החדרים, "ללא
  חדר", או חזרה לחדר האוטומטי; הבחירה מוצגת מיד, ואם השרת מסרב היא חוזרת לקודמת עם הסיבה. כתובת קיוסק של חדר מציגה בדיוק את מצלמות
  החדר שבקיר, כותבת את שם החדר בכותרת ואומרת כשהחדר כבר לא קיים. ההדגמה מציגה חדרים בעץ האזורים וברשימת האזורים של קיר המצלמות.

## 1. The room in the camera's settings drawer (WALL-ROOMS-2630 hook item 5)

What the user sees (`#/live/cameras/<id>`, the settings key): a "חדר" row under the name row, with a dropdown (`sw-dropdown tall block`,
icon `door`, the product's dropdown - not a native select):

| Item | Request | Meaning |
| --- | --- | --- |
| "אוטומטי (<room>)" / "אוטומטי (ללא חדר)" | `DELETE /cameras/{id}/room` | forget the manual choice: the room the server works out (the area of a camera without a recorder, else the area of its home-platform camera entity), named in the item |
| "ללא חדר" | `PUT /cameras/{id}/room` `{"area_id": null}` | a manual "no room" |
| a room | `PUT ... {"area_id": "<area>"}` | a manual room |

- The rooms come from the editor's answer (`GET /cameras/{id}/room` `choices`, every known area in the area registry's order) in a group per
  floor: **the camera's own floor first** (its name is ours; a room belongs to it when the camera list puts the room on one of the camera's
  floors - `rooms[].floor_id` - or when the home platform's floor has the same name), then the other home-platform floors in the order they
  first appear, the areas on no floor last ("ללא קומה"). Each area is offered once. Values are `auto`, `none` and `a:<area id>`, so an area
  whose id is "auto" / "none" never collides.
- The value shown: a manual room, a manual "no room", else "automatic" - also while a stored manual area is gone (the server then answers the
  automatic room with `manual: true`; choosing "automatic" then forgets that dangling row). The same choice again sends nothing.
- **Optimistic, with rollback.** A choice shows at once (the dropdown, and the camera's `room_id` in the screen's list so its neighbours put
  the same room first); the row is `aria-busy` and dimmed (no second press) until the server answers. On an answer: the server's model is
  shown and the camera list is read again (`GET /cameras`). On an error: the previous choice and the previous `room_id` come back and the
  reason is under the control (`role="alert"`, the server's text through `describeError`); `422 area_unknown` (the area list changed) also
  reads the choices again. The next successful save clears the message.
- **The wall / tree refresh.** The camera screen re-reads the list after a save; the wall reads `GET /cameras` whenever it opens (`load()` on
  connect), so going back shows the camera under its new room in the side tree, the laptop's area dropdown and the phone's area picker
  (evidence below). No event bus was added: the wall and the camera screen are never mounted together.
- **Permission.** The routes require `sources.configure` on the installation (the permission of every camera edit). The row is drawn only
  when the camera list says `can_sync` (that same permission), and the editor's model is read only then and only once the drawer is opened;
  a viewer without it sees no row and makes no room request. The server still checks (403 before 404).
- Client calls added beside `updateCamera` in `api/maps.ts`: `cameraRoom`, `setCameraRoom`, `clearCameraRoom` (DELETE through `api<T>()`,
  it answers the model). The camera list of the screen now keeps `rooms` too.
- Pure rules: `frontend/src/screens/camera-room.ts` (`roomValue`, `roomPickChanges`, `roomRequest`, `roomAfterPick`, `listedRoomId`,
  `roomItems`).
- **Found and fixed on the way (phone, not caused by this row):** with the settings sheet open on a phone, the shell's main area scrolled
  60 px behind the sheet. The frame measures the bottom navigation by hit-testing the screen's bottom edge; the sheet is modal, the shell
  under it is inert, so the navigation was not hit, its reserve became 0 and the frame grew by its height. `live-camera.ts`
  `bottomNavReserve` now keeps the height last seen while the sheet is open (`navSeen`). The CAMWALL-REDESIGN-2630 phone spec checks "no
  scroll" before the sheet opens only, so it did not see this; this row's evidence checks it with the sheet open, on all three sizes.

## 2. The kiosk's room address (`#/kiosk/all?area=...`)

Finding first (stated plainly): the step-4 note said the kiosk filters `room::<room>` "without the list of floors (a camera on any floor is
'on a floor')". On the server's answer that was already the wall's result: `GET /cameras` puts in a camera's `floor_ids` only floors that are
in `floors` of the same answer (`routers/cameras.py` `_camera_floors`), so "on any floor" and "on a listed floor" are the same set. The kiosk
was right by that server rule, not by its own code, and it said nothing when the address named a room that is gone (an empty grid, "0
מצלמות").

Now (`screens/wall-filter.ts` `resolveArea`, used by `kiosk-wall.ts`):

- The kiosk keeps the `floors` and `rooms` of the same camera list it already reads (no new request; merged on its periodic re-read) and
  reads the address's area against them exactly as the wall reads its filter: a floor id, `room:<floor>:<room>` (the room's cameras placed
  on that floor), `room::<room>` (the room's cameras on no listed floor). A unit test walks every row of a wall's tree and checks the kiosk's
  cameras equal the wall's for that filter value.
- The title names the area: "ניטור חי · <floor>", "ניטור חי · <floor> · <room>", "ניטור חי · <room>" (a saved view's own name still wins).
- An area that names nothing of the list (a room no listed camera is in any more, a floor that is gone, a room key on a floor that is gone,
  or a server that sends no rooms) shows "האזור לא נמצא" with a line of reason **in the grid's place** - not over the header, so the exit and
  the layout keys stay usable (the evidence presses-tests the exit's centre). The address is kept: when the room comes back on a later
  re-read, the wall comes back by itself.

## 3. Demo rooms (WALL-ROOMS-2630 hook item 6)

The demo wall (no backend) had no area tree and no area filter at all (the step-4 note's "floors-only in the demo" was optimistic), so
rooms in the demo list alone would show nothing. Now:

- `fixtures/catalog.ts`: each demo wall camera has `floorId` / `roomId`; `demoWallFloors` (קומה 0, קומה 1-), `demoWallRooms` (כניסה ולובי,
  אולם on קומה 0; חדרי שירות on קומה 1-; חצר on no floor) in the shape of `GET /cameras` `floors` / `rooms`; `demoWallTreeCameras()` maps
  the demo cameras to what the tree and the filter read.
- `live-wall.ts`: the tree, the area dropdown and the phone's area picker read `placeData` (the server's list, or the demo's), so the demo
  gets the same controls as a real site: the side tree from 1600 px (floors fold, a room off the map is its own row), the area dropdown on a
  laptop / tablet, the area key on the phone; a floor or a room narrows the demo grid. A stored area filter of a real site is ignored in the
  demo (only a demo floor / room counts), and the recorder chips / groups are a real site's only.
- Tree of the demo: all 10; קומה 0 6 (כניסה ולובי 2, אולם 1); קומה 1- 3 (חדרי שירות 2); חצר 1.
- The backend's demo mode (CR-READY96, `services/demo_mode.py`) seeds no map anchors and no rooms; not changed here (a separate row if wanted).

## 4. Dead CSS (optional item, done)

`screens/live-camera-css.ts` (the sheet only `live-camera.ts` adopts) lost the rules no template draws, proven by a scan of every
template of `live-camera.ts` (the drawer's slotted rows included) and of every file of `src/` for the class names: `.stage`,
`.stage-main`, `.stage-side`, `.vbox`, `.acc-root`, `.acc-body`, `.grid`, `.tiles` and `.pop-lead` / `.pop-fine` / `.pop-switch` - 397 ->
278 lines. `live-camera-frame-css.ts` lost `.dbody .tiles` (same reason). Kept: `sw-page { block-size: 100% }` from 1024 px (it was inside
the removed stage block and does apply). The source-scanning specs (`unit-evidence-cameras-2412`, `unit-player-ha2612-2590`,
`unit-dark-polish-beds`) read rules that stay. No visual change: nothing matched these selectors.

## Files

| File | Change |
| --- | --- |
| `frontend/src/screens/camera-room.ts` | new (pure): the room control's rules |
| `frontend/src/screens/live-camera.ts` | the room row in the drawer, `loadRoom` / `pickRoom` / `refreshList`, `rooms` kept from the list, the neighbours read the listed room |
| `frontend/src/screens/live-camera-frame-css.ts` | `.roomrow`; `.dbody .tiles` removed |
| `frontend/src/screens/live-camera-css.ts` | dead rules removed |
| `frontend/src/api/maps.ts` | `cameraRoom`, `setCameraRoom`, `clearCameraRoom` |
| `frontend/src/screens/wall-filter.ts` | `resolveArea` |
| `frontend/src/screens/kiosk-wall.ts` | floors / rooms of the list, the filter's floors, the title, "האזור לא נמצא" |
| `frontend/src/screens/live-wall.ts` | `placeData` / `areaKey`, the demo's tree / dropdown / phone key / filter |
| `frontend/src/fixtures/catalog.ts` | demo floors and rooms |
| `frontend/src/i18n/lang/en/i18n/msg/live.ts`, `.../media.ts` | the English of the new texts |
| `frontend/tests/unit-camwall-followup-2631.spec.ts`, `frontend/tests/evidence-camwall-followup-2631.spec.ts` | new |

## Tests (PC, 2026-12-11, worktree build; no runner, no device)

| Check | Result |
| --- | --- |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| `npm run typecheck` (tests + scripts) | exit 0 |
| `npm run lint` (eslint src) | exit 0 |
| `node scripts/unused-exports.mjs --enforce` | OK (unreferenced 46 / file-local 52 = baseline) |
| `node scripts/api-client-check.mjs` | exit 0 (report) |
| `scripts/design_ratchet.py` | no count above the baseline (px-literal 25478 < 25509, native-select 262 < 263; baseline not lowered here) |
| `npx vite build` + `bundle-budget.mjs --enforce` | built; entry gzip 651039 B against 670000, raw 2237586 B against 2316000 - within budget |
| unit (`playwright.unit.config.ts`): `unit-camwall-followup-2631` (7 new), `unit-wall-rooms-2630`, `unit-camwall-redesign-2630`, `unit-camera-frame-2630`, `unit-camwall-scale-2590`, `unit-evidence-cameras-2412`, `unit-player-ha2612-2590`, `unit-dark-polish-beds`, `unit-i18n-en-ratchet-2490` | **116 passed** |
| `evidence-camwall-followup-2631` (desktop 1440 / tablet 1024 / mobile 390) | **19 passed, 2 skipped** (the 1920 tree test is a large-screen test: desktop only); run again on the final build: 19 passed, 2 skipped |
| regression: `evidence-camera-screen-2630`, `-camwall-fill-2620`, `-camwall-one-row-2600`, `-camwall-polish-2630`, `-camwall-redesign-2630`, `-camwall-scale-2590`, `-kiosk-polish`, `-kiosk-principal`, `-kiosk`, `-mobile-wall-kiosk`, `-player-ha2612-2590`, `-wall-rooms-2630` (3 sizes) | **198 passed, 339 skipped** (the specs' own size skips), 0 failed |

Tracked evidence images the runs rewrote (`docs/evidence/UIR2-mobile/*`) were restored; nothing of them is in the branch.

What the evidence covers: the drawer's room on all three sizes (the items and their order, a deferred save shown at once and busy,
PUT office / PUT null / DELETE, the same choice again sends nothing, the list read again, then the wall: the 1920 tree row
`room:f1:office`, the tablet's area dropdown, the phone's native area picker); rollback (500: the old value back and the reason; 422
`area_unknown`: the choices read again, then a good save clears the message); no permission (no row, no room request); no scroll with the
sheet / drawer open; the kiosk (`room::shed` -> its 3 cameras on no floor, `room::lobby` -> only the lobby camera on no floor, `room:f1:lobby`
-> the 4 lobby cameras of floor 1, the titles, `room::attic` -> "האזור לא נמצא" with the exit pressed by its centre); the demo (the 1920
tree's rows and counts, a room / a floor narrows the grid, the laptop / tablet dropdown's items and groups, the phone's optgroups).

NOT_RUN: the release gate and the pixel matrix (the runner - not used for this row, by instruction); a live site.

## Pixel baselines to refresh on the runner (NOT refreshed here)

- `visual-matrix.spec.ts` (demo mode): `live-wall-ready-{light,dark}-{desktop,tablet,mobile}-linux.png` - the demo wall now has the area
  dropdown in its toolbar (desktop 1440, tablet 1024) and the area key in the phone's row; the grid is unchanged. `RELEASE-2630-ALL.md`
  already lists desktop / tablet for the step-4 key look; **mobile now moves too**.
- The camera screen's drawer: no pixel spec opens it (scan of every `toHaveScreenshot` spec for `#/live/cameras/` and
  `data-camera-settings`); the visual matrix's demo camera screen has no `can_sync`, so no room row. Nothing to refresh.
- `pixel-skin-qa-2403` (the wall's phone icon row): a mocked list without floors / rooms - unchanged. Kiosk baselines
  (`pixel-medium-rest-2540`, `/kiosk/all` without `area=`): unchanged by construction.

## Rollback

Revert the branch's commits. Nothing is stored by the frontend; the manual rooms saved through the drawer stay in `camera_rooms` (the
WALL-ROOMS-2630 table) and keep working with the wall's tree; they can be cleared through the API (`DELETE /cameras/{id}/room`).
