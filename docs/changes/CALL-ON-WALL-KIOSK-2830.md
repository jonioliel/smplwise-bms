# CALL-ON-WALL-KIOSK-2830 - a call from a door station on a wall display and on the kiosk page

Approved by the product owner on 2026-12-25 ("yes, as a setting of each screen, off at first"), for 2.83. It stands on `TALK-OUT-THEN-RING-2820` and uses the call card that exists (`sw-incoming-call`), not a new one.

## What a screen shows

- A screen is the account that is signed in on it, as in the wall displays. Every one of them is off until an administrator switches it on.
- "Ringing at {entrance}" and how long. Nothing else: no visitor, no worker, no door, no link, no key. The picture of the visitor only where it was switched on for that screen.
- It goes when the call was answered, declined or ended. A screen that got no answer from the server for 12 seconds shows no call, and shows it again when the server is back.
- A critical alert and an emergency announcement take its place, and the fire bar stays above it. A display that sleeps by its schedule is not woken.
- No press leads away from the page. When talk is not possible from there, only the reason is shown.

## The setting

System diagnostics, access control, the calls card: "calls on wall displays and kiosks". For each screen: show calls, from which stations (none chosen = all), the picture, the ring (off; the quiet hours hold it).
A person's account can be added by hand, for a desk that has the kiosk page open. Only for such an account: "show only" (the default) or "answer and door, by the rights of the account".

Stored in the setting `intercom.call_screens`, no migration. Reads and writes need `system.configure`; a write is audited with the old and the new value.

## What the server enforces

- `GET /intercom/calls/screen` answers for the account that asks: `{shown, sound, sound_reason, feed, server_time_ms, calls: [{call_id, station_name, elapsed_s, picture, act}]}`. An account that was not switched on gets `shown: false` and an empty
  list. The station's id is not in it.
- Such an account holds no right to calls. The setting is what lets it see that somebody rings, and only this read gives it. A deny on the station holds here too, and so does an account that lost its access or was disabled.
- `act` is the staff card's own answer for the same account, so it never holds more than the account may do. A wall display or a kiosk account never gets it, whatever is stored, and the setting refuses to store it (422). The answer, the
  door and the talk stay on their own routes with their own checks.
- `GET /intercom/calls/screen/{call_id}/picture.jpg` is named by the call. 404 when the picture is not switched on, for another station, and once the call no longer rings. A kept picture from before the call, or the last one known, is
  never served there. `no-store`.
- An unreadable setting shows nothing.

## Known limits

- A screen without the right to the stations' notices asks every few seconds, so a call can appear or go a few seconds late.
- A screen that was just switched on starts to show calls within a minute, or at once after a reload.
- The wall panel of the home interface has a call sheet of its own and is unchanged.

## Verification
