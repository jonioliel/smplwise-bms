# CONTRACT-SCHEMAS-CATCH-UP-2820 - four schemas say what the server answers

Release 2.82, on `pilot/CONTRACT-EXAMPLES-2820`. Schemas, their examples and a test. The server, the specification and the screens did not change. No migration, no setting.

## 1. What was done

`playback-session`, `map-anchor`, `event-envelope` and `rbac-binding` in `contracts/schemas` were design documents of September 2026. They now describe the answers of the server of 2.82, and so do
their examples. The `$id` of each has a new number.

`tests/test_contract_schemas_2820.py` holds them against the server:

- Real answers of the real routes: places on a plan (create, change, list), bindings (create, list), playback sessions (create, move, read, list, every state).
- A real message of each of the five sockets.
- The fields of a schema against the response model, the scopes against what the route takes, the states against the code. The types of the live messages are read out of the code that sends
  them, so a new type that is not in the schema fails, and so does one that is sent no more.

The recorder and the media relay are replaced in the test of the playback session. Three things were left as they were in the model: `media_anchor` is null in every answer today, and only
`keyframe_limited` is sent of the four values of `time_precision`. `resync_required`, which the old schema had, is not in the specification and was never sent.

Nobody reads the four schemas while the product runs (`CONTRACT-EXAMPLES-2820.md`, section 4).

## 2. Where the server departs from the specification

The coordinator decided (2026-12-25) that the schemas follow the server, and that each gap is written here and in the `description` of the schema. The specification and the server stay as they
are until the owner decides. No rows were opened.

| Specification | The server | What a user misses |
| --- | --- | --- |
| Chapter 32: the message `camera_health_changed` | not sent. A camera that stays unavailable raises the alert `camera.offline` after two minutes, and its picture in the live view stops | On a map that is already open, the mark of the camera stays green until the map is loaded again. **Closed by `MAP-LIVE-STATE-2820.md`** |
| Chapter 32: `plan_published` | not sent | A map that is already open shows the old plan until it is loaded again. **Closed by `MAP-LIVE-STATE-2820.md`** |
| Chapter 32: `job_progress` | not sent. The list of exports reads again every 3 seconds while something moves, a case every 5 | Nothing |
| Chapter 32: `session_state_changed` | not sent. The player learns it from the connection of its own video | Nothing |
| Chapter 32: `subscription_id` in every message | a wall display gets none | Nothing |
| Security, section 5: a role for one device (`entity`) | refused (422). The smallest are a camera, an entry station and a floor | An administrator cannot give a person a role for one device only |
| Security, section 5: a role for one case (`case`) | refused (422). Who may see cases sees them by the cameras they may see | An administrator cannot open one investigation case to a person |
| Chapter 24: `source_start` in a session | not answered. When there is no recording at the asked time, the session starts at the next one and the screen says so | Nothing beyond what the screen already says: the time is exact to the nearest key frame |
| Chapter 24: `transport` in a session | not answered | Nothing, it is a technical detail |

The other way round, the server has one scope that the specification does not list, `access_control_station`, and live messages of its own.

`map-anchor` has no gap.
