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

## Open questions for the owner

1. Rooms in the area tree: the tree lists floors (and recorders). Rooms per camera need a small additive backend field. Recommendation: later
   (2.64), floors are enough for one building.
2. "הוסף מצלמה" permission: the decision names `sources.configure`; the existing endpoints (`POST /cameras/standalone`,
   `POST /cameras/source/test`) require `system.configure`. The menu item is shown only to a user who has both. Recommendation: keep both.
