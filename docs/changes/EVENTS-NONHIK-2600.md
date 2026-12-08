# EVENTS-NONHIK-2600 - events from cameras that are not Hikvision

Branch `pilot/EVENTS-NONHIK-2600`, cut from `origin/release/2590-train` (`7442c2259`), for 2.60. Source: item 5 of
`private/planning/ha_2612_capabilities_plan_2026-12-07_HE.md` ("events from cameras that are not Hikvision": take in the event
entities - e.g. an ONVIF camera's line crossing - as timeline events; name the camera by the device and the area, not by the name) and
the 2.60 section of `private/planning/versions_plan_2026-12-08_HE.md`. The plan's four open questions do not concern this item. No
migration, no setting, no device call, no Provision or camera-wall file touched.

## What was there

The timeline took in Home Assistant state changes of door / window contacts, motion sensors, locks, gates and the alarm
(`services/correlation.record_transition`, source `ha`). A camera was named only by the Hikvision integration's entity names
(`<device>_<channel>_<event>`, `nvr_entity_camera`). An `event.*` entity (Home Assistant's "something happened" entity, which camera
integrations use for line crossing, intrusion, person, vehicle, ...) was ignored.

## What changed

1. **Event entities become timeline events** (`record_event_occurrence`). An `event.*` entity is tracked when one of its
   `event_types` is a camera event, or it is a `motion` event entity. Each occurrence is typed by its own `event_type`:

   | Event type words (any maker: snake_case, CamelCase, ONVIF topics) | VMS type | Severity |
   |---|---|---|
   | tamper, sabotage, occlusion, defocus, scene change | `tamper` | alert |
   | line, tripwire, cross... | `line` | alert |
   | intrusion, field, region, perimeter, loitering, entrance, exiting | `field` | alert |
   | person, people, human, face, pedestrian | `person` | info |
   | vehicle, car, truck, bus, motorcycle, bicycle, plate, lpr | `vehicle` | info |
   | motion, movement, animal, pet (or any type of a `motion` event entity) | `motion` | info |

   The severities are those of the recorder's alert stream for the same types (`events_ingest.TYPE_MAP`).
   The occurrence time is the time in the entity's state (the device's event), de-duplicated per entity and second (`ha:<entity>:<time>`).
   Not an occurrence: a first state (HA start-up); `unavailable` / `unknown` (an event entity's availability is not a timeline event);
   the entity coming back with a time no later than when it went away (HA restored the last event on a reload); an event type that is
   not a camera event (a button press, a doorbell ring - the ring keeps its own notification in `notify_sensors`).
   Stored details: `{entity_id, name, domain: "event", device_class, event_type, from: null, to: <event_type>, availability: null, area}`.
2. **The camera of a Home Assistant event** (`entity_camera`), in this order:
   1. the Hikvision names, as before (unchanged result, no new detail key);
   2. **device**: the entity's registry device has camera entities that are exactly ONE catalogue camera (`camera_cards.link_ha_cameras`).
      A device with several catalogue cameras (a recorder) names none;
   3. **area**: only for an entity that comes from a camera (its device has a camera entity, or it is an `event.*` entity of a camera
      type): its area (the effective area of `ha_entities`) holds exactly one catalogue camera - a camera without a recorder placed in
      that area (`camera_stream_sources.area_id`, the ONVIF / manual cameras) or a catalogue camera whose camera entity is there - and
      the area holds the camera entities of at most one Home Assistant device. Two camera devices or two catalogue cameras: none.
   The event stores `details.camera_link` = `device` | `area` when rule 2 or 3 named the camera. A door contact, lock or motion sensor
   on a device without a camera never gets an area camera (its event keeps its own name, its details are unchanged).
   An event with a camera follows that camera's scope (as every camera event) and is listed under the camera's name. A camera with a
   recorder gets the event picture and playback; a camera without a recorder has no recording, and the event page says so (unchanged code).
3. **Start-up backfill** (`backfill_ha_event_cameras`): the same three rules over stored `ha` events without a camera, once per entity
   per pass (the camera links read once); rule 2 / 3 also write `details.camera_link`.
4. **Mirror**: `event_type` and `event_types` join `ha_sync.ATTR_ALLOW`, so the correlation view's time-only list knows an event entity
   is tracked (`tracked_kind(..., event_types)`); its link reads `<name>: <event type>`.
5. **Screen** (event page, `investigate-event-detail.ts`): the source of such an occurrence reads "אירוע מצלמה" instead of "חיישן התקן",
   and "שויך למצלמה לפי המכשיר / לפי האזור" when the server named the camera by rule 2 / 3 (`api/events.ts`: `eventSourceText`,
   `cameraLinkText`, `isCameraEventEntity`; English in the en pack).

## Choices where the plan was not exact (smallest useful version)

- Which event entities: only camera event types (table above). Buttons, remotes and doorbell rings stay out of the timeline.
- Area attribution only for entities that come from a camera, and only when it is unambiguous (one camera device, one catalogue
  camera). A wrong camera would show another camera's picture under the event; no camera is the honest answer.
- No new setting: the behaviour is on for every installation; an installation without such entities sees no change.
- No UI beyond the source line on the event page; the events list, the timeline and the rules already show `line` / `field` / `person`
  events and filter by source `ha`.

## Files

- `smplwise_vms/backend/smplwise/services/correlation.py` - event types, `record_event_occurrence`, `entity_camera`, `_area_camera`, backfill,
  correlation entity list / link label.
- `smplwise_vms/backend/smplwise/services/ha_sync.py` - `event_type`, `event_types` in `ATTR_ALLOW`.
- `smplwise_vms/backend/tests/test_events_nonhik_2600.py` - new.
- `frontend/src/api/events.ts`, `frontend/src/screens/investigate-event-detail.ts`, `frontend/src/i18n/lang/en/i18n/msg/api-video.ts`.
- `frontend/tests/unit-events-nonhik-2600.spec.ts` - new.

## Tests (PC, real results)

All run on the developer PC (Windows, Python 3.12 venv, Node 24):

- `cd smplwise_vms/backend && python -m pytest tests/test_events_nonhik_2600.py` - fail-before (backend sources of `7442c2259`,
  `git stash push -- smplwise_vms/backend/smplwise`): 39 failed / 39; pass-after: 39 passed.
- Related backend files: `test_camera_card test_correlation test_correlation_helper_2440 test_db_contention test_devices
  test_ha_event_camera test_ha_events_list test_ha_sync_1000 test_health_report_char_2450 test_home_screen test_media_sync
  test_notify_sensors test_rules test_schedules_mirror test_spatial_search test_startup_warmup_2421 test_singletons_registered` plus the
  new file: 264 passed, 1 skipped.
- `cd frontend && npx playwright test -c playwright.unit.config.ts tests/unit-events-nonhik-2600.spec.ts tests/unit-i18n-en-ratchet-2490.spec.ts
  tests/unit-sockets-2439.spec.ts` - fail-before (frontend `src` of `7442c2259`): the new spec does not load (`CAMERA_EVENT_SOURCE` not
  exported); pass-after: 24 passed (4 new).
- `npm run typecheck:app`, `npm run typecheck`, `npm run lint`: all exit 0.
- Compare page (mock data, Vite dev server): `private/planning/events_nonhik_2600_compare/index.html` (not in the repository).

## Needs the runner / the lab

- The full backend suite and the gate (only the related files ran on the PC); the ruff lane.
- Pixel baselines: the event page's source line changes only for a home-platform event entity's occurrence; no baseline is expected
  to move, the runner decides.
- Lab, read-only: whether the lab's Home Assistant (2026.12) has camera event entities (ONVIF or other makes) and what their
  `event_type` strings are; the word table above is from the integrations' documented types and ONVIF topics, not from lab captures.

## Limits

- An occurrence whose event type matches no rule is not recorded (it can be added to `EVENT_TYPE_RULES`).
- Two occurrences of one entity within the same second are one event (the de-duplication key has second precision, like every `ha` event).
- An HA camera that is not in the catalogue (a still-only card camera) is never an event's camera: the event has no `camera_id` then.
- The area rule reads the areas as they are now; the start-up backfill can name a camera for older events after a camera is placed in
  their area.

## Rollback

Run the previous version: the rows written stay ordinary `ha` events (types `line` / `field` / `person` / `vehicle` / `motion` /
`tamper`), `details.camera_link` is ignored by older code, `ATTR_ALLOW` only trims what is mirrored. No schema change.
