# CAMERA-DENY-REPORTS-2780: the pages of the whole installation follow a deny on a camera

Branch `pilot/CAMERA-DENY-REPORTS-2780`, on `pilot/TRAIN-2770`. Continues `docs/changes/PAGE-ACCESS-2770-SWEEP.md`.

## The rule

A page whose permission is held over the whole installation gives a person the cameras that are open to him:

- a deny on a camera, or on its floor, building or site, counts like a recorder choice that closes the camera. It counts for the
  permissions its role carries, and always when it takes the camera list (`map.read`) away: a camera that is not in a person's camera
  list is not named to him by any of these pages;
- a list leaves the camera out, or says how many more there are and never which;
- a save by somebody who was not shown a camera leaves everything about it as it is; naming a camera that is closed to him is refused;
- a system administrator, and whoever has no deny and no recorder choice, reads exactly what he always read.

A camera that is open to a person stays with him:

1. A deny of one permission counts on the pages of that permission alone. A page that is read with any of several permissions has the camera
   while one of those he holds is left on it: the equipment register (the report's permission or the settings'), the emergency settings.
2. The preview of sharing a room names every camera of his camera list.
3. The image health of a camera that he may watch live is shown to him, whatever his settings permission on it is.
4. The name of an open camera is its own: its rows in the action log and its issues in the hand-over report are whole, also when a closed
   camera has the same name or a part of it.

## The parts

- `services/page_sources.Sources`: `denied_cameras(*permissions)`, `closed_by_choice(*permissions)`, and `closed_cameras` as both together;
  `camera_named(id, *permissions)`; `narrowed` (does anything narrow this person). `require_camera` answers `recorder_closed` for the
  choice and `forbidden` (reason `camera_denied`) for a deny; both are audited. For a person with neither, his bindings are read and nothing more.
- `services/closed_names.py`: `ClosedNames` finds the ids, the stream names and the names of closed cameras and recorders inside a stored
  text or document; `LogReader` reads the action log with it.

| Page | What a person with a closed camera gets |
|---|---|
| Equipment register | the register without the camera; recording something for it is refused. A serial number is given to whoever may edit that camera's row |
| Hand-over report | the document without the camera: no card, no picture (none is fetched), no register line, no open issue about it |
| Alarm rules | the scope without the camera, and `hidden_cameras`: how many more it has. The dry run of a stored rule covers them too, over the events he may read |
| Emergency settings | the chosen cameras he may see, and `hidden`: how many more are chosen |
| Preview of sharing a room | the line of a camera that is not in his camera list, without its name and its id |
| Action log | every row, with its time, actor, action and decision. A row about a closed camera or recorder has no id and no details; another row loses only the details that name one. A search by the id of a closed one finds nothing |
| Image health | without the camera, unless he may watch it live: then he reads it like everybody who does |
| Image health settings, recorder health, recording proof, recordings per camera, other people's exports, the delivery log, the zones of people counting | what they do for a recorder choice, for a deny too |

## The hand-over report

- The camera counts, the count of every recorder and the readiness score are the installation's for every reader. A count names nothing, and
  a score that changes with the reader would be a different score. The open issues are counted as they are listed.
- When something was left out, one sentence under the title says so, in the language of the document and in both PDF engines: "This report is
  partial: some items of the site are not in it because of the permissions of whoever produced it, and the counts and the score cover the
  whole installation." The document never says what. Its row in the action log has `hidden_cameras`, the number.
- The screen says the same before the download (`partial` in the summary).
- A person whose recorder choice closes a recorder is still refused the document, as decided in PAGE-ACCESS-2770-SWEEP.
- A deny of live video alone leaves the camera in the document without its picture.

## On the screens

- Rules: "מצלמה נוספת שאינה פתוחה לך" / "{n} מצלמות נוספות שאינן פתוחות לך" in the list and in the editor (English in the catalogue). A rule
  about such a camera alone does not read as a rule of the whole site.
- Emergency settings and the details of the hand-over report: one line each, only when something is left out.
- Evidence: `docs/design/evidence/CAMERA-DENY-REPORTS-2780/`.

No migration and no new route.

## Tests

- `tests/test_camera_deny_reports_2780.py`, committed before the code: every page of the table, the saves, both languages and both engines of
  the document, a deny through a group and through the floor, one that has ended, a deny of one permission alone (what it leaves), an open camera that shares
  a closed one's name, a custom role, a site
  administrator, a system administrator.
- `tests/test_page_access_sweep_2770.py`: a person with a deny on the camera's floor joins the sweep over every read route.
- `tests/test_site_handover_2640.py`: the camera without a picture is now the one whose live video alone is denied.
- `frontend/tests/evidence-camera-deny-reports-2780.spec.ts`: the three screens at three sizes, mocked answers.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "CAMERA-DENY-REPORTS-2780", "title": "The pages of the whole installation follow a deny on a camera", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["PAGE-ACCESS-2770-SWEEP"], "chapters": [], "screens": [], "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A page whose permission is held over the installation names no camera that a deny or a recorder choice closes to the reader", "A save by a person who was not shown a camera leaves it as it was", "The hand-over document says in one sentence that it is partial when something was left out", "Whoever has no deny and no choice, and a system administrator, reads exactly what he had"],
 "requirement_ids": ["R-CAMERA-DENY-REPORTS-2780-1"], "test_ids": ["AT-CAMERA-DENY-REPORTS-2780-1", "AT-CAMERA-DENY-REPORTS-2780-2"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/page_sources.py", "smplwise_vms/backend/smplwise/services/closed_names.py", "docs/changes/CAMERA-DENY-REPORTS-2780.md"],
 "evidence": ["2026-12-22: built on pilot/CAMERA-DENY-REPORTS-2780; the results are in the agent's report"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
[{"id": "AT-CAMERA-DENY-REPORTS-2780-1", "requirement_ids": ["R-CAMERA-DENY-REPORTS-2780-1"], "task_ids": ["CAMERA-DENY-REPORTS-2780"],
  "title": "The pages of the whole installation follow a deny on a camera", "kind": "integration",
  "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["python -m pytest tests/test_camera_deny_reports_2780.py tests/test_page_access_sweep_2770.py"],
  "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
  "commit": null, "environment": null, "evidence": [], "executed_at": null},
 {"id": "AT-CAMERA-DENY-REPORTS-2780-2", "requirement_ids": ["R-CAMERA-DENY-REPORTS-2780-1"], "task_ids": ["CAMERA-DENY-REPORTS-2780"],
  "title": "Rules, emergency settings and the hand-over details say that something is not open to the reader", "kind": "e2e",
  "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["npx playwright test tests/evidence-camera-deny-reports-2780.spec.ts --workers=1"],
  "expected": "All tests pass on desktop, tablet and mobile", "status": "NOT_RUN", "notes": "Registered 2026-12-22.",
  "commit": null, "environment": null, "evidence": [], "executed_at": null}]
```
