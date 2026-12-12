# CAMGEAR-2631 - the single-camera screen froze on Provision-ISR cameras (gear, quality, day timeline)

Branch `fix/2631-camgear` from `origin/release/2631-all` (`0878d3e2f`), worktree `C:\cloude\wt-camgear-2631`. Owner report from
the NMC site on 2.63.0 (12.12): on the new single-camera screen (CAMWALL-REDESIGN-2630) of a recorder camera, the gear does not
open the settings drawer and the quality cannot be changed; the day timeline stays on "קורא את היום של המצלמה…". Target 2.63.1.

## Root cause

`frontend/src/screens/live-camera.ts` `loadDay()` took the zone of the day's recording search
(`GET /cameras/{id}/recordings` `timezone`) as an IANA zone. A Provision-ISR recorder does not answer an IANA name there: the
backend labels the recorder's own clock `device:<POSIX TZ>` (`services/recorders/provision_playback.py` `_zone_label`); at NMC the
answer is `device:IST-2IDT,M3.5.5/2,M10.5.0/2`. The screen stored it as its zone (`this.zone = tz`) and then:

1. `dateInZone(new Date(), tz)` threw `RangeError: Invalid time zone specified` - the day was never stored (the timeline kept
   "reading the camera's day");
2. every later render called `renderTimeline()` -> `minuteInZone(..., this.zone)`, which threw the same error. Lit gives up the
   update, so the screen stayed at its last good render: the gear set `gear = true` but the drawer was never drawn
   (`aria-expanded` stayed `false`), "עוד" (where the quality is chosen, decision 15) never opened, the picture keys never saw
   the player playing (full screen disabled, no audio key).

Not the drawer: `a9ce6df8a` (the drawer closes only on its own `close` event) is correct and unchanged. Not permissions: the
same freeze happens for an administrator and for a viewer with camera rights only. Hikvision recorders (the lab, every gate
fixture) answer an IANA zone, and the gate's camera-screen specs used offline cameras or cameras without a recorder - so this
path was never exercised.

Observed read-only at NMC (GET only, over ingress, user `smplwise`): the camera's `recordings` answer above; `osd`, `schedules`,
`zones`, `capabilities`, `smart` answer 409 `vendor_unsupported` (handled, not involved).

## Fix

- `frontend/src/api/recordings.ts`: `knownZone(zone)` - true only for a zone the browser's Intl accepts.
- `live-camera.ts` `loadDay()`: the day's zone is the first KNOWN zone of the recording search and the events answer (the
  events answer always carries the installation's IANA `time.zone`), else the screen's current zone. An unknown label is never
  stored, so nothing in a render can throw on it.

## Tests

- New `frontend/tests/evidence-camgear-2631.spec.ts` (mocked API, the NMC shapes): an NVR camera whose recording search names
  `device:...`; on desktop (laptop form), tablet and phone (modal sheet), for an administrator and for a camera-only viewer:
  the day is read and drawn, the gear opens the drawer, a dialog inside the drawer (rename) closes on its own close key and the
  drawer stays open (the intent of `a9ce6df8a`), the drawer closes on its own close key, "עוד" changes the quality both ways,
  and no uncaught page error. Plus the 1920 large-screen form (the owner's): the drawer replaces the side panel and gives it
  back. Fails on `0878d3e2f` (timeline `data-ready="no"`, page error "Invalid time zone"), passes with the fix.
- No pixel baseline moves for the existing fixtures (their recording searches answer IANA zones or none).
