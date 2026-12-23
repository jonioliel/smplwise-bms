# ANNOUNCE-TARGET-2790 - what a person chose does not change under the finger; a door question says which door

Written on `release/2770-all` (`97669d080`, 2.77.0); `pilot/TRAIN-2790` (`dcd083f29`, with 2.78.0) is merged into the branch. Target release:
2.79. No migration, no new permission, no new route, no backend change.

## The rule

1. **A chosen target stays the chosen target.** The targets of the announcement dialog keep their places and their identity for as long
   as the dialog is open. What becomes known later (the floors and areas are read after the stations) is added at the end.
2. **A target that goes away is never replaced by another one.** It stays in its place, marked, still chosen; the dialog says so and
   nothing can be sent until another target is chosen. A dialog opened from a station that cannot speak opens with nothing chosen.
3. **An announcement to more than one station is confirmed first**, by the target's name and the number of stations. Exactly the stations
   of the question are sent to. The question opens on "back", and its button answers after half a second (a double tap is one gesture).
   One station is sent to with one press; the send button carries its name.
4. **A door question says which door whenever the station has more than one**, on every screen that opens a door, in the same words:
   the door's name, or "lock N" without one. A name that both doors have, or one longer than 18 characters, comes after the number, so
   the number is not the part that is cut on a phone. A station with one door reads as before.
5. **Door buttons are kept by the door, not by the place in the row**, so a button never becomes another door's when the list changes.

## Every place that opens a door

| Place | Before | Now |
|---|---|---|
| Stations screen: card, row, table, drawer; also during a video call | two doors without names: the question named only the station | "open lock 2 at the lobby?"; the button says "lock 2" |
| Incoming call banner (every screen, also on a phone) | two doors without names: the question named only the station; the button said a bare number | the button and the question say which door, and the station |
| Call on the home screen | the same question; both buttons read "open door" | the buttons themselves and the question say which door |
| Entry center | already "lobby - lock 2"; one name for both doors was not told apart | the shared rule |
| Doorbell notification | names the station; the server refuses a station with more than one door (`intercom_lock_required`), and any opening while it has no copy of the station | unchanged |
| Home door card, devices panel, map | the lock entity's own name | unchanged |
| Emergency opening | the kind of opening, the number of doors and the scope | unchanged |
| Residents app | no door opening found | unchanged |

The rule lives in one place: `frontend/src/access-control/door-question.ts` (`askedDoor`). The targets: `holdTargets` in
`frontend/src/screens/wiskey-stations-logic.ts`.

The message dialog of the people screen was read for the same pattern: its recipients are fixed when it opens, and a send to more than
one person is confirmed. No change.

## Verification

The automatic entry check did not run (the push watcher of the runner was paused that morning); the runs below stand in its place.

### Before the merge (2.77.0 and this change)

Workstation, 2026-12-23, against mocked backends (invented stations; no station, no door, nothing physical):

| Check | Result |
|---|---|
| New spec on 2.77.0 (the red run), desktop and mobile | 27 failed of 28; one of them was the test itself (a card on the second page of the desktop grid), corrected |
| New spec on 2.77.0, runner, mobile | 12 failed of 13 (before the double tap test was added) |
| Build | green |
| New spec on the branch, desktop, tablet and mobile | 44 passed, 1 failed (tablet): the send button was pressed while the list of speech engines was still being read, so it did not answer. The spec now waits for a button that answers; that correction passed on the merged head |
| Unit: `unit-announce-target-2790`, `unit-wiskey-stations`, `unit-incoming-calls`, `unit-shell-timers`, `unit-physical-confirm-2540`, the English ratchet, the language packs, `unit-fix-fe3-2571`, `unit-fix-wiskey-2570`, `unit-lows-frontend-2550-wiskey`, `unit-modal-stack-guard-2442`, `unit-station-caps-2600`, `unit-tts-default-2400` | green; the public pages' bundling test ran out of its 30 s once on the loaded workstation and passed with a longer limit |
| Types (application, tests) and ESLint on the changed sources | 0 errors |
| Neighbours: stations, announcement engine, layout of the announcement dialog (desktop, mobile) | 112 passed, 6 skipped |
| Neighbours: call banner, physical confirmations, door results, home screen, entry center actions (desktop, mobile) | 95 passed, 40 skipped, 3 failed, all in `home-simple-2420`: see "The three home screen failures" |

### On the merged head

Runner, 2026-12-23, `d1569cf0c` (`dcd083f29` and this change), against mocked backends:

| Check | Result |
|---|---|
| Build; types (application, tests) | green; 0 errors |
| New spec `evidence-announce-target-2790`, desktop, tablet and mobile | 45 passed |
| Announcement and its targets: `evidence-wiskey-stations`, `evidence-tts-default-2400`, `layout-audit30wk-components` (the announcement tests), desktop and mobile | 30 passed |
| Door buttons and questions: `evidence-incoming-call`, `evidence-physical-confirm-2540`, `evidence-door-result-2630`, `evidence-wiskey-actions`, desktop and mobile | 62 passed, 18 skipped |
| Home screen: `home-simple-2420` | 22 passed |
| Unit files of the changed sources (the list above) | 166 passed, 4 skipped, 1 failed: the English ratchet names two keys of the meter pages (`meter-control: x_board`, `x_long`), which came with `dcd083f29` and are not of this change; their correction is on another branch |
| Pictures: `pixel-wiskey-stations`, `pixel-incoming-call`, desktop and mobile | before the refresh 25 passed, 1 skipped, 2 different; four pictures were refreshed on the runner, then 27 passed, 1 skipped |

The four refreshed pictures, all of the announcement dialog, each looked at beside the old one: `stations-classic-announce-1440`,
`stations-classic-announce-390` (the order of the targets, and the target's name on the send button), `stations-classic-announce-sent-1440`,
`stations-classic-announce-sent-390` (the order of the targets only). No other picture of these two specs changed.

### The three home screen failures

`home-simple-2420.spec.ts:65` and `:208` (phone size: the home screen was not drawn within 5 s) and `:269` (the cost estimate was not there):

* failed on 2.77.0 with this change (the application sources of `2ce14345b`), on the workstation, one run;
* passed on `d1569cf0c` (2.78.0, the head `dcd083f29` of 2.79, and this change), on the runner, one run.

Both the code and the machine differ between the two runs, so the cause is not established. They were not run on 2.77.0 without this change.

**NOT_RUN**, covered by the full gate of 2.79: the other neighbour specs (skins, deep links, the stations layout sweep, the wall at night, the
read-only station, the settings cards), the whole unit group, ESLint on the tests, the design ratchet. **NOT_RUN** at all: a real station, a
real WisKey.

## Evidence

Hebrew, light, three sizes: `docs/design/evidence/ANNOUNCE-TARGET-2790/`.

## Registry lines (for the coordinator)

* `management/tasks.json`, new row `ANNOUNCE-TARGET-2790`: epic `ACCESS`, phase `V2`, `owner_role` `frontend`, `requires_hardware` false,
  `status` `REVIEW`, branch `pilot/ANNOUNCE-TARGET-2790`, base `dcd083f29`. Acceptance: "The targets of the announcement dialog keep
  their places and their identity while it is open; a target that goes away is not replaced; an announcement to more than one station is
  confirmed by the target's name and the number of stations and goes to exactly those; every screen that opens a door says which door,
  on the button and in the question, whenever the station has more than one, in the same words."
* `management/test_catalog.json`, new row `AT-ANNOUNCE-TARGET-2790-1` (requirement `R-ANNOUNCE-TARGET-2790-1`): `status` `NOT_RUN` as a
  catalog record, `evidence` `["docs/changes/ANNOUNCE-TARGET-2790.md"]`, test files
  `frontend/tests/evidence-announce-target-2790.spec.ts`, `frontend/tests/unit-announce-target-2790.spec.ts`.
