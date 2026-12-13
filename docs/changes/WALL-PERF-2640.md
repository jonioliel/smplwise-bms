# WALL-PERF-2640 - camera wall performance: no blur over live video, corner caps instead of a rounded clip, a decode-shortage watch, the wall makes room

Branch `pilot/WALL-PERF-2640` from `origin/release/2632-all` (`2d186436f`), worktree `C:\cloude\wt-wallperf-2640`. Target 2.64.0.
Evidence: the private note `private/planning/wall_perf_rootcause_2026-12-13.md` (raw captures stay in `private-evidence/`, nothing
copied). The measurements were read-only sessions on a real site's wall (31 sub streams, 704x576 H.264, 25 fps, a key frame every 2 s)
in Chrome 159 with hardware decoding on the development PC: no setting changed, nothing written to a device or to the video server.

## What was wrong

A 31-tile wall decoded 2-4 pictures a second per tile over WebRTC, with 3-4 key frame requests (PLI) a second per tile, while every
frame arrived (25 a second, no packet lost, no NACK). The earlier reading - "the PC cannot decode 31 streams" - is refuted: on the same
PC, minutes apart and under the same load (CPU 100 % busy from other work in every run), the same 31 streams as plain `<video>` tiles on
a blank page decoded 25.0 pictures a second each with no key frame request (three runs). The page itself was the cost.

One factor at a time on that blank page (31 direct WebRTC tiles, 30 s windows; per-tile median):

| Added to the blank page | decoded fps | PLI / s | GPU process, CPU cores |
| --- | --- | --- | --- |
| nothing (3 runs) | 25.0 / 25.0 / 25.0 | 0 | 0.97-0.99 |
| a text label over each picture | 24.6 | 0 | 1.05 |
| a breathing dot over each picture (opacity animation) | 24.5 | 0 | 1.08 |
| two scrim pills over each picture, no blur | 25.0 | 0 | 1.09 |
| the same two pills with `backdrop-filter: blur(6px)` | **8.3** | 2.0 | 1.37 |
| blurred glass panels beside the pictures (a rail and a side panel) | 25.1 | 0 | 1.05 |
| 20 hidden shimmer animations | 25.0 | 0 | 1.01 |
| rounded clip on the tile (`border-radius` + `overflow: hidden`) | 20.8 | 0.46 | 1.13 |
| rounded clip + shadow + `isolation` (the tile's own recipe; 2 runs) | 15.5 / 13.3 | 0.9 / 0.6 | 1.18-1.25 |
| `border-radius` on the `<video>` itself | 16.2 | 1.15 | 1.14 |
| square clip + four small corner caps painted over the picture | 24.6 | 0 | 1.06 |
| caps cut by a mask from a window-placed gradient (the shipped recipe), no shadow | 25.0 | 0 | 1.13 |
| unclipped rounded host + caps, no shadow | 24.2 | 0 | - |
| unclipped rounded host with the soft shadow + caps (2 recipes, 3 runs) | 15.9 / 16.1 / 15.9 | 0.6-0.9 | 1.15 |

On the product's wall page (same streams, CSS injected into the installed version; WebRTC tiles):

| Injected | decoded fps | PLI / s | WebRTC tiles |
| --- | --- | --- | --- |
| nothing (5 runs) | 2.0-4.0 | 3.0-3.6 | 21-30 |
| tile pills without blur (2 runs; and the lite tier: 9.7) | 9.8 / 12.1 | 1.6-1.9 | 11-31 |
| + square, shadowless tiles | 13.6 | 1.3 | 30 |
| + the chrome's glass (rail, side panel, floating pill) without blur (2 runs) | 22.8 / 24.8 | 0.26 / 0 | 30 / 17 |
| every blur, animation, radius and shadow off | 25.0 | 0 | 28 |

The glass chrome cost nothing on the blank-page bench and about 40 % on the real page; the difference is not explained (the real
panels are larger compositions). It is therefore switched off only when a device reports a shortage (below).

The mechanism: Chrome decodes video in its GPU process, the same process that composites the page. A `backdrop-filter` over a playing
picture makes the compositor draw that picture into an off-screen surface and blur it for every frame; a rounded clip around a playing
picture with anything drawn over it costs an off-screen pass per frame too. With 31 pictures the GPU process ran out (1.3-1.45 CPU cores
against 0.97 for the blank page, the GPU's video-decode engine at 5-11 % against 38 %), decoding fell behind, Chrome's WebRTC
hardware-decoder adapter dropped its queue (8 waiting frames) and refused frames until the next key frame, and a camera behind go2rtc
does not answer a key frame request - so a tile showed a burst of a few pictures every two seconds. The network and the video server were
never the limit (all frames received, nothing lost).

MSE is more sensitive to the page than WebRTC and is not cured by the page fix alone: 31 MSE tiles reached 20-24 fps on the blank page and 7-11 fps
on the wall with blur and animations off (14-15 with every radius, shadow and overlay off as well); the remaining gap is not attributed yet. The player's jump-to-live-edge rule is not the cause (22 fps with it on the blank page).

## What changed

1. **No `backdrop-filter` over the live picture** (`sw-live-player.ts` `.status`, `.vbadge`, `.subtag`, `.h265tag`; `sw-camera-tile.ts`
   `.abadge`). The pills keep their scrim fill (`--sw-video-scrim`), as the lite performance tier always drew them. The breathing live
   dot stays: measured free.
2. **Corner caps instead of a rounded clip on the wall's live tiles** (`sw-camera-tile.ts` `caps`, set by `live-wall`). Where a mouse
   is used (`(hover: hover) and (pointer: fine)` - the many-tile walls) the tile host keeps its radius and its selected / focus rings but does not
   clip, and drops its resting shadow (the shadow around a playing picture is the second half of the cost); the live picture is a plain rectangle and four small caps repaint what lies behind the tile over the picture's corners:
   `--sw-tile-backdrop`, declared by `sw-app` (`--sw-bg`) and by the skins that paint a canvas (bubble, domus, soft: `--sw-canvas`;
   crystal: its veil + artwork + canvas), placed by the window (`background-attachment: fixed`) exactly like the canvas itself; the
   full-wall mode sets it to the video ink. The look is the same rounded tile. Touch devices keep the real clip (few tiles; a
   window-placed background is not dependable on phones). Tiles outside the wall are unchanged.
3. **Decode-shortage watch in the player** (`video-policy.ts` `decodeHealth`, `mseStarved`, `edgeJumpsStarved`; `sw-live-player.ts`
   `startDecodeWatch`). A playing live WebRTC stream is sampled every 5 s (`getStats`, inbound video RTP): frames arrive (5 a second or
   more), under 70 % are decoded, a key frame request every 3 s or more often, no packet lost = `starved`; three such samples in a row
   and the player dispatches `player-decode` `{ state: 'starved', transport }`. A live MSE stream says the same when its playhead stands
   still while its buffer grew by 2 s or more, or when it was thrown to the live edge 3 times within 20 s. A hidden tab is not judged; a
   sample with packet loss is not judged (that is the network's matter).
4. **The wall makes room** (`wall-paging.ts` `shedLive`; `live-wall.ts` `onPlayerDecode`, `retryAllLive`). When a quarter of the page's
   live tiles (at least 2) say `starved` within 30 s:
   - first step, "plain": the live tiles lose rounding, caps and shadow (`lean` on `sw-camera-tile`; the selected and focus rings
     stay) and the chrome's glass turns solid while the wall is shown (`<html data-decode-lean>`, `design/css.ts`: the same solid
     twins as under reduced transparency). Every tile stays live;
   - said again after a 20 s settle: the page keeps two thirds of its live tiles (31 -> 20 -> 13 -> 8 -> 5 -> 4, never fewer than 4);
     the rest show their refreshing still, exactly as tiles beyond the live quota do. The wall's order decides who stays.
   - the technical line at the bottom of the wall's "עוד" menu says "המחשב הזה לא עומד בפענוח של כל המצלמות בעמוד: N חיות, השאר תמונות
     מתרעננות" with "נסה שוב את כולן" (English entries added). Leaving the wall resets everything.
   A device with room is never touched: the rounded tile and the glass chrome are the look wherever the device keeps up.

## Not changed, on purpose

- The glass chrome stays the default (owner's look); it turns solid only in the plain step.
- The camera screen, the kiosk wall (`kiosk-wall.ts`) and the home wall panel are not wired to the shedding (one to a few pictures;
  the player's blur removal applies to them too).
- MSE's live-edge policy, and the choice of transport on large walls.
- go2rtc: nothing. A `#keyframe=` style answer to PLI would shorten the recovery after a stall, not remove its cause.

## Tests

- `frontend/tests/unit-wall-perf-2640.spec.ts` (Node only, 10 tests): the measured signatures (the 3 fps wall, the milder 13 fps case,
  the healthy single tile and 12-tile wall), what is never judged (first sample, short span, restarted counter, a stream that barely
  arrives, packet loss), the MSE faces, and the shedding steps.
- `frontend/tests/evidence-wall-perf-2640.spec.ts` (built app, mocked API, a fake media stack whose decode CAPACITY is a number, 3 tests):
  12 live tiles on a device that decodes 9 - the caps and no blur over the picture, the plain step first (no caps, square, solid
  chrome), then 8 live + 4 refreshing stills, the note, and "נסה שוב" brings 12 back; a device with room is left alone; the same counters with packet loss take nothing off the wall. It does not prove a real
  browser's decoder - that is the site measurement above.

## Checks run (PC, at most 2 Playwright workers)

- `tsc --noEmit -p tsconfig.json` and `-p tsconfig.tests.json`: clean.
- `eslint` on the changed sources (player, tile, wall, wall-paging, video-policy, sw-app, design/css, design/skins, the English text): 0 errors.
- `node scripts/unused-exports.mjs --enforce`: OK (baseline unchanged). `py -3.12 scripts/design_ratchet.py`: no count above the baseline.
  `node scripts/i18n_missing_keys.mjs`: exit 0.
- Unit (`playwright.unit.config.ts`): `unit-wall-perf-2640` with `unit-nmc-video-2632`, `unit-camwall-followup-2631`,
  `unit-i18n-en-ratchet-2490`, `unit-design-tokens`, `unit-designtokens-297`, `unit-token-lint`, `unit-skincomp-297`,
  `unit-skinfound-297`, `unit-skin-qa-followup-2404`, `unit-arx-pending-tokens`, `unit-lookdev-house`: 85 passed.
- `vite build`: built; `bundle-budget.mjs --dir dist --enforce`: OK.
- Evidence, desktop project, built app: `evidence-wall-perf-2640`, `evidence-wall-live-cap`, `evidence-nmc-video-2632`,
  `evidence-camwall-scale-2590`, `evidence-video-transport-2400`, `evidence-webrtc-first`, `evidence-camwall-redesign-2630`,
  `evidence-wall`: 95 passed, 4 skipped (3 standing skips and the on-request screenshots), 0 failed.
- The look screenshots (`WALL_PERF_SHOTS`), desktop + mobile projects: 2 passed.
- NOT_RUN: the full frontend suite, tablet / mobile projects of the evidence specs, pixel specs and baselines, backend tests (no
  backend change), the release gate, any run of this build against a real site.

## Limits

- The fix itself was not measured on the real wall (a build cannot be installed there by this task); its effect was measured as the
  equivalent CSS injected into the installed version's wall, and on the blank-page bench.
- All measurements ran on a PC whose CPU was fully busy with other work; absolute capacity on an idle PC is higher. The comparisons are
  back to back under the same load.
- Pixel baselines: NOT_RUN (no runner). Tiles and the player draw their pills without the blur and the wall's live tiles carry
  corner caps, so baselines that show a pill over a picture or a live wall tile need a refresh on the runner before this boards a
  train. Before / after screenshots of the tile (desktop, phone) for the owner: `private-evidence/wall-perf-2026-12-13/look/`.
- The corner caps assume the tile lies directly on the app's canvas (the wall's grid does). A wall tile placed on another surface
  would show that canvas in its corners; `--sw-tile-backdrop` on the container corrects it.
