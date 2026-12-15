# WALL-FOLLOWUPS-2660 - follow-ups of the wall work: silent cameras, the alert tile, the rotation time, the banner, the kiosk header

## State and next step (15.12 afternoon)

**Stands:** the five items of 14.12, plus findings 1-4 of the independent review of 15.12 (accepted by the owner), are built and pushed;
origin/main (v2.64.1) is merged in (no conflict). Findings 5-8 are listed as later rows (section "Later rows from the review of 15.12").
Finding 1 took the review's option (a), the cut time adds up; why: section 1. Every check of the review fixes has run on the runner and is
green (section "Tests", "Runs of 15.12"); `frontend/src` is unchanged since `c2128924f` but for comments.

**The two reds of the morning run, looked into in the afternoon (no product change):**

- The retry spec's case "the page seen again" failed on the kiosk wall on three projects (two of three waiting cameras asked again, the third
  not within 3 s). **The test's moment, not the product.** The kiosk starts its tiles 0.4 s apart, so its silent cameras try 0.4 s apart too
  (the camera wall starts them together); one try here is four sockets 0.32 s apart and ends 1.28 s after it began. The case waited for c2's
  try (seen at the next look, up to 1 s later) and 2 s more: c4's try ends 2.08 s after c2's began, so the event could come while c4 was on
  the last step of its own try. A camera that is being asked is not waiting: the product does not ask it a second time, its record is cleared,
  and when that try ends it is asked again after 3 s (the first wait), not after its 5-minute wait. Proved on the runner with the event fired
  in the page at the moment c4 opened the last socket of its try (diagnostic 3, section "Tests"): c2 and c3 waiting, c4 connecting with no
  wait to end; c2 asked at +1 ms, c3 at +400 ms, c4 not during its try, its try ended at +320 ms and it was asked at +3320 ms - the morning's
  numbers exactly. The case now waits until each of the three has tried and waits again (its long-wait key is back) before the event (`f57ab55ca`); the
  assertions are unchanged (every waiting camera asked within 3 s, at least 0.35 s apart). Red on the src before the fix (both walls, none
  asked), green on the head (75 of 75, three projects).
- `evidence-plan-stills` failed in the player lane (6 of 6, `Failed to fetch dynamically imported module .../src/map/still-bake.ts`).
  **Older than this row and not a fault:** the spec imports `/src` modules and says in its header that it is a dev-server spec; the release
  gate puts every spec that imports `/src` in its dev-server phase (`scripts/gate/release_gate.py` `SRC_IMPORT`), where v2.64.1's gate
  passed it (desktop). The morning job ran it on a built preview, which serves no `/src`. On a build of v2.64.1 in the same lane it fails
  the same way; on this branch's dev server it passes (desktop 2, three projects 6). This row changes neither the spec, nor `src/map`, nor
  the vite or Playwright configuration.

**Seen on the way, not changed:** the browser case of finding 1 ("a camera whose first picture comes after 10 s ...") passed on the src
before the fix as well (seven missed visits, no long-wait key, it played). The only red for finding 1 is `unit-live-waits-2660`, and that file
does not load on the old src at all (an export it imports, `WAKE_GAP_MS`, is missing there), so no case has shown finding 1's behaviour red.
Why the old src passed the browser case was not looked into; it is green on the head.

**Next step:** merge the branch into the train of the version after the WisKey package. The runner worktrees of this row are removed (logs
stay in `~/work/wf2660-out/` and `~/work/wf2660d-out/`, results in `~/work/WALL-FOLLOWUPS-2660-result.txt`). A player or video lane must
leave `evidence-plan-stills` out unless it runs on a dev server.

Branch `pilot/WALL-FOLLOWUPS-2660` from `release/2641-all` (`7f07ba70e`), worktree `C:\cloude\wt-wallperf-2640`. Target: the version after
the WisKey package, not 2.64.1. Follows docs/changes/WALL-PERF-2640.md and docs/changes/KIOSK-WALL-2641.md (its findings 1, 3, 5 and 6).
Frontend only; no server change, no setting added, no new stored value.

## 1. A camera that is listed as online and sends nothing

**Cause.** `sw-live-player` retried after 3, 6, 12, 24 and then every 30 s without an end, and the kiosk's page turn started the count over,
so on a rotating kiosk the camera was asked at every visit. Each socket the server accepts is a live session with two audit rows kept for a
year, and one try opens three or four of them (sub and main, WebRTC and MSE).

The tests written for this found three more faults, all older than this branch:

- **A camera that says nothing at all was asked without any pause.** A tile of automatic quality goes from the dead sub stream to its main twin.
  Once the tab remembers the sub stream as dead, the main steps come first, and the way back to the main twin led to a step this walk had already
  tried: main, sub, main, sub, for ever. About 200 live sockets an hour on a wall that stays on its page, two audit rows each.
- **A camera whose stream the server reports as failed was never asked again** (LAN chain of WebRTC and MSE, the default). The player treated
  the server's error like "this browser cannot decode the stream", for which a retry is pointless. A wall's tile stayed dead until somebody
  reloaded the page or turned it.
- **On the camera wall a camera that went offline and came back stayed a still** until somebody scrolled or turned the page. The wall dropped the
  wish for a live stream while the camera was offline, and only a tile that enters the view makes a new one.

**Change.**

- `api/live-waits.ts` (new): one record per camera for the whole tab. The first five waits are every player's (3, 6, 12, 24, 30 s); then 1,
  2 and 5 minutes, the longest wait the wall display already had. The kiosk gives its tiles other cameras at every turn; the record is the
  camera's, so the turn does not make a dead camera new again: its tile shows the same message and waits for the rest, without a socket.
- The tiles of the camera wall and the kiosk wall carry `patient` (`sw-camera-tile` to `sw-live-player`). Every other player (the camera
  screen, home, the map, recordings) retries as before. The wall display keeps its own ladder of the same length (KIOSK-WALL-2641).
- Only a try the server **accepted**, and that failed for the camera's sake, lengthens the wait. A refused or unanswered socket, the stream
  quotas, the conversion quota and the video service's own failure stay at 30 s at most: they open no session, and everything is back within
  half a minute of the server.
- One walk through the streams ends: the way back to the main twin is taken once a walk (`sw-live-player` `walked`). This holds for every player
  of automatic quality, not for the walls only.
- A `patient` tile goes on asking after the server's own stream error, with the growing wait. For the other players that is unchanged (open question 1).
- The camera wall keeps the wish of a camera that is offline for now (`live-wall.ts` `reallocate`): it is live again with the next read of the list.
- A try that a page turn cuts off (or that the tile leaves) is not a whole silent try (review 15.12, finding 1): the time since the server
  accepted its first socket adds up per camera, and every whole try's worth of it is one silent try (`LiveWaits.cut`). "A whole try" is the
  player's own bound for a first picture, read when the try's first socket was accepted: 20 s, longer for a camera with a long or "smart"
  key-frame interval. A camera that says nothing at all on a 15 s page is still found silent, at about three visits in four (without counting
  cut tries it was never found silent there: no bound of a try is that short); a camera that plays at one of the visits is forgotten.
  Before this, a cut try of 8 s and more counted whole, so a working camera with a late first picture (a key frame just gone, a loaded
  tablet) reached the long waits after six visits that missed it, and was then skipped for minutes with the long-wait key on it.
  **Why the time and not what arrived** (the review's option (a), not (b)): a dead camera's socket is not reliably mute before the cut. The
  server sends `arx/stream` first on every socket of a recorder camera (`routers/media.py` `_live_relay`), so "the socket delivered nothing"
  never happens; and the video service answers (`webrtc/answer`, `mse`) as soon as it attached the viewer, also while the camera's source is
  gone or being reconnected (`services/video_evidence.py`: "go2rtc answers a viewer also while its source is being reconnected", the 14.12
  site; `services/live_diag.py` keeps "answered" and "first media" apart for this reason; the player's own `sub_no_media` is this case: connected,
  not one byte). Only a source that cannot be opened gives an error frame, and only after the video service's dial gives up. Counting only
  "nothing arrived" would leave the answered-but-silent camera asked at every visit again.
- **What ends the wait at once** (and starts again from 3 s): the camera turns from any other status to online in the list (read every
  minute); the video service is back (the shared watch); the server is back (the kiosk's own check); the page is seen again (`visibilitychange`
  to visible: a wall tablet woke, the tab was shown) or the browser has its network back (`online`) - review finding 3; the wall is opened; a
  person turns a page, chooses a quality, a mode or a focus camera, or presses "נסה שוב את כולן". A camera that plays is forgotten. When a
  camera plays after a long silence, the other waiting ones are asked once too, because what came back may be shared (the recorder, the
  network); their count stays.
- **Woken tiles are spread** (review finding 2): whatever ends the waits of several tiles at once, the n-th tile asks n x 0.4 s later
  (`WAKE_GAP_MS`, the kiosk's own start gap), not all in one instant at a recorder or server that came back a moment ago. A wait that ends
  sooner by itself is not lengthened. A person's own key still asks at once.
- **The video service's own failures are not the camera's** (review finding 4): a close 4503 after an accepted socket (the check did not say
  "down": it failed, or the server had not noticed yet), the remote plan's `upstream_unavailable` (it passed no code), and any failure without
  a code of its own that ended on such a stream error (a chain or a plan that ran out) wait 30 s at most, as the stream quotas do.
- **A person's press.** A tile that waits longer than 30 s has a round key "נסה שוב" in the place of the message's icon: one press asks at once
  and opens nothing (with Enter and Space too). Below 30 s there is no key, as before. A press on the rest of the tile opens the camera, which connects at once as it always did.

**What it costs.** A camera that comes back without any sign (its status was "online" all the time, the video service never went away, no other
camera came back) is seen again after at most 5 minutes instead of 30 s. A camera that plays a moment and drops, again and again, is unchanged:
it plays, so it is not silent.

## 2. The alert tile's picture over its foot (the wall display)

**Cause.** In the alert tile and the critical alert the picture is laid over the place between the head and the foot (`position: absolute;
inset: 0`), and the tile's own 16:9 made its height follow its width. Where the place is wider than 16:9 the picture is higher than the place:
it ran over "ראיתי" and the note under it (alert tile), or was cut (critical alert). A second fault found by the test: on a one-camera display
the rule that lays the status strip over the picture (`.wall[data-preset='single'] .strip`) also took the critical alert's own strip out of its
row, so the alert's picture got the 64 px row of the strip.

**Change** (`wall/sw-wall.ts`, CSS only). The picture follows the rule the display's ordinary cells already have: the largest 16:9 that fits the
place, centred. The one-camera rule applies to the wall's own strip only.

## 3. A rotation time that is too short for the page (the settings)

**Cause.** The kiosk starts a page's streams 0.4 s apart. A page is weighed for a shortage only by samples that began when four fifths of it
played, so a page of 20 live tiles and more that leaves after 15 s is never weighed, and the last pictures of a page of 40 appear when it leaves.

**Change.** הגדרות › וידאו ומדיה › "החלפת עמוד אוטומטית בקיוסק": under the description, only when the chosen time is too short for the chosen
layout: "15 שניות הן מעט מדי לעמוד של 48 זרמים חיים: ... הזמן הקצר ביותר שמתאים: 30 שניות". It follows the draft (layout, time, live budget)
before saving, and nothing is blocked. The rule is `rotationFits` / `shortestRotateS` in `screens/wall-paging.ts`, next to the rules it
is computed from; it offers only times the list has.

| Live tiles on a page | Shortest time that fits |
|---|---|
| up to 16 | 15 s |
| 20, 24, 30 | 20 s |
| 35, 40, 48 | 30 s |

"Live tiles" is the layout within the installation's live budget, as the kiosk itself counts. The **wall display** has its own rotation time (a
wall user's profile): it shows six tiles at most and starts them together, so even 15 s always fit; a unit test holds that, and no hint was added there.

## 4. The system banner

**Cause.** `--sw-danger-soft` and `--sw-warning-soft` are translucent in nearly every look; they are tints meant to lie on a surface. The banner
is sticky, so the page scrolls under it.

**Change** (`shell/sw-app.ts`, CSS only). The same tint lies on the look's own solid surface (`--sw-surface-solid`), red and orange, in every look,
light and dark. That surface and not the page's background because the banner's text keeps 4.5:1 on it everywhere (lowest 4.55); over the page's
background one look falls to 4.42. The contrast is a unit test over all looks.

## 5. The system's state in the kiosk wall's header (added on 14.12 from the review of the merged 2.64.1)

**Cause.** The pill listed the label of every item that is not fine on one line, in a header that does not wrap. Since RECORDER-DOWN-2641 the
label of a dead recorder is a whole sentence and there is one for each recorder. Two dead recorders made the header 889 px (1920 wide) to
2581 px (800 wide, English) wider than the screen: the pill was cut, the clock and the exit were gone, at every size. The rendering showed a
second, older fault: on a tablet (1024, 820, 800 and 768 px wide) the header never had the room once the wall has pages, also when everything is fine;
the exit, and on a portrait tablet the clock and the state too, were off the screen.

**Change** (`screens/kiosk-wall.ts`).

- The pill says the state, the first fault by name and how many more there are: "מערכת: שגיאה · מקליט ראשי ועוד 1". A recorder's fault is named by
  the recorder's own name, errors come before warnings, two faults of one recorder are one name. A name longer than some 35 letters (or than the
  screen of a phone) ends with three dots; the state and the count are always whole. The full sentences are the pill's tooltip, and on the main system as before.
- The header goes on to a second row when one is not enough; the state, the clock and the exit stay together. The pictures give the height (52 px
  for a row) on a landscape screen; the page is not higher than before. With everything fine and at 1280 px and more nothing moved.

**Found, not changed:** the kiosk page is 30 px higher than its screen at every size, in the base too (its padding comes on top of `min-block-size:
100%`), so the counters at the bottom of a landscape screen are cut by 14 px. One line (`box-sizing: border-box`), but it moves every tile and the pixel
baselines; proposed as a row of its own.

## Measured: live sockets of one silent camera in an hour

Built app, mocked API, fake media, the page's own clock; the base is `release/2641-all` at `7affcd666`. Each socket the server accepts is a live
session with two audit rows. "This branch" is the src of the review fixes (`c2128924f`, the same at the head), measured on the runner on 15.12,
the same numbers in both runs and on all three projects; in brackets the numbers of 14.12 (`cf56d5bc7`), where they differ.

| Wall | What the camera does | Base | This branch |
|---|---|---|---|
| Kiosk wall, one page | the server says its stream failed | 0: never asked again, dead until a reload | 48 |
| Kiosk wall, one page | it says nothing at all | 210 | 30 (30-31) |
| Camera wall | the server says its stream failed | 0: never asked again | 48 |
| Camera wall | it says nothing at all | 196 | 30 (30-31) |
| Kiosk wall, two pages of 15 s | the server says its stream failed | 480 | 46 |
| Kiosk wall, two pages of 15 s | it says nothing at all | 240 | 29 (22) |

The kiosk of two pages with a camera that says nothing asks it more often than on 14.12 because of review finding 1: a try that the turn cuts
off no longer counts as a whole silent try, only its time does. A camera that came back without any sign was seen again after 25 s in the test
case (22 to 25 s on 14.12; five minutes at the latest by the rule), the other waiting camera at the same look.

## Tests

New: `evidence-wall-retry-2660`, `evidence-kiosk-rotate-hint-2660`, `evidence-banner-opaque-2660`, `layout-wall-alert-tile-2660`,
`layout-kiosk-health-pill-2660`, `unit-live-waits-2660`, `unit-wall-followups-2660`. The kiosk header's sizes are set in its spec, so it runs on the
desktop project only.

**Red first** (14.12, the five items: the same specs on a build of the base, PC, desktop):

| Spec | On the base |
|---|---|
| `evidence-wall-retry-2660` + `evidence-kiosk-rotate-hint-2660` | 15 failed, 5 passed (the 5 hold on both: an offline camera on the kiosk, a server that does not answer, ...) |
| `evidence-banner-opaque-2660` + `layout-wall-alert-tile-2660` | 19 failed of 19 |
| `layout-kiosk-health-pill-2660` (the sizes of item 5) | failed before the change of item 5 at every size whose result was read (13 of 16 cases) |

**Green** (14.12, the five items; desktop, tablet and mobile unless it says otherwise; "skipped" are cases that set their own size or device and run on one project):

| What | Where, at | Result |
|---|---|---|
| `evidence-wall-retry-2660` | runner, `b5cdb0175` | 54 passed |
| The other four new specs | runner, `cf56d5bc7` | 57 passed, 60 skipped |
| 27 older specs of the two walls, the wall display and the kiosk | runner, `cf56d5bc7` | 395 passed, 598 skipped |
| 24 older specs of the player and the video | runner, `cf56d5bc7` | 286 passed, 296 skipped |
| 7 pixel specs (wall display, kiosk counters, phone wall, settings cards) | runner, `b5cdb0175` | 44 passed, 52 skipped |
| 11 older specs of the banner, the shell, the health and the settings | runner, `b5cdb0175` | 161 passed, 296 skipped, 20 failed: all 20 in `evidence-settings-cards-2380`, which loads `/src/*.ts` and needs the dev server, not a build (its header says so); its cards are not touched here. On a dev server on the PC: 20 passed, 4 skipped |
| TypeScript (app, tests), ESLint, design ratchet, unused exports, lazy tags, language split | PC, `cf56d5bc7` | clean, no count above the baseline |
| Build and bundle budget | runner, build at `cf56d5bc7`; budget at `ac0a78702` | built; budget OK |
| Full unit lane | runner, `ac0a78702` | 6659 passed, 34 skipped |

`frontend/src` was the same at `cf56d5bc7` and at `b5cdb0175`; the commits between them changed the retry spec, its helper and this note.

**Runs of 15.12 (review findings 1-4, runner, slot B).** Morning (09:31-10:07, `~/work/wf2660_job.sh`): the tests' commit `d8d557db4` on the
src before the fix (red) and the fix's src `c2128924f` (green). Afternoon (11:37-12:21, `~/work/wf2660d_job*.sh`): the head `93de45c55` (its
src is `c2128924f`'s but for comments) with the retry spec of `f57ab55ca` (the same file, sha256 `8a60ca2f96204462...`; one change: the moment of "the page seen
again", see "State"). Logs: `~/work/wf2660-out/`, `~/work/wf2660d-out/`. Three projects unless it says otherwise.

| What | Src | Result |
|---|---|---|
| `unit-live-waits-2660` | `d8d557db4` | red: does not load (`WAKE_GAP_MS` is not exported there) |
| The new retry cases (late first picture, seen again, 4503, remote channel), desktop | `d8d557db4` | 6 failed, 1 passed: the case of the late first picture passed on the old src too (seven missed visits, no long-wait key, it played), so finding 1's red is the unit case only |
| TypeScript (app, tests), ESLint (`live-waits`, `sw-live-player`), unused exports, lazy tags, spec lint (7 specs new since v2.64.1; the 2 touched) | `c2128924f` | clean; 0 findings |
| Build and bundle budget | `c2128924f` | built; budget OK (entry 650.8 KB gzip) |
| `evidence-wall-retry-2660` | `c2128924f` | 72 passed, 3 failed: "the page seen again" on the kiosk wall, the test's moment (see "State") |
| 27 specs of the two walls, the wall display and the kiosk (the new kiosk and alert-tile layout specs among them) | `c2128924f` | 388 passed, 632 skipped |
| 22 specs of the player and the video | `c2128924f` | 255 passed, 318 skipped, 6 failed: all 6 in `evidence-plan-stills`, a dev-server spec run on a build (see "State") |
| 6 pixel specs | `c2128924f` | 40 passed, 44 skipped |
| Full unit lane | `c2128924f` | 6665 passed, 36 skipped |
| Diagnostic 2 (throwaway spec): every waiting tile at the case's old moment, desktop | head | a try is 4 sockets 0.32 s apart (1.28 s); the kiosk's three cameras try 0.4 s apart, the camera wall's together; in this run the event came 0.14 s after c4's try ended, so it passed |
| Diagnostic 3 (throwaway spec): the event fired in the page when c4 opens the last socket of its try, desktop | head | kiosk: c2 and c3 waiting, c4 connecting with no wait to end; asked again at +1 and +400 ms, c4 not during its try (ended +320 ms) and at +3320 ms. Camera wall: all three connecting; each asked again 3 s after its try ended |
| "The page seen again" with the spec fix, desktop | `d8d557db4` | red: 2 failed (both walls, no camera asked again) |
| `evidence-wall-retry-2660` with the spec fix | head | 75 passed; asked again on the kiosk wall after 0 / 398-399 / 798-799 ms, on the camera wall after 0 / 397-398 / 797-798 ms |
| TypeScript (app, tests; tests again without the throwaway specs), ESLint (`live-waits`, `sw-live-player`; the spec files are outside ESLint's scope by its configuration), spec lint of the retry spec | head | clean; 0 findings |
| `unit-live-waits-2660` + `unit-wall-followups-2660` | head | 15 passed |
| `evidence-plan-stills` on the vite dev server | head | desktop 2 passed; three projects 6 passed |
| `evidence-plan-stills` on a built preview of v2.64.1 (its own frontend and build) | `v2.64.1` | 2 failed (desktop), the same `Failed to fetch dynamically imported module .../src/map/still-bake.ts` |

**What the runs found on the way.** The runner was loaded (a release gate beside it) and failed one and then four cases of the retry spec in two runs, in the test's own
machinery: the page's clock ran minutes ahead of the mocked answers, so the client gave reads up and the kiosk took the server for lost; and the fake live
sockets went through Playwright and back, so a late message reached a closed one. The first was reproduced on the PC with answers that take 700 ms
(red without the fix, green with it). The clock now waits for the answers, and the fake sockets stay inside the page.

**Pixel baselines:** none needed a refresh; the 44 comparisons pass with the changes in.

**NOT_RUN:** the release gate and the entry check (the lead's); at the head of 15.12 afternoon, the wall, player and pixel lanes and the full
unit lane (run in the morning on `c2128924f`; the head's src differs in comments only, and the afternoon changed the retry spec alone); the backend suite (no server change); anything on the lab or a site, a real recorder, a real
wall tablet, the iOS and Android apps.

Pictures, before and after: `docs/evidence/WALL-FOLLOWUPS-2660/`.

## Limits

- No real recorder, relay, wall tablet or audit table was measured: the fake media counts the sockets the page opens.
- The waits live in the tab. A reload, a second tab or another device starts from 3 s.
- A camera that plays for a moment and drops, again and again, is asked as before.

## Open questions (the recommended answer is built)

1. After the server's own stream error every player but a wall's tile still stops asking until a person acts (the camera screen, home, the map).
   Recommended: the same for every player, in a row of its own; not built here.
2. The longest wait is 5 minutes, as on the wall display. Recommended: keep it, no setting.
3. The tile's key "נסה שוב" appears only when the wait is longer than 30 s. Recommended: keep it, so a short drop shows no key.
4. The wall display gets no rotation hint: six tiles start together and fit 15 s. Recommended: as is.
5. The kiosk page is 30 px higher than its screen (item 5, "Found, not changed"). Recommended: fix it in a row of its own with its pixel baselines.
6. (review 15.12, finding 1) A camera whose first picture comes later than its page stays at EVERY visit (a key-frame interval longer than
   the page) still climbs to the long waits, more slowly than before (on two pages of 15 s: one silent try per 20 s of its time on the page,
   about three in four visits, instead of one at every visit), because from the wall's side it cannot be told from a silent camera. A camera
   that plays at some of its visits is forgotten at each of them. Recommended: as built; the rotation hint of item 3 already names the shortest
   time that fits a page, and a long interval is the camera's setting to fix.
7. (review 15.12, finding 1) "A whole try" for the cut time is the player's own first-picture bound (20 s, up to the H.265 grace for a camera
   with a long or smart key-frame interval), not a fixed 20 s. Recommended: as built - a camera with a long interval is the one that needs the
   room.

## Later rows from the review of 15.12 (not built here)

The independent review (`private/review/REVIEW_WALL_FOLLOWUPS_2026-12-15.md`) marked these "later"; each is a small row of its own:

- **Two tiles of one camera climb twice as fast** (finding 5): the camera wall's focus tile and the same camera in the grid each add a silent
  try. Smallest fix: `LiveWaits.silent` ignores a call while the wait it set is still running.
- **Leftovers over days: none found** (finding 6); only `videoService.reset()` in tests drops the module's listener for the rest of a test file.
- **The tile's retry key and assistive technology** (finding 7): its name is only "נסה שוב" (16 alike on a wall: carry the camera's name), and
  after a press the focus falls to the page (move it to the tile).
- **The kiosk's health pill** (finding 8): a long name in the other language is cut at its beginning (`dir="auto"` on `.what`), and the full
  sentences are only in `title` (add an `aria-label` with the state and all the labels).

## Registry lines (management/*.json not edited)

- `tasks.json`: WALL-FOLLOWUPS-2660, "Follow-ups of the wall work: silent cameras, alert tile, rotation hint, opaque banner, kiosk header",
  branch `pilot/WALL-FOLLOWUPS-2660`, target the version after the WisKey package.
- `test_catalog.json`: `frontend/tests/evidence-wall-retry-2660.spec.ts`, `frontend/tests/evidence-kiosk-rotate-hint-2660.spec.ts`,
  `frontend/tests/evidence-banner-opaque-2660.spec.ts`, `frontend/tests/layout-wall-alert-tile-2660.spec.ts`,
  `frontend/tests/layout-kiosk-health-pill-2660.spec.ts`, `frontend/tests/unit-live-waits-2660.spec.ts`,
  `frontend/tests/unit-wall-followups-2660.spec.ts`.
