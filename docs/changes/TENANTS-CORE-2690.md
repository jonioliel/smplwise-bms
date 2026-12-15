# TENANTS-CORE-2690 - Tenant Relations foundation (phase 1A, wave 1)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-CORE-2690`, from `pilot/TENANTS-CR-2690` (78f3d9ce3, the approved change request) |
| Design | `docs/changes/CR-TENANTS-2690.md` (sections 5-7, 12, 15, 16) and `docs/security/TENANTS_RESIDENT_GATE.md` |
| Status | **Built; targeted tests green on the PC; ready for review.** The test-server lane is NOT_RUN (the test server went offline, see "Tests"). Migration 0250 and the expected-red contiguity tests: see "Merge notes" |
| Next step | 1. the lead registers the row (lines drafted privately) and reviews; 2. wave 2 rows branch from this one (interfaces below); 3. the migration block joins main with its train (0240-0249 first) |

## What changed

### Backend (`smplwise_vms/backend/smplwise`)

* `migrations/0250_tenants_core.sql`: `tenant_units` (one row per apartment / office / shop, on a floor of the building tree),
  `tenant_cards` (one row per person in a unit; the role CHECK is owner / tenant / committee / committee_chair / committee_treasurer /
  business / other; a number is stored once per unit - partial unique index `uq_tenant_cards_unit_phone` over live cards) and
  `tenant_activity` (append-only: a trigger refuses UPDATE; only the retention pass deletes). **No door-code column anywhere.**
* `services/tenants/`:
  * `model.py` - permission names, field rules (`clean_text`, `choice`, `date_or_none`), phone normalising and masking.
  * `activity.py` - the single writer of the activity log (`record`), content-free by construction (ids, codes and dates only).
  * `settings_doc.py` - the settings of CR section 6: one JSON document (`tenants.settings`) with a revision, the per-building overrides
    and the four switches (`tenants.enabled`, `tenants.gate.*`). Defaults are the change request's; bounds, cross-key rules (browser idle
    <= browser max; every retention >= its floor), who may change each key (`mgmt` = `tenants.configure`, `sys` = `system.configure`)
    and whether a building may override it.
  * `access.py` - the module gate, the live buildings, and `Viewer`: permissions by building (the building scope of the tree), then
    the committee visibility settings as a **second condition** (never instead of a permission).
  * `store.py` - units and cards: create / update / move / remove (a removed card is a tombstone), the phone rules (X phones per
    apartment with the building override; the same number may repeat in another apartment), every change into the activity log.
  * `registry.py` - the shared registries later rows fill: gate routers (`GATE_ROUTER_MODULES`), resident-file parts
    (`register_file_part`), card hooks (`register_card_hook`, events `CARD_EVENTS`) and device counters (`register_device_counter`).
    All empty here. They are filled at import, so they sit on `tests/singletons_constant_tables.txt` (no reset).
  * `backup_lists.py` - what a backup carries: units, cards and the settings; never pairings, tokens, attempts or link sends; the
    activity log is kept when absent from a backup.
  * `text.py` - the module's Hebrew / English error and audit texts.
* `routers/tenants.py`, `wire/tenants.py` - the operator API (below). Every route is behind the module gate; the settings route is not
  (it is where the module is turned on).
* `routers/me.py`, `wire/me.py` - `/me` modules carry `tenants` (the switch) and `tenants_kind` (the site kind's words).
* `roles.json`, `rbac_text.py`, `services/rbac_admin*.py` - 16 permissions `tenants.*`; three roles **`tenants_manager`**,
  **`tenants_committee`**, **`tenants_treasurer`**, bound by building like every role. `system_admin` holds every new permission; no
  other existing role gains one. The sensitive ones (phones, file, export, reveal, urgent messages, receipts, payments.manage,
  configure) are on the sensitive list. `tenants.configure` is a step-up settings permission (`services/step_up.py`).
* `services/backup.py` - extends the project / never-exported / keep-when-absent tables and the settings prefixes from
  `services/tenants/backup_lists.py`.
* `scripts/gen_wire_types.py` - family `Tenants` -> `frontend/src/api/generated/wire-tenants.ts`; `contracts/API_INVENTORY.md`
  regenerated.

### Operator API (`/api/v1`)

| Route | Who | Notes |
|---|---|---|
| `GET /tenants/settings` | `tenants.configure` anywhere or `system.configure` | answers while the module is off; carries `places` = the buildings whose overrides the caller may change |
| `PUT /tenants/settings` | per key: `mgmt` keys `tenants.configure` (installation, or the building for its override), `sys` keys and the switches `system.configure` | `revision` required (409 `tenants_settings_moved`); every changed key audited |
| `GET /tenants/summary` | any `tenants.*` | the buildings this user may read, with counts and `can` |
| `GET /tenants/buildings/{id}/structure` | `tenants.view` for the building | the building picture: floors with units and their state |
| `GET /tenants/units/{id}/cards` | `tenants.view` | masked numbers only |
| `POST /tenants/cards`, `GET/PATCH/DELETE /tenants/cards/{id}`, `POST .../move` | `tenants.manage` (read: `tenants.view`) | 422 on bad input, tombstone on delete, move checks the target |
| `POST /tenants/cards/{id}/phone/reveal` | `tenants.reveal` | writes its log rows (audit + activity) **before** the number leaves |

Module off: every route except the settings answers the uniform 404 `not_found` to every signed-in caller, before any permission
check and before the body is read (an untrusted caller gets the usual 401 first).

### Frontend (`frontend/src`)

* `tenants/shell.ts` - the category shell's logic: the switch and site kind from `/me`, the tabs in the change request's order
  (messages, residents, inquiries, payments, then the notice board), each tab's permissions, and `TENANTS_SCREENS`, the registry the
  wave-2 rows add their screen to (one line each).
* `shell/nav.ts`, `shell/sw-app.ts`, `shell/lazy-screens.ts`, `router.ts` - the rail: **module off, nothing changes** (the notice board
  keeps its own entry); module on, the category "קשרי דיירים" (commercial: "פרסום") takes the board entry's place, is shown while one
  of its tabs is offered, and holds the board as its last tab (`#/devices/notices` unchanged: address, permissions, screen and switch).
  A settings tab "Settings > Tenant Relations" (`#/system/tenants`), backend only.
* `i18n/tenants.ts` - the vocabulary hook `tenantsWord(word, kind)`: residential and mixed read the residential column, commercial its
  own (area, messages, residents, inquiries, payments, board, resident, unit, units, committee). `i18n/tenants-screens.ts` - the words of
  this row's two screens. English packs under `i18n/lang/en/i18n/`.
* `tenants/tenants-index.ts` - the category page: loads the section's screen from the registry; a bare `#/tenants` or a tab the user is
  not offered opens his first offered tab.
* `tenants/tenants-building.ts` - the building picture (shared with STRUCT / RESIDENTS): floors from the roof down, a cell per unit, state
  by fill and outline (never by colour alone), floors paged (no scrolling), `unit-pick` event.
* `tenants/tenants-overview.ts` - the **interim** residents' tab: building chooser, picture, the chosen unit's masked cards. RESIDENTS
  replaces it (one line in `TENANTS_SCREENS`).
* `tenants/system-tenants.ts` - the settings page: switches, settings by group, a building scope that shows only overridable keys with
  "inherited / changed for this building" and a way back, read-only keys say who changes them, one save with the revision.
* `tenants/logic.ts` - the pure parts (floor paging, setting groups, the number check). `api/tenants.ts` - the calls.

## Interfaces wave 2 builds on

| Row | Uses |
|---|---|
| STRUCT | `store.create_unit / update_unit / remove_unit / structure`, `<tenants-building>` (`floors`, `kind`, `active`, `unit-pick`), the `structure.editors` setting |
| RESIDENTS | `store.*card*`, `Viewer` (`sees_phones`, `committee_file`, `sees_full_file`), `registry.register_file_part`, `registry.card_event` hooks; replaces `TENANTS_SCREENS.residents` |
| GATE / LINK | `registry.GATE_ROUTER_MODULES` (append a module name; mounted by the gate row), the switches `tenants.gate.*`, `registry.register_device_counter`, the pairing settings (X = `pairing.phones_per_unit` 4, Y = `pairing.devices_per_phone` 2) |
| MSG / INBOX / PAY | a line each in `TENANTS_SCREENS`; their tab permissions are already in `TENANTS_SECTIONS`; `activity.record` (add the action names to its list); the messages / inquiries / payments settings |
| BOARD | the board tab (`#/devices/notices`) and the vocabulary of its screen (`tenantsWord('board', ...)`) |
| WA / PRIVACY | `privacy.*`, `retention.*`, `messages.whatsapp*` settings; `backup_lists.NEVER` for anything secret |

## Tests

| Run | Where | Result |
|---|---|---|
| `tests/test_tenants_core_2690.py` at cc478dd8a (tests only) - **red first** | test server | 29 errors (the module did not exist) |
All PC runs below are at a2852a0d9 (the code of 64e0e2e21; a2852a0d9 adds only this note), 15.12.

| Run | Where | Result |
|---|---|---|
| `tests/test_tenants_core_2690.py` with the neighbours the review fixes touched (`test_mfa_stepup_gates_2490`, `test_local_auth_inventory`, `test_wire_drift_2550`, `test_wire_route_coverage_2460`, `test_routers_table_2440`, `test_audited_refusals_sa2_04`, `test_singletons_registered`, `test_rbac_matrix`) | PC | 103 passed, 0 failed (exit 0) |
| neighbours (27 files: rbac, roles, backup, migrations, wire drift / ratchet / coverage, error contract, i18n, step-up, auth inventory, notices, shift, tickets, module health, home) | test server | **NOT_RUN**: no result was read before the test server went offline (about 18:10) |
| `frontend/tests/unit-tenants-core-2690.spec.ts` with `unit-settings-index` and `unit-settings-search-en-2490` | PC | 21 passed |
| `frontend/tests/evidence-tenants-shell-2690.spec.ts` (desktop, tablet 1024x768, phone) | PC | 15 passed |
| production build; bundle budget (`--enforce`) | PC | build exit 0; budget OK |
| tsc; eslint (changed files) | PC | tsc exit 0; eslint 0 errors (2 warnings: the two spec files are on eslint's ignore list) |
| lazy-tags; unused-exports (`--enforce`); design ratchet; wire ratchet; error-contract inventory (`--check`); request-strict ratchet (`--check`) | PC | all exit 0; no count above its baseline |
| lane 2 at 64e0e2e21 (`~/work/core2690_ui.sh`: the backend files above, build, lint, gates, the unit specs and the browser spec on three projects) | test server | **NOT_RUN**: cut off when the test server went offline (about 18:10); no result |

NOT_RUN: the two test-server rows above; the full backend suite and the full frontend suites (the release gate's job); pixel baselines
(no baseline spec covers these new screens; none refreshed); a lab or phone check (none needed: no device is touched).

Next: when the test server is back, run `bash ~/work/slotb.sh bash ~/work/core2690_ui.sh 64e0e2e21` on it (the branch head carries the
same code); the results land in `~/work/TENANTS-CORE-2690-out2` (`DONE` when finished). Rerun the 27 neighbour files there too.

## Merge notes

* **Migration 0250 is in the reserved block 0250-0259.** Until 0240-0249 land, three tests that require contiguous migration numbers
  are red on this branch **by design**: `test_calendar_attendees_2343::test_migration_0190_tables_constraints_and_sequence`,
  `test_calendar_feed_review_2351::test_migration_0193_columns` and the release check's migration-sequence step. Not "fixed" here.
* Shared registrations this row owns and later rows append to: the rail (`TENANTS_SCREENS`), `scripts/gen_wire_types.py` (family
  `Tenants`), `roles.json`, the backup lists, the text catalogues, `registry.GATE_ROUTER_MODULES`, `registry.register_file_part`.
* `tests/test_mfa_stepup_gates_2490.py`: one allow-list line for the settings page's read check (every change goes through `require()`).
* `tests/singletons_constant_tables.txt`: three registry entries.

## Decisions and contradictions recorded

* The change request names `services/tenants/scope.py`; the building scope lives in `access.py` (one place for permission, building
  and committee setting). No separate file.
* The building picture's read route (`/tenants/buildings/{id}/structure`) is in this row, read-only, so the category has something real
  to show; editing stays with STRUCT.
* The notice board tab keeps its address `#/devices/notices` (no redirect); the rail highlights the category on it.
* The structure revision is a string (built from the units' revisions), the settings revision an integer.
* While the module is off the **rail** is exactly today's (CR 5.10). The settings area does gain one entry, "Tenant Relations", for
  holders of `system.configure` / `tenants.configure` (it is where the module is turned on), like the other modules' settings entries
  (`screens/system-index.ts`, Hebrew and English search words). Never in the static demo.
* An untrusted caller gets 401 on every tenants route (identity first, as the local-auth inventory requires); a signed-in caller gets
  the uniform 404 while the module is off.
* The payments tab is offered to `tenants.committee` holders too (the building setting may give the committee the payments); the
  screen and the server decide per building.
