# SMALL-FINDINGS-2780 - six small faults other rows found on their way: five in 2.78, one in 2.79

## State and next step
- **State:** built; the runs are in section 8. Branch `pilot/SMALL-FINDINGS-2780`, cut from `pilot/TRAIN-2770` at `41c165cc5`, with the released 2.77.0
  (`97669d080`) merged in.
- **Scope:** findings 1, 2, 3, 4 and 6 go into 2.78. Finding 5, the compact state row, goes into 2.79 as `SMALL-FINDINGS-ROW-2790`: the row is shared and its pixel pictures are
  refreshed with it. On this branch `sw-state-panel.ts` is as in 2.77.0.
- **Next step:** merge into the 2.78 train. No migration, no new route, no new permission, no permission moved between roles.

All data in the tests and the pictures is invented. No site, Home Assistant, WisKey, recorder or go2rtc was touched.

| # | What was reported | Checked | Outcome |
|---|---|---|---|
| 1 | The times of a key rotation are declared as always there | true, and wider than reported | fixed |
| 2 | Save answers of the access system declare the read time as always there, also before the first sync | not true as written; one field beside it is, and the sweep of saves found the same fault in five other places | fixed, and the sweep now covers saves |
| 3 | The user sync message names an internal command and has no English | true | fixed |
| 4 | The menu names `analytics.read`, which the server does not have | a leftover; no screen was hidden by it | removed |
| 5 | The compact state row: an oval tile, a centred heading | true: the tile on a phone, the heading on every size | fixed on `pilot/SMALL-FINDINGS-ROW-2790`, for 2.79 |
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
- **The guard:** `tests/test_fresh_install_writes_2780.py` calls every POST, PUT, PATCH and DELETE route that declares the shape of its answer (685 of them), on an empty
  installation, with a body built from the route's own request model - once as it is installed with every field, once with every module on and the required fields only - and fails
  on any 500. Every way out is closed during the sweep (name lookup, connect, send, a new process), so nothing reaches a device. A save that was accepted is followed by a
  fresh installation, so each route is really called on an empty one. The file is in `gate_always_run.json`, because it follows the router registry.
- **What the sweep found besides the bridge key**, each of them an answer that is built like the matching GET and had been declared more narrowly:

| Route | Field(s) that may be null now | When |
|---|---|---|
| PUT `/backups/drill/schedule` | `last`, `schedule.next_due_at` | before the first drill; while the monthly drill is off or due now |
| PUT `/multimedia/cast/config` | `bridge.version` | no bridge paired |
| POST `/ha/bridge/install` | `source_version`, `config_dir`, `installed_version`, `installed_at`, `last_run` | the copy was not made (`last_error` says why) |
| POST `/wiskey/managed/check` | `plan`; a failed preflight may carry its own `plan` | nothing to run |
| PUT `/wiskey/managed/switch` | `bundle.*`, `installed.markers.*` | no WisKey installed or shipped |

  The client's own types already read these fields as optional, so no screen changed.

## 3. The user list message

POST `/identity/sync` answers, when the installed bridge does not take the request, that the list was not updated on request and updates from the bridge by itself every
minute. The text has Hebrew and English (`services/rbac_admin_text.py`, `directory_updates_itself`), follows the reader's language and names no command.

## 4. `analytics.read`

It came with the menu entry of the recordings review (NN5-F1B) from a proposal in `CR-029-FRIGATE-PROVIDER.md` that was never made a permission: `roles.json` does not have it and
no route asks for it. The menu asks for **one of** the names, and the other one is `events.read`, so the screen has always opened to everyone who may read events. The name is gone from
`shell/nav.ts` and `page_catalogue.json`. `test_page_routes_2770.py` lost its exception: every permission of the catalogue is one a role can hold.

## 5. The compact state row (`components/sw-state-panel.ts`) - 2.79

Checked and true: on a phone a long hint takes width from the tile, and the heading is centred over the hint on every size. The change is six lines of style, and it is not in this
branch: the row is used in about 70 files, so it goes in together with the refreshed pixel pictures. The code, its tests and its pictures are on
`pilot/SMALL-FINDINGS-ROW-2790`, which is cut from the head of this branch and is merged after it.

## 6. The steps of the tenants file import (`tenants/tenants-import.ts`)

Style only: a step's key is never narrower than its own word, and the inner padding of the three keys is 8 px instead of 10. The Hebrew words fit a third of the row before and
after.

## 7. Files and merge notes
- Server: `wire/bridge_key.py`, `wire/access_control_people.py`, `wire/access_control_capture.py`, `wire/access_control_writes.py`, `wire/backup.py`, `wire/cast.py`, `wire/ha.py`,
  `wire/wiskey_managed.py`, `routers/access_directory.py`, `services/rbac_admin_text.py`, `page_catalogue.json`.
- Client: `tenants/tenants-import.ts` (the `static styles` only), `shell/nav.ts` (one line), eight files under `api/generated/` (written by
  `scripts/gen_wire_types.py`).
- Tests: `tests/test_fresh_install_writes_2780.py`, `tests/test_small_findings_2780.py`, `tests/test_page_routes_2770.py`, `tests/gate_always_run.json`,
  `frontend/tests/evidence-small-findings-2780.spec.ts`.
- `UNIT-TYPES-2780` changes other parts of `tenants-import.ts` and `nav.ts`. `FRIGATE-REVIEWS` may touch the same line of `nav.ts` and `page_catalogue.json`: the two must stay
  equal (`unit-page-catalogue-2770.spec.ts`).
- A row that adds or changes a write route: run `test_fresh_install_writes_2780.py`. A 500 there means that the declared shape does not fit an empty installation.

## 8. Runs

All on the test runner (Linux), 2026-12-22. "Final" is the server and client code of this branch's head; `17fa634fc` is the merge with 2.77.0, before the extra shapes of section 2 and
with finding 5 still in it.

**Red, on the released 2.77.0 (`97669d080`) with the new tests**

| What | Passed | Failed | The failures |
|---|---|---|---|
| Bridge key, user list message, page catalogue | 45 | 12 | 7 bridge key, 4 user list message, 1 permission no role can hold |
| The sweep of the write answers | 15 | 4 | the routes of section 2 |
| The steps of the file import, on a phone | 2 | 2 | English at 360 and at 390 px |

**Green**

| What | Code | Passed | Failed | Skipped |
|---|---|---|---|---|
| The findings, both sweeps, the page routes | final | 57 | 0 | 0 |
| The declared shapes: `test_wire_*`, `test_access_*_wire` | final | 589 | 0 | 0 |
| Backup, cast, bridge install, WisKey install, remote access | final | 417 | 0 | 0 |
| The page access sweep | final | 30 | 0 | 0 |
| Grants, roles, capture lease, profiles | final | 683 | 0 | 0 |
| Neighbours: access, intercom, identity, bridge key, WisKey, page access (7 parts) | `17fa634fc` | 531 + 467 + 340 + 433 + 226 + 232 + 358 | 0 | 3 |
| The steps of the file import, on a phone | `17fa634fc` | 4 | 0 | 0 |
| Neighbour screens: messaging, evidence links, look polish, import from the building page | `17fa634fc` | 91 | 0 | 116 |
| Neighbour screens: notices, floor fit, page background, all screens | `17fa634fc` | 206 | 0 | 63 |
| Types (`tsc`, both projects) | `17fa634fc` | clean | | |
| Generated types, wire, design and translation ratchets, `ruff` on the changed files | final | clean | | |

The second screens part stopped at its time limit with most of the phone screens still to run.

**NOT_RUN at this commit**

- Types on the final code, and the rest of the phone screens together with the import steps on the final code: sent to the runner beside this push.
- The unit specs that read the menu, the page catalogue and the generated types; `eslint` on the changed files.
- The pixel specs on the final code. With finding 5 out, no picture is expected to differ from 2.77.0; the full gate confirms it.
- The full gate, and any real site.

## 9. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "SMALL-FINDINGS-2780", "title": "Five small faults: the bridge key's times, save answers on an empty installation, the user list message, a permission that does not exist, the import steps", "epic": "PLATFORM",
 "phase": "V2", "dependencies": ["ACCESS-NAMES-AUTOMATIONS-2780"], "chapters": [], "screens": ["#/system/access", "#/tenants/structure", "#/investigate/reviews"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The state of the bridge key answers at every step of a rotation, and after one that stopped before it was published", "No write route that declares its answer answers 500 on an empty installation, as installed and with every module on", "The user list message names no command and follows the reader's language", "Every permission of the page catalogue is one a role can hold", "Every step of the file import stands inside its key at 360 px, in Hebrew and in English"],
 "requirement_ids": ["R-SMALL-FINDINGS-2780-1"], "test_ids": ["AT-SMALL-FINDINGS-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P3", "deliverables": ["smplwise_vms/backend/smplwise/wire/bridge_key.py", "smplwise_vms/backend/smplwise/wire/access_control_*.py", "smplwise_vms/backend/smplwise/services/rbac_admin_text.py", "frontend/src/tenants/tenants-import.ts", "docs/changes/SMALL-FINDINGS-2780.md"],
 "evidence": ["docs/design/evidence/SMALL-FINDINGS-2780/"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

The follow-up, also in `management/tasks.json`:

```json
{"id": "SMALL-FINDINGS-ROW-2790", "title": "The compact state row: the tile keeps its size, the heading and the hint start together", "epic": "PLATFORM",
 "phase": "V2", "dependencies": ["SMALL-FINDINGS-2780"], "chapters": [], "screens": [], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The tile of the compact state row keeps 34 x 34 px and its heading and hint start together, on a computer, a tablet and a phone", "The pixel pictures that hold the row are refreshed on the runner and each one was looked at"],
 "requirement_ids": ["R-SMALL-FINDINGS-ROW-2790-1"], "test_ids": ["AT-SMALL-FINDINGS-ROW-2790-1"], "status": "IN_PROGRESS", "blocker": null,
 "priority": "P3", "deliverables": ["frontend/src/components/sw-state-panel.ts", "frontend/tests/evidence-small-findings-2780.spec.ts"],
 "evidence": [],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-SMALL-FINDINGS-2780-1", "requirement_ids": ["R-SMALL-FINDINGS-2780-1"], "task_ids": ["SMALL-FINDINGS-2780"],
 "title": "The bridge key answers at every step of a rotation, saves answer on an empty installation, and the import steps keep their words", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -o addopts= tests/test_small_findings_2780.py tests/test_fresh_install_writes_2780.py tests/test_page_routes_2770.py", "cd frontend && npx playwright test tests/evidence-small-findings-2780.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22; the runs of the branch are in section 8 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```

```json
{"id": "AT-SMALL-FINDINGS-ROW-2790-1", "requirement_ids": ["R-SMALL-FINDINGS-ROW-2790-1"], "task_ids": ["SMALL-FINDINGS-ROW-2790"],
 "title": "The compact state row keeps its tile and starts its words together, in Hebrew and English", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-small-findings-2780.spec.ts --workers=1", "The pixel specs that hold the row, on the runner"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22 as the follow-up of SMALL-FINDINGS-2780.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
