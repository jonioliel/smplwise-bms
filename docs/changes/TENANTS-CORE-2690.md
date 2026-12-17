# TENANTS-CORE-2690 - Tenant Relations foundation (phase 1A, wave 1)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-CORE-2690`, from `pilot/TENANTS-CR-2690` (78f3d9ce3, the approved change request) |
| Design | `docs/changes/CR-TENANTS-2690.md` (sections 5-7, 12, 15, 16) and `docs/security/TENANTS_RESIDENT_GATE.md` |
| Status | **Review fixes in (15.12, see "Review fixes"); the row's tests green on the PC; the test-server lane queued.** Migration 0250 and the expected-red contiguity tests: see "Merge notes" |
| Next step | 1. read the test-server lane (`~/work/corefix2690-out`, see "Tests"); 2. RESIDENTS merges this head; 3. the rows that build on the core take the changed interfaces ("Review fixes", last table); 4. the migration block joins main with its train (0240-0249 first) |

## What changed

### Backend (`smplwise_vms/backend/smplwise`)

* `migrations/0243_tenants_core.sql`: `tenant_units` (one row per apartment / office / shop, on a floor of the building tree),
  `tenant_cards` (one row per person in a unit; the role CHECK is owner / tenant / committee / committee_chair / committee_treasurer /
  business / other; a number is stored once per unit - partial unique index `uq_tenant_cards_unit_phone` over live cards) and
  `tenant_activity` (append-only at the database level: triggers refuse UPDATE, refuse DELETE outside the retention pass's window
  (`tenant_activity_retention`, `activity.retention_pass`) and ignore a REPLACE of an existing row). **No door-code column anywhere.**
* `services/tenants/`:
  * `model.py` - permission names, field rules (`clean_text`, `choice`, `date_or_none`), phone normalising and masking.
  * `activity.py` - the single writer of the activity log (`record`), content-free by construction (ids, codes and dates only).
  * `settings_doc.py` - the settings of CR section 6: one JSON document (`tenants.settings`) with a revision, the per-building overrides
    and the four switches (`tenants.enabled`, `tenants.gate.*`). Defaults are the change request's; bounds, cross-key rules (browser idle
    <= browser max; every retention >= its floor), who may change each key (`mgmt` = `tenants.configure`, `sys` = `system.configure`)
    and whether a building may override it.
  * `access.py` - the module gate, the live buildings, and `Viewer`: permissions by building (the building scope of the tree), then
    the committee visibility settings as a **second condition** (never instead of a permission). They bind a committee holder who
    does not manage the building (`committee_bound`); the management and the system administrator are never bound by them.
  * `store.py` - units and cards: create / update / move / remove (a removed card is a tombstone), the phone rules (X phones per
    apartment with the building override; the same number may repeat in another apartment), every change into the activity log.
  * `registry.py` - the shared registries later rows fill: gate routers (`GATE_ROUTER_MODULES`), resident-file parts
    (`register_file_part`), card hooks (`register_card_hook`, events `CARD_EVENTS`) and device counters (`register_device_counter`).
    All empty here. They are filled at import, so they sit on `tests/singletons_constant_tables.txt` (no reset).
  * `backup_lists.py` - what a backup carries: units, cards and the settings; never pairings, tokens, attempts or link sends; the
    activity log is kept when absent from a backup and merged by every restore (never emptied); `rekey_cards` recomputes the cards'
    number hash under the restoring installation's messaging key.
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
| `POST /tenants/cards/{id}/phone/reveal` | `tenants.phones`, or `tenants.committee` while the building's `committee.phones` is on (CR 7.3) | the step-up hook, then its log rows (audit + activity) **before** the number leaves; a committee holder whose building hides numbers gets 404 |

Card fields: a caller without `tenants.manage` on the building gets null for the consent, the dates, the language and the card's
bookkeeping (CR 7.1 gives `tenants.view` the name, the apartment, the role and the app state). A write's answer never carries the full
number; with numbers shown only `GET /tenants/cards/{id}` does (logged as a reveal).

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

## Review fixes (15.12)

The review of the core and the residents tab (15.12) asked for the changes below. Each has a test that failed first ("Tests").

| Finding | Change |
|---|---|
| H1 (high) | With numbers shown, a card's create / edit / move answer no longer carries the full number and never opens a side write: those routes hold the request's write connection (the process's single write gate), and the side write waited for it. Only `GET /tenants/cards/{id}` (read connection) carries the number, logged. `_card_detail` (no number, every write) and `_card_read` (the read) are separate functions; a static test walks every route of the module and fails when a route on `get_conn` can reach `write_aside` |
| M3 | The committee settings bind only a committee holder who does not manage the building (`Viewer.committee_bound`); the system administrator and a manager who also holds a committee role see what their permissions give (owner decision 15.12: "a committee member sees only what the design gives; the administrator is not bound by the committee limits"). `sees_phones` = `tenants.phones`, or `tenants.committee` with the building's `committee.phones` on (CR 7.3 as written). `/tenants/summary` `committee` means "bound here". `roles.json` is unchanged |
| M4 | A restore recomputes `tenant_cards.phone_key` under the restoring installation's messaging key (`backup_lists.rekey_cards`, called in `services/backup.restore` before anything is deleted; both modes). The key never travels, so before this a restore on another box (or after a new key) left every hash wrong: the once-per-apartment rule, the search by number and the gate's lookup missed every restored card |
| M1 (core part) | The hooks the residents' search by number needs: the activity action `search.phone` (sensitive, audited) and the system setting `privacy.phone_search_per_minute` (default 10, 1-60, per user). The search itself is in RESIDENTS |
| L1 | `tenant_activity` is append-only at the database level: a DELETE trigger refuses every delete unless the retention pass opened its window (`tenant_activity_retention`, written and removed inside the pass's own transaction by `activity.retention_pass`); an INSERT OR REPLACE of an existing id is ignored (REPLACE would delete without firing the delete trigger). A restore merges the table in both modes (`backup_lists.APPEND_ONLY`: never emptied, inserted with INSERT OR IGNORE). Migration 0250 gains only `CREATE ... IF NOT EXISTS` statements, no row. The repository test also refuses `REPLACE INTO tenant_activity` and any other caller of `retention_pass` |
| L2 | Owner decision as M3: a caller without `tenants.manage` on the building gets null for `wa_consent`, `lives_from`, `lives_until`, `lang` and the card's bookkeeping (`phone_confirmed`, `wa_consent_via`, `marketing_consent`, `link_sent_count`, `created_at`, `updated_at`); CR 7.1 gives `tenants.view` the name, the apartment, the role and the app state. The wire models make these fields nullable; the interim residents' tab shows the consent only when it is there |
| L3 | "Show" calls the step-up hook (`step_up.guard`, permission `tenants.reveal`) before its log rows; it asks nothing unless the administrator switched step-up on. The route table above names the real rule |
| L4 | The module's router uses `ModuleFirstRoute`: while the module is off, the identity check (401) and then the uniform 404 run before FastAPI reads the body, so a malformed body answers 404 too (before: 422). `module_gate` stays for the routers that import it |
| L6 | A line break, a tab or a Unicode line / paragraph separator becomes a space in every single-line field (name, unit label, entrance); only the note keeps line breaks (`clean_text(..., multiline=True)`) |
| gate's L4 (asked of this row) | The residents' page path (`switches.gate_prefix`) is refused when it is saved if it is a reserved name or the tickets listener's own prefix - the gate would answer nothing there. The reserved list is the gate's own words plus every name the tickets listener keeps for the same address (`tickets/public_prefix.RESERVED`: `healthz`, `arx`, `admin`, `hassio`, `ingress`, `config`, `well-known`, ...), so it is the list `gate_app.RESERVED_PREFIXES` is built from. The refusal is a field error on `switch.gate_prefix` with code `reserved` or `tickets` and its own sentence in Hebrew and English; the settings screen shows it, marks the field and keeps Save off while the path is malformed. A stored reserved value still reads as the default `home`. The reverse (the tickets settings refusing the gate's prefix) is the tickets screen's, not changed here |
| texts for row WA's three keys (row WA's merge note) | The settings page shows a key by its text (`k.<key>`, else the raw key). Row WA adds `pairing.code_allowance_hour`, `pairing.code_allowance_day` and `messages.whatsapp_ceiling_pct` to the schema at its merge; their Hebrew and English texts and units are in this row's catalogue now ("קודי חיבור בשעה / ביום (בכל המערכת)", "תקרת כל הוואטסאפ של הדיירים"; "Sign-in codes an hour / a day (whole system)", "Ceiling of all residents' WhatsApp"). A test reads both packs and asks a text for every schema key, every choice value and these three keys, so a key that arrives later without a text fails it. The page's note that a share above the ceiling acts as the ceiling is not added (row WA's suggestion; the page has no per-key note line today) |
| read-connection check and the always-run list (found by row MSG's neighbour lane) | `tests/test_get_routes_read_conn.py` asks every read route to open a request connection labelled with its own route and never the write one. While the module is off (that test's installation) the module-first check answered 404 on a connection labelled `tenants.module_first`, so the four core read routes (summary, structure, a unit's cards, a card) - and every later row's read routes on `ModuleFirstRoute` - showed no labelled connection. The check now reads on a READ connection labelled as the request's own (`auth.conn_label`); the test is unchanged. `tests/gate_always_run.json` lists `test_tenants_core_2690.py` (its static route walk and repository scan make it a package scanner, which `tests/test_gate_always_run.py` requires on the list) |
| the cells of an export (the lead's request after the review) | No Tenant Relations row writes a file yet (the building file and the privacy export come later). `services/tenants/export_cells.py` is the one way to write a cell: `cell()` / `row()` put a leading apostrophe before a value that starts like a spreadsheet formula (`=`, `+`, `-`, `@`, a tab, a carriage return; also after leading spaces or invisible marks, and the full-width forms), through the product's shared guard (`tickets/text_hygiene.csv_cell`); numbers stay numbers. A static test fails on any module of the package that writes a CSV or a spreadsheet without importing it |
| step-up for `tenants.configure` (row LINK's note) | No change needed: `tenants.configure` has been one of the step-up's settings permissions (`step_up.SETTINGS_PERMISSIONS`) since this row's first commit, and `rbac.require()` hands every write grant of it to the step-up hook - also inside a route that opens its own connection (the hook finds the request through the request context). So a building link's replacement asks a fresh proof whenever the administrator switched step-up on, and nothing while it is off (the owner's default). A test now holds it |

Not changed here, recorded as open items (the lead, 16.12):

| Finding | Recommendation | Owner of the change |
|---|---|---|
| L5 | a name change is logged as `{"changed": true}` without the old or the new name; a move between buildings is logged under both buildings | the row that next touches `activity.record` for cards (RESIDENTS or PRIVACY) |
| L7 | the backup screen says in one sentence that a backup holds the residents' list (personal data) | the backup screen's row |
| L8 | a limit on many "show" requests and a health line for it | on the owner's questions page (owner decision) |

Interfaces that changed for the rows that build on the core:

| Row | What changes |
|---|---|
| every row with body routes (GATE, STRUCT, MSG, ...) | build the router with `APIRouter(route_class=ModuleFirstRoute)` (from `routers/tenants.py`) instead of `dependencies=[Depends(module_gate)]`, so a malformed body answers the uniform 404 while the module is off |
| every row that reads the committee settings | use `Viewer.committee_bound(building)` for "the committee settings apply to this caller" (not `holds("tenants.committee")`) |
| GATE | `tenant_cards.phone_key` is recomputed by every restore; a lookup by number stays correct after a restore. `settings_doc.GATE_PREFIX_RESERVED` now holds the tickets listener's reserved names too (`gate_app.RESERVED_PREFIXES` is unchanged as a set), and the settings refuse a reserved or the tickets prefix when saved |
| PRIVACY | the retention pass deletes activity rows only inside `with activity.retention_pass(conn):` (the trigger refuses any other delete) |
| every row that writes a file (the building file, PRIVACY's export) | every cell through `export_cells.cell()` / `row()`; `test_every_tenants_file_that_writes_an_export_goes_through_the_cell_guard` fails on a module that writes a CSV or a spreadsheet without it |
| RESIDENTS | `_card_view` sends null for the management's fields to a caller without `tenants.manage`; `search.phone` and `privacy.phone_search_per_minute` exist |

## Tests

Review fixes (15.12), PC, one test file per run (no `--basetemp` left behind):

| Run | Result |
|---|---|
| **red first**: the 11 new tests at 6cabcee3a with the tests only (`-k` on the new names) | **11 failed**, 29 deselected (143.7 s). Reasons: H1 create answered 500 `database_busy` after 10.97 s; the static walk found create / edit / move / delete reaching `write_aside`; M3 the administrator with the committee settings off saw (phones, payments, file, messages) = all False and file level `basic`; M4 the stored hash was the old key's; L1 DELETE did not raise; L1 restore lost activity row 5 of 5; L2 the committee member received consent / dates / language; L3 "show" answered 200 with the number although step-up applied; L4 a malformed body answered 422 `validation`; L6 the name kept its line break; M1 `search.phone` was not an action |
| the whole file after the fixes | 39 passed, 1 failed: the static walk still reached `write_aside` through the shared helper (a run-time flag is invisible to it), so the helper was split (`_card_detail` / `_card_read`) |
| the static walk, the H1 test and the review's probes for the core (shown-mode create, the administrator as committee holder, parallel limit, the activity triggers) | 6 passed (create in shown mode 201 in 0.6 s, no reveal row; administrator: masked number shown, "show" 200, `committee` false; a manager who also holds a committee role: "show" 200; 10 parallel creates with X = 2: two 201, eight 409; UPDATE and DELETE refused, REPLACE changes nothing) |
| **green**: the whole file `tests/test_tenants_core_2690.py` at 7b4c301a3 | **40 passed**, 0 failed (290.9 s) |
| **red first** (later request): the reserved / tickets prefix test and the step-up test at 7b4c301a3 with the tests only | **1 failed, 1 passed** (78.9 s): `admin` was saved (200, stored `admin`); the step-up test passed at once - `tenants.configure` was already gated, so row LINK's reading needs no code change |
| the whole file after the prefix change | 41 passed, 1 failed (298.1 s): the new test asked for English with `Accept-Language`, but an error's language is the user's `ui.lang`; the test now sets that preference |
| **green**: the settings tests, the prefix test and the step-up test (`-k`) | **6 passed** (104.8 s) |
| **red first** (later request): the screen-text test before the texts | **1 failed** (5.7 s): the Hebrew pack lacked exactly the three keys of row WA (every present key and choice already had its text) |
| **green**: the screen-text test after the texts | **1 passed** (3.4 s) |
| **red first** (later request): `tests/test_get_routes_read_conn.py -k tenants` and `tests/test_gate_always_run.py` at ea672d19b | **4 failed** (summary, structure, unit cards, card: "opened no labelled request connection"), 1 passed; **1 failed**, 18 passed (`test_tenants_core_2690.py` not on the always-run list) |
| **green**: the same two files, and the core file's module-off tests (`-k module`) | **5 passed** (82.5 s); **19 passed** (21.9 s); **6 passed** (100.9 s) |
| **green**: the whole file `tests/test_tenants_core_2690.py` at `87b301a5b` | **43 passed**, 0 failed (226.3 s) |
| **red first** (export cells): the two new tests before the module; the scan with a temporary module of the package that writes a CSV without the guard (removed after the run) | **1 failed** (no module `export_cells`), 1 passed (no writer yet); **1 failed** (the temporary module named) |
| **green**: `-k export` after the module | **2 passed** (5.2 s) |
| `frontend/tests/unit-i18n-en-ratchet-2490.spec.ts` (found by the residents tab's PC run) | **red**: Hebrew kept on purpose 877 > 876. The one new kept literal is this row's: the search keywords of the new settings area (`system-index.ts`, inside the `i18n-keep` block of keywords matched against the query - what the rule lets stay Hebrew). The ratchet is raised to 877 with `node scripts/i18n_missing_keys.mjs --ratchet --allow-raise` (`docs/i18n/EN_RATCHET.json`, `keptTotal` only) |
| `scripts/gen_wire_types.py` (regenerated `wire-tenants.ts`); `scripts/api_inventory.py` | wire file rewritten; inventory unchanged (2057 routes) |
| tsc, eslint, build, the 27 neighbour files, the unit and browser specs | test-server lane `~/work/corefix2690_job.sh` (below); a PC tsc was queued behind 17 heavy jobs and withdrawn (the lane's build runs tsc) |

Before the review (15.12):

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

Next (after the review fixes): the test-server lane `nohup ~/work/slotc.sh bash ~/work/corefix2690_job.sh <head>` runs the row's file,
the 27 neighbour files and the backup drill, the contiguity tests, the wire check, build (with tsc), eslint, the gates, the unit specs
and the browser spec; results in `~/work/corefix2690-out` (`DONE` when finished). NOT_RUN until it is read.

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
