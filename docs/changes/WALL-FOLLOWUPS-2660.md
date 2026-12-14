# WALL-FOLLOWUPS-2660 - follow-ups of the wall work: silent cameras, the alert tile, the rotation time, the banner, the kiosk header

## State and next step (14.12 evening)

**Stands:** all five items are built, pushed and tested; nothing is half-done in the code. Merge with `release/2641-all` at `b7f874d92`: no conflict.

**Run:** see "Tests". The new specs and the older wall, kiosk, player, banner and pixel specs pass on the runner on three projects.

**NOT_RUN:** the full unit lane and the spec lint on the final head (last full unit lane: 6659 passed at `ac0a78702`; `sw-live-player.ts`, `live-wall.ts` and
`kiosk-wall.ts` changed after it); entry check and release gate. The unit lane and the lint are queued on the runner; their result will be in
`~/work/WALL-FOLLOWUPS-2660-result.txt` there.

**Next command,** on the runner, in a checkout of this branch under `frontend/`:
`~/work/slotb.sh npx playwright test -c playwright.unit.config.ts --workers=3 --retries=0 --reporter=line`. When it is green, rebase is not needed: merge
the branch into the train of the version after the WisKey package.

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
- A try that a page turn cuts off counts as a silent one when it had 8 s. Without it a camera that says nothing at all was never found
  silent on a 15 s page (the shortest bound of a try is longer than the page stays).
- **What ends the wait at once** (and starts again from 3 s): the camera turns from any other status to online in the list (read every
  minute); the video service is back (the shared watch); the server is back (the kiosk's own check); the wall is opened; a person turns a page, chooses
  a quality, a mode or a focus camera, or presses "נסה שוב את כולן". A camera that plays is forgotten. When a camera plays after a long silence, the
  other waiting ones are asked once too, because what came back may be shared (the recorder, the network); their count stays.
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
session with two audit rows.

| Wall | What the camera does | Base | This branch |
|---|---|---|---|
| Kiosk wall, one page | the server says its stream failed | 0: never asked again, dead until a reload | 48 |
| Kiosk wall, one page | it says nothing at all | 210 | 30-31 |
| Camera wall | the server says its stream failed | 0: never asked again | 48 |
| Camera wall | it says nothing at all | 196 | 30-31 |
| Kiosk wall, two pages of 15 s | the server says its stream failed | 480 | 46 |
| Kiosk wall, two pages of 15 s | it says nothing at all | 240 | 22 |

A camera that came back without any sign was seen again after 22 to 25 s in the test case (five minutes at the latest by the rule), the other waiting
camera within 1 s after it.

## Tests

New: `evidence-wall-retry-2660`, `evidence-kiosk-rotate-hint-2660`, `evidence-banner-opaque-2660`, `layout-wall-alert-tile-2660`,
`layout-kiosk-health-pill-2660`, `unit-live-waits-2660`, `unit-wall-followups-2660`. The kiosk header's sizes are set in its spec, so it runs on the
desktop project only.

**Red first** (the same specs on a build of the base, PC, desktop):

| Spec | On the base |
|---|---|
| `evidence-wall-retry-2660` + `evidence-kiosk-rotate-hint-2660` | 15 failed, 5 passed (the 5 hold on both: an offline camera on the kiosk, a server that does not answer, ...) |
| `evidence-banner-opaque-2660` + `layout-wall-alert-tile-2660` | 19 failed of 19 |
| `layout-kiosk-health-pill-2660` (the sizes of item 5) | failed before the change of item 5 at every size whose result was read (13 of 16 cases) |

**Green** (desktop, tablet and mobile unless it says otherwise; "skipped" are cases that set their own size or device and run on one project):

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
| Full unit lane and spec lint on the head | - | NOT_RUN (queued on the runner when the work stopped) |

`frontend/src` is the same at `cf56d5bc7` and at the head; the commits after it change the retry spec, its helper and this note.

**What the runs found on the way.** The runner was loaded (a release gate beside it) and failed one and then four cases of the retry spec in two runs, in the test's own
machinery: the page's clock ran minutes ahead of the mocked answers, so the client gave reads up and the kiosk took the server for lost; and the fake live
sockets went through Playwright and back, so a late message reached a closed one. The first was reproduced on the PC with answers that take 700 ms
(red without the fix, green with it). The clock now waits for the answers, and the fake sockets stay inside the page.

**Pixel baselines:** none needed a refresh; the 44 comparisons pass with the changes in.

**NOT_RUN:** the release gate and the entry check (the lead's); the backend suite (no server change); anything on the lab or a site, a real recorder, a real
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

## Registry lines (management/*.json not edited)

- `tasks.json`: WALL-FOLLOWUPS-2660, "Follow-ups of the wall work: silent cameras, alert tile, rotation hint, opaque banner, kiosk header",
  branch `pilot/WALL-FOLLOWUPS-2660`, target the version after the WisKey package.
- `test_catalog.json`: `frontend/tests/evidence-wall-retry-2660.spec.ts`, `frontend/tests/evidence-kiosk-rotate-hint-2660.spec.ts`,
  `frontend/tests/evidence-banner-opaque-2660.spec.ts`, `frontend/tests/layout-wall-alert-tile-2660.spec.ts`,
  `frontend/tests/layout-kiosk-health-pill-2660.spec.ts`, `frontend/tests/unit-live-waits-2660.spec.ts`,
  `frontend/tests/unit-wall-followups-2660.spec.ts`.
