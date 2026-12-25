# CALL-ON-WALL-KIOSK-2830 - a call from a door station on a wall display and on the kiosk page

Approved by the product owner on 2026-12-25 ("yes, as a setting of each screen, off at first"), for 2.83. It stands on `TALK-OUT-THEN-RING-2820` and uses the call card that exists (`sw-incoming-call`), not a new one.

## What a screen shows

- A screen is the account that is signed in on it, as in the wall displays. Every one of them is off until an administrator switches it on.
- "Ringing at {entrance}" and how long. Nothing else: no visitor, no worker, no door, no link, no key. The picture of the visitor only where it was switched on for that screen.
- It goes when the call was answered, declined or ended. A screen that got no answer from the server for 12 seconds shows no call, and shows it again when the server is back.
- A critical alert and an emergency announcement take its place, and the fire bar stays above it. A display that sleeps by its schedule is not woken.
- Nothing on it can be pressed, whoever is signed in: no answer, no door, no talk, so no microphone is ever opened by it. What was approved is to show a call.

## The setting

System diagnostics, access control, the calls card: "calls on wall displays and kiosks". For each screen: show calls, from which stations (none chosen = all), the picture, the ring (off; the quiet hours hold it).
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

## Verification

NOT_RUN on this form of the change: everything. An earlier form ran on the computer (server 14 passed; units 20 passed; screens 20 passed and one failed on the tablet, a wall display that took over 5 seconds to come up); those results do not hold for this one.
