# CAMWALL-REDESIGN-2630 - the camera wall and the single-camera screen, round-2 redesign

Branch `pilot/CAMWALL-REDESIGN-2630` from `release/2620-all` (35d941a06), worktree `C:\cloude\smplwise-camwall-2630`. Target 2.63. Not merged.
Spec: `private/planning/camwall_redesign_r2_2026-12-10/DECISIONS.md` (owner approved the round-2 mockup on 2026-12-10 22:05; questions 1-2
answered, 3-18 take the recommendation). Mockup code: scratch branch `mockup/CAMWALL-R2` @ 54f58ca6c - layout ideas and CSS reused; the mock
routes, the review edit mode, the review server and the recorded API are NOT shipped.

Merged in: `pilot/HEADER-ORDER-2620` @ ff5ff38f1 (placement 4 by default, the `sw-page` `actions-stack` attribute). This branch does not edit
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

- The neighbours use the camera's `area_id`, then its floor. Rooms need the additive backend field of open question 1.
- The audio key mirrors the player's own mute; the player keeps its mute control too (two controls for one state).
- "הקלט" starts the default 10 minutes; a duration is chosen in the drawer's recording row as before.
- No keyboard shortcut and no swipe for previous / next.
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

## Open questions for the owner

1. Rooms in the area tree: the tree lists floors (and recorders). Rooms per camera need a small additive backend field. Recommendation: later
   (2.64), floors are enough for one building.
2. "הוסף מצלמה" permission: the decision names `sources.configure`; the existing endpoints (`POST /cameras/standalone`,
   `POST /cameras/source/test`) require `system.configure`. The menu item is shown only to a user who has both. Recommendation: keep both.
3. The record key on the picture starts 10 minutes at one press. Recommendation: keep; other durations stay in the drawer.
4. Audio: the key on the picture and the player's own mute control both exist. Recommendation: remove the player's own control on this
   screen in the polish step.
5. Moving a camera (PTZ): the place is kept, nothing can be pressed. Enabling it is a device write and needs an approval and a lab test.
   Recommendation: a separate row after 2.63.
