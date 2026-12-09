# AREA-CAMS-PAGING-2600 - up to 128 camera cards in one area

Branch `pilot/AREA-CAMS-PAGING-2600` from `origin/release/2590-all` (65412ec02). Companion of `pilot/AREA-CAMS-128-2590` (the lead),
which raises the server cap `MAX_CAMERA_CARDS` 12 -> 128 in `smplwise_vms/backend/smplwise/routers/device_layouts.py`. This branch does
**not** touch that constant; it assumes 128 and fixes everything else an area with 30-128 camera cards meets.

## Owner request (09.12)

Up to 128 camera cards in one area of the devices / areas screen. Until now the server refused the 13th card ("layout.items: at most 12
camera cards per area").

## What was broken at 128 (with the cap raised)

| Where | What happened |
| --- | --- |
| Editor - adding | One camera per round trip: "הוסף כרטיס" -> library -> "מצלמה" -> picker -> one click = one card. 128 cameras = 128 dialogs. No "all cameras of this recorder", no multi-select, the picker offered cameras the area already had. |
| Editor - placing | Each new card was placed by `findSlot`, which scans every row and column against every card (O(rows x cols x cards) per card); at 100+ cards each add got slower and slower (seconds). |
| Editor - rendering | The editor mounted a live `devices-camera-card` for every card: 128 resolves, 128 players / stills, 128 IntersectionObservers and 1 s timers. |
| View - desktop | The band paging (NOSCROLL-1366-2437) hid the cards of the other bands with `visibility: hidden`, but every card stayed MOUNTED: 128 `GET /devices/camera-card/resolve` at load, 128 initial snapshots, 128 timers. |
| View - phone / narrow / "long lists scroll" | No paging at all: a one-column stack of 128 cards (~36 000 px of scroll) and, again, 128 mounted cards. |
| Saving - body | `MAX_BODY` 64 KiB on the layout PUT. 128 camera items with long titles and long Home Assistant camera ids are ~60 KiB alone; with the domain cards and their tiles the PUT got 413 `too_large`. |
| Saving - rows | `MAX_ROW` 4000. The phone layout stacks every card in one column: 128 cards of the default height (34 + 2 rows) reach row 4608 - the phone layout of such an area could not be saved (422). The editor also clamped `y` at 4000. |
| Snapshots | The cards of a page mounted together refreshed their stills at the same second. |

Limits checked and fine at 128: `MAX_ITEMS` 300 (128 cameras + 8 built-in + 40 custom = 176), `MAX_SPAN_ROWS` 400, the overlap check
(O(n^2) on 176 items), the app-wide body limit (`body_limit.DEFAULT_MAX` 1 MiB; the 64 KiB anonymous remote limit does not apply to a
signed-in editor), `_portable` (camera cards are not copied to other areas), the camera key regex (`camera:c<n>`, 1-32 chars).

## What changed

Backend (`routers/device_layouts.py`, validation kept):
- `MAX_BODY` 64 KiB -> 256 KiB (worst case built in the test: > 64 KiB, < 256 KiB; still far below the 1 MiB app limit; a body over it
  is still 413).
- `MAX_ROW` 4000 -> 9000 (8 px rows; `MAX_ROW + MAX_SPAN_ROWS` stays under the 10 000 CSS grid lines a browser allows). A row over it
  is still 422. The editor's clamp follows (`devices-layout.ts` `MAX_ROW`).

Frontend:
- `screens/area-cam-pages.ts` (new, pure, unit-tested): `CAM_FREE` (12 - up to the old maximum nothing changes), the mode, the slot
  pages, the band range, the batch placement, new keys, `MAX_AREA_CAMERAS` (128). The paging itself is the camera wall's
  (`wall-paging.ts`, CAMWALL-SCALE-2590): `pageSlice` / `clampPage`, `stepPage`, `swipeStep`, `jitterMs`.
- **Editor, add many** (`devices-camera-picker.ts` `multi`, `devices-layout.ts`): "הוספת מצלמות" marks cameras (a check per row),
  "בחר הכל (N)" per recorder and for the whole (searched) list, "הוסף N מצלמות". Cameras the area has are marked "כבר באזור" and not
  offered; more than the server's room left shows "אפשר להוסיף לאזור הזה עוד N מצלמות" and the button waits. One camera is placed as
  before; two or more go **four to a row (w 3 x h 24) under everything** in one linear pass, each titled with its camera's name.
  "בחר מצלמה אחרת" (replace one card's camera) keeps the single picker.
- **Editor, preview**: above 12 camera cards the editor draws each as a light preview (icon + title): no player, no resolve, no
  picture request - only the place matters while arranging.
- **View, desktop band pages** (>= 1024 x 560, long lists paged): the existing bands stay the one pager (`sw-pager[data-area-pager]`);
  only the camera cards of the band shown are mounted, the others are parked placeholders of the same size (the band geometry does not
  change). Page Down / Page Up and a horizontal swipe turn the page too; "מצלמות a–b מתוך N" beside the pager.
- **View, slot pages** (phone, narrower windows, or long lists set to scroll): the first N camera cards of the layout are the page's
  slots; page p shows cameras N*p ... in those slots and the cards after the first N hold no place (their rows are packed away, like a
  hidden card's). N = the most first cards whose rows fit the visible page area (1 ... 24); when the drawn page still overflows (the
  area's header and its other cards sit above the slots), the slot height shrinks by the overflow until nothing scrolls (never under
  one camera). Pager `sw-pager[data-area-cam-pager]`, range text, Page Down / Page Up, swipe.
- Only the mounted page resolves, holds live-budget slots and refreshes stills (in view only, as before); a page's stills refresh spread
  over 4 s (`jitterMs`), not at one tick.
- English strings for every new text.

## Tests (PC only - the runner is busy)

All on the workstation (Windows, heavily loaded by other agents' builds). Logs in the session scratchpad (`acp2600/`).

| Check | Result |
| --- | --- |
| pytest `tests/test_area_cams_paging_2600.py` + `test_device_layouts*.py`, `test_device_cards*.py`, `test_camera_card*.py`, error envelope | **72 passed** |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 (after the last change) |
| `tsc --noEmit -p tsconfig.tests.json` + `tsconfig.scripts.json` (npm typecheck) | exit 0 (after the last change) |
| eslint on the changed `src/` files | exit 0, no findings (the spec files are lint-ignored by the repo config) |
| `vite build` | exit 0 |
| Unit: `unit-area-cams-paging-2600` + `unit-camera-card-definition`, `unit-camera-card`, `unit-camwall-scale-2590` | 48 passed, 1 skipped, 1 failed. Skipped: the client-cap check, by design until the server says 128 (AREA-CAMS-128-2590). Failed: `unit-camera-card-definition.spec.ts:70` expects `relayWsUrl(this.livePath)` in `sw-live-player.ts` - PRE-EXISTING on `release/2590-all`, that file is not changed here. |
| Page spec `evidence-area-cams-paging-2600` (`--workers=1`, desktop + mobile) | **3 passed, 3 skipped** (each test runs on its own project): editor adds 128 in one go (mark all of nvr-1), 128 light previews, 0 mounted cards, 0 live sockets, PUT 200; desktop view: band pages, no scroll, mounted <= one band, sockets <= the live cap, the next page mounts other cameras, Page Down turns; phone: slot pages, no scroll (overflow <= 1 px), mounted <= one page, next page. Run against the fixture backend with the server cap set to 128 (below). |
| `evidence-area-card-library` (desktop, fresh fixture backend) | 3 passed, 1 failed, 1 skipped. The camera-card test (now through the multi picker) passes. Failed: "device picker ..." at line 139 (`[data-sensors-more]` not visible after reload) - the SAME failure on the base build (`release/2590-all` 65412ec02, run on the same fixture): pre-existing, not cameras. |

Why the fixture backend and not demo mode: the area screen works against the server only (demo mode shows "מסך האזור עובד מול השרת"),
so the 128-card spec runs on `tests/fixtures/devices_fake_ha.py` (`SW_LIVE=1 SW_DEVICES_FIXTURE=1`) - the real layout store and its
validation, the real camera catalogue / resolve / picker routes; only Home Assistant and the media stack are fake. Until
AREA-CAMS-128-2590 is merged the fixture was started through a small wrapper that sets
`routers.device_layouts.MAX_CAMERA_CARDS = 128` before the app starts (the constant in Git is untouched).

Measured on the compare page (same fixture area: one light, 128 NVR channels, a saved 128-camera layout; first 6 s after load):

| Measure | Before (65412ec02) | After |
| --- | --- | --- |
| Desktop 1440 x 900: camera cards mounted | 128 | 8 (one band; 11 pages) |
| Desktop: `camera-card/resolve` requests | 128 | 8 |
| Desktop: page overflow | 0 px (bands; the hidden bands' cards stay mounted) | 0 px |
| Phone 390 x 844: camera cards mounted | 128 | 1 (one slot page; see "Not run / limits") |
| Phone: `camera-card/resolve` requests | 128 | 3 (the page settles from 3 to 1 slot) |
| Phone: page overflow (scroll) | 26 267 px | 0 px |
| Editor: live camera cards mounted | 128 | 0 (128 light previews) |

## Not run / limits

- The release gate on the runner (busy): NOT_RUN. The full unit / evidence suites: NOT_RUN (only the files above).
- Tablet project: NOT_RUN.
- Real video (lab NVR, go2rtc): NOT_RUN - the fixture's media is fake, so the numbers count mounted cards, requests and sockets,
  not decoded streams. No device was touched.
- The client cap test (`MAX_AREA_CAMERAS` 128 vs the server's `MAX_CAMERA_CARDS`) is skipped until AREA-CAMS-128-2590 lands; the
  picker's "room" uses the client 128, the server still refuses more than its own cap with 422.
- Phone with a tall card above the cameras: the slot page can fall to ONE camera a page (the 390 x 844 fixture page: the area header
  and the lighting card leave room for one 192 px camera card - 128 pages). That is the no-scroll rule at work; the owner may prefer
  the cameras before the other cards on the phone layout (the editor's phone layout can move them), or a smaller phone card.
- The camera card at its default phone size (h 34 rows) draws a 16:9 picture in a taller card (empty space under the picture) - the
  card's existing look, not changed here.

## Compare page

`private/planning/area_cams_2600_compare/index.html` (not in Git): before / after shots.

## Rollback

Revert the branch's commits. A layout saved with more than 64 KiB or rows past 4000 would then be refused on its next save (it still
loads: the GET does not validate).
