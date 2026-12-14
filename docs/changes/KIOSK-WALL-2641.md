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
   now, since when it plays and when it was last judged. The proof is the main wall's - three starved samples in a row on half of the
   page's live tiles, three tiles at least - but it may add up over pages left one after the other, because a 15 s page gives a tile
   one sample. A page that was fine starts the count again. Three limits on it:
   - only a sample that began when four fifths of the page's tiles already played counts (review, "slow or short" below). A tile whose
     stream failed is not waited for (a camera that is online and sends nothing), or a page with more than a fifth of such cameras
     would never be weighed. The proof stays the same: half of the whole page, the failing tiles included, has to be starved;
   - a page clearly smaller than what the device is given anyway (under four fifths of the ceiling, or of the rotation's largest page while
     there is none) says nothing about the device, good or bad: not the ceiling, not the plain look, not the quiet wait. A device that
     plays a page of twelve plays a page of five, so trouble there is those cameras' own, and they are marked so as on the main wall;
   - proof does not last over a break (the picture frame, the night, a lost server).
3. **What was learned is the device's**: the plain look, the number of live tiles, the MSE stills and the waits stay from page to page.
   Another layout or source starts fresh; a changed camera list keeps what was learned and forgets the cameras that left.
4. **Nobody presses "try all again"**: after 6 quiet hours in the plain look (or on a page where fewer tiles did not help) the display
   tries the usual look itself. If the shortage is back before that long, the next wait is 12, then 24 hours. Tiles come back earlier,
   by the main wall's rule: three quiet minutes a step, doubling to 30 after a relapse.
5. **Time in which nothing plays is not quiet time**: the picture frame, the night, a lost server. The wait starts again when tiles
   play again.
6. **The kiosk wall**: the owner's look of a live tile (four painted corners where a mouse is used, no soft shadow), then the plain look
   (square), then two thirds of the tiles live and the rest refreshing stills, as tiles beyond the live budget already were. The
   counter "זרמים חיים במקביל" and the badge in the header show the real number while tiles are off. A kiosk's still says "צילום"; the
   main wall's "תמונה · לחץ לצפייה חיה" promised a press that does nothing on a kiosk. An offline camera holds no place in the live
   budget. The kiosk's own `border-radius` on its tiles (the same value as
   the tile's) is gone: it won over the plain look.
7. **The wall display**: the cells become square in the plain look; a tile taken off shows a refreshing still, is not "no video" and
   gets no retries. The camera of an alert tile and of a takeover always plays, first in the count; the page gives the room. Of the page's own
   tiles the cameras with an open alert that no alert tile shows now (behind "+N", or folded into the chip) keep their stream first. A
   camera without video for more than a minute holds no place. At rest
   the rounded cells stay as they are (at most six tiles, the picture is letterboxed inside the cell).
8. **Where it is visible** (open question 1): nothing on the display says so. The wall display's installer panel (long press on the clock)
   has a line "פענוח וידאו": תקין / מראה פשוט / N מתוך M חיות. Both screens write one log line per step and carry `data-decode="plain|fewer"`.
9. **The tile's refreshing still** (`sw-camera-tile.ts`), three faults that a wall turning its pages meets and the main wall mostly does not
   (its tiles are keyed by camera):
   - a picture still on its way when the page turned was shown under the next camera's name for up to a minute. A request now belongs to
     a run of refreshes, and one that is answered after its run ended changes nothing;
   - a picture that arrived after its tile had left, and a picture replaced by a failed refresh, were never freed;
   - an `<img>` goes on painting its old picture until the new one is here. Another camera now gets another `<img>` (the player's poster
     too), so on a slow recorder the tile is empty under its new name, not wrong.
10. **A camera that was away for more than a minute comes back** (`sw-wall.ts`; found while doing item 7, in v2.64.0 too). After 60 s a tile
    without video shows the camera's name. Its retries every 15 s went on but with the stream switched off, so it stayed away until the
    page was reloaded. It now goes on trying behind the name.
11. **A camera that stays away is asked for less and less** (`sw-wall.ts`; delta review). A dead camera was asked for 720 times an hour,
    not 240: the display replaced its player every 15 s, and the player tried twice more by itself in between. Now a lost tile has a player
    only during an attempt, and the wait grows from 15 s to 30, 60, 120 and 300 s: 12 times an hour. The waits start over at once when
    - the server lists the camera as online again. The display is not told a camera's status, so while a tile is lost it reads the camera
      list once a minute. Only a change to online counts: a camera may be listed as online and send nothing for weeks. The server itself
      renews a recorder camera's status every 10 minutes (`services/autosync.py`), so the five-minute wait is often the faster of the two;
    - the server or the video service is back after an outage, which makes every camera lost at once.
12. **A camera is back when it has played for 30 s** (delta review). Until then it comes last in the order of item 7, also with an open alert,
    and if it drops again it is lost again at once instead of holding a place for a minute as "no video". The 30 s may come in pieces: on a
    short device the camera that comes last shows a still and plays only while the wall tries the whole page, less than 30 s at a time.

### What one attempt writes on the server

Read in `routers/media.py`, not measured. Every attempt that is let in and whose stream can be made writes **two audit rows**
(`video.live.start`, `video.live.stop`), holds an entry of the live-session table while it lasts, and writes a log line, with a warning on
top when go2rtc answers with an error. Audit rows are kept for 365 days. An attempt whose stream cannot be made writes a log warning only,
and while the video service is known to be down nothing is asked. At 720 an hour one dead camera could write 34,560 audit rows a day per
display; at 12 an hour it is 576. That is why the longer limit (five minutes) was chosen.

## Slow or short (a question of the review)

Can a healthy but slow device be taken for a short one when a page stays 15 s and each tile is judged once? On a large page, yes, as first
written: ten judged tiles stood for a page of 48 whose other tiles were still starting. Now only samples from after the page is up count,
and half of the page itself has to be starved, not half of the tiles judged so far. On a page of twelve the first judged sample covers the
5 to 10 s after a tile began to play, which already leaves the start out. The unit spec plays it with the kiosk's own pace (a stream every
400 ms), streams that take 0.2 to 2.5 s to start and a device that decodes a fifth of the pictures until it has settled, over 200 pages:

- pages of 15 s: a device that has settled within 9 s of every turn is never taken for a short one; pages of 30 s: within 20 s;
- 48 tiles on a 15 s page are never up before the page leaves: such a page says nothing at all;
- a device that needs longer than that shows a starved picture for most of the time the page is on the wall. It is treated as short: fewer
  tiles is what helps it, and three quiet minutes give them back.

## Tests

All streams are synthetic: `tests/helpers/decode-media.ts` plays a drawn picture and a device that decodes a set number of tiles at once.
The page's clock is driven by the spec, so "an hour" is an hour of the page's time. Run on the test runner, without retries, on the
build of `fd1bddb15` (the last source commit) unless a row says otherwise; what comes after it is this note.

New specs:

| spec | result |
|---|---|
| `unit-kiosk-wall-2641` (34 tests), with `unit-wall-perf-2640` and `unit-wall-logic` | 106 passed |
| `evidence-kiosk-wall-2641`, three projects | 29 passed (desktop 19, tablet 5, phone 5), 28 skipped: the wall display and the long run are desktop only |

Each fix of the first review has a test that fails without it. "Before" is the reviewed source (`f329ee76a`), except where the table says otherwise:

| fix | test | before |
|---|---|---|
| 1 a late answer | a picture still on its way when the page turned | failed: the old camera's picture under camera 5 |
| 2 a failed refresh | pictures that come and fail in turn | failed: 14 pictures held, 2 allowed |
| 3 a small page | four unit tests (pages of 12, 12 and 5) | failed |
| 4 who keeps its stream | an open alert behind "+1"; a camera without video | both failed |
| 5 old complaints | two unit tests (the picture frame, the night) | both failed |
| reused `<img>` | a page turned while the pictures are slow, by the painted pixels | failed: the old picture still painted |
| slow or short | ten tiles judged of a page of 48 | failed |
| a camera away for ten minutes | it comes back by itself | failed |
| the still of another camera (`f329ee76a`) | a refreshed still starts over when the page turns | failed on the tile of `a08410a44` |

The delta review, "before" = `739b36e4d`:

| fix | test | before | now |
|---|---|---|---|
| a camera that stays away (N2) | live sockets in an hour for one dead camera, 20 minutes after it went | failed: 720 | 12 |
| | asked for at once when the server lists it as online | not reached (the line above fails first) | within 70 s |
| | after an outage of the video service, then of the server | passed (it asked every few seconds anyway); kept against the long wait | within 70 s and 30 s |
| a camera that plays 5 s and drops (N1) | ten minutes on a short device: the healthy cameras taken off the wall | failed | none |
| | `liveOrder`: the camera lost a moment ago comes last | failed | passed |
| | a camera whose video is back has its place on a short device | passed | 135 s after its picture |
| online cameras without video on a kiosk page (N3) | two pages of 12 with 3 dead streams each, 15 s a page | failed: never weighed | plain look, then fewer tiles |
| | `turn` with 3, 6 and 7 of 12 failing, and with slow ones | failed | passed |

The first form of the N1 fix asked for 30 s in a row; the short-device test showed that such a camera never got its place back, so the
seconds add up now.

The unit tests of "before" in the first table ran with an empty `sized()` added to the old source, because the old one has no such method.
The slow-device tests for a page of 12 pass on the old source too; they are there to answer the question, not to prove a fix.

Existing specs, unchanged. On `fd1bddb15`, three projects, one run: wall, camera wall and kiosk evidence as in the first row below, with
`pixel-medium-rest-2540`, `pixel-skin-qa-2403`, `pixel-wall-followups-2390`, `pixel-wall-plan`, `layout-skin-qa-2403` and `layout-wall-plan`:
**472 passed, 764 skipped, 0 failed** (`evidence-wall-perf-2640`: 6 passed, desktop only); the 99 unit specs that name a changed file or the
texts: **1083 passed, 6 skipped, 0 failed**. The first review's round, on `4a28ac429`:

| specs | result |
|---|---|
| wall, camera wall and kiosk evidence (`evidence-camwall-*`, `evidence-wall-*`, `evidence-wall`, `evidence-kiosk*`, `evidence-mobile-wall-kiosk`, `evidence-medium-rest-2540`, `evidence-multi-nvr`, `evidence-video-*`), three projects | 346 passed, 518 skipped, 0 failed |
| of these `evidence-wall-perf-2640` (the main wall) | 6 passed on desktop; the spec skips itself on tablet and phone, and its screenshot test |
| pixel and layout (`pixel-home-fb-2431`, `pixel-home-next-2500`, `pixel-medium-rest-2540`, `pixel-skin-qa-2403`, `pixel-wall-followups-2390`, `pixel-wall-plan`, `layout-dropdown-fit`, `layout-skin-qa-2403`, `layout-wall-plan`), three projects | 146 passed, 259 skipped, 0 failed; no baseline changed |
| 99 unit specs that name a changed file or the texts | 1069 passed, 6 skipped, 3 failed and 9 not run: those three specs read `docs/`, which was missing in the runner's trimmed checkout. With `docs/` back: 17 passed |

Nothing piles up (15 s pages on a short device; open connections, connections made, timers, listeners, pictures held), start to end:

| screen | page time | open | made | timers | listeners | pictures |
|---|---|---|---|---|---|---|
| kiosk wall, 12 tiles | 60 min | 8 to 8 | 88 to 2080 | 25 to 25 | 95 to 95 | 0 to 0 |
| wall display, 6 tiles | 60 min | 4 to 4 | 44 to 1032 | 16 to 16 | 74 to 74 | 0 to 0 |

Static: tsc (tests and scripts) 0 errors, eslint 0, bundle budget OK, unused exports OK, design ratchet OK, spec wait lint 0 findings.

NOT_RUN: the full unit and evidence suites, the backend suite (no backend file changed), a release gate.

## Open questions (the recommended option is built)

1. Where should a decode shortage be visible on a display? a) nothing on the display; the installer panel and the log (recommended,
   built). b) a small permanent mark on the display. c) a line in Settings, in the list of wall displays: this needs a new field the
   display reports to the server, so it is a separate row.
2. Should a display try the usual look by itself after six quiet hours? a) yes (recommended, built). b) no, only after a reload.

## Limits

- A page that leaves before most of its tiles have played for about 10 s is never weighed: a rotation under 10 s (only an address can ask
  for it, the setting starts at 15 s), and a page of more than 16 tiles at 15 s (the kiosk starts a stream every 400 ms). At 30 s
  a page of 48 is weighed.
- A small last page with heavier streams than the others gets no relief of its own; its tiles are marked, not taken off.
- The heaviest case is not covered: a page of 48 tiles at 15 s leaves before all its streams have started.
- A page on which more than half of the live tiles fail is never weighed: the tiles that play are less than half of the page. On a 15 s
  page a stream that hangs instead of failing is still waited for.
- The kiosk wall knows a camera without video by its status only (offline); one that is online but sends nothing keeps its place, and its
  player tries again at its own pace, at most every 30 s, as on the main wall. Not changed here.
- A lost camera whose video is back while its status never changed may stay "no video" for up to five minutes.
- On a short device a camera that was lost shows a refreshing still until the wall has tried the whole page (after three quiet minutes, more
  after a relapse).
- The MSE-group rule (move to WebRTC, then stills) needs the page to stay about 37 s; on shorter pages only the wall-wide rule works.
- The home interface's wall panel (one to a few pictures) is not connected.
- The whole-wall dim of the wall display (opacity over playing pictures) may cost a drawing pass of its own; not measured.

NOT_RUN: the real-site measurement (no site access in this row), a real wall tablet, a run of real hours or weeks.
