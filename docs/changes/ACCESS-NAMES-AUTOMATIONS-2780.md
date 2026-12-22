# ACCESS-NAMES-AUTOMATIONS-2780 - names instead of codes on the users page, and answers that fit an installation before its first sync

## State and next step
- **State:** built; the runs are in section 6. Branch `pilot/ACCESS-NAMES-AUTOMATIONS-2780`, cut from `pilot/PAGE-ACCESS-2770` at
  `bfe6d7442` (the same screens; that branch goes up first).
- **Next step:** merge after PAGE-ACCESS-2770. No migration, no new route, no new permission, no permission moved between roles.

All data in the tests and the pictures is invented. No site, Home Assistant, WisKey, recorder or go2rtc was touched.

## 1. Answers on an installation that was never synced

Every answer of the server is held against a declared shape (`smplwise/wire/`). With `SW_WIRE_STRICT` (the tests, a developer's server) an
answer outside its shape is refused with 500; in a released add-on it is logged once and goes out as it is. So the shapes below were
wrong everywhere, the 500 was seen in development, and the generated client types promised values that a new installation does not have.

| Route | Field(s) that may be null now | When |
|---|---|---|
| GET `/automations` | `last_sync_at` | before the first sync |
| GET `/automations/status` | `bridge_version`, `delegation_changed_at` | with no bridge paired, before the delegation was ever changed |
| GET `/automations/catalog` | `shabbat_sensor` | no Shabbat sensor chosen |
| GET `/access-control/diag/scenario`, `/compare`, `/compare-doors`, `/reviews`, `/reviews/preview` | `fetched_at` and the block itself (`scenario`, `station`, `compare`, `doors`, `reviews`, `preview`), `decide.available` | before the access system answered once |
| GET `/access/wiskey-visits/visits`, `/access/wiskey-visits/templates` | `fetched_at` and the block itself | the same |
| GET `/access-control/stations`, `/stations/{id}`, `/status/stations` | `camera_entity`, `last_seen`, `zone`, `technical`, `errors` | a station that never answered, or has no camera or door group |
| GET `/presence/building`, `/presence/building/sensors` | `area_id`, `area_name`, `name`, `device_class`, `state`, `since` | a sensor with no room, no class or no state yet; the room of the sensors that stand in none |

The first five routes of the diagnostics and the three of the automations are what the sweep found; the visits, the stations and the
building presence came out of reading the other shapes for time fields and proving each one with a test.

**The guard:** `tests/test_fresh_install_gets_2780.py` calls every GET route of the application on an empty installation, once as it is
installed and once with every module switched on, and fails on any 500. Path parameters get an id that does not exist.

**The screen:** `#/devices/automations` used to say "no automations yet" on such an installation, which is wrong: nobody looked. It now says
"עוד לא סונכרן" (Not synced yet), that the list appears after the first sync, and offers to try again. An unreachable platform stays one strip
above it. The settings card shows "סנכרון אחרון: עוד לא סונכרן" instead of leaving the row out.

## 2. Names on the users page and the role cards

- A permission is shown by its name in the user's language, from the names the server already sends with `GET /access/roles`
  (`services/rbac_admin.py`, `services/rbac_admin_text.py`). The codes that stood on the role cards, in the role editor's summary and in the user's
  drawer are gone. A permission the server has no name for is counted ("הרשאה נוספת ללא שם"), never spelled.
- The page does not name the platform: "מערכת הבית" ("the home system"), the word its own tab already used. Three permission names changed with
  it (`entity.state.read`, `ha.entity.control`, `rules.ha_notify`) and two refusals of the server (`user_unknown`, `bridge_not_paired`). Ids, codes, routes
  and audit action names did not change.
- **Kept on purpose:** the code line in the electricity permission table and the codes in the audit tab (an administrator's detail that was already
  there), and the exact platform name on the service identity card (it asks for the id of an account that exists there).
- `docs/design/UI_COPY_RULES.md` is updated, and the guard `unit-no-ha-branding-2443` now reads the users page too.

## 3. The Frigate reviews of an operator (inquiry only; nothing was changed)

- **The call:** the review screen first reads `GET /frigate/recorders`. It asks for the right to read the recorders' settings: `system.configure` or one of the
  `nvr.*` rights (`routers/recorders.py` `READ_PERMISSIONS`). The client knows that and does not even ask (`api/frigate.ts` `frigateRecorders()`).
- **The reviews themselves** (`GET /frigate/{id}/reviews`, `/reviews/summary`, `/activity`, a review and its picture) ask only for `events.read` on the camera,
  which the operator role has. So the operator is stopped at the list of recorders, not at the reviews.
- **What an operator sees today:** the tab "סקירה" is there and opens, with the older event windows screen in place of the reviews and no word about it.
  The same holds for the site administrator role, which has no `nvr.*` right either.
- **The options** are in the report to the owner; a change of permission is the owner's decision.

## 4. Files
- Server: `wire/automations.py`, `wire/access_control_diag.py`, `wire/access_control_reads.py`, `wire/access_wiskey_visits.py`, `wire/building_presence.py`,
  `services/rbac_admin.py`, `services/rbac_admin_text.py`, `routers/access_directory.py`, `routers/access_groups.py`, `routers/wall.py`, `error_text_en.json`.
- Client: `screens/system-access.ts`, `screens/system-access-logic.ts`, `screens/devices-automations.ts`, `screens/automations-logic.ts`,
  `screens/system-automations.ts`, `api/access.ts`, `api/automations-demo.ts`, `i18n/local-identity.ts`, the English packs, `fixtures/catalog.ts`, five files under
  `api/generated/` (written by `scripts/gen_wire_types.py`).
- Tests: `tests/test_fresh_install_gets_2780.py`, `tests/test_access_names_2780.py`, `frontend/tests/access-names-2780.spec.ts`,
  `frontend/tests/unit-access-names-2780.spec.ts`, `frontend/tests/helpers/permission-labels.ts`.

## 5. Found on the way, not changed
- `wire/bridge_key.py`: the times of a key rotation (`t0_at`, `switched_at`, `retire_at`) are declared as always there, although a rotation that has just started may not
  have them. Not proven by a test.
- The write answers of the access people, capture and settings (POST / PUT) declare `fetched_at` as always there; only GET routes were swept.
- `GET /identity/sync` answers a `note` that names an internal command and has no English.
- The row "Home Assistant" on the automations settings card stays: a settings screen, by `UI_COPY_RULES.md`.

## 6. Runs

Red first (commits `37620536e` and `c4742cf54`, before the code):
- Runner, `test_fresh_install_gets_2780.py` + `test_access_names_2780.py`: 15 failed, 1 passed (the push check of `c4742cf54`).
- Runner, the two unit specs: stopped at load, because `permissionNames` and `neverSynced` did not exist.

After the code (commit `c04381bed`):

| What | Where | Result |
|---|---|---|
| The two new server files | PC | 16 passed (14 + the 2 sweeps) |
| The two new server files with 38 neighbour files and every `test_wire_*` / `test_page_access*` | runner | 2,839 passed, 2 skipped, 0 failed |
| `access-names-2780` + `unit-access-names-2780` + `unit-automations-list` + `unit-no-ha-branding-2443`, desktop, tablet, phone | runner | 147 passed |
| `access-names-2780`, desktop, tablet, phone (the pictures) | PC | 36 passed |
| Neighbour browser specs (40 files, desktop and phone) | runner | 770 passed, 0 failed, 405 skipped (specs of another size or of one project, and the ones below) |
| `tsc` (app and tests), eslint on the changed files, unused exports, bundle budget, ruff, `gen_wire_types.py --check`, `wire_ratchet.py` | runner | clean |
| `design_ratchet.py` | PC and runner | no count above the baseline |
| English | PC | every new text has one; the 20 entries the check lists as missing were there before |

Pixel baselines: the pixel specs that open the users page or its tab strip (`pixel-home-next-2500`, `pixel-sw-tabs`) passed on the runner against the existing
pictures, so none was refreshed.
Pictures: `docs/design/evidence/ACCESS-NAMES-AUTOMATIONS-2780/`.
NOT_RUN:
- The full release gate, and anything on a real site or device.
- The specs that need a live test server or a fixture server: `evidence-access`, `evidence-custom-roles`, `evidence-groups-delegation`, `evidence-camera-scope`
  (`SW_LIVE=1`), `evidence-arx-admin-default`, `evidence-local-user-create-2438` (`SW_ARX_FIXTURE=1`), `page-access-server-2770` (`SW_PAGE_SERVER=1`). None of them
  asserts a text this row changed (searched over all of `frontend/tests`).
- `access-names-2780.spec.ts` on the commit before the code: the unit specs stopped that run at load, so the browser part was not seen red.

## 7. Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "ACCESS-NAMES-AUTOMATIONS-2780", "title": "Permission names instead of codes on the users page, and answers that fit an installation before its first sync", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["PAGE-ACCESS-2770"], "chapters": [], "screens": ["#/system/access", "#/devices/automations", "#/system/automations"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["No GET route answers 500 on an empty installation, as installed and with every module on", "The automations screen and its settings card say that nothing was synced yet, and the screen offers to try again", "The users page and the role cards show permission names in the user's language, no permission code and no platform name", "The Frigate review inquiry is written; no permission changed"],
 "requirement_ids": ["R-ACCESS-NAMES-AUTOMATIONS-2780-1"], "test_ids": ["AT-ACCESS-NAMES-AUTOMATIONS-2780-1"], "status": "REVIEW", "blocker": null,
 "priority": "P2", "deliverables": ["smplwise_vms/backend/smplwise/wire/*", "smplwise_vms/backend/smplwise/services/rbac_admin_text.py", "frontend/src/screens/system-access.ts", "frontend/src/screens/devices-automations.ts", "docs/changes/ACCESS-NAMES-AUTOMATIONS-2780.md"],
 "evidence": ["docs/design/evidence/ACCESS-NAMES-AUTOMATIONS-2780/"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-ACCESS-NAMES-AUTOMATIONS-2780-1", "requirement_ids": ["R-ACCESS-NAMES-AUTOMATIONS-2780-1"], "task_ids": ["ACCESS-NAMES-AUTOMATIONS-2780"],
 "title": "An empty installation answers every GET route; the users page shows names, not codes; the automations say not synced yet", "kind": "integration",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd smplwise_vms/backend && python -m pytest -o addopts= tests/test_fresh_install_gets_2780.py tests/test_access_names_2780.py", "cd frontend && npx playwright test tests/access-names-2780.spec.ts tests/unit-access-names-2780.spec.ts tests/unit-no-ha-branding-2443.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22; the runs of the branch are in section 6 of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
