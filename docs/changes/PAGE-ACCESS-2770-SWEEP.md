# PAGE-ACCESS-2770-SWEEP: the recorder and camera choice holds everywhere on the server

Branch `pilot/PAGE-ACCESS-2770-SWEEP`, on `pilot/PAGE-ACCESS-2770` (the core: `docs/changes/PAGE-ACCESS-2770-CONTRACT.md`).

## Why

The core makes `authorize`, `camera_scope`, `permissions_anywhere`, `effective_permissions` and `/me` follow the choice, so whatever asks
about ONE camera is closed by itself. Not closed by itself: what names a recorder, a row that a recorder sent without a camera, a reader
who holds his permission over the whole installation and then lists every camera, a camera without a recorder, a socket that was open
before the choice changed, and code that works out rights by itself.

## The parts

- `services/page_sources.py`
  - `Sources(conn, principal)`: what of the recorders and cameras is left to one person - `recorder(rid, *permissions)`,
    `require_recorder`, `require_camera`, `open_recorders`, `closed_recorders`, `closed_cameras`, `camera_named`. Built per request.
    A person without a choice: one indexed read and every answer is "open".
  - `guard`: the net. Every request (`auth.shared_steps`) and every socket (`routers/media._principal_for_ws`) whose path or query has
    `recorder_id` or `camera_id` with no right left on it at all is 403 `recorder_closed`, whatever the route asks. One audit row per
    person and route a minute, as for a closed page.
  - `SocketGate`: an open socket asks the page gate and its own recorder / camera again when the person's access generation moves
    (`services/revocation`) and at least every 20 s; it closes with 4403.
- `services/access.RowScope.recorders` and `allows_row(camera_id, recorder_id)`: a row without a camera that a recorder sent needs that
  recorder open. `recorder_id` has no default, so a caller that does not know it must say so.
- `services/health_for_reader.py`: the health report, its summary, the capabilities block and the set-up wizard for one reader.
- `services/notify_visibility.note_recorder`: which recorder a notification is about; the one rule behind the inbox, push, e-mail,
  WhatsApp and the wall (`Reach.can_see`) asks it.
- The file of a case (`routers/cases.py`): reading a case is `events.read`, a recording in it is `video.playback` - on its own camera, or
  over the installation for an imported one. A recording the person may not play is left out of the ZIP he makes and counted in
  `hidden_items`; a ready ZIP is judged by what it holds (`services/bundle.holds`) and refused as a whole; the file of an imported
  recording is refused. Pictures and time ranges without a copy follow the case. A link to evidence needs `video.export` on every camera.
- Incidents and the plan comparison, for every person: a camera is closed to the reader by a deny on it (or on its floor, building or
  site) or by his recorder choice, and both count the same (`CameraScope.denied`). An incident that started at such a camera is not listed,
  counted, opened or announced to him; opening one from the camera's event or its marker needs `events.read` and `events.ack` on the camera;
  a trigger added to an incident he may read stays in the chain without its name; what he opens is merged only into an incident he may
  read. The comparison of two plan versions keeps its counts and does not name the camera.
- The dry run of a rule replays only the events the person may read (`RowScope` of `events.read`), so its counts are his as well.

## What stays, on purpose

| Place | What still shows | Why |
|---|---|---|
| `GET /exports` | the person's own job on a camera closed since, with its name | he made it; the file, the manifest and a new job are refused |
| `GET /rules` | the camera ids in a rule's scope (no names) | a rule belongs to the installation; its alerts are filtered |
| events, rules, health, hand-over: totals | counts without a name | a count names nothing, and cutting it would hide a fault from everybody |
| event rows with neither a camera nor a recorder | Home Assistant sensors, doors | no recorder sent them; the events page decides |
| `GET /events/{id}/thumbnail` | the still of an event on an open recorder whose recordings are closed | it is part of the event (`events.read`); clips, playback, export and links are closed |
| WisKey access events' portraits | the picture of a person at a reader | evidence of the access event (`access.events.read`), not station video |
| `doors.py` 225, `tickets_admin_people.py` 142, `calendar/access.py`, `viewing_report.py` 216, `door_authority.py` 128, `intercom_calls.py` 484, `factor_policy`, `second_factor` | read the bindings directly | they only inform, only tighten, or pick a role that `authorize` then judges; `door_automation._implied` GAVE a right and is closed |

The emergency-opening grant (`services/door_emergency_grants.py`) is the one way to give access that does not go through `rbac.assign`. It
gives doors alone, never to oneself, always for a limited time, and closes with its page; it is left as it is.

## Who the checks on recorder administration decide for

Most of the recorder administration (`sources.configure`, `nvr.configure`, `system.configure`, `backup.manage`) is held by the built-in
system administrator alone, who is never limited, so the checks on those routes are a second lock: they decide only for somebody whose
stored custom role carries such a permission.

## Rights that lapse in the background

Two existing rules ask again, at run time, whether the person who set something up still may: a door step in an automation (the person
who armed it) and re-reading the source of a Home Assistant camera (the administrator who enabled it). A choice that withdraws the
permission counts there like any other loss of it. Everything else that runs in the background belongs to the installation and does not
ask the choice.

## Tests

`tests/test_page_access_sweep_2770.py`, committed before the code:

- every read route of the application that can be asked in the test world (over 600 addresses), by people who hold every permission there
  is: one whose list closes a recorder and one limited to a saved view never read a name or an id of the closed source; a third whose
  choice closes nothing reads exactly what somebody without a choice reads;
- every write route whose path names a recorder or a camera is refused for a closed one;
- one by one: rows without a camera, the cached event window and storage day, recorder pages, the first recorder closed, settings lists
  that keep what the person was not shown, cases, incidents, exports, reports, acknowledging, "without recordings", the health report,
  the file of a case, the dry run of a rule, messages, an incident and a plan comparison for a person with a deny on one camera, the implied door right, the callers that identify themselves, two roles, a service request's map element, Home Assistant cameras, door stations, sockets.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "PAGE-ACCESS-2770-SWEEP", "title": "Page access: the recorder and camera choice holds everywhere on the server", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["PAGE-ACCESS-2770"], "chapters": [], "screens": [], "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["No read, write, socket, message, report or cached answer gives a limited person anything of a recorder that is closed to him or of a camera outside his views; a person without a choice gets exactly what he had"],
 "requirement_ids": ["R-PAGE-ACCESS-2770-2"], "test_ids": ["AT-PAGE-ACCESS-2770-SWEEP-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/page_sources.py", "smplwise_vms/backend/smplwise/services/health_for_reader.py", "docs/changes/PAGE-ACCESS-2770-SWEEP.md"],
 "evidence": ["2026-12-22: built on pilot/PAGE-ACCESS-2770-SWEEP; the results are in the agent's report"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-PAGE-ACCESS-2770-SWEEP-1", "requirement_ids": ["R-PAGE-ACCESS-2770-2"], "task_ids": ["PAGE-ACCESS-2770-SWEEP"],
 "title": "Page access: nothing of a closed recorder or camera leaves the server", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest tests/test_page_access_sweep_2770.py"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
