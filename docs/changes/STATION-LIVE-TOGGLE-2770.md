# STATION-LIVE-TOGGLE-2770 - a picture or live video on the station cards of both entry screens

## State and next step

| | |
|---|---|
| Branch | `pilot/STATION-LIVE-TOGGLE-2770`, from `bd934e3ae` (the 2.76 train head) |
| Status | **REVIEW** - tested on the PC and on the runner (numbers below); the full gate runs with the 2.77 train |
| Owner's words (21.12) | "בשני המסכים האלה צריך לאפשר להציג וידאו חי או תמונה עם כפתור שמשנה את זה לכל התחנות או לתחנה ספציפית" |
| Screens | "תחנות ודלתות" (`screens/wiskey-stations*.ts`), "מרכז הכניסה" (`screens/wiskey-overview.ts`) |
| Server | no change: no new route, no new setting, no migration |
| Next step | the 2.77 train merges it; no pixel baseline needs a refresh (runner, 2026-12-22) |

## What the user sees

* **A common choice in the toolbar of both screens**: "תמונה" / "וידאו חי" (the product's segmented control, with the picture and
  live icons). It switches every station and forgets the cards' own choices. On the stations screen it is offered in the cards view
  (the list and the table keep their small stills).
* **A key on every camera card** (a round key in the bottom end corner of the picture, with the live icon; pressed = live video): it
  switches that station only, and its choice wins until the next press of the common choice. A press on the key is its own; a press
  anywhere else on the picture opens the station as before.
* **The choice is kept for the signed-in user and is the same on both screens** (default: a picture). It survives a reload and is
  shared between open tabs.
* **While live**: the station's camera plays in the card, with a small "חי" tag ("מתחבר" before the first frame). The still is the
  poster until the first frame.
* **Edge cases**: a station without a camera - no key, the card as before; a station whose video is not offered (no live video, not
  ready) - stays a picture with no key, even when everything is live; the administrator setting `access.station_media` off - the common
  choice is shown disabled with the short reason "כבוי בהגדרות" (its default is not changed); a user without the live video
  permission - no common choice and no keys; a stream that fails - the card shows its picture again with a small "וידאו לא זמין" mark,
  never an empty box, and the stream is tried again after a minute (the camera cards' rule).
* **Load**: a card plays only while it is on screen in a visible tab (an IntersectionObserver and `visibilitychange`); it lets go of
  its stream after the grace of the camera cards' budget when it leaves the screen. The entry screens share one budget
  (`CardLiveBudget`, the class of the camera cards) capped by the same setting (`liveCapOf`), and the relay's remote cap gives the slot
  back. The card of the station whose drawer is open shows its picture: the drawer's own player is the only channel for it. The
  descriptor read (`GET access-control/stations/{id}/media`) is made only for a card that wants live video, once per station for both
  screens (30 s), never in picture mode.

## The entry center's grey square "צילום" (owner's screenshot, 21.12)

**Why the picture was empty.** The entry center drew the still's `<img>` and its "צילום" tag at once, with nothing for the time the
picture is on its way and nothing after a failure but the next refresh a minute later. The server keeps a station's still for
`snapshots.max_age_s` (60 s); the first screen to ask after that waits while the server takes a fresh frame from the station (seconds,
and longer when many cards ask at once behind the browser's connection limit), and the other screen, asking a moment later, got the
copy the server had just stored at once. So one screen showed a grey box labelled "צילום" with no picture while the other showed the
picture. A failed picture stayed a box with words for up to a minute.

**What changed.** The still has three phases (`wiskey/station-picture.ts` `StillWatch`, shared by both screens): until its first
picture is here it shimmers with "טוען תמונה…" and no tag; once a picture loaded it keeps it through the refresh rounds; a picture that
failed says "התמונה לא נטענה" with a "נסה שוב" key and is asked again by itself (a probe outside the page, the waits of
`components/still-retry.ts`, a few times; each try with a fresh address), and the card shows the probed picture once it loads. The
stations screen's cards got the same loading phase and automatic retry.

**Two small fixes in that card**: the station's name wraps to a second line before it is cut (it was one line with an ellipsis next
to the icon and the badge), with the whole name as its tooltip; "מצלמה בלבד" shows only for a station that has a camera - a station
with neither a lock nor a camera now says "ללא דלת מנוהלת".

## Persistence: why the browser and not the user's server preferences

The user's server preferences (`/me/prefs`) accept a closed list of keys; a new key is a server API change, which the card forbids
without a stop. The choice is therefore kept like the stations screen's own view choice (`sw.wiskey.stations.view`): in the browser's
storage, under one key per signed-in user (`sw.wiskey.stations.picture.<user id>`). It follows the user on this browser, not to
another device (question 1 in the report).

## Files

* `frontend/src/wiskey/station-picture.ts` (new) - the pure rules (`parsePictureChoice`, `chooseAll`, `chooseOne`, `pictureOf`,
  `generalToggle`, `cardLive`, `videoOf`, `stillPhase`, `stillRetryAfter`, `lockFact`), the per-user storage and its event, the shared
  descriptor read, the entry screens' live budget and `StillWatch`.
* `frontend/src/components/wk-station-picture.ts` (new) - the live layer of one card: `sw-camera-tile` on the station's relay path,
  the tag, the card's key; on-screen and visible-tab rules; `picture-toggle` / `picture-failed` events.
* `frontend/src/screens/wiskey-stations.ts`, `wiskey-stations-views.ts`, `wiskey-stations-css.ts` - the common choice, the layer in
  the card's picture, the still's loading phase and retries.
* `frontend/src/screens/wiskey-overview.ts` - the common choice, the layer in the door card's still, the still's phases, the name and
  the lock line.
* Words (Hebrew and English): `i18n/wiskey-station-media.ts` (+ `lang/en`), `i18n/wiskey-stations.ts` (+ `lang/en`),
  `lang/en/i18n/msg/wiskey.ts`.
* Tests: `frontend/tests/unit-station-live-toggle-2770.spec.ts`, `frontend/tests/evidence-station-live-toggle-2770.spec.ts`.

## Tests (PC)

Run on the PC (Windows, Node 24), on the branch's own build; the runner was busy with the 2.76 gate and was not used.

| Check | Result |
|---|---|
| `tests/unit-station-live-toggle-2770.spec.ts` (16 tests: the stored choice, who gets which button, when a card plays, the ceiling, what a station offers, the still's phases and retries, `StillWatch`, the lock line) | 16 passed |
| Targeted unit files (Node): the new spec, every `unit-*wiskey*`, `unit-i18n-*`, station, camera card and still retry spec - 77 files | 681 passed, 2 skipped, 0 failed |
| `tests/evidence-station-live-toggle-2770.spec.ts` - 6 tests x desktop / tablet / phone: common choice, a card's own choice, kept after a reload and shared, failed stream falls back, setting off / no permission, the entry center's still phases, lock line and name, "no lock and no camera" | 18 passed |
| Existing screen specs of both screens, desktop and phone (`evidence-wiskey-stations`, `evidence-wiskey-station-media`, `evidence-wiskey-station-ops`, `layout-wiskey-stations`, `layout-wiskey-station-media`, `evidence-wiskey-credentials`, `evidence-akuvox-media-2700`, `evidence-wiskey-camera`, `evidence-wiskey-actions`, `evidence-wiskey-door-tech`, `evidence-wkwater-2331`, `layout-noscroll-1366`, `pixel-wiskey-stations`, `pixel-wiskey-station-media`, `layout-audit30h-wiskey`) | 309 passed, 121 skipped (the pixel comparisons have Linux baselines only, and the specs' own phone / skin skips), 0 failed |
| `tsc -p tsconfig.json` (app) and `tsc -p tsconfig.tests.json` | clean |
| ESLint on every changed file | clean |
| `unused-exports --enforce` | OK (no export outside the baseline) |
| `bundle-budget --dir dist --enforce` | OK |
| Design detector (impeccable) on the changed UI files | no findings |

**NOT_RUN**: the runner gate (busy with 2.76, not touched); the pixel comparisons (Linux baselines, runner only); the new tests
against the base build - they are red there by construction (the unit spec imports `wiskey/station-picture.ts`, which the base does
not have - committed first, red, as `211dabee9`; the screen spec looks for the common choice, `wk-station-picture`,
`data-still-phase` and `data-wiskey-lock-fact`, none of which the base draws), but that run was not made; a real station (no lab or
customer site was touched).

## Tests (runner, 2026-12-22, `4899ae158`, the branch's own build, committed Linux baselines)

| Check | Result |
|---|---|
| `tsc` (app and tests), `npm run build` | clean |
| Unit suite (`playwright.unit.config.ts`) | 7116 passed, 34 skipped, 0 failed |
| Screen specs: evidence of WisKey, stations, Akuvox; layout of WisKey, overview, no-scroll and audit30h - desktop, tablet, phone | 1080 passed, 957 skipped, 0 failed |
| Every `pixel-*` spec, desktop and phone | 631 passed, 99 skipped, 1 failed |

The one failure is `pixel-medium-rest-2540.spec.ts:36` [mobile], the kiosk's counters: a 5 s wait for a word ran out while the machine's
load was above 40. The branch does not touch that screen; the file alone passed 5 of 5 on the same build. Every WisKey and station
picture matched, `layout-audit30h-wiskey` included.

**NOT_RUN**: the full release gate; a real station.

## Pixel baselines

**Checked on the runner on 2026-12-22: none changed.** What was expected before that run:


Expected to change: **none** of the committed baselines shows the new controls - the personas of the pixel mocks
(`tests/wiskey-stations-mocks.ts`, `tests/access-control-mocks.ts`) do not hold `video.live`, so neither the common choice nor the
card keys are drawn there, and every station of those mocks has a lock. To be checked on the runner (they may move by a pixel):

* `tests/layout-audit30h-wiskey.spec.ts-snapshots/overview-classic-light-1440-*` - the station name is now a two-line clamp
  (`-webkit-box`) instead of one nowrap line;
* `tests/pixel-wiskey-stations.spec.ts-snapshots/*` and `tests/pixel-wiskey-station-media.spec.ts-snapshots/*` - the card picture is
  an isolated stacking context now, and a still that has not arrived shimmers instead of an empty box (the shots wait for the
  pictures, so no change is expected).

The refresh, if any, is the runner's (`--update-snapshots` on the gate host), not done here.

## Evidence

Hebrew, light, the mocked backend (invented stations, drawn stills, a drawn canvas for the live picture): both screens, a picture and
live video, desktop, tablet and phone - `docs/design/evidence/STATION-LIVE-TOGGLE-2770/` and the owner's copy in
`private/planning/station-live-toggle/`.

## Registry lines

* `management/tasks.json`: `STATION-LIVE-TOGGLE-2770` (REVIEW), requirement `R-STATION-LIVE-TOGGLE-2770-1`, acceptance
  `AT-STATION-LIVE-TOGGLE-2770-1` (NOT_RUN on the runner); views regenerated with `scripts/project_status.py --write`.
