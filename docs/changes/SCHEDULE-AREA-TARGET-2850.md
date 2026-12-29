# SCHEDULE-AREA-TARGET-2850 - a schedule on a whole floor, sub-area or room

Release 2.85, over the draft of 2.85. Server and bridge 0.11.0; the screen is a branch of its own. Migration 0284. No new permission. Owner approval of the mockup:
29.12, with four answers (below).

## What it does
A schedule can name a place and kinds of devices instead of devices: "every air conditioner on floor 2 off at 22:00". Who it acts for is worked out when the hour
comes. A device that joins the place later joins the schedule by itself when it is of a chosen kind, and one that left the place is left alone. A device can be taken
out by hand.

- Kinds: lighting, air conditioners and fans, heating, outlets, switches, screens and players.
- Through a place, air conditioners, heating and screens and players are only turned off.
- At most 500 devices. A place with more is refused when saving, and does not run.

## The owner's answers
1. Air conditioners through a place: off only.
2. Arx did not run at the hour: up to ten minutes late it still acts. Later it is skipped, with a notice.
3. Whoever chose the place lost the right to part of it: it goes on with the rest, and the managers get a notice.
4. Televisions, players, speakers and amplifiers are turned off with the place, also public screens, and are never turned on by it. Each can be taken out.

## How it works
- The scheduler component keeps the times, days and conditions. Every slot holds one action, `smplwise_bridge.run_target`, with the id of a target and nothing else.
- The target is in Arx (`schedule_targets` and its tables): places, kinds, exclusions, what each slot does, and who saved it. A saved target never changes. A save of
  another place, kind, exclusion or action writes a new one, and whoever saved it is then the one it acts for. A new name, day or hour keeps the target.
- When the slot starts the component calls the service, and the bridge fires `smplwise_arx_schedule_target` with the id. An event proves nothing by itself: Arx acts
  only when a mirrored, enabled schedule holds this target now and one of its slots is due (`services/schedule_target_events.py`).
- Arx then opens the place, checks every device against the rights of whoever chose it, and sends through the group action of the home (`services/device_bulk.py`),
  with its protections: protected devices, doors, players that were not approved, calls signed for each device.
- One run for each planned start. A second message about the same start does nothing.
- Another group action on the same devices: up to 60 seconds of waiting, then "not done".
- A message that did not come: the janitor looks at what was mirrored of the schedule's switch. When the component did start the slot, the run is made up for within
  the ten minutes, or marked `late`. Without such a sign nothing is assumed.
- "Run now" is sent by Arx directly, for the person who pressed: the devices of the target that this person may operate too.
- Copy: a target of its own, of whoever copied. Split and restore from the trash: a target of their own, still of whoever chose the place.
- A bridge older than 0.11.0 refuses the save with `bridge_too_old_for_action`. Ordinary schedules are not affected.

## The answers of the server
- `draft.target` in `POST /schedules`, `PUT /schedules/{id}` and `POST /schedules/preview`; the slots of such a draft have no actions.
- `target` on every schedule of the list, the detail and the trash; null for a schedule of devices. `entities` is empty for it in the list and the trash.
- `GET /schedules/targets/places`, `POST /schedules/targets/preview`, `GET /schedules/{id}/target` (devices, exclusions, last runs).
- `capabilities.area_target` in `GET /schedules/status`; `place_gone` in the review list.
- Every name and number in these answers is of devices the reader may see.

## Limits
- A schedule on `workday` or `weekend` is not made up for when its message was lost: only the component knows those days.
- A run-once schedule that the component deleted a minute after its hour is not made up for either.
- A player or speaker without a power control is listed as one that cannot be turned off. A receiver with several zones is turned off at its main power control.
- `sub_area` is refused when saving until the sub-areas are in the version (FLOOR-SUBAREAS-2850).

## After the update
The bridge 0.11.0 needs one restart of the home platform. Until then everything else works as before, and the choice of a place is not offered.
