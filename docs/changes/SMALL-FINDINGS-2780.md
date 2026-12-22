# SMALL-FINDINGS-2780 - six small faults other rows found on their way

## State and next step
- **State:** built; the runs are in section 8. Branch `pilot/SMALL-FINDINGS-2780`, cut from `pilot/TRAIN-2770` at `41c165cc5`, with the released 2.77.0
  (`97669d080`) merged in.
- **Next step:** merge into the 2.78 train. No migration, no new route, no new permission, no permission moved between roles.

All data in the tests and the pictures is invented. No site, Home Assistant, WisKey, recorder or go2rtc was touched.

| # | What was reported | Checked | Outcome |
|---|---|---|---|
| 1 | The times of a key rotation are declared as always there | true, and wider than reported | fixed |
| 2 | Save answers of the access system declare the read time as always there, also before the first sync | not true as written; one field beside it is | fixed, and the sweep now covers saves |
| 3 | The user sync message names an internal command and has no English | true | fixed |
| 4 | The menu names `analytics.read`, which the server does not have | a leftover; no screen was hidden by it | removed |
| 5 | The compact state row: an oval tile, a centred heading | true, on every width once the hint is long enough | fixed |
| 6 | The file import in English at 360 px: a word wider than its key | true | fixed (style only) |

## 1. The state of the bridge key during a rotation

Every answer of `/system/bridge-key*` is built from the same two rows, a key and a rotation. The declared shapes had been taken from one recorded answer per
route, so each route described those rows differently. Now a key and a rotation have **one shape** in `wire/bridge_key.py`, and a time is null until its step
has happened:

| Field | Null until |
|---|---|
| `rotation.t0_at` | the new key was offered to the bridge |
| `rotation.switched_at` | Arx signs with the new key |
| `rotation.retire_at` | the switch was made and the old key still verifies for a while |
| `last` / `history[]`: `t0_at`, `switched_at` | for good, when the rotation stopped before that step |
| `keys[].activated_at` | that key became the current one |
| `blocked_by` (the two saves) | something holds the next rotation |
| `hand_over.key_generation`, `revocation.paired_at` (the two saves) | a bridge is paired |

Routes: GET `/system/bridge-key`, PUT `/system/bridge-key/settings`, PUT `/system/bridge-key/owner-contacts`, POST `.../rotations/{id}/resume`,
POST `.../revoke`. In a released add-on such an answer goes out as it is and is logged once; with `SW_WIRE_STRICT` (tests, a developer's server) it was
refused with 500. The card in the client already read these times as optional, so no screen changed.

## 2. Save answers on an installation that was never synced

- **The read time of a save is never null.** A command goes to the access system only when its session is ready, and a ready session has read once. Before that
  the save is refused with a message that nothing was sent, and there is no answer to declare. The test
  `test_a_save_to_the_access_system_before_its_first_sync_says_that_nothing_was_sent` holds this rule.
- **What can be null** is `sync.wiskey_version`: a WisKey that does not state its version. The session block (`IntercomState.as_dict`) is the same in every answer, so
  every model that describes it now allows what an unsynced session holds (`started_at`, `fetched_at`, `wiskey_version`). A test finds such models by their fields, so a
  new one is covered without being listed.
- **The guard:** `tests/test_fresh_install_writes_2780.py` calls every POST, PUT, PATCH and DELETE route that declares the shape of its answer, on an empty
  installation, with a body built from the route's own request model - once as it is installed and once with every module on, once with the required fields and once with all
  of them - and fails on any 500. Every way out is closed during the sweep (name lookup, connect, send, a new process), so nothing reaches a device. A save that was
  accepted is followed by a fresh installation, so each route is really called on an empty one. The file is in `gate_always_run.json`, because it follows the
  router registry.

## 3. The user list message

POST `/identity/sync` answers, when the installed bridge does not take the request, that the list was not updated on request and updates from the bridge by itself every
minute. The text has Hebrew and English (`services/rbac_admin_text.py`, `directory_updates_itself`), follows the reader's language and names no command.

## 4. `analytics.read`

It came with the menu entry of the recordings review (NN5-F1B) from a proposal in `CR-029-FRIGATE-PROVIDER.md` that was never made a permission: `roles.json` does not have it and
no route asks for it. The menu asks for **one of** the names, and the other one is `events.read`, so the screen has always opened to everyone who may read events. The name is gone from
`shell/nav.ts` and `page_catalogue.json`. `test_page_routes_2770.py` lost its exception: every permission of the catalogue is one a role can hold.

## 5. The compact state row (`components/sw-state-panel.ts`)

- The tile keeps its 34 x 34 px, whatever the words beside it are. The loading tile stays a circle.
- The heading and the hint start together at the start of the row. The parts of the row are still centred on the block axis.
- Only the `compact` form changed. The whole-screen and the `bare` forms keep their look.

The row is used in about 70 files. The pixel pictures that change with it are listed in section 8.

## 6. The steps of the tenants file import (`tenants/tenants-import.ts`)

Style only: a step's key is never narrower than its own word, and the inner padding of the three keys is 8 px instead of 10. The Hebrew words fit a third of the row before and
after.

## 7. Files and merge notes
- Server: `wire/bridge_key.py`, `wire/access_control_people.py`, `wire/access_control_capture.py`, `wire/access_control_writes.py`, `routers/access_directory.py`,
  `services/rbac_admin_text.py`, `page_catalogue.json`.
- Client: `components/sw-state-panel.ts`, `tenants/tenants-import.ts` (the `static styles` only), `shell/nav.ts` (one line), four files under `api/generated/` (written by
  `scripts/gen_wire_types.py`).
- Tests: `tests/test_fresh_install_writes_2780.py`, `tests/test_small_findings_2780.py`, `tests/test_page_routes_2770.py`, `tests/gate_always_run.json`,
  `frontend/tests/evidence-small-findings-2780.spec.ts`.
- `UNIT-TYPES-2780` changes other parts of `tenants-import.ts` and `nav.ts`. `FRIGATE-REVIEWS` may touch the same line of `nav.ts` and `page_catalogue.json`: the two must stay
  equal (`unit-page-catalogue-2770.spec.ts`).
- A row that adds or changes a write route: run `test_fresh_install_writes_2780.py`. A 500 there means that the declared shape does not fit an empty installation.

## 8. Runs

Nothing has run yet at this commit: the red and the green runs, the neighbours and the pixel specs are NOT_RUN and follow on the runner.

## 9. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "SMALL-FINDINGS-2780", "title": "Six small faults: the bridge key's times, save answers before the first sync, the user list message, a permission that does not exist, the compact state row, the import steps", "epic": "PLATFORM",
 "phase": "V2", "dependencies": ["ACCESS-NAMES-AUTOMATIONS-2780"], "chapters": [], "screens": ["#/system/access", "#/tenants/structure", "#/investigate/reviews"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The state of the bridge key answers at every step of a rotation, and after one that stopped before it was published", "No write route that declares its answer answers 500 on an empty installation, as installed and with every module on", "The user list message names no command and follows the reader's language", "Every permission of the page catalogue is one a role can hold", "The tile of the compact state row keeps 34 x 34 px and its heading and hint start together, on a computer, a tablet and a phone", "Every step of the file import stands inside its key at 360 px, in Hebrew and in English"],
 "requirement_ids": ["R-SMALL-FINDINGS-2780-1"], "test_ids": ["AT-SMALL-FINDINGS-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P3", "deliverables": ["smplwise_vms/backend/smplwise/wire/bridge_key.py", "smplwise_vms/backend/smplwise/wire/access_control_*.py", "smplwise_vms/backend/smplwise/services/rbac_admin_text.py", "frontend/src/components/sw-state-panel.ts", "frontend/src/tenants/tenants-import.ts", "docs/changes/SMALL-FINDINGS-2780.md"],
 "evidence": ["docs/design/evidence/SMALL-FINDINGS-2780/"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SMALL-FINDINGS-2780-1", "requirement_ids": ["R-SMALL-FINDINGS-2780-1"], "task_ids": ["SMALL-FINDINGS-2780"],
 "title": "The bridge key answers at every step of a rotation, saves answer on an empty installation, and the state row and the import steps keep their shape", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -o addopts= tests/test_small_findings_2780.py tests/test_fresh_install_writes_2780.py tests/test_page_routes_2770.py", "cd frontend && npx playwright test tests/evidence-small-findings-2780.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22; the runs of the branch are in section 8 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
