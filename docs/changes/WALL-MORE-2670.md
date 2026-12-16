# WALL-MORE-2670 - wall follow-ups of the review of 15.12: a red browser case for the late first picture, findings 5-8

## State and next step (15.12)

**Stands:** done; red and green proved for every finding (see Tests). Red on the PC (the test server was off 18:09-20:35): finding 1 on
`d8d557db4`, findings 5-8 on `ab091d76c`. Green on the test server at the head: the touched checks, the unit files, `evidence-wall-retry-2660`
and the wall / kiosk / camera wall lane on desktop, tablet and mobile, 0 failed. Left: the player specs (4) and the wall pixel specs (4),
queued in slot C (`~/work/wm2670b_job.sh`, result in `~/work/WALL-MORE-2670-result.txt`); the queue waits for the 2.66 release gate.

**Next step:** read part 2's result when it has run (it removes its worktree itself); then merge (this branch brings WALL-FOLLOWUPS-2660 too).

Branch `pilot/WALL-MORE-2670` from `origin/pilot/WALL-FOLLOWUPS-2660` (`ab091d76c`), worktree `C:\cloude\wt-wallmore-2670`. Target: the
version after the WisKey package, together with WALL-FOLLOWUPS-2660 (this branch contains it, so merging this one brings both). Frontend
only; no server change, no setting, no stored value, no look change (the key's icon and tooltip and the pill's visible words are as they
were). Input: the independent review `private/review/REVIEW_WALL_FOLLOWUPS_2026-12-15.md` (findings 1-8) and
docs/changes/WALL-FOLLOWUPS-2660.md (findings 1-4 fixed there).

| Finding | What | Here |
|---|---|---|
| 1 | a working camera with a late first picture skipped for minutes on a rotating kiosk | fixed in WALL-FOLLOWUPS-2660; here the browser case that is red on the source before that fix |
| 5 | two tiles of one camera climb twice as fast | fixed |
| 6 | leftovers over days: none; only `videoService.reset()` drops the waits' listener | fixed (the reset keeps listeners) |
| 7 | the tile's retry key: the same name 16 times, the focus falls to the page | fixed |
| 8 | the kiosk's health pill: a name in the other language cut at its beginning; the sentences only in `title` | fixed |

## 1. Finding 1: a browser case that is red on the source before its fix

**Why the case of WALL-FOLLOWUPS-2660 was green on the old source.** Its camera is the second tile of a 2x2 page: it starts 0.4 s after the
page, so a 15 s turn cuts its try after about 14.6 s. The old rule counted every cut try of 8 s and more as a whole silent try; the new one
adds the cut time up and counts one silent try per 20 s of it. Followed by hand through `holdTry` (a tile that gets a camera whose wait is
not over holds it without a socket, and a try made at the end of such a hold is short), the old rule reaches the long wait (60 s, the key)
after eight visits that miss the camera, the new one after ten. The case gave seven missed visits: below both, so it passed on both.

**The new case** (`evidence-wall-retry-2660`, "a camera on a page of 16 ..."): a kiosk of two pages of 4x4 (32 cameras), 15 s a page. The
camera is the eleventh tile; the kiosk starts its tiles 0.4 s apart, so the try begins 4 s after the page and a visit gives it about 11 s
of accepted time - a loaded kiosk, the review's case. Its first picture comes 20 s after the video service's answer, so it misses nine visits
in a row; then it comes after 6 s. The case asserts: the long-wait key never shows, and the camera plays at the first or second visit after the
nine. By hand: the old rule counts each such visit (11 s >= 8 s) and shows the key from the ninth visit on (one minute without a socket);
the new rule counts about one silent try per two visits (11 s of 20 s) and is at its fourth or fifth wait (24-30 s, no key) after nine.
The 16-tile page is what makes the two rules differ by more than a visit: on the 2x2 page they differ by two visits only, which a test that
must not be flaky cannot hold apart.

**Result:** red on the source of `d8d557db4` (PC): the long-wait key seen on the working camera (20 s of the samples) after nine missed
visits. Green at the head (test server, desktop, tablet and mobile): nine visits missed, the key seen 0 s, it played. Passed on `ab091d76c`
too, where finding 1 is fixed (PC). Details in Tests.

## 2. Finding 5: two tiles of one camera

**Cause.** `LiveWaits.silent` added one silent try per call, and the record is the camera's: the camera wall's focus tile and the same
camera in the grid fail in the same round, and each added one. The camera reached the 5-minute wait after four rounds instead of eight.
A single tile never calls `silent` while its own wait runs (it holds its socket for the whole wait, `holdTry`).

**Change** (`api/live-waits.ts`, `components/sw-live-player.ts`). `silent` while the wait another try set still runs adds nothing and
answers the rest of that wait; the tile's timer ends with the first tile's. The tile's long-wait key follows the camera's whole wait
(`retryIn(delay, whole)`), not the rest: both tiles show the key together. What ends a wait early (the camera plays, its status turns online, a
person presses) ends it for both, and the next silent try counts again. A cut try that completes a whole try's worth while the wait runs
adds nothing either (the same call); on the kiosk a camera is on one tile per page, so this does not happen there.

**Not changed:** both tiles still open their sockets in the same round (the review says so, and its smallest fix leaves it).

## 3. Finding 6: leftovers over days

The review found none; its one remark: `videoService.reset()` (a test helper) cleared every listener, also the module-level one of
`api/live-waits.ts` that ends every camera's wait when the video service is back - gone for the rest of a test file after a reset of the
shared watch. **Change** (`api/video-service.ts`): `reset()` resets the watch's state and keeps the listeners; each listener ends itself with
the function `subscribe` returns. No caller resets the shared watch today (the one unit test that calls `reset()` uses its own instance), so
this is a trap removed, not a fault a user saw.

## 4. Finding 7: the tile's retry key

**Cause.** The key (a tile that waits longer than 30 s) was named only "נסה שוב": on a wall of 16 tiles a screen reader heard the same
words 16 times. A press ends the wait, so the key is replaced by the icon, and the keyboard focus that was on it fell to the page.

**Change** (`components/sw-live-player.ts`, `components/sw-camera-tile.ts`, the English text table). The tile passes its camera's name to
the player (`cameraName`); the key's accessible name is "נסה שוב: <camera>" ("Try again: <camera>"); without a name it stays "נסה שוב". A press
(mouse, Enter, Space) moves the focus to the tile the player is in (the tile is a control of its own: it opens the camera with Enter). The
key's icon, place and tooltip (`title`) are unchanged.

**Not changed:** a button inside a tile that is itself a button - the same pattern as the existing H.265 key, as the review says.

## 5. Finding 8: the kiosk's health pill

**Cause.** The first fault's name (`.what`) took the page's direction. A long English name in the Hebrew interface overflowed to the left and
the three dots, at the line's end in a right-to-left line, hid its first letters (and the reverse in English). The full sentences were only in
`title`: not on a touch kiosk, not by keyboard, not read reliably by a screen reader.

**Change** (`screens/kiosk-wall.ts`). The name carries `dir="auto"`: it takes the direction of its own first letters, so it is cut at its end.
The pill carries `role="status"` and an accessible name: the state and every sentence ("מערכת: שגיאה · <sentence> · <sentence>"). The
role is there because an accessible name on a plain span is not allowed (and is ignored by some readers); a status is what the pill is,
and a change of the system's state is then announced politely. The visible words and the tooltip are unchanged.

## Tests

The test server was off from about 18:09 to 20:35 on 15.12 (its restart lost the queued run). The red runs and the static checks ran on the
PC (`run_heavy.sh`, Windows, Chromium; the PC was loaded with other agents' jobs). The red runs build the older source with the head's tests
(`git checkout <commit> -- frontend/src`, restored after; no file was added to `src` since either commit).

**Static checks (PC, head 2fb7da0b1):** tsc app 0 errors, tsc tests 0 errors, eslint of the six touched source files 0, eslint of the three
touched specs 0.

**Unit (PC):** `unit-live-waits-2660.spec.ts` at the head: 13 passed. With `api/live-waits.ts` and `api/video-service.ts` of `ab091d76c`:
2 failed, 11 passed - exactly the two new cases: finding 5 (the second tile's silent try answered 120000 instead of the rest of the running
wait, 58500) and finding 6 (after `videoService.reset()` the waits' listener was gone: the camera still waited when the video service came back).

**Red 1 (PC, desktop): finding 1, the source of `d8d557db4`** (before WALL-FOLLOWUPS-2660's fix): the new case "a camera on a page of 16 ..."
failed for the reason it was written for: the long-wait key was seen on the working camera (20 s of the samples, expected 0), after at least
nine missed visits (the setup held).

**Red 2 (PC, desktop): findings 7 and 8, the source of `ab091d76c`** (this row's base): 10 failed, 38 passed (45 min).
- For the expected reason (6): finding 7 - "the long-wait key names its camera" on the kiosk wall and on the camera wall, and "its tile offers a
  key" on both (its name assertion is now "נסה שוב: מצלמה 2"; the old source names it "נסה שוב"); finding 8 - "a long name in the other
  language ..." in Hebrew and English.
- From the PC's load, not from the source (4): "15 s a page ..." twice (the 300 s test time ran out), "the page seen again ..." (two wakes
  288 ms apart where the case asks at least 350), the pill's "en: one fault says its name alone ..." (the pill not found within 20 s). All
  four are cases of WALL-FOLLOWUPS-2660 that this row does not change; they are run again on the test server (green below).
- Finding 1's new case passed on this source, as it should (finding 1 is fixed there).

**Green (test server, head 2fb7da0b1, slot B, desktop + tablet + mobile, 2 workers):**
- Head build 0; tsc app 0; tsc tests 0; eslint of the touched source 0; unused exports OK (baseline); bundle budget OK (entry 2232.8 KB raw,
  650.9 KB gzip); lazy tags OK; spec lint 0 findings in the three touched specs.
- Unit (touched: `unit-live-waits-2660`, `unit-wall-followups-2660`, `unit-health-go2rtc-2430`, `unit-video-services-2431`,
  `unit-warmup-polish-2421`): 35 passed.
- `evidence-wall-retry-2660`: 84 passed, 0 failed (12.0 min). Finding 1's case on all three: nine visits missed, the long-wait key seen 0 s, it
  played. The four cases that failed on the loaded PC pass here.
- The wall / kiosk / camera wall lane (27 files, incl. `layout-kiosk-health-pill-2660`, `layout-wall-alert-tile-2660`, every
  `evidence-kiosk*`, `evidence-wall*`, `evidence-camwall*`): 390 passed, 0 failed, 636 skipped (the phone / tablet skip lists) (12.2 min).
- The player specs (4: `evidence-warmup-polish-2421`, `evidence-health-go2rtc-2430`, `evidence-video-services-2431`,
  `evidence-video-sub-fallback-2402`) and the wall pixel specs (4: `pixel-wall-followups-2390`, `pixel-skin-qa-2403`,
  `pixel-skin-qa-followup-2404`, `pixel-medium-rest-2540`): NOT_RUN yet. Part 1 stopped at 20:15 while it waited for a WisKey acceptance run
  (it held slot B idle); part 2 is queued in slot C, which waits for the 2.66 release gate.

NOT_RUN: release gate, real add-on, a site, a real wall tablet, a screen reader.

## Limits

- No screen reader, no real wall tablet, no device: the accessible names and the focus are read from the page in Chromium (Playwright).
- The case of finding 1 proves the difference on a 16-tile page; on a 2x2 page the two rules differ by two visits (see section 1).
- Finding 5 is proved by a unit case on `LiveWaits`; no browser case runs the camera wall's focus tile and grid tile of one silent camera.

## Open questions (the recommended answer is built)

1. The pill's role: `status` (built), so its accessible name is valid and a change of the state is announced. Recommended: keep. The
   other choice is a hidden full text inside the pill, which would change what the page's text is (and the existing layout case).
2. The key's accessible name "נסה שוב: <camera>" (built) rather than a description. Recommended: keep (a description cannot cross the
   tile's shadow root).

## Registry lines (management/*.json not edited)

- `tasks.json`: WALL-MORE-2670, "Wall follow-ups of the review of 15.12: a red browser case for the late first picture, two tiles of one
  camera, the watch reset, the retry key's name and focus, the kiosk health pill's direction and accessible name", branch
  `pilot/WALL-MORE-2670` (contains WALL-FOLLOWUPS-2660), target the version after the WisKey package.
- `test_catalog.json`: no new file. New cases in `frontend/tests/evidence-wall-retry-2660.spec.ts` (finding 1 on a page of 16, finding 7),
  `frontend/tests/layout-kiosk-health-pill-2660.spec.ts` (finding 8, two cases), `frontend/tests/unit-live-waits-2660.spec.ts`
  (findings 5 and 6).
