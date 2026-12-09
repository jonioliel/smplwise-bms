# PLAYER-MINIMAP-2600 - camera player: the mini-map takes a press in its corners; the demo's dead PTZ joystick is gone

Branch `pilot/PLAYER-MINIMAP-2600`, cut from `origin/pilot/PLAYER-HA2612-2600` (`42f641581`). Two owner-approved follow-ups to row
PLAYER-HA2612-2590 (its change note: `docs/changes/PLAYER-HA2612-2590.md`, "Open" - the mini-map press). Frontend only: no backend, wire,
migration, bridge or device change. Nothing is written to a camera, the NVR or go2rtc.

## Root cause of the mini-map press

The mini-map's press area (`.minimap` in `components/sw-zoom-surface.ts`) was also its drawn face: `border-radius: var(--sw-r-sm)` (12 px)
with `overflow: hidden`. Chromium hit-tests a rounded box by its curve, so a press a few pixels inside a corner (Playwright clicks 3 px in;
outside a 12 px curve from about 3.5 px in) was not the mini-map's and went to what lay under it: the `<video>` of the live player, the
demo screen's time stamp (`span.stamp`). The `::before` "finger-sized area" around the map was clipped away by the same `overflow: hidden`,
so it never widened the area either. Not a stacking problem: the mini-map (z-index 1) is painted and hit above both (a press in its middle
and in the stamp's overlap away from the corner was the mini-map's; measured with `elementsFromPoint`).

The demo's own labels made it visible: in a right-to-left page the mini-map sits at the bottom-left (the page's inline end) - exactly where
the time stamp is (`direction: ltr`, so its inline start is the physical left). The stamp lay under the map, its last digits sticking out.
In a left-to-right page the quality label (`z-index: 2`) would sit over the map's corner.

## What changed

| Area | Change | Files |
|---|---|---|
| Mini-map press area | `.minimap` is now only the press area - square, unclipped, with the finger-sized `::before` margin (a press there goes to the nearest edge; `minimapJump` clamps). The drawn, rounded, clipped map is a new inner `.face` (`pointer-events: none`). Same size, place, look and only-while-zoomed behaviour; not moved to the top corner. | `frontend/src/components/sw-zoom-surface.ts` |
| Demo corner labels | The time stamp and the quality label are words, never press targets (`pointer-events: none`). While zoomed (`.video.zoomed`), the label in the mini-map's corner - the stamp in a right-to-left page, the quality in a left-to-right one (`:dir()`) - steps up above the map (token arithmetic of the map's size, phone size under 37.4375em), 180 ms, none under reduced motion. | `frontend/src/screens/live-camera.ts`, `frontend/src/screens/live-camera-css.ts` |
| Demo PTZ joystick | Removed from the demo camera screen (four arrows that moved nothing), with its `.ptz` / `.joy` styles. The camera screen of a real installation never drew a PTZ control: PTZ there is the device's capability badge only (`renderCaps`, untouched). The demo's PTZ mode chips (saved positions / auto tracking / patrol) stay - see Open. | `frontend/src/screens/live-camera.ts`, `frontend/src/screens/live-camera-css.ts` |
| Tests | Row page spec: a new block - the four corners (3 px inside) of the mini-map on the live player and on the demo camera, each must move the frame to that corner (a locator click fails, naming the element, if anything else would take the press); on the demo, the stamp and the quality label do not overlap the zoomed mini-map; the demo PTZ camera (`cam-4`) draws no joystick. Desktop, tablet and phone. | `frontend/tests/evidence-player-ha2612-2590.spec.ts` |

The English pack entry `'בקרת PTZ'` (`i18n/lang/en/i18n/msg/live.ts`) is now unused; left in place (the packs are generated).

## Tests

All on the PC (the runner was busy), Windows, Chromium of the repo's Playwright, against the Vite dev server (`vite --port 5191`, demo
mode; the mocked-backend tests route `/api/v1/**` themselves), `--workers=1`.

| Check | Code | Result |
|---|---|---|
| New block `PLAYER-MINIMAP-2600` (3 tests x desktop / tablet / phone) - fail-before | base `42f641581` (spec only) | 9 failed of 9: live player - `<video> ... intercepts pointer events` at the bottom-right corner; demo - `<span class="stamp"> ... intercepts pointer events`; PTZ - `.joy, .ptz` count 2 |
| `evidence-player-ha2612-2590.spec.ts` whole file, 3 projects | branch | 36 passed, 24 skipped (by design: per-size skips and the `SW_SHOTS` compare captures), 0 failed - including the row's own "the mini-map jumps" test (failed on desktop and tablet at the row) |
| `tsc --noEmit -p tsconfig.json` | branch | exit 0 |
| `npm run typecheck` (tests + scripts) | branch | exit 0 |
| eslint on the changed source files | branch | 0 errors (the spec file is outside the lint config) |
| `scripts/design_ratchet.py` | base / branch | no count above the baseline; px-literal 25510 -> 25492 (the joystick's px), all other counts equal (colour 1984, scroll-container 13). Baseline not lowered here. |
| 13 related unit specs, desktop project: `unit-player-ha2612-2590`, `unit-video-2403`, `unit-live-camera-switch`, `unit-honest-states-2540`, `unit-fix-video-2570`, `unit-fe-nits-2442`, `unit-evidence-cameras-2412`, `unit-dark-polish-beds`, `unit-medium-rest-2540`, `unit-tickets-gate-295`, `unit-i18n-lang-packs-2443`, `unit-i18n-en-ratchet-2490`, `unit-i18n-core` | branch | 125 passed, 0 failed |

Compare captures (before = base, after = branch; desktop and phone, reduced motion), with the element that a press 3 px inside the
mini-map's bottom-right corner reaches (before: `span.stamp`; after: `div.minimap`):
`private/planning/player_minimap_2600_compare/index.html` (private, not in the repository).

NOT_RUN: the Linux pixel baselines (the demo camera screen of a PTZ camera lost its joystick and a zoomed demo screen moves a label: any
Linux baseline of those differs and must be refreshed on the runner); the full release gate; the runner; a real browser on a real
installation (the live player was tested with the mocked backend and the drawn video only); a left-to-right page (the `:dir(ltr)` lift of
the quality label is not covered by a test - the specs run in the Hebrew shell).

## Open

- The demo's PTZ mode chips (saved positions, auto tracking, patrol) only change which chip is selected: also dead demo controls. Not in
  this row's scope (the owner asked for the joystick); a candidate for the same removal.

## Rollback

Revert the branch's commit: the mini-map returns to one rounded press area, the demo labels and the joystick return. No data, setting or
migration is involved.
