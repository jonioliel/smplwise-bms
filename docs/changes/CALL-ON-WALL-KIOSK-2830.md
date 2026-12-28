# CALL-ON-WALL-KIOSK-2830 - a call from a door station on a wall display and on the kiosk page

Approved by the product owner on 2026-12-25 ("yes, as a setting of each screen, off at first"), for 2.83. It stands on `TALK-OUT-THEN-RING-2820` and uses the call card that exists (`sw-incoming-call`), not a new one.

## What a screen shows

- A screen is the account that is signed in on it, as in the wall displays. Every one of them is off until an administrator switches it on.
- "Ringing at {entrance}" and how long. Nothing else: no visitor, no worker, no door, no link, no key. The picture of the visitor only where it was switched on for that screen.
- It goes when the call was answered, declined or ended. A screen that got no answer from the server for 12 seconds shows no call, and shows it again when the server is back.
- On the kiosk page it starts under the header, whatever the height of the header, so the state of the system, the clock and the exit stay in sight. It takes no room: the tiles do not move, and it stays at the top edge when the page is scrolled by up to one screen. On a phone it is at the bottom.
- A kiosk address that draws something else (the synoptic map, a site without a recorder, a page that is closed to the account) shows the same card, once.
- A critical alert and an emergency announcement take its place, and the fire bar stays above it. A display that sleeps by its schedule is not woken.
- Nothing on it can be pressed, whoever is signed in: no answer, no door, no talk, so no microphone is ever opened by it. What was approved is to show a call.

## The setting

System diagnostics, access control, the calls card: "calls on wall displays and kiosks". For each screen: show calls, from which stations (none chosen = all), the picture, the ring (off; the quiet hours hold it).
The line of the card in the list of the settings says on how many screens calls are shown, beside the choice for the staff, and says "off" alone only when no screen shows them. Until the list of the screens was read it speaks of the staff alone.
A person's account can be added by hand, for a desk that has the kiosk page open. It shows the same card. To answer or open from there is not part of this change and has no setting; it waits for a decision of the product owner.

Stored in the setting `intercom.call_screens`, no migration. Reads and writes need `system.configure`; a write is audited with the old and the new value.

## What the server enforces

- `GET /intercom/calls/screen` answers for the account that asks: `{shown, sound, sound_reason, feed, server_time_ms, calls: [{call_id, station_name, elapsed_s, picture}]}`. An account that was not switched on gets `shown: false` and an empty
  list. The station's id is not in it.
- Such an account holds no right to calls. The setting is what lets it see that somebody rings, and only this read gives it. A deny on the station holds here too, and so does an account that lost its access or was disabled.
- The station, its doors and its answer are not in it, for a person's account with those rights too. A row that holds anything else is refused (422).
- `GET /intercom/calls/screen/{call_id}/picture.jpg` is named by the call, and is served exactly where the list says that there is a picture, and only if the call still rings once the camera has answered. 404 for every other reason, a camera that does not answer included. A kept picture from before the
  call, or the last one known, is never served there. `no-store`.
- An unreadable setting shows nothing.
- A restore leaves the setting as it is where there is one, so an older backup does not switch a screen on again. Only an installation without the setting, such as a new computer, takes it from the backup.

## Known limits

- The row belongs to the account. When a wall profile is switched off, the row stays: the account then counts as a person's, and still shows calls if it was given rights to watch in another way. Switch the row off as well.
- A screen without the right to the stations' notices asks every few seconds, so a call can appear or go a few seconds late.
- A screen that was just switched on starts to show calls within a minute, or at once after a reload.
- The wall panel of the home interface has a call sheet of its own and is unchanged.
- On a kiosk page that is taller than two screens, a scroll of more than one screen takes the card out of sight (not on a phone, where it is fixed at the bottom).

## Merge with the 2.82 line

`CALL-OVER-DRAWER-2820` draws the staff card inside a box with a shadow root of its own. There `:host([screen])` is the box, so every rule of a screen's card stops working, with no conflict and no error. A screen that only shows a call must keep its own root: `if (!this.moves || this.screen) return own;`. Run the screens of this row after that merge, pictures included.

Done on `local/CALL-ON-WALL-KIOSK-2830`, 2026-12-27: the 13 commits of this row were moved one by one onto 2.82 (`f3f1d15f65`), and the line above is in `createRenderRoot`. The rest of the old branch is in 2.82 already.

## Verification

On 2.82 (`local/CALL-ON-WALL-KIOSK-2830`): the wire types and the API inventory were generated again. Everything else is NOT_RUN there. What follows is of the old branch.

On the computer, 2026-12-26, one worker, a built site, a mocked API for the screens. No real station, display or sound.

On `ecc1ea6b49` (server) and `0b30b35710` (the rest; between them only a test and the API inventory changed):

- Server, `test_call_on_wall_kiosk_2830.py`: 21 passed. On the code before the last change of behavior (`c68c6d4656`): 7 failed, 14 passed. The tests beside it (calls, intercom, restore, backup, settings): 265 passed.
- Types, eslint, missing translations, count forms: clean. The API inventory is as the generator writes it.
- Units: 43 passed. Screens of this row: 25 passed, 8 skipped (a phone never gets the wall display).
- Screens beside it (`ecc1ea6b49`): the home call sheet 24 passed; the staff card 38 passed, 4 skipped; a ring during a read 25 passed on the desktop, skipped on the other two.
- `evidence-talk-out-then-ring-2820.spec.ts`: 3 of 6 fail on the desktop, the tablet and the phone, and the same 3 on the base (`463d6edac9`). They belong to `TALK-OUT-THEN-RING-2820`.
- Design ratchet: `home/home-styles-extra.ts` is over the baseline by 9 pixel values. This row does not touch it; it came with the base.

NOT_RUN: everything after `ecc1ea6b49` (the line of the calls card, the place of the call on the kiosk page, and the kiosk addresses that draw something else) with its tests, types included; the pixel baselines.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "CALL-ON-WALL-KIOSK-2830", "title": "A call from a door station on a wall display and on the kiosk page, a setting of each screen", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["TALK-OUT-THEN-RING-2820"], "chapters": [], "screens": ["#/live/wall", "#/kiosk/all", "#/system/diagnostics"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["No screen shows a call until it is switched on", "A screen shows the entrance and the time, and nothing on it can be pressed", "The picture is shown only where it was switched on",
  "The state of the system on the kiosk stays in sight during a call"],
 "requirement_ids": ["R-CALL-ON-WALL-KIOSK-2830-1"], "test_ids": ["AT-CALL-ON-WALL-KIOSK-2830-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/services/intercom_call_screens.py", "frontend/src/screens/system-call-screens.ts", "frontend/src/components/sw-incoming-call.ts", "docs/changes/CALL-ON-WALL-KIOSK-2830.md"],
 "evidence": ["docs/changes/CALL-ON-WALL-KIOSK-2830.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-CALL-ON-WALL-KIOSK-2830-1", "requirement_ids": ["R-CALL-ON-WALL-KIOSK-2830-1"], "task_ids": ["CALL-ON-WALL-KIOSK-2830"],
 "title": "A call on a wall display and on the kiosk: the setting, what is shown, and that nothing can be done from there", "kind": "ui",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["py -3.12 -m pytest smplwise_vms/backend/tests/test_call_on_wall_kiosk_2830.py -q", "cd frontend && npx playwright test tests/evidence-call-on-wall-kiosk-2830.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-26; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
