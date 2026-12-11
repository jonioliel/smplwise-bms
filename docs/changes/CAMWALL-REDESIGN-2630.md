# CAMWALL-REDESIGN-2630 - the camera wall and the single-camera screen, round-2 redesign

Branch `pilot/CAMWALL-REDESIGN-2630` from `release/2620-all` (35d941a06), worktree `C:\cloude\smplwise-camwall-2630`. Target 2.63. Not merged.
Spec: `private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md` (owner approved the round-2 mockup on 2026-12-10 22:05; questions 1-2
answered, 3-18 take the recommendation). Mockup code: scratch branch `mockup/CAMWALL-R2` @ 54f58ca6c - layout ideas and CSS reused; the mock
routes, the review edit mode, the review server and the recorded API are NOT shipped.

Merged in: `pilot/HEADER-ORDER-2620` @ ff5ff38f1 (placement 4 by default, the `sw-page` `actions-stack` attribute) and again @ 20c3b9315
(step 4: the squeezed title falls back in the same pass, per-route memory); `pilot/WALL-ROOMS-2630` @ 2a5bc8f52 (step 4: the rooms backend,
its own note `WALL-ROOMS-2630.md`). This branch does not edit
`sw-page`, `header-fit.ts`, `dd-place-fit.ts` or `tabs-mode.ts`.

Delivered in steps, each pushed: (1) the wall, (2) the single-camera screen, (3) "הוסף מצלמה" in the user menu, (4) the polish pass.

## DRAFT CHANGELOG (doc only - the release assembly writes the real line)

- EN: Camera wall redesign: one toolbar row under the title (area, 12 / 20 / 30 / 42 / all per page, pages, search, focus, tiles / list,
  "More", full wall); up to 100 cameras a page with live video within the quota and refreshing pictures beyond it; a collapsible area tree
  beside the wall on a wide screen; focus mode (one large camera, the others around it, an events panel); floors mode for a control room;
  a list view; fresh events marked on the tiles; the "how the video arrives" badge only when there is a problem.
- HE: עיצוב חדש לקיר המצלמות: שורת כפתורים אחת מתחת לכותרת (אזור, 12 / 20 / 30 / 42 / הכול בעמוד, עמודים, חיפוש, מוקד, אריחים / רשימה,
  "עוד", קיר מלא); עד 100 מצלמות בעמוד - וידאו חי בתוך המכסה ותמונות מתרעננות מעבר לה; עץ אזורים מתקפל לצד הקיר במסך רחב; מצב מוקד
  (מצלמה אחת גדולה, השאר סביבה ולוח אירועים); מצב קומות לחדר בקרה; תצוגת רשימה; אירועים טריים מסומנים על האריחים; הסימן "איך הווידאו מגיע"
  רק כשיש בעיה.
- EN (step 2): Camera screen redesign: the picture as large as the screen allows with its keys on it, a day timeline under it (a press
  opens that hour's recording), the camera's events and neighbouring cameras beside it, previous / next in the order of the wall you came
  from and back to that same wall page, settings in a side drawer that keeps the picture in sight. "Add camera" moved to the user menu
  (system administrators, every screen).
- EN (step 4): Camera screen: previous / next camera from the keyboard (arrow keys, Page Up / Page Down) and by a swipe on a touch
  screen; one audio key. Camera wall: rooms in the area tree and the area list; pictures refresh only for the tiles on screen and a
  busy recorder is asked again a little later instead of leaving an empty tile.
- HE (שלב 4): מסך המצלמה: מעבר למצלמה הקודמת / הבאה מהמקלדת (חצים, Page Up / Page Down) ובהחלקה במסך מגע; כפתור שמע אחד.
  קיר המצלמות: חדרים בעץ האזורים וברשימת האזורים; התמונות מתרעננות רק באריחים שעל המסך, ומקליט עמוס נשאל שוב מעט אחר כך במקום
  להשאיר אריח ריק.
- HE (שלב 2): עיצוב חדש למסך המצלמה: התמונה בגודל המרבי עם הכפתורים עליה, ציר היום מתחתיה (לחיצה פותחת את ההקלטה של אותה שעה), אירועי
  המצלמה והמצלמות השכנות לצידה, הקודמת / הבאה לפי סדר הקיר שממנו הגעת וחזרה לאותו עמוד בקיר, הגדרות במגירה צדדית שמשאירה את התמונה
  גלויה. "הוסף מצלמה" עבר לתפריט המשתמש (מנהלי מערכת, בכל המסכים).

## Step 1 - the wall

### What the user sees

| Before (2.62) | Now |
| --- | --- |
| Controls on the title's row when they fit, else wrapped; a count dropdown (4 ... 64), a columns dropdown, a recorder dropdown, an area dropdown, quality, kiosk and arrangement keys, a footer line | ONE toolbar row right under the chips + title row (`sw-page actions-stack`, the header order of HEADER-ORDER-2620): the area (side tree key / dropdown), density keys, pager, search, the focus key (+ the events panel key in focus mode), tiles / list, "עוד", full wall |
| 48 a page at most (56 / 64 with a large live budget); "large page = stills only" | 12 / 20 / 30 / 42 / all, up to 100 a page (`ui.wall_layout_max` default 100). Live video up to the quota, refreshing stills beyond it, on every page size (`media.wall_stills_above` default 0 = never stills-only) |
| Default 4 a page (`ui.wall_count`) | By screen (`ui.wall_count` 0): 42 from 1600 px, 30 on a laptop / tablet, 12 on a phone; the last choice is remembered per device; a stored non-key count (4, 6, 16, 48 ...) opens on the next key up and is never rewritten |
| Area / recorder dropdowns | From 1600 px a collapsible side tree (floors, and recorder chips when there is more than one recorder); folded, on a laptop and on a phone: one area dropdown (floors and recorders in groups) |
| Quality, columns, fill, kiosk, arrangement, saved views and the technical line spread over the toolbar and footer | All in "עוד" (a popover; a sheet on a phone): wall mode, quality, columns (grid mode), tile fill, kiosk, wall arrangement, saved views, the technical line (live / stills / quota). "הוסף מצלמה" is NOT there (owner decision 1) |
| - | Focus mode: one large camera (the last camera with an event, else the first), 7 / 18 / 28 / 46 around it (6 on a phone), the camera's bar (recordings, open), and the events panel (kind filter, rows open the camera in focus, link to all events); the bell folds the panel |
| - | Floors mode: one band a floor, one or two floors a page, the floor's name and camera count at the band's start |
| - | List view: a dense table (name, floor, recorder, state, open live), as many rows as fit, paged; no scroll |
| - | Event marks: a camera with an event in the last 15 minutes (`ui.wall_event_marks`) gets an orange ring and a small tag with the kind; only for users with `events.read` (no request otherwise) |
| The arrival badge on every tile | Only on a problem (`ui.wall_arrival_badge` issue): server route, fallback, refreshing still; "always" brings back the short badge on every tile; no label on a tile beyond the live quota |
| - | Opening a camera remembers the wall it came from (page, filter, the order of the ids) for the camera screen's back button and previous / next (step 2) |

Below 1280 px (a laptop, a tablet) the row is kept to one line: the pager says "2 / 5" and the "all" key has no count (both in the
keys' titles), the keys sit 6 px apart. The side tree is a large-screen panel only (1600 px and up); below it the area dropdown.

The phone: one row of icon keys (area, density with a count badge, search, tiles / list, "עוד"), the pager under the tiles, two columns whose
rows fill the room (no scroll).

### New and changed settings (Settings > System > video rows)

| Key | Default | Values | Notes |
| --- | --- | --- | --- |
| `ui.wall_count` | `0` (by screen) | 0, 1-100 | was 4, 1-32 / 1-64 |
| `ui.wall_layout_max` | `100` | 4-100 | was 48 |
| `media.wall_stills_above` | `0` (never) | 0-100 | was 48 |
| `ui.wall_mode` | `grid` | grid / focus / floors | new |
| `ui.wall_tree` | `true` | true / false | new |
| `ui.wall_event_marks` | `15` | 0 / 5 / 15 / 30 / 60 (minutes) | new |
| `ui.wall_arrival_badge` | `issue` | issue / always | new |

Read for every signed-in user (as the other `ui.wall_*` keys); written with `system.configure`. Stored values are kept (an upgrade changes only
installations that never saved the key). User guide: `docs/user-guide/he/80-settings_HE.md`, the video tab.

### Code

- `frontend/src/screens/wall-layout.ts` (new, pure): density keys and defaults, page sizes, the focus shapes, floors grouping and paging, the
  tree rows, the list rows, event marks, the arrival form.
- `frontend/src/screens/wall-context.ts` (new): the wall a camera was opened from (sessionStorage, 12 h), previous / next.
- `frontend/src/screens/live-wall.ts`: the toolbar, the modes, the tree, the events panel, the list, the "עוד" menu. Kept as is: the live
  budget and quota, the visible-tile live set, the still refresh, paging by keys and swipe, saved views (`?view=`), map selection
  (`?cameras=&from=map`), the full wall, kiosk, the arrangement dialog.
- `sw-camera-tile.ts` / `sw-live-player.ts`: the `issue` arrival form, the event ring and tag.
- Backend: `settings_store.py` defaults, `routers/settings.py` validation. No new endpoint, no wire change.

### Tests (step 1)

Run on the PC (see the step report for the exact results):
- backend: `test_camwall_redesign_2630.py` (new), `test_camwall_scale_2590.py`, `test_camwall_fill_2620.py`, `test_wall_phone_bar.py`,
  `test_dd_style.py`, `test_secfix_restore_validate_2520.py`
- unit: `unit-camwall-redesign-2630.spec.ts` (new: layout chooser, density, pager, live cap on a page of 100, focus shapes, floors, tree,
  list, marks, origin / neighbours) and the wall source-scanning unit specs
- evidence / layout: `evidence-camwall-redesign-2630.spec.ts` (new: 1920 / 1440 / 1366 x 768 / 1024 x 768 / phone, one toolbar row, page
  scroll 0, no overflow, density keys, 100 a page, event marks, focus, floors, list, "עוד", tree and recorder chips; the header placement 4
  with no fallback at 1920 / 1440 / 1280); the existing wall specs updated to the new toolbar (not deleted)
- ratchets: design, i18n (en), lint, tsc

### Pixel baselines to refresh on the runner (release assembly)

- `pixel-skin-qa-2403.spec.ts`: `wall-icons-crystal-dark-390.png`, `wall-icons-domus-light-390.png` (the phone wall's icon row changed)
- `pixel-skin-qa-followup-2404.spec.ts`: `chip-3col-*-390.png` (the tile size on a phone wall changed: rows fill the room)
- any settings-screen baseline that shows the video rows (new rows): none found by name; check on the runner

### Rollback

Revert the step commits. Settings keys added here are ignored by an older build; the changed defaults return with it.

## Step 2 - the single-camera screen, and step 3 - "הוסף מצלמה" in the user menu

Decisions 1 and 12-18 of `DECISIONS.md`. The screen is rebuilt on the real `live-camera` screen (not a new route); the player, the cast
picker, the Frigate control, the manual recording, the source, OSD, schedules, zones and reboot rows are the existing code, moved.

### What the user sees

- One toolbar row under the title (the header placement 4): the status badge (only when the camera is not online), "חי / הקלטות"
  ("הקלטות" opens the camera's recordings), "מצלמה 5 מתוך 63" with a chevron on each side, the settings key and "עוד". The camera's floor
  is the subtitle. Nothing scrolls at 1920 x 1080, 1440 x 900, 1366 x 768, 1024 x 768 and 390 x 844.
- Decision 14 - back returns to where the camera was opened from (the wall on the same page and filter, a saved view, the map selection);
  a camera opened by its address returns to the plain wall. Decision 18 - previous / next walk the order of that wall (the whole list when
  there is no origin); on a phone the two keys are on the picture.
- Decision 12 - form B from 1600 px (the picture, the day timeline, a side card with the camera's events of today and its neighbours),
  form A below it (the picture, the timeline, a strip of neighbours), the phone form (the picture, a row of keys, the timeline, the
  neighbours when room is left). The neighbours are the cameras of the same area, then the same floor, then the others, in the wall order.
- Decision 15 - on the picture: snapshot (saves the server's JPEG), full screen, floating window, audio, zoom out / in, and "הקלט" (the
  existing manual recording, 10 minutes, only when the recorder answers `can_write`). A key with nothing to do is not drawn. Under "עוד":
  quality, transport, keep the screen on, refresh, cast, show on the map, open a ticket (module on), and the technical notes.
- Decision 16 - the day timeline (`sw-timeline`, compact): recorded spans and event marks of today on the installation's wall clock; a
  press opens the recording at the start of that hour, an event row opens it a few seconds before the event. Events are read every minute,
  the recording search (it asks the recorder) once and then every five minutes. A camera without a recorder has no timeline. Without
  `events.read` no event request is made and the side card holds the neighbours only.
- Decision 13 - the settings key opens a side drawer (`sw-drawer`, not modal): the picture moves aside and stays whole in sight; a bottom
  sheet on a phone. The old "הגדרות מצלמה" accordion and its "מצלמות נוספות" row are gone (the neighbours are on the screen).
- Decision 17 - on a camera whose capabilities say PTZ is supported, the side card keeps the place of the movement pad with a sentence
  and nothing to press. Nothing on a fixed camera. No write to a device was added.
- Decision 1 (step 3) - "הוסף מצלמה" is a row of the user menu on every screen, only for a user holding `sources.configure` and
  `system.configure`. It opens the existing `camera-source-dialog` in add mode with a new "search the network" link to Settings > Security >
  NVR; after a save the new camera's screen opens. The wall never offers it.

### Gaps against the spec (stated plainly)

- The neighbours use the camera's `area_id`, then its floor. Rooms need the additive backend field of open question 1. (Step 4: done.)
- The audio key mirrors the player's own mute; the player keeps its mute control too (two controls for one state). (Step 4: one control.)
- "הקלט" starts the default 10 minutes; a duration is chosen in the drawer's recording row as before.
- No keyboard shortcut and no swipe for previous / next. (Step 4: both.)
- The toolbar key CSS is a copy of the wall's (`live-camera-frame-css.ts`); `live-wall.ts` was not edited in this step. Dedupe in step 4.
- The settings drawer scrolls inside itself when its rows are opened (as the old accordion grew the page); the screen itself does not.
- `live-camera-css.ts` still carries rules of the removed round key group (`.round ...`); two source-scanning unit specs read them. Step 4.
- No new settings rows in this step.

### Code

- new: `frontend/src/screens/camera-frame.ts` (pure: form, picture box, neighbours, step order, back target, day spans and events,
  recording target, what fits), `frontend/src/screens/live-camera-frame-css.ts`, `frontend/src/shell/add-camera.ts`,
  `frontend/src/shell/add-camera-logic.ts`
- changed: `frontend/src/screens/live-camera.ts`, `frontend/src/screens/wall-context.ts` (exports `WallOrigin`, `readOrigin`),
  `frontend/src/shell/sw-app.ts` (mounts `sw-add-camera`), `frontend/src/components/camera-source-dialog.ts` (`find-href`),
  i18n: `camera-sources.ts` (he, en), `lang/en/i18n/msg/live.ts`, `lang/en/i18n/msg/shell.ts`
- no backend change, no new endpoint, no new setting

### Tests (step 2)

- unit: `unit-camera-frame-2630.spec.ts` (new)
- evidence: `evidence-camera-screen-2630.spec.ts` (new: the five sizes with no scroll and no header fallback, wall -> camera -> next ->
  back to the same page, the drawer, "עוד", the timeline and the event row, no `events.read`, the PTZ place, the record key, the phone,
  the user-menu row with and without the two permissions, the add dialog)
- updated to the new screen, not deleted: `helpers/camera-menu.ts` (new helper), `evidence-cast-ui`, `evidence-player-ha2612-2590`,
  `evidence-tickets-map-internal`, `evidence-video-transport-2400`, `evidence-remote-video`, `evidence-webrtc-only`,
  `evidence-webrtc-first`, `evidence-frigate-control`, `unit-player-ha2612-2590`, and the specs that
  opened the old settings accordion (`evidence-fix-video-2570`, `evidence-honest-states-2540`, `evidence-nvr-motion`, `evidence-nvr-record`,
  `evidence-nvrless-cameras-2412`, `evidence-zones-nvr`, `medium-rest-2540-mocks.ts`, `unit-live-camera-switch`)

### Pixel baselines to refresh on the runner (step 2)

- none found by name for `#/live/cameras/<id>` (no `toHaveScreenshot` spec opens it); check on the runner
- user-menu baselines taken as a user with `sources.configure` + `system.configure` gain the "הוסף מצלמה" row; check on the runner

## Step 4 - the polish pass (and the rooms of WALL-ROOMS-2630 on the wall)

### Decisions applied (lead, 11.12; they close open questions 2-5 below)

1. The record key on the picture stays one press = the default 10 minutes; other durations stay in the drawer. No change.
2. One audio control: `sw-live-player` gained `no-mute`; the camera screen sets it, so the key on the picture (the phone: in the row under
   it) is the only one. The key's icon now shows the state too (`volumeOff` when muted), not the tint alone.
3. PTZ stays a reserved place with nothing to press (no PTZ cameras on any site). No change.
4. "הוסף מצלמה" needs both `sources.configure` and `system.configure` (owner confirmed). No change.

### What changed

- **One toolbar sheet.** `screens/cam-toolbar-css.ts` holds the pager, `.tbkey` and the drawn 38 px key inside its 44 px hit box for the wall
  and the camera screen; both screens dropped their copies. The "on" look (`aria-pressed` / `aria-expanded`) is drawn on the key, not on
  the hit box (the wall painted the whole 44 px box at desktop sizes); "עוד" and the settings key show it while open on both screens.
- **Dead rules.** `live-camera-css.ts` lost the removed round key group (`.round`, `.controls`, `.transport`, `.zoom`, `.zoomg`, `.awake`,
  `.q`): 692 -> 397 lines. `unit-dark-polish-beds` and `unit-player-ha2612-2590` follow (the 44 px checks now read the frame sheet).
- **Previous / next by the keyboard.** Arrow keys by the page direction (right-to-left: the left arrow is the next camera, as the toolbar's
  chevron points), Page Down / Page Up. Off while a menu, the drawer, the cast picker, a dialog or full screen is open, while the picture is
  zoomed, with a modifier key, and when the focus is in a control that owns the arrows (`camera-frame.ts` `cameraKeyStep`, `ownsArrowKeys`).
- **Swipe.** A sideways swipe on the picture (touch / pen, one pointer, not from a key on the picture) steps the same way. No scrolling added.
- **Stills.** The wall's refresh round asks only for the tiles on screen (`stillTickIds`). A tile whose still was answered "busy" (503 or 429
  WITH `Retry-After`, the server's `snapshot_busy`) asks again after the server's delay, doubled each time (cap 30 s, up to a quarter more
  by the camera id so a page does not ask in one burst), 4 times at most, only while the tile is on screen and the tab visible; any other
  failure is not retried (`components/still-retry.ts`, `sw-camera-tile.ts`).
- **Rooms (WALL-ROOMS-2630 frontend hook).** The tree shows the rooms under their floors (a floor with rooms folds; the fold is this
  device's, `sw.wall.tree_folded`), a room of cameras on no floor as its own row; the laptop dropdown and the phone picker list the rooms in a
  group per floor. Filter keys `room:<floor>:<room>` / `room::<room>` (`wall-filter.ts`), kept across `load()` while the room (and its floor)
  is listed. The tree is offered from two rooms on (a site with no map). The camera screen's neighbours put the same room first
  (`room_id`, else the `area_id` of a camera without a recorder), then the floor. A server without rooms keeps the floors-only tree.

### Design pass (skills: emil-design-eng, ui-ux-pro-max; 1920 / 1440 / 1366 / 1024 / tablet 820x1180 / phone, light and dark)

Fixed:

- a tablet held upright: the picture sat small beside a full-height strip with about 540 px empty under the timeline - the neighbours are
  now rows under the timeline and the picture takes the width (`stackedBeside`, from 220 px of empty band; laptops keep the strip)
- 1024 px, focus mode: the toolbar was 8 px too wide (the events-panel key) and the full-wall key dropped to a second row - the search
  starts from its smallest width at 768-1279 px
- the drawer's fact tiles took the older `dt, dd` rule (a 40 px box with its own fill and one-sided corners): two odd lighter boxes per
  tile in the dark scheme
- the wall's pressed key painted the 44 px hit box instead of the 38 px key (desktop)
- the audio key said its state by tint only
- picture keys are 44 px under a coarse pointer; press feedback on the picture's arrows, event rows and menu rows; hover no longer
  repaints the chosen event row; the new presses respect reduced motion

Left (not in this row):

- `live-camera-css.ts` still holds other rules nothing draws (`.stage*`, `.pop-*`, `.acc-root`, `.tiles`, `.vbox`): they were not part of the
  removed key group; a separate clean-up
- at 1920 the wall's title sits on its own row over the toolbar (header placement 4, as decided in HEADER-ORDER-2620)
- the settings drawer scrolls inside itself when its rows are opened (as before)
- the manual-room control in the camera settings drawer (WALL-ROOMS-2630 hook item 5, optional) is not built
- the kiosk wall filters a `room::<room>` address without the list of floors (a camera on any floor is "on a floor")
- the demo list has no rooms (the tree stays floors-only in the demo)

### Performance (100 cameras)

`evidence-camwall-polish-2630` opens a wall of 100 cameras (11 of them offline) on one page with a recorder that answers `503
snapshot_busy` + `Retry-After: 1` to the first still of every third camera, twice to one camera, and 404 to another. Measured in the run:
every still tile ends with its picture; a busy tile asks again no sooner than the server's delay and exactly once more per busy answer
(3 requests for the camera refused twice); the 404 is asked once more and then left alone; no camera is asked more than its share; the
page does not scroll. Numbers of the runs: 73 still tiles (100 less 16 live and 11 offline), 37 of them answered busy, 136-152 snapshot
requests in all until every picture was up. The live quota (16) is unchanged. The later rounds ask only for the tiles on screen (unit: `stillTickIds`).

### Tests (step 4) - PC, Windows, `vite preview` of the build, workers 2, 11.12

- `npm run typecheck:app`: exit 0. `npm run typecheck` (tests + scripts): exit 0. `npm run lint`: exit 0. `npx vite build`: OK.
- `py -3.12 scripts/design_ratchet.py`: no count above the baseline (px-literal 25497 / 25509, native-select 262 / 263, the rest equal).
- unit (`playwright.unit.config.ts`, 25 specs: the wall / camera / player / still units, `unit-i18n-en-ratchet-2490`, `unit-icon-registries`,
  `unit-dd-place`, `unit-shell-timers`, ...): 407 passed, 1 failed - the i18n ratchet named the new "חדרים" group text; its English was
  added and the ratchet re-run with two wall units: 38 passed.
- wall / camera evidence on desktop + tablet + mobile (`evidence-camwall-redesign-2630`, `evidence-camera-screen-2630`,
  `evidence-camwall-polish-2630`, `evidence-wall-rooms-2630`, `layout-dropdown-fit`, `evidence-player-ha2612-2590`,
  `evidence-header-order-2620`), run beside tsc and lint: 243 passed, 4 failed, 440 skipped. The four:
  - the keyboard test pressed the second key before the first step was on screen (the spec now waits for the camera's number): passes alone
  - `evidence-header-order-2620` "wall 1100 ltr, no jump": two squeezed frames instead of one under the load; the wall's 12 tests of that
    spec pass when run alone (12 passed)
  - `layout-dropdown-fit` crystal at 320 px: the count's label was 2 px wider than its capsule in the labelled phone bar (two capsules in
    one row since the fixture has two recorders) - fixed (a labelled capsule is 160 px at least and wraps); the spec and
    `evidence-camwall-redesign-2630` + `evidence-wall-rooms-2630` re-run on the three projects after the fix: 29 passed, 46 skipped
  - `evidence-player-ha2612-2590` floating window on the phone project: the phone's row has no floating-window key (step 2); the test
    is skipped there with that reason
- the other specs that open `#/live/cameras/<id>`, desktop (`evidence-audit30g-video`, `-camera-card`, `-capabilities`, `-cast-ui`,
  `-fix-video-2570`, `-frigate-control`, `-frigate-settings`, `-honest-states-2540`, `-lovelace`, `-multi-nvr`, `-nn1-p2`, `-notifications`,
  `-nvr-motion`, `-nvr-record`, `-nvrless-cameras-2412`, `-remote-video`, `-security-polish`, `-tickets-map-internal`, `-video-conn-test`,
  `-video-transport-2400`, `-video`, `-webrtc-first`, `-webrtc-only`, `-zones-nvr`, `layout-noscroll-1366`): 273 passed, 1 failed, 39 skipped,
  7 did not run. The failure is `evidence-camera-card` (needs the real backend's control server on :8100 - BLOCKED on the PC; its 7 serial
  tests did not run).
- NOT_RUN: `screens.spec.ts` (pixel baselines are Linux), `r5-live-shoot`, the backend tests of WALL-ROOMS-2630 (its own note), the Ubuntu
  runner. Tracked evidence pictures the runs rewrote were restored (`git checkout`), new ones removed.

### Pixel baselines to refresh on the runner (step 4)

- `live-wall-ready-*` (desktop / tablet, light / dark; mobile if present): the pressed key look, the event rows; with rooms in the list the
  tree gains rows (the baseline fixture has none - check)
- any baseline of the camera screen's settings drawer in the dark scheme (the fact tiles), and of a tablet held upright
- user-menu baselines are untouched by step 4

### Rollback (step 4)

Revert the step-4 commits; nothing is stored on the server. `sw.wall.tree_folded` is a device key and is ignored by older builds; a stored
`sw.wall.area` room key is dropped by an older build's `load()` (it names no floor).

## Open questions for the owner

Questions 2-5 are closed by the lead's decisions of 11.12 (step 4 above); question 1 (rooms) is done in step 4.

1. Rooms in the area tree: the tree lists floors (and recorders). Rooms per camera need a small additive backend field. Recommendation: later
   (2.64), floors are enough for one building.
2. "הוסף מצלמה" permission: the decision names `sources.configure`; the existing endpoints (`POST /cameras/standalone`,
   `POST /cameras/source/test`) require `system.configure`. The menu item is shown only to a user who has both. Recommendation: keep both.
3. The record key on the picture starts 10 minutes at one press. Recommendation: keep; other durations stay in the drawer.
4. Audio: the key on the picture and the player's own mute control both exist. Recommendation: remove the player's own control on this
   screen in the polish step.
5. Moving a camera (PTZ): the place is kept, nothing can be pressed. Enabling it is a device write and needs an approval and a lab test.
   Recommendation: a separate row after 2.63.
