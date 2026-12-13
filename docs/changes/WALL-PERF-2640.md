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

1. **No `backdrop-filter` over the live picture** (`sw-live-player.ts` `.status`, `.vbadge`, `.subtag`, `.h265tag`). The pills keep
   their scrim fill (`--sw-video-scrim`), as the lite performance tier always drew them. The breathing live dot stays: measured free.
   This applies on every screen that shows a player (camera screen, kiosk wall, home wall panel, overview, device camera card,
   incidents). The tile's still badge (`.abadge`) sits over a still, never over the playing picture, and keeps its blur.
2. **The wall's live tiles: no shadow, and corner caps instead of a rounded clip** (`sw-camera-tile.ts` `flat`, `caps`, set by
   `live-wall`; both only where a mouse is used - `(hover: hover) and (pointer: fine)`, the many-tile walls - and only on a tile
   that really draws a player, `data-real="live"`):
   - `flat` (every wall tile): no resting and no hover shadow around the playing picture (the shadow alone costs as much as the clip);
   - `caps` (grid, focus and full-wall modes): the host keeps its radius but does not clip; the live picture is a plain rectangle and
     four small caps repaint what lies behind the tile over the picture's corners - `--sw-tile-backdrop`, declared by `sw-app`
     (`--sw-bg`) and by the skins that paint a canvas (bubble, domus, soft: `--sw-canvas`; crystal: its veil + artwork + canvas),
     placed by the window (`background-attachment: fixed`) exactly like the canvas itself; the full-wall mode sets it to the video
     ink. The radius is `--ct-r` where the container gives one (the focus tile: `--sw-r-lg`), else `--sw-r-md`;
   - the selected / focus rings are drawn above the caps (`::after`, z-index 4), so their arcs are complete; the soft shadow that
     used to accompany a ring is not drawn around a playing picture;
   - a caps tile does not move on hover or press (`transform: none`): any transform, `translateY(0)` included, turns a
     window-placed background into a local one and the caps would show the wrong part of the canvas. The hover cue is a 1 px
     hairline inside the tile (`--sw-border-strong`) instead of the lift and its shadow;
   - the floors mode: tiles lie on a band's surface (`--sw-surface-3`), not on the canvas, so band tiles get no caps - they keep
     the real rounded clip (measured 20.8 of 25 against 24-25 with caps) and lose only the shadow.
   Touch devices keep the real clip and the shadow (few tiles; a window-placed background is not dependable on phones). Tiles
   outside the wall are unchanged apart from item 1.
3. **Decode-shortage watch in the player** (`video-policy.ts` `decodeHealth`, `streakStep`, `mseHealth`, `mseShare`, `aheadInRange`,
   `mseFreezeStarved`; `sw-live-player.ts` `startDecodeWatch`). One watch per connection, sampled every 5 s; three starved samples
   IN A ROW dispatch `player-decode` `{ state: 'starved', transport, share }` (`share` = the part of its frames the stream turned
   into pictures), and again every further three while it lasts. Any other sample - healthy, not judged, lossy - starts the row
   again.
   - WebRTC (`getStats`, inbound video RTP): frames arrive (5 a second or more), under 70 % are decoded, a key frame request every
     3 s or more often = `starved`. Packet loss in the window (`packetsLost` changed in either direction, or a NACK) = `loss`: not
     judged, and the window after it is not counted either (the decoder is still waiting for the key frame the loss cost it).
   - MSE (`video.getVideoPlaybackQuality()` and the playhead against its buffer): the measure is the part of real time's pictures
     that reached the screen - (frames not dropped / frames) x (media seconds played / seconds passed; our own jumps to the live
     edge are not playing) - and under 70 %, the same line as WebRTC, is `starved`. A slow playhead counts only with data in hand:
     at least 0.3 s ahead of it IN THE SAME BUFFERED RANGE when the window began, and the playhead never seen out of data in the
     window (under 0.25 s ahead at a `waiting` event or on a poll). Edge jumps are only seconds that were not played. A network
     stall is not judged; a stall then a burst is not (out of data, then a jump: that window is not judged at all, a seek discards
     frames on its own; afterwards the playhead runs at real time); a hole in the buffered ranges (a camera timestamp jump)
     leaves nothing ahead in the same range, so it is the stream's matter.
   - The frozen-MSE watch (VIDEO-TRANSPORT-2400, reconnects after 8 s) says `starved` before it reconnects only when the data ahead
     of the still playhead, in its own range, grew on three polls in a row and is at least 1 s.
   - A hidden tab is never judged and its jumps are not counted. A `playing` event that fires again (after our own seek, after a
     stall) does not restart the watch; a sample in flight when the watch is replaced is dropped. The log line is written at most
     once a minute per player.
4. **The wall makes room, and finds its way back** (`wall-paging.ts` `DecodeShortage`, `wallWide`, `shedLive`, `shortageKey`;
   `live-wall.ts` `onPlayerDecode`, `retryAllLive`, `shedNote`). The decisions are a pure class; the wall applies them.
   - **Wall-wide only.** A step needs at least half of the counted live tiles (3 at least) starved within 30 s. The page is weighed
     once every starved tile had its turn to speak (16 s after the first report, or at once when all of them did).
   - **Steps down**, 20 s apart: first "plain" - the live tiles lose rounding, caps and shadow (`lean`; the rings stay, square), the
     focus frame too, and the chrome's glass turns solid while the wall is shown (`<html data-decode-lean>`, `design/css.ts`: every
     blur token `none`, the glass fills `--sw-nav-glass` / `--sw-perf-glass-bg` = `--sw-surface-solid`, all `!important` so a
     custom palette's inline tokens do not keep the blur). Then two thirds of the live tiles (31 -> 20 -> 13 -> 8 -> 5 -> 4, never
     fewer than 4); the rest show their refreshing still, exactly as tiles beyond the live quota do.
   - **No progress, no more steps.** After tiles were taken off, the starved share must be smaller or the tiles must decode a
     larger part of their frames (+0.05). If neither, capacity was not the trouble (streams this browser decodes only key frames
     of, on every tile): that step is given back and nothing further is taken; a recovery wait later the look steps back too and
     the page is weighed afresh, each round with a longer wait. The plain look itself is not weighed this way.
   - **A small stable set is the stream's own trouble.** A tile that reports three rounds in a row while the page is not short is
     marked: its quality chip takes the warning tone with "הזרם הזה לא מפוענח היטב במכשיר הזה", it is no longer counted, nothing
     is shed, one log line. The mark goes after a quiet minute.
   - **The way back.** After 3 minutes with no report from a counted tile the page takes one step up (live tiles first, in the
     order they were taken; the look last). A shortage that returns after a step up doubles the wait: 6, 12, 24, 30 minutes (the
     cap).
   - **Reset.** The state belongs to one page of one layout in one mode: another page, tile count, wall mode, full-wall mode or
     camera set (`shortageKey`: mode, full, the page's camera ids sorted) starts fresh; a camera going offline and back does not.
     Leaving the wall clears everything.
   - **The note** at the bottom of the wall's "עוד" menu, for the plain step too: "במכשיר הזה אין די כוח פענוח לעמוד הזה: האריחים
     מוצגים במראה פשוט", or with fewer tiles "במכשיר הזה אין די כוח פענוח לכל המצלמות בעמוד: N חיות, השאר תמונות מתרעננות" - N
     is the number really playing on the page, and the fewer-tiles wording shows only while the page has more cameras than the
     ceiling. "נסה שוב את כולן" is a button; it clears the ceiling AND the plain look, closes the menu and returns the focus to
     the "עוד" key. English entries added.
   A device with room is never touched: the rounded tile and the glass chrome are the look wherever the device keeps up.

## Review 13.12 (Fable, 4 HIGH / 8 MEDIUM / 8 LOW) and what was done

| Finding | Done |
| --- | --- |
| H1 one-way ratchet | recovery after 3 quiet minutes with back-off to 30; reset on page / layout / mode / camera set; retry clears both; the plain step has the note and the retry |
| H2 per-stream failure read as the device | wall-wide threshold (half, min 3), weighed after a full round; a step that did not help is given back and escalation stops; a stable small set is marked, not shed |
| H3 MSE signal | `getVideoPlaybackQuality` (dropped / total) x the playing rate with data in hand, over 3 samples in a row; edge jumps are only unplayed seconds and are not cleared by a re-fired `playing`; nothing counted while hidden; a stall-then-burst is not judged. Seen firing in real Chrome on the real wall (below) |
| H4 floors mode corners | band tiles use the real clip (no caps), no shadow |
| M1 rings under the caps | rings on `::after` above the caps |
| M2 transform breaks the caps | no hover / press transform on a caps tile |
| M3 unknown camera in the live set | the caps / flat / lean rules follow `data-real="live"` (what is drawn) |
| M4 streak and loss | a not-judged sample breaks the row; loss (either direction, or NACK) is not judged and spoils the next window |
| M5 buffered gap | only data ahead in the playhead's own range counts |
| M6 glass not solid | all blur tokens off, glass fills solid, `!important` over inline palette tokens |
| M7 wrong count | the real live count; the fewer-tiles wording only while it applies |
| M8 focus tile radius | `--ct-r` set to `--sw-r-lg` on the focus tile; the focus frame is square and shadowless in the plain step |
| L1 hover shadow | decided: no shadow around a playing wall picture, hover included; a hairline is the cue (documented above) |
| L2 doubled watch | a per-watch token, checked after the await |
| L3 log every 15 s | once a minute per player |
| L4 retry link | a `<button>`; the menu closes and the focus returns to its key |
| L5 wording | "במכשיר הזה" / "This device" |
| L7 still badge blur | restored (it is never over the playing picture) |

Left as they are, on purpose:
- L6 the wall relearns on every return and on every page (the reset above is the lead's decision). A device that is short pays
  about 20 s for the plain step and about 30 s more for the first shed on each page it opens.
- L8 the caps' window-placed backgrounds repaint when the wall's container scrolls (mouse devices; the wall pages instead of
  scrolling, so this is the list view beside it at most). Not measured.
- A skin that paints its rail or panel from a literal of its own keeps that fill in the plain step, without the blur.
- The focus frame keeps its shadow around the one large picture outside the plain step (one tile; measured cost is per tile).
- A browser without `pliCount` (WebRTC) is never judged; one without `getVideoPlaybackQuality` (MSE) is judged by the playhead alone.
- A slow decoder that drops frames without asking for key frames (decoded = received, `framesDropped` grows) is not the measured
  Chrome behaviour and is not detected over WebRTC.
- Forced colours and zoom / devicePixelRatio seams of the caps: not rendered, NOT_RUN.

## Not changed, on purpose

- The glass chrome stays the default (owner's look); it turns solid only in the plain step.
- The camera screen, the kiosk wall (`kiosk-wall.ts`) and the home wall panel are not wired to the shedding (one to a few pictures;
  the player's blur removal applies to them too).
- MSE's live-edge policy, and the choice of transport on large walls.
- go2rtc: nothing. A `#keyframe=` style answer to PLI would shorten the recovery after a stall, not remove its cause.

## The built branch on the real wall (13.12, after the review)

The UI files of this branch's build were served to the browser from the workstation (the document, scripts, styles, fonts); every
API call, live socket and snapshot went to the site's installed back end, through the same read-only viewer session as the earlier
measurements. Nothing was installed, written or changed at the site. Same PC, CPU 100 % busy from other work in every run, free RAM
1.2-5 GB, 31 sub streams of one recorder, Chrome 159, hardware decoding on every tile. Per-tile median over 10 s buckets.

| Run | at open | after the plain step | after 31 -> 20 |
| --- | --- | --- | --- |
| installed version, WebRTC (control, back to back) | 3.3-4.8 fps, 3.0-3.4 PLI/s, for the whole 100 s | - | - |
| branch build, WebRTC, run 1 (31 WebRTC) | 11.3-12.8 fps, 2.0 PLI/s | 17.7-23.8 fps, 0 PLI (the step came about 35 s after the tiles began to play) | not needed |
| branch build, WebRTC, run 2 (27 WebRTC + 4 MSE, free RAM 1.1-2 GB) | 6.3-7.5 fps, 2.8-3.4 PLI/s | 10.5-13.5 fps, 1.8-2.2 PLI/s | 22.1-26.4 fps, 0 PLI; the MSE tiles 18-24 (shed 41 s after the plain step) |
| branch build, WebRTC, run 3 (26 WebRTC + 5 MSE, free RAM 1.2 GB) | 9.1-10.5 fps, 2.2 PLI/s | 22.6-25.8 fps, 0 PLI, from about 25 s after the step; the 5 MSE tiles stayed at 0-6 fps and were marked "their own stream" | not taken (fewer than half starved) |
| installed version, forced MSE (control) | 0 fps; the tiles failed one after another | - | - |
| branch build, forced MSE, first MSE rule | 1.1-3.5 fps | 8.0-15.8 fps from about 25 s after the step; only a minority still reported, so no further step | - |
| branch build, forced MSE, final MSE rule | 0-1.6 fps | (27 s) | 24.2-24.8 fps on 20 tiles, 11 refreshing stills, steady for 150 s |

What this shows: the build does on the real wall what the injected CSS predicted (2-4 -> 11-13 at open -> 18-25 after the plain
step); the steps happen on their own in real Chrome over both transports; the MSE measure fires in a real browser (the first MSE
rule - 30 % dropped OR a slow playhead - sat exactly on the plain step's 30 % dropped at 0.73 of real time and only a minority
reported; the final rule multiplies the two, and the wall then took the step that brought 24 pictures a second).

Known from run 3: on a mixed wall the WebRTC tiles recover with the plain step while a few MSE tiles stay starved. Under the
wall-wide rule alone they were a small stable set and were marked per stream, though the cause was the device. Answered by the
MSE-group rule below.

### The MSE group (lead, 13.12, second addition)

`DecodeShortage.report` now also takes the live tiles that play over MSE right now (and whether each could play over WebRTC).
When the page is NOT short as a whole but its MSE tiles are - at least 3 MSE tiles and two thirds of them starved inside the
window (`mseGroupWide`) - that is this device's MSE path, not those cameras, and nothing is marked per stream:

1. The starved MSE tiles that can are asked to play over WebRTC (`sw-live-player.moveToWebrtc()`: a fresh connection from the
   top of the plan, skipping the remembered working step; a WebRTC miss falls back to MSE the usual way). "Can" = the wall's
   transport is not an explicit MSE, this tab does not remember WebRTC as unreachable, and the camera's own plan starts on WebRTC
   (not an H.265 stream this browser plays over MSE only). There is no separate WebRTC quota on the wall; the page's live cap
   is unchanged by a move. Nothing is shown for this step (no note: nothing was taken).
2. A tile that was asked and is starved again - back on MSE or over WebRTC - or that cannot move, becomes a refreshing still
   (`DecodeShortage.still`; `reallocate` gives it no live slot). The WebRTC tiles and the healthy MSE tiles stay live.
3. The same note in the menu (the real number of live tiles), the same retry, way back (3 quiet minutes, the stills play again and
   may be asked to move once more) and back-off (a relapse doubles the wait up to 30 minutes); a page / layout / mode / camera-set
   change resets it.

A wall-wide shortage is weighed first (a page whose every tile is on MSE takes the plain look and the two-thirds steps as before).
One bad MSE stream among healthy MSE tiles, fewer than two thirds, or fewer than 3 MSE tiles are still the stream's own matter.

After this addition, on the real wall (same read-only way): forced MSE - plain step at 57 s, 31 -> 20 at 102 s, then 24.4 fps
steady (as before; that is the wall-wide path). WebRTC wall, run 4 - all 31 tiles came up on WebRTC, 9-14 fps at open, plain
step at 56 s, then 24.0-25.8 fps on all 31 with 0 PLI for 130 s. Run 5 was disturbed: twice (at about 61 s and 120 s) every
stream of the page dropped at once and the page's camera count moved 31 -> 29 -> 28 -> 31, so the shortage state was reset each
time (as it should on a camera-set change); the cause was not established (nothing on this side reloads streams; the page was
not reloaded). It ended as a mixed wall, 26 WebRTC + 5 MSE: all were starved, the plain step was taken, and both kinds recovered
(WebRTC 24-25, MSE 14-24.5 fps). So the MSE-group steps themselves did NOT fire on the real wall in these runs: they are covered
by unit tests only.

Not measured on the real wall: the way back (3 minutes; the sessions were kept short), the floors and focus modes, a second
viewing device, an idle PC.

## Tests

- `frontend/tests/unit-wall-perf-2640.spec.ts` (Node only, 58 tests; the re-review added or rewrote the tests for N1-N6, N9, N12 and N15 - see that section): the measured WebRTC signatures and what is never judged;
  loss as its own answer (lost up, lost down, NACK); the row of three (a not-judged sample breaks it, the window after a loss is not
  counted); the MSE measure with the real wall's numbers, the crawl with data in hand, edge jumps as unplayed seconds, a stall then
  a burst, a link that stalls and bursts in every window, a buffered gap, hidden / paused / first / short, no frame statistics, the
  frozen-picture rule; `wallWide` and `shedLive`; `DecodeShortage` - every tile starved, half after a full round, 15 of 31 never
  moves the page and is marked, two broken streams on a 6-tile wall, a mark that goes quiet, fewer than 3 tiles; a real shortage
  down to the floor, the settle, a step that did not help is given back and the page is weighed afresh later, progress by a smaller
  share; the way back (3 minutes, the order, a report restarts the wait), the back-off 6 / 12 / 24 / 30 / 30, retry clears both,
  reset clears everything, and what the state's key follows. The MSE group (12 tests): the two-thirds-of-three threshold; 5 MSE
  tiles of 31 all starved are asked to move and never marked; the move did not help -> stills, WebRTC tiles untouched; a moved
  tile that is healthy leaves the group; tiles that cannot move -> stills at once; a mix of both; 3 of 5 and ONE bad MSE stream
  among healthy MSE tiles stay per stream; two MSE tiles are no group; wall-wide is weighed first; the way back, the doubled
  wait, retry and reset; a later wall-wide shortage of the rest.
- `frontend/tests/evidence-wall-perf-2640.spec.ts` (built app, mocked API, a fake media stack whose decode CAPACITY is a number and
  which can carry streams that are starved whatever the load; 6 tests + the on-request screenshots):
  1. 12 live tiles on a device that decodes 9: caps on 12 playing tiles and no blur over the picture (counted over 12 tiles - the
     first version of this check looked in the wrong tree and counted nothing); a hovered tile does not move and has no shadow, its
     hairline shows; the keyboard focus ring is above the caps; the plain step (square, no caps, every blur token `none` and the
     glass fills solid even with a palette's inline blur tokens set); the plain note and its button; then 8 live + 4 stills; the
     note with the real number; retry brings 12 back, clears the plain look, closes the menu and returns the focus to its key.
  2. The way back: 3 quiet minutes after the step and 12 play again on their own, the plain look still on (a 4-minute test).
  3. Another wall mode starts fresh (the plain look is gone at once); the focus tile's caps follow its larger radius.
  4. Two streams starved on their own on a 12-tile wall with room: nothing shed, no plain look, both marked; the chip's tone and words.
  5. A device with room is left alone; an unknown camera in the live set keeps its rounded card with no caps; band tiles of the
     floors mode have no caps, the real clip and no shadow.
  6. The same counters with packet loss take nothing off the wall.
  It does not prove a real browser's decoder - that is the site measurement above. MSE has no fake stack here: unit tests and the
  real wall only.

## Checks run (workstation, 2026-12-13, on the final code of this commit)

| Check | Result |
| --- | --- |
| `tsc --noEmit -p tsconfig.tests.json` (sources and tests) | exit 0 |
| eslint on the changed sources | exit 0 |
| `scripts/unused-exports.mjs --enforce` | exit 0 |
| `scripts/design_ratchet.py` | exit 0 |
| `scripts/i18n_missing_keys.mjs` | exit 0 |
| unit, 12 files (this card's, nmc-video-2632, camwall-followup-2631, i18n-en-ratchet-2490, the token / skin lints, arx-pending-tokens, lookdev-house), 2 workers | 111 passed, 1 failed: `unit-arx-pending-tokens` test 1 failed in `page.addScriptTag` while the PC had under 1 GB free; not touched by this change; run again alone: 3 passed |
| `vite build` + `scripts/bundle-budget.mjs --enforce` | exit 0 |
| evidence, desktop project, 2 workers: wall-perf-2640, wall-live-cap, nmc-video-2632, camwall-scale-2590, video-transport-2400, webrtc-first, camwall-redesign-2630, wall | 98 passed, 4 skipped (by the specs' own rules), 0 failed |
| look screenshots, desktop + mobile (`WALL_PERF_SHOTS`) | 2 passed; before / after viewed side by side: same rounded tiles; the only visible difference is the soft shadow under a playing tile |

After the MSE-group addition (same day, on the final code of the commit that carries it): this card's unit spec 49 passed;
eslint on the five changed sources exit 0; `unused-exports --enforce` exit 0; `vite build` + bundle budget exit 0; the 8 wall
evidence specs on the desktop project, 2 workers: 98 passed, 4 skipped, 0 failed; `tsc --noEmit -p tsconfig.tests.json` exit 0.
The other 11 unit files, the design ratchet, the i18n key check and the look screenshots were not run again (no file of theirs
changed).

NOT_RUN: pixel baselines (not refreshed on the workstation by rule); the full frontend suite; the tablet and mobile projects of the
evidence specs; back-end tests (no back-end change); the release gate; an MSE end-to-end test with fake media.

Correction to the first round: its "before" screenshots were not the old recipe - the test changed the tiles through a page query
that does not cross the app's shadow root, so nothing was changed and before = after. Fixed (the recipe now runs on the located
tiles and the test asserts that 12 were changed) and the pictures were retaken.

## Pixel baselines that may move (refresh on the runner, not here)

A playing wall tile has no soft shadow and draws its corners with caps; label chips over live video have no blur; the wall's
"more" menu note changed. Stills, phone tiles and cards outside the wall are unchanged, so most of these should not move at all:
`pixel-wall-followups-2390`, `pixel-wall-plan`, `pixel-skin-qa-2403`, `pixel-skin-qa-followup-2404`, `pixel-medium-rest-2540`,
`pixel-home-fb-2431`, `pixel-home-next-2500`, `home-perms-warn-2550`, `pixel-wiskey-station-media`, `pixel-wiskey-talk-dial-2382`;
worth a look as well: `pixel-audit30g-video`, `pixel-frigate-f2b-2405`, `pixel-home-auditfix-2437`, `pixel-home-gaps-2436`,
`pixel-shades-home-2590`.

## Limits

- The workstation was saturated in every run (CPU 100 %, 1-5 GB free); the real-wall numbers are from that state only.
- Heavy jobs ran in the lead's priority slot, one at a time, never beside a probe. One `tsc` run earlier in this round was started
  outside the limiter by mistake.
- The MSE-group rule has no end-to-end test: the evidence spec's fake media stack is WebRTC only, and the rule did not fire on
  the real wall in the runs made. Unit tests only.
- Differences from the lead's wording: the "last step did not help" rule is applied after a shed step only (the plain step is not
  weighed - on the real wall it needs 25 s to show) and progress is judged by the starved part OR the decoded share; a shed step
  that did not help is given back.

## Re-review 13.12 (Fable, 4b46f5824..fa52815fd: no CRITICAL / HIGH, 6 MEDIUM, 9 LOW) and what was done

Where this section differs from the text above (the way back, "did not help", the state's key, the wording), this section is
what the code does.

| Finding | Lead decision | Done |
| --- | --- | --- |
| N1 the way back gave the plain look back and probed it for ever | never within a page visit | `tick` gives back tiles and MSE stills only; the look returns with another page / layout / mode, a reload, or the note's key |
| N2 "did not help" assumed a slope | two steps in a row; judge by the pictures decoded in all | progress = fewer tiles complain OR the page decodes at least 80 % of what it did before a third of the tiles went (`TOTAL_HOLD`, in tiles' worth; a quiet tile counts as one). Two steps in a row without it (`IDLE_STEPS`) are both given back |
| N3 hidden time counted as quiet | quietSince = now on return | `DecodeShortage.resume`; the wall calls it when a tick arrives after a gap of more than three poll periods (the poller does not run while hidden), before the tick |
| N4 group membership from the instant's transport | use `detail.transport` | each complaint keeps the transport it came over and whether the tile could move; a tile that said so over MSE inside the window belongs to the group while it reconnects |
| N5 `canMoveToWebrtc` looked at the plan's first step | the real chain and the served codec | the chain `reconnect()` would walk (H.265 order, then main first when sub is remembered dead); in a browser without H.265 over WebRTC a move needs proof of H.264: refused for an H.265 stream being played, a stream the server replaced (other profile / transcode), and an unknown codec not proven H.264 by the stream being served on the same profile |
| N6 any camera-set change reset everything | keep at 80 % in common | `shortageCarries` (same mode, full flag and layout choice, at least 80 % of the larger set in common) -> `reclamp` (forgets the cameras that left; drops a ceiling the page no longer reaches); anything else resets |
| N7 notch in the focus frame's shadow | drop the shadow | no shadow on the focus frame while its tile plays (`.focus[data-live]`) |
| N8 an MSE still freed its slot | keep it reserved | the live cap is lowered by the stills held |
| N9 doubled wait never relaxed | after 30 clean minutes | `RELAX_MS`: with nothing left to give back, `recovered` and the wait return to 3 minutes |
| N10 the whole group reconnected at once | space the moves | 150 ms apart |
| N11 per-stream sentence needs a mouse | reachable on touch | the marked cameras are named in the "more" menu ("לא מוצגות חלק במכשיר הזה: ..."), also when nothing else is shown there |
| N12 a page that never fits cycled | settle | after the give-back the page stays (`stalled`): nothing taken, nothing given, until the note's key or another page. Steps that did help before the two are kept (the best level reached) |
| N13 `webrtcFirst` left set on the remote path | clear | cleared at the top of `buildChain` |
| N14 no press feedback on caps tiles | no transform | a 2 px inner hairline while pressed |
| N15 stale complaint after a transport switch | drop | `DecodeShortage.played` on `player-status` `playing`: a complaint made over the other transport is dropped |
| wording | plainer | "המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: ..." (both notes); the chip: "המצלמה הזו לא מוצגת חלק במכשיר הזה" |

Limit of N2, stated plainly: a device on a pure cliff that needs 8 tiles or fewer - where 31 -> 20 AND 20 -> 13 change nothing
at all, per tile or in the number complaining - reads as "not capacity" and settles at 31 with the plain look. Any response on
either step (the total held, or fewer tiles complaining) keeps it going down; a device that needs 13 always gets there.

Real wall after the re-review fixes (read-only, as before; the workstation was at 0.6-1.9 GB free memory and 100 % CPU). Three
long passes were tried to watch the plain look held past the 3-minute wait. One was cut by this session's own 300 s wrapper
limit and one ended with the probe process failing; neither left data. The third (run 7) completed, disturbed: no tile came up
over WebRTC (31 on MSE), plain step at 86 s, 31 -> 20 at 120 s, then every stream of the page stopped for about 70 s while the
PC's free memory jumped from 0.8 to 4.5 GB - a process of the test browser going away under memory pressure is the likely cause
(the same shape as run 5; not verified) - then 20 tiles at 14-15 fps, 20 -> 13 at 243 s, and 13 tiles at 19-24 fps. The plain
look was still on at the end, 214 s after it was taken, but that stretch was not quiet, so N1 on the real wall is NOT confirmed
by a clean run; it rests on the unit test and the 4.5-minute evidence test. Nothing in that run contradicts the earlier ones:
the steps were taken in order and ended at a level that plays.

Checks on the final code of the re-review commit (workstation, 13.12, the priority slot, one job at a time): this card's unit
spec 58 passed; `unit-i18n-en-ratchet-2490` + `unit-token-lint` + `unit-design-tokens` 26 passed; eslint on the five changed
sources exit 0; `unused-exports --enforce` exit 0; `i18n_missing_keys` exit 0; `design_ratchet` exit 0 (no count above the
baseline); `vite build` + bundle budget exit 0; the 8 wall evidence specs on the desktop project, 2 workers: 98 passed,
4 skipped, 0 failed (with two assertions added: the per-stream cameras named in the menu, no shadow on a playing focus frame);
`tsc --noEmit -p tsconfig.tests.json` exit 0. NOT_RUN as before: pixel baselines, the full suite, tablet / mobile evidence,
back end, the gate, look screenshots (the focus frame's shadow and the pressed hairline are new pixels: `pixel-wall-*` focus-mode
baselines may move). No end-to-end test of the MSE-group steps, of `canMoveToWebrtc` (N5) or of the 150 ms spacing (N10).

## Owner decisions (13.12, morning questions)

- The tile look without the soft shadow under a playing tile is approved.
- The decode notice appears only inside the "more" menu, never as a banner (as built).
- The side rail's glass turns solid only during a decode shortage (as built: the plain step).
- The kiosk wall is not part of this branch; it comes in the next version.

## Pre-gate fix (gate-2640p1, train at 7a243d260)

The pre-gate reported three places in `frontend/tests/evidence-wall-perf-2640.spec.ts`: two spec-lint findings (a style read right
after a hover / a key press with no animation wait) and one failed assertion (the band tile's `box-shadow` was not `none`).

Root cause of the failed assertion: test timing; the product is right. A tile fades its card shadow out when it starts to play (the
host's `transition: box-shadow`), and `data-real="live"` is set at the start of that fade. The runner read the shadow mid-fade (alpha
0.01-0.03, sub-pixel offsets); it ends at `none`. Fix: `settle(page)` before the three reads, and the mouse is moved off the tiles
before the band read. No product change.

Checks on the PC at 164a914dc (branch `pilot/WALL-PERF-2640-PREGATE-FIX`):

- `scripts/gate/lint_spec_waits.py` on the spec: 0 findings.
- `vite build`: exit 0.
- The spec on desktop, tablet and mobile, 2 workers: 21 tests - 6 passed, 15 skipped, 0 failed. Desktop: 6 passed, 1 skipped (the
  screenshots test runs on request only). Tablet and mobile: 7 skipped each - the wall tests skip below a 1200 px viewport by design.
- NOT_RUN: the full suite, pixel baselines, the gate.
