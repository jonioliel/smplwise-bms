# AREA-PHONE-CAMS-FIRST-2600 - on a phone, an area's cameras come before its other cards

Branch `pilot/AREA-PHONE-CAMS-FIRST-2600` from `origin/release/2600-all` (921b58940). Follows AREA-CAMS-PAGING-2600
(`docs/changes/AREA-CAMS-PAGING-2600.md`). Also carries four fixes from the 2.60 review, part b
(`private/planning/review_2600b_fable.md`, findings 1, 2, 3 and 7), because they are in the same files.

## Owner decision (09.12)

On a 390 x 844 phone, the area header and the lighting card left room for one camera per page, so an area with 128 cameras had
128 pages. The owner decided that on a phone the cameras come before the lighting card and the other cards, so that more cameras
fit on a page. The order must be changeable.

## What changed

Setting `devices.phone_cameras_first` (installation, `true` / `false`, default `true`):
- `services/settings_store.py` adds the default. `routers/settings.py` (`SettingsPatch`) accepts `^(true|false)$` and refuses any
  other value with 422. It is audited like every settings write, and only `system.configure` can change it. Any user can read it,
  because the area screen needs it.
- Export and import: the key is a `devices.*` presentation setting, so the project backup carries it and a restore takes it back.
  A restore checks it against the same PATCH model: an invalid archive value is skipped and the installation keeps its own value.
- Settings › Electricity and devices has a row "בטלפון: מצלמות לפני שאר הכרטיסים באזור" with the shared `sw-toggle`
  (`data-set-devices-phone-cams-first`). It is saved with the tab's save button, like the other rows of that card. The English text
  is in the `msg/system-a` pack. Hebrew and English search keywords are added to the "חשמל והתקנים" row of `system-index.ts`.
- Documented in `smplwise_vms/DOCS.md`, `DOCS_HE.md`, `docs/user-guide/he/80-settings_HE.md` and the rebuilt `GUIDE_ALL_HE.html`.

Phone order (frontend):
- `devices-layout.ts` `derivePhone(desktop, grids, camsFirst)`: the GENERATED phone layout puts a grid's `camera:` cards before its
  other cards. Each group keeps the desktop's reading order (`area-cam-pages.ts` `camerasFirst`). The viewer, the editor's phone
  default and "חזור לאוטומטי" all use the setting (`LayoutOptions.phoneCamerasFirst`, which reads `DevicesPrefs.phoneCamsFirst`).
  A STORED phone layout (arranged by hand) is returned as it is and is never re-ordered. The cached view is rebuilt when the
  setting changes (`prepKey.camsFirst`).
- Paging (`devices-area.ts`, `area-cam-pages.ts` `phoneSlotPage`): moving the cameras up alone would not fit more of them on a page,
  because under the no-scroll rule the lighting card below them takes the same room. So, when a phone viewer sees the generated
  layout with the cameras first and the area is paged (more than 12 cameras), the camera pages hold cameras only. The other cards'
  rows are packed away. The other cards then get ONE page of their own, after the last camera page. The pager counts that page.
  The range text is hidden on it. Page Up, or a swipe back from the first page, wraps to it. With 12 cameras or fewer, nothing is
  paged: the phone stack simply has the cameras first, as the phone always did (it scrolls).
- The module's look is unchanged: same cards, same pager, same range text. No new style.

## Review fixes in the same files (REVIEW-2600B)

1. **MEDIUM, swipe on sliders** (`devices-area.ts` `onSwipeDown`, `area-cam-pages.ts` `swipeArms`): a swipe arms only when the
   press starts in a camera card (`[data-camera-card]`, including its picture's "open" button) or on the grid's empty space. It never
   arms when the path passes an `input` / `select` / `textarea` / `sw-toggle` / `sw-vslider` / `sw-zoom-surface` or a
   `[data-control]` element. Before, a 60 px touch drag on a brightness slider also turned the page.
2. **MEDIUM, hidden camera cards** (`devices-area.ts` render, `area-cam-pages.ts` `pagedCameras`): a viewer pages only the camera
   cards that are not hidden and not removed (`lay.drawnKeys`). A hidden card is not a slot and not a paged camera.
   `camMode`, the band range and "מצלמות a–b מתוך N" count only the shown ones. The editor still sees every card.
3. **MEDIUM, the trim** (`devices-area.ts` `trimCamPage`, `area-cam-pages.ts` `trimSlots` / `firstRowPx` / `pageOf`):
   - The trim takes only what the drawn slots can give up, never less than one full row of slots.
   - A shrink that did not lower the page's scroll height stops the trim until the page size changes.
   - There is no trim when long lists are set to scroll (`!lists.paged`).
   - The slot pages now store the first camera shown (`camAnchor`), not a page number. A new page size (rotation, the phone's address
     bar) keeps that camera in view.
4. **LOW, batch past MAX_ROW** (`area-cam-pages.ts` `placeBatch`): when the block under everything would start a card below row
   9000, the block goes to the first free band from the top. Before, the save got a 422.

## Tests (PC only, the runner is busy)

The tests ran on the workstation (Windows, Node 24.21.0, Python 3.12 venv). The fixture backend is
`frontend/tests/fixtures/devices_fake_ha.py`. Its layout store, validation and camera routes are real. Home Assistant and the media
stack are fake. Each server I started (2 fixture backends, 2 previews) was stopped afterwards.

| Check | Result |
| --- | --- |
| pytest (`SW_WIRE_STRICT=1`): `test_area_phone_cams_first_2600.py` (new, 9), `test_ui_settings.py`, `test_secfix_restore_validate_2520.py`, `test_secfix_restore_settings_2520.py`, `test_docs_settings_2550.py`, `test_area_cams_paging_2600.py` | **76 passed**, 0 failed (the repo's pytest options print the progress line and no summary line: 76 dots, no F or E) |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| `npm run typecheck` (tests + scripts) | exit 0 |
| `npm run lint` | exit 0 (`eslint src`) |
| `scripts/unused-exports.mjs --enforce` | exit 0, no export outside the baseline |
| design ratchet `scripts/design_ratchet.py` | no count above the baseline (px-literal 25504 vs 25509; everything else equal) |
| `vite build` | exit 0 |
| Unit: `unit-area-phone-cams-first-2600` (new), `unit-area-cams-paging-2600`, `unit-glass-scheme`, `unit-settings-index`, `unit-camwall-scale-2590`, `unit-camera-card` | 65 passed |
| Page spec `evidence-area-cams-paging-2600`, desktop + mobile, `--workers=1`, fixture backend | 7 passed, 7 skipped (each test runs in one project only) |

Phone results on the page spec (390 x 844, 128 cameras and one light):

| | Cameras a page | Pages | Overflow |
| --- | --- | --- | --- |
| Before (921b58940) | 1 | 128 | 0 px |
| After, setting on (default) | 2 | 65 (64 camera pages + the lighting page) | 0 px on a camera page and on the lighting page |
| After, setting off | 1 | 128 (no lighting page; the lighting card above the slots) | 0 px |
| After, a phone layout arranged by hand (lighting first), setting on | the lighting card stays above the slots | | 0 px |

Fail before / pass after:
- `unit-area-phone-cams-first-2600` on the base source fails to load (`camerasFirst` and the review helpers do not exist). It passes
  here. The source checks updated in `unit-area-cams-paging-2600` fail on the base for the same reason.
- `test_area_phone_cams_first_2600.py` on the base backend: 8 failed, 1 passed. The 1 that passed is "a valid archive value is
  restored": an unknown key was already restored as it was. All 9 pass here.
- Page spec on the base build (fixture backend of the base): "the phone with cameras first" FAILED (`more than one camera a page`:
  received 1). "finding 1: a touch drag on a brightness slider" FAILED: the slider drag turned the page to "2 / 128". Both pass here.
  On the branch the slider drag changed the brightness (59 -> 3), the page stayed at 1, and a swipe on a camera card turned the
  page. "Setting off" and "arranged by hand" pass on both builds, as they should (they guard the old behaviour).
- Findings 2, 3 and 7 are covered by unit cases (a hidden first card: every shown camera exactly once; the trim floor and the page
  anchor; a batch under a card at row 8990 lands at row 22 with no overlap). These helpers do not exist on the base.

## Not run / limits

- The release gate on the runner: NOT_RUN (busy). The full unit and evidence suites: NOT_RUN (only the files above). Tablet
  project: NOT_RUN.
- Real devices (lab NVR, go2rtc, Home Assistant): NOT_RUN. Nothing was touched.
- Findings 2, 3 and 7 have unit tests and source checks only, no page spec: no browser test hides a camera card, forces the overflow
  case, or drags a card to row 8990.
- The lighting page sits after the LAST camera page. With 128 cameras at 2 a page it is page 65. Page Up or a swipe back from page 1
  reaches it in one step. The pager's "previous" button is disabled on page 1 (`sw-pager` does not wrap), so the pager buttons alone
  need 64 steps.
- Per-area override: not added. The area editor has no per-area display options. Per area, a phone layout arranged by hand already
  sets its own order, and it is never re-ordered.
- Until the installation's settings arrive, the area screen uses the default (on). With the setting off, a phone can show the
  cameras-first order for a moment before the settings load.

## Compare page

`private/planning/area_phone_cams_2600_compare/index.html` (not in Git): before / after shots of the phone page, the lighting page,
the setting off, a phone layout arranged by hand, and the Settings switch on desktop and phone.

## Rollback

Revert the branch's commits. A stored `devices.phone_cameras_first` row then has no effect: nothing reads it, and a restore treats
it like any key the settings write does not know (restored as it is, then ignored). No migration.
