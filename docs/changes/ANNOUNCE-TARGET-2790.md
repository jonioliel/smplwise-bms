# ANNOUNCE-TARGET-2790 - what a person chose does not change under the finger; a door question says which door

Base: `release/2770-all` (`97669d080`, 2.77.0). Target release: 2.79. No migration, no new permission, no new route, no backend change.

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

Workstation, 2026-12-23, against mocked backends (invented stations; no station, no door, nothing physical):

| Check | Result |
|---|---|
| New spec on 2.77.0 (the red run), desktop and mobile | 27 failed of 28; one of them was the test itself (a card on the second page of the desktop grid), corrected |
| New spec on 2.77.0, runner, mobile | 12 failed of 13 (before the double tap test was added) |
| Build | green |
| New spec on the branch, desktop, tablet and mobile | 44 passed, 1 failed (tablet): the send button was pressed while the list of speech engines was still being read, so it did not answer. The spec now waits for a button that answers; that correction has not been run yet |
| Unit: `unit-announce-target-2790`, `unit-wiskey-stations`, `unit-incoming-calls`, `unit-shell-timers`, `unit-physical-confirm-2540`, the English ratchet, the language packs, `unit-fix-fe3-2571`, `unit-fix-wiskey-2570`, `unit-lows-frontend-2550-wiskey`, `unit-modal-stack-guard-2442`, `unit-station-caps-2600`, `unit-tts-default-2400` | green; the public pages' bundling test ran out of its 30 s once on the loaded workstation and passed with a longer limit |
| Types (application, tests) and ESLint on the changed sources | 0 errors |

Still to run on the runner: the neighbour specs, the whole unit group, the pixel comparison (the announcement pictures
`stations-classic-announce*` are expected to change: the send button carries the target's name), the design ratchet.

**NOT_RUN**: the release gate; a real station; a real WisKey.

## Evidence

Hebrew, light, three sizes: `docs/design/evidence/ANNOUNCE-TARGET-2790/`.

## Registry lines (for the coordinator)

* `management/tasks.json`, new row `ANNOUNCE-TARGET-2790`: epic `ACCESS`, phase `V2`, `owner_role` `frontend`, `requires_hardware` false,
  `status` `REVIEW`, branch `pilot/ANNOUNCE-TARGET-2790`, base `97669d080`. Acceptance: "The targets of the announcement dialog keep
  their places and their identity while it is open; a target that goes away is not replaced; an announcement to more than one station is
  confirmed by the target's name and the number of stations and goes to exactly those; every screen that opens a door says which door,
  on the button and in the question, whenever the station has more than one, in the same words."
* `management/test_catalog.json`, new row `AT-ANNOUNCE-TARGET-2790-1` (requirement `R-ANNOUNCE-TARGET-2790-1`): `status` `NOT_RUN` as a
  catalog record, `evidence` `["docs/changes/ANNOUNCE-TARGET-2790.md"]`, test files
  `frontend/tests/evidence-announce-target-2790.spec.ts`, `frontend/tests/unit-announce-target-2790.spec.ts`.
