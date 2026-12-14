# KIOSK-WALL-2641 - the kiosk wall and the wall display make room on a device short of decoding

Branch `pilot/KIOSK-WALL-2641` from `v2.64.0` (`c03cca630`), worktree `C:\cloude\wt-wallperf-2640`. Target 2.64.1.
The owner approved on 13.12 that the fixed wall screen gets the camera wall's mechanism (docs/changes/WALL-PERF-2640.md) in the next
version. Follows the measurements of that note; nothing new was measured at a site.

## What was wrong

Two screens show live tiles with nobody in front of them: the kiosk wall (`#/kiosk/all`, `screens/kiosk-wall.ts`, up to 48 tiles a
page) and the wall display (`wall/sw-wall.ts`, what a wall user's tablet or monitor shows; up to 6 tiles, alert tiles, the picture
frame). Both use the same tile and player as the main wall, so in 2.64.0 they got the player's part (no blur over the picture, the
decode watch) and nothing else: neither listened to `player-decode`, drew the plain look or took a tile off.

Connecting them by copying the main wall's wiring would not have worked, because they turn pages by themselves:

- a tile says `starved` after three samples in a row, about 20 s after it started playing, and the page is weighed up to 16 s later.
  A page that stays 15 s (the shortest the setting allows) is gone before any tile speaks;
- the main wall forgets everything on another page. A rotating display would start again with the full page at every turn.

## What changed

1. **One wiring for every wall**: `screens/wall-shortage.ts`. The code that connects `DecodeShortage` to a page (hearing the players,
   asking the tiles of an MSE group to move, the 15 s look for the way back, `<html data-decode-lean>`, the cleanup, the log lines)
   moved there from `live-wall.ts` unchanged, as a Lit controller. `WallShortage` is the main wall's; `DisplayShortage` adds what a
   display needs. `live-wall.ts` lost about 90 lines and behaves as before (its specs are unchanged and green, below).
2. **A page is weighed when it is left** (`DecodeShortage.turn`, `wall-paging.ts`; the main wall never calls it). Each player keeps
   what its connection has seen so far (`video-policy.ts` `seenStep`, read through `decodeSeen`): the starved samples in a row up to
   now. The proof stays the same - three starved samples in a row on half of the judged tiles, three tiles at least - but it may add
   up over pages left one after the other, because a 15 s page gives a tile one sample. A page that was fine starts the count again,
   unless it is smaller than the pages that were short: three tiles on the last page say nothing about a page of twelve.
3. **What was learned is the device's**: the plain look, the number of live tiles, the MSE stills and the waits stay from page to page.
   Another layout or source starts fresh; a changed camera list keeps what was learned and forgets the cameras that left.
4. **Nobody presses "try all again"**: after 6 quiet hours in the plain look (or on a page where fewer tiles did not help) the display
   tries the usual look itself. If the shortage is back before that long, the next wait is 12, then 24 hours. Tiles come back earlier,
   by the main wall's rule: three quiet minutes a step, doubling to 30 after a relapse.
5. **Time in which nothing plays is not quiet time**: the picture frame, the night, a lost server. The wait starts again when tiles
   play again.
6. **The kiosk wall**: the owner's look of a live tile (four painted corners where a mouse is used, no soft shadow), then the plain look
   (square), then two thirds of the tiles live and the rest refreshing stills, as tiles beyond the live budget already were. The
   counter "זרמים חיים במקביל" shows the real number while tiles are off. The kiosk's own `border-radius` on its tiles (the same value as
   the tile's) is gone: it won over the plain look.
7. **The wall display**: the cells become square in the plain look; a tile taken off shows a refreshing still, is not "no video" and
   gets no retries. The camera of an alert tile and of a takeover always plays, first in the count; the page gives the room. At rest
   the rounded cells stay as they are (at most six tiles, the picture is letterboxed inside the cell).
8. **Where it is visible** (open question 1): nothing on the display says so. The wall display's installer panel (long press on the clock)
   has a line "פענוח וידאו": תקין / מראה פשוט / N מתוך M חיות. Both screens write one log line per step and carry `data-decode="plain|fewer"`.
9. **A leak closed** (`sw-camera-tile.ts` `refreshStill`): a still that arrived after its tile had left the page was turned into a blob
   address nobody freed. A display that turns pages with stills would keep one now and then, for weeks.

## Tests

(filled below with the real results)

## Open questions (the recommended option is built)

1. Where should a decode shortage be visible on a display? a) nothing on the display; the installer panel and the log (recommended,
   built). b) a small permanent mark on the display. c) a line in Settings, in the list of wall displays: this needs a new field the
   display reports to the server, so it is a separate row.
2. Should a display try the usual look by itself after six quiet hours? a) yes (recommended, built). b) no, only after a reload.
3. A kiosk still says "תמונה · לחץ לצפייה חיה", the main wall's text; a press does nothing on a kiosk. That was so before for tiles beyond
   the live budget. a) leave it in this row (built). b) say "תמונה" only (recommended as a small follow-up).

## Limits

- A page that stays less than about 10 s gives no judged sample: such a rotation (only an address can ask for it, the setting starts at
  15 s) is never weighed.
- The MSE-group rule (move to WebRTC, then stills) needs the page to stay about 37 s; on shorter pages only the wall-wide rule works.
- The home interface's wall panel (one to a few pictures) is not connected.
- The whole-wall dim of the wall display (opacity over playing pictures) may cost a drawing pass of its own; not measured.

NOT_RUN: the real-site measurement (no site access in this row), a real wall tablet, a run of real hours or weeks.
