# CAMERA-DENY-REST-2790: a deny that takes a camera out of the camera list takes the camera

Branch `pilot/CAMERA-DENY-REST-2790`, on `pilot/TRAIN-2780`. Continues `docs/changes/CAMERA-DENY-REPORTS-2780.md`.

## The rule

One rule, in one place: `rbac.camera_denies(conn, principal, bindings, permission)`. On a camera, a deny binding anywhere on its chain takes

- the permissions its role carries, and
- when its role carries the permission of the camera list (`map.read`): every permission. A camera that is not in a person's camera list is
  closed to him on every page, whatever permission the page asks.

A deny of another permission alone (a custom role) takes that permission and leaves the others. The rule is about cameras: the floor, the
building and the installation around the camera are judged as before. A system administrator keeps the rule he had (the first line alone).
Giving permissions (`rbac.assign`, `rbac.roles.manage`) is not a use of the camera and keeps the first line alone too, so whoever manages
the permissions of others goes on managing the entries on that camera, inside what he holds there.

The three readers of permissions use it, so they agree: one camera (`Evaluator.authorize`), all the cameras at once
(`services/access.camera_scope`, and with it `row_scope`, `Sources` and the viewing report), and what a person holds on a camera
(`effective_on_chain`). Whoever has no deny reads exactly what he had.

`docs/security/HA_IDENTITY_RBAC_HE.md` section 15 says it under the precedence of denies.

## What follows

| Where | The rule |
|---|---|
| An entry of permissions on a camera (one's own, the user directory, groups, local users, the preview, page access, ticket permissions) | Whoever gives permissions (`rbac.assign`) reads every entry he manages whole. For anybody else, and always in one's own list, an entry on a camera that is closed to the reader keeps its line, its role and its effect, with "מצלמה שאינה פתוחה לך" / "A camera that is not open to you" for a name and an empty `scope_id` |
| Sharing a room, adding a member to a shared room | A refusal because of a camera that is closed to the person has `target_type` and `reason` and no id. The action log keeps which one |
| Names inside stored texts (the action log, the open issues of the hand-over report) | The names of a closed camera are all the names it had: those its renames wrote to the action log, and those its exports were made under |
| A place with a camera's name | An area, a zone, a floor, a building, a site or a door keeps its own name when a closed camera has the same one: as the whole value of a field that is not about a camera, and in the text of an issue whose own place it is. Inside any other text the two cannot be told apart, and the camera's rule holds |
| A message about several cameras (notification centre, browser and phone push, hand-over report) | A person to whom some of them are closed reads what it says about the others, "ועוד מצלמה שאינה פתוחה לך" / "ועוד {n} מצלמות שאינן פתוחות לך" (English in the catalogue). A message whose cameras are all closed to him is not his. What is stored does not change |
| Other people's exports | A deny of exporting alone leaves the line in the list; the file and its manifest ask for the right to export, as before |

A message says the lowest camera of the open ones when the one it named is closed (`recording_proof.lowest_note`, from the results of that
day or before).

The addresses of the outgoing mail are the installation's: whoever manages the notifications sets them, and they receive all the
notifications of the installation. The settings say so under the field ("מקבלות את כל ההתראות של ההתקנה" / "Receive all installation
notifications").

No migration, no new route, no change of a wire model. The sentence under the mail addresses is the one change on the screens: every other
text comes from the server.

## The parts

- `rbac.camera_denies`, `rbac.LISTED`, `rbac.entry_names`.
- `services/notify_shared.py` (new): `left`, `shown`. `services/notify_visibility.Reach.shown` and `notify_channels.Dispatch.own` are how a
  screen and a push ask it.
- `services/closed_names.py`: `_older`, `_places`, `places_in`.
- `services/page_sources.Sources.closed_copies`; `refuse_denied(..., named=False)`.

## Tests

- `tests/test_camera_deny_rest_2790.py`, committed before the code: the rule for every permission and every way a deny reaches a camera (its
  own, a floor, a site, the installation, together with a recorder choice), every read route for two more kinds of people, and each line of
  the table above in both languages.
- `tests/test_rbac_camera_scope.py`, `tests/test_page_access_2770.py`: one camera and all of them still agree.

## Results (2026-12-23, the code of `997660502`, on the runner)

| Check | Result |
|---|---|
| `tests/test_camera_deny_rest_2790.py` | PASS, 16 |
| Denies and permissions: `test_camera_deny_reports_2780`, `test_rbac_camera_scope`, `test_rbac_matrix`, `test_page_access_2770`, `test_page_access_sweep_2770`, `test_page_access_review_2770`, `test_page_routes_2770`, `test_local_identity` | PASS, 327 (1 skipped) |
| Messages and reports: `test_notify_channels`, `test_notify_recipient_lang_2520`, `test_mobile_push`, `test_recording_proof_2640`, `test_site_handover_2640` (PDF), `test_exports`, `test_cases`, `test_events`, `test_events_cache` | PASS, 169 |
| 767 read answers for each of five people (a system administrator, one with a viewer deny, a site administrator, a person with no deny, a person with a deny of live video alone), before and after | the same content; only keys, times and the bytes of PDF files, made anew on every run, differ |
| `ruff`, `scripts/gate/lint_backend.py --strict` | PASS |
| The sentence under the mail addresses: `frontend/tests/evidence-notifications.spec.ts` at 390, 1024 and 1440 (a PC, the commit of the sentence) | PASS, 89 (7 skipped); one line at every width, no scrolling that was not there |
| The other 87 neighbouring files of the backend | NOT_RUN on this branch; the full gate of 2.79 covers them |

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "CAMERA-DENY-REST-2790", "title": "A deny that takes a camera out of the camera list takes the camera", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["CAMERA-DENY-REPORTS-2780"], "chapters": [], "screens": [], "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["A deny whose role carries the camera list closes the camera for every permission; a deny of another permission alone takes that one", "One camera, all the cameras and the preview of permissions give the same answer", "A person's own entry says that a camera is closed to him and not which; whoever gives permissions reads every entry whole", "A message about several cameras shows a person the open ones and says how many more there are", "Whoever has no deny, and a system administrator, reads exactly what he had"],
 "requirement_ids": ["R-CAMERA-DENY-REST-2790-1"], "test_ids": ["AT-CAMERA-DENY-REST-2790-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/rbac.py", "smplwise_vms/backend/smplwise/services/notify_shared.py", "smplwise_vms/backend/smplwise/services/closed_names.py", "docs/changes/CAMERA-DENY-REST-2790.md"],
 "evidence": ["2026-12-23: built on pilot/CAMERA-DENY-REST-2790; Results in docs/changes/CAMERA-DENY-REST-2790.md"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
[{"id": "AT-CAMERA-DENY-REST-2790-1", "requirement_ids": ["R-CAMERA-DENY-REST-2790-1"], "task_ids": ["CAMERA-DENY-REST-2790"],
  "title": "A deny that takes a camera out of the camera list takes the camera", "kind": "integration",
  "preconditions": ["Build tied to a recorded commit"],
  "procedure": ["python -m pytest tests/test_camera_deny_rest_2790.py tests/test_camera_deny_reports_2780.py tests/test_rbac_camera_scope.py tests/test_page_access_2770.py"],
  "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
  "commit": null, "environment": null, "evidence": [], "executed_at": null}]
```
