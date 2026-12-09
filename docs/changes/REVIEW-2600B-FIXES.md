# REVIEW-2600B-FIXES - three LOW findings of the 2.60.0 review (part b)

Branch `pilot/REVIEW-2600B-FIXES`, cut from `origin/release/2600-all` at `921b58940`. Target version: 2.60.
Source: `private/planning/review_2600b_fable.md`, findings 4, 5 and 6. `devices-area.ts` and `area-cam-pages.ts` are not touched (another
branch owns findings 1-3 and 7).

## 1. Finding 4 - one viewer turned the "WebRTC from outside" verdict for 24 hours

`smplwise_vms/backend/smplwise/services/webrtc_reach.py`

- Every counted ICE miss is stored with its viewer (`(when, viewer)`; the viewer is the socket's signed-in user, `None` counts as one
  unknown viewer). `Observed.view()` adds `ice_timeout_viewers`: the number of different viewers behind the misses in the 24-hour
  window, both channels together.
- `verdict()` answers `outside_failing` only when at least `FAILING_MIN_VIEWERS = 2` different viewers reported a miss in the window.
  Fewer keep `outside_ok` (steps `check_forward` only) with the new field `notes: ["single_viewer_ice_timeout"]`. An `observed` without
  `ice_timeout_viewers` counts as no viewer.
- The per-viewer 10-minute limit (`VIEWER_MISS_INTERVAL_S`, SEC-2600-LOW finding 9) is unchanged.
- Wire: `notes: list[str]` on `VideoServicesWebrtcReach`, `ice_timeout_viewers: int` on `VideoServicesWebrtcReachObserved`
  (`wire/video_services.py`); `frontend/src/api/generated/wire-video-services.ts` regenerated with `scripts/gen_wire_types.py`.
- Screen: `api/webrtc-reach.ts` carries the two fields; `fallbackText` appends "הדיווח הגיע מצופה אחד בלבד - זה לא מספיק כדי לקבוע
  שהשער לא מופנה." when the note is set (English in `i18n/lang/en/i18n/msg/api-video.ts`). The answer still names no viewer and no
  address.
- User guide: `docs/user-guide/he/72-operator-by-job_HE.md` (when "מבחוץ לא מתחבר" appears); `GUIDE_ALL_HE.html` rebuilt with
  `scripts/build_guide.py`.

## 2. Finding 5 - Tab could not reach the second action of the player's explanation sheet

`frontend/src/components/sw-player-pop.ts`, `frontend/src/components/sw-sheet.ts`

The Tab trap decided "focus is inside" with `contains()`, which does not see into a slotted component's own shadow root
(`sw-arrival-panel`'s buttons), so Tab from the first action jumped back to the close button. Both now use the shared
`focusWithin(this)` of `components/modal-stack.ts` (walks the active element through every shadow root); `sw-sheet` keeps
`sheet.contains(active)` in front of it.

## 3. Finding 6 - a long camera name made the server refuse the whole layout

`frontend/src/screens/devices-camera-card.ts`, `frontend/src/screens/devices-layout.ts`

- New `layoutTitle(name)` (exported with `LAYOUT_TITLE_MAX = 60`): C0 controls and DEL become spaces, the bidi controls the server
  refuses (U+202A-U+202E, U+2066-U+2069) are dropped, white space folds, the result is cut to 60 code points (never half a surrogate
  pair); null when nothing is left. The server's rule: `routers/device_layouts.py` `title` max_length 60 + `CONTROL_RE`.
- `toLayoutItem` uses it for its default title, so the single add (`onCameraPicked`) and "add many" (`onCamerasPicked`) both get it.
- The other place that builds a card title from a name: replacing the camera of an untitled card (`onCameraPicked` with a key,
  `title: it.title ?? layoutTitle(name)`). Other titles come from the user's own input (`maxlength="60"`) or a card type's label
  (`nextTitle`), not from a device name.

## 4. Tests (all on the workstation; the runner was busy)

| command | result |
|---|---|
| `SW_WIRE_STRICT=1 .venv\Scripts\python.exe -m pytest tests/test_webrtc_reach_2590.py` (backend) | 50 passed |
| `SW_WIRE_STRICT=1 ... pytest` webrtc_reach, video_services_2431, wire_consumption_2450, wire_routers_b/c/d/e, wire_calendar_2470, camera_discovery_api_2500, error_envelope_step0_2500, live_h265, device_layouts, camera_card (the wire tests run `gen_wire_types.py --check`) | 625 tests, 0 failures, 0 errors, 0 skipped (junit) |
| `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| `npm run typecheck` (tests + scripts) | exit 0 |
| `npm run lint` | exit 0 |
| `python scripts/design_ratchet.py` | exit 0; no metric above the baseline (px-literal 25504 < 25509) |
| `npx playwright test -c playwright.unit.config.ts tests/unit-review-2600b-fixes.spec.ts tests/unit-webrtc-reach-2590.spec.ts --workers=1` | 15 passed |
| the two finding-5 tests with the base `sw-player-pop.ts` / `sw-sheet.ts` put back temporarily | **2 failed** as expected: pop `close -> retry-direct -> close -> retry-direct`, sheet `two -> close -> one` never reached `two` again |
| related unit / player specs, `--workers=1`: review-2600b-fixes, webrtc-reach-2590, area-cams-paging-2600, camera-card-definition, modal-stack-2441, modal-stack-guard-2442, overlay-fade-2520, player-ha2612-2590, fix-fe2-2570, polish4-shared, dialog-toplayer-2381 | 91 passed, **1 failed**: `unit-fix-fe2-2570` "FE2-14" - `wire-health` and `wire-storage` are imported now but still on its NOT_IMPORTED baseline. Not caused by this branch (it touches neither family nor their importers); not re-run on the base |
| `npx playwright test -c playwright.unit.config.ts tests/unit-i18n-` (11 specs), `--workers=1` | 98 passed |

New tests:
- backend `test_webrtc_reach_2590.py`: one viewer (one miss, then the same viewer again after 10 minutes on the other channel) stays
  `outside_ok` with the note; two viewers (one per channel) give `outside_failing`; the window expiry (two viewers -> one with a note ->
  none without a note); the report carries `ice_timeout_viewers` and `notes` and no viewer id. `test_verdicts` and the two per-viewer
  tests updated for the new fields.
- frontend `unit-webrtc-reach-2590.spec.ts`: the single-viewer note in the fallback line.
- frontend `unit-review-2600b-fixes.spec.ts` (new; real components bundled with esbuild on a mocked page): the phone sheet of
  `sw-player-pop` with a real `sw-arrival-panel` - Tab `close -> retry-direct -> economy -> close -> ...` and Shift+Tab back; `sw-sheet`
  with a slotted shadow-root component; `layoutTitle` / `toLayoutItem` (70 Hebrew characters -> 60, 70 emoji -> 60 code points, tabs /
  newlines / BEL / DEL -> spaces, bidi controls dropped, empty -> null).

NOT_RUN: `evidence-webrtc-reach-2590.spec.ts` (needs a preview server; only its fixture got the two new fields); pixel / evidence
suites; the full backend suite; any live system.

## 5. Known limits and rollback

- A site with a single remote viewer whose port is really not forwarded now shows `outside_ok` with the note until a second viewer
  reports a miss; the fallback line still shows the count and says it was one viewer.
- Rollback: revert the commit. The wire change only adds fields.
