# TENANTS-STRUCT-2690 - the building structure editor of Tenant Relations

| | |
|---|---|
| Branch | `pilot/TENANTS-STRUCT-2690`, cut from `origin/pilot/TENANTS-CORE-2690` |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 5.1, 7, 8.1 "Structure" and "Import", 13 "Structure" |
| Migration | none (the units table is CORE's migration 0250) |
| Status | **Backend and screen built; server tests, type checks, lint and unit specs green on the PC. The browser evidence is NOT_RUN: the test server went offline at about 18:09 and the PC's disk is too full for a production build.** |
| Next step | run `frontend/tests/evidence-tenants-structure-2690.spec.ts` on the test server on the three projects (red first at the backend-only commit, then green at the head - see Tests), refresh nothing else, then review |

## What it is

Where the floors and the units of a building are defined. Buildings and floors are the site's own tree (the one the maps, cameras
and presence use) - never a second list; a missing floor is added to that tree. Units ("apartments"; "units" on a commercial site)
belong to a floor, each floor with its own count.

* **Quick start (wizard)** - a default count per floor, exceptions per floor (count and kind: the top floor, the ground floor as
  shops or a lobby only), floors to add, the numbering (running 1, 2, 3; by floor 21, 22; keep the names). It runs twice: a dry run
  that writes nothing and answers the exact plan (per floor: create / keep / change / remove / blocked, and the totals), and the apply
  of exactly that plan with its `revision` and `plan` tokens. A building that moved since the dry run is refused
  (`tenants_structure_moved`), a plan the same input no longer gives is refused (`tenants_plan_changed`); the apply is one transaction.
  A unit that holds cards is never removed by the wizard (`blocked`: it stays, and is never turned vacant).
* **Per-floor edit** - add a unit at the end of a floor (no label given: the floor's last label with a Hebrew letter, 23 -> 23א, a
  taken letter skipped; neighbours are never renumbered), rename (cards and their pairings stay: the cards point at the unit's id),
  change the kind, merge (the merged unit's cards move to the survivor and the unit closes, in one transaction; the survivor may be
  renamed in the same step), remove (a unit with cards is refused with `tenants_unit_has_cards` and the count, unless `move_to` names
  another unit of the same building: every card moves first, or nothing happens), copy a floor's layout (count and kind per place) to
  other floors as a dry run and an apply.
* **File import** - a CSV (UTF-8 with or without BOM, UTF-16 with BOM, Windows-1255; comma, semicolon or tab) or Excel (xlsx) file.
  The preview reads the file against the building and answers what will be created (floors, units, cards), what will be updated (an
  existing card found by its number in the same unit, or by its name when it has no number) and every row with an error and why -
  nothing is stored. The plan is kept in memory only (never in the database or a backup), for its author, for 30 minutes, applied once;
  a building whose structure or cards changed since the preview is refused (`tenants_import_stale`). An import never removes or renames
  anything. Formula-like cells (`=`, `+`, `-`, `@`) are stored as literal text; an Excel formula cell is its formula text, never its
  cached result. Numbers are masked in every answer.
* **Who** - editing needs `tenants.structure` on the building: the management company and the system administrator (owner decision:
  not the committee). With the building setting `structure.editors = management_and_chair`, the committee chairperson (a committee
  holder who also holds `tenants.payments.manage` on the building) may edit too. Moving cards (a removal with a move, a merge) also
  needs `tenants.manage`; an import needs `tenants.structure` when it creates floors or units and `tenants.manage` when it creates or
  updates cards. A building the caller may not read answers 404; a reader without the right gets the audited 403.
* **Audit and activity** - every refusal is audited; the wizard, the floor copy and the import write one audit row each
  (`tenants.structure.wizard`, `tenants.structure.copy_floor`, `tenants.import`) with counts only; every unit write goes to the
  activity log (`unit.created / updated / removed / merged`, `card.moved`, `card.created / updated`), content-free. A floor added
  to the tree is audited as the tree's own `floor.create` with `via: tenants.structure`.
* **Step-up** - a write that removes a unit or adds a floor to the tree calls the step-up gate (nothing happens unless an
  administrator switched step-up on; owner decision: opt-in).

## Changes

### Backend (`smplwise_vms/backend/smplwise`)

* `services/tenants/structure.py` - the editor view and revision token, the wizard (spec parsing, planning, apply), add floor, add
  unit (the letter rule), remove with a move, merge, copy a floor; the plan digest; a SAVEPOINT helper (`atomic`) so a refusal half-way
  leaves nothing (the request connection commits on an API refusal, so a multi-step write needs its own savepoint).
* `services/tenants/importer.py` - reading CSV and xlsx (standard library only: zip directory checked before anything is inflated,
  each part read with a cap, expat with document type and entity declarations refused), column mapping (Hebrew and English headers),
  row checks, the in-memory plan store (registered with `test_reset`), preview and apply.
* `routers/tenants_structure.py`, `wire/tenants_structure.py` - ten routes behind the module switch (the uniform 404 while it is off):

| Route | Right |
|---|---|
| `GET /tenants/buildings/{id}/structure/editor` | `tenants.view` on the building |
| `POST /tenants/buildings/{id}/structure/wizard` | `tenants.structure` (dry run and apply) |
| `POST /tenants/buildings/{id}/floors` | `tenants.structure` (adds an empty floor to the tree) |
| `POST /tenants/units`, `PATCH /tenants/units/{id}` | `tenants.structure` |
| `DELETE /tenants/units/{id}?revision=&move_to=` | `tenants.structure`, and `tenants.manage` when cards move |
| `POST /tenants/units/{id}/merge` | `tenants.structure`, and `tenants.manage` when cards move |
| `POST /tenants/units/copy-floor` | `tenants.structure` (dry run and apply) |
| `POST /tenants/import/preview?building_id=&floor_word=` (raw body) | `tenants.structure` or `tenants.manage` |
| `POST /tenants/import/apply` | what the plan needs (above), by the plan's author only |

* Limits: 60 units per floor, 100 floors added per run, levels -10..200; import 960 KiB (below the app-wide 1 MiB request cap, so the
  import's own refusal is the one a user meets), 5000 rows, 40 columns, 200 characters per cell, xlsx 40 MiB inflated / 400 entries.

### Frontend (`frontend/src`)

* `api/tenants-structure.ts` - the calls; `api/generated/wire-tenants-structure.ts` - generated.
* `tenants/tenants-structure.ts` - the screen "מבנה הבניין": quick start, building picture, floor editor; edit / import modes.
* `tenants/tenants-import.ts` - the import mode: the file, the building after the import, what saving creates.
* `tenants/structure-picture.ts` - the editor's building picture (kinds, planned marks, floor paging).
* `tenants/structure-logic.ts` - the pure parts (wizard request, picture rows, paging, plan tags, error-rows file).
* `i18n/tenants-structure.ts` (+ `i18n/lang/en/i18n/tenants-structure.ts`) - Hebrew and English words, residential / commercial columns.

## Tests

All runs below were on the PC through the shared heavy-job queue (the test server went offline at about 18:09 and stayed off).

| Run | Head | Result |
|---|---|---|
| `tests/test_tenants_structure_2690.py` + `tests/test_tenants_import_2690.py`, tests only - **red first** | 0b208fe0a (4a31be382 after the rebase) | 45 collected: 42 failed, 3 passed (the three module-off checks pass only because the routes did not exist yet) |
| the two above + `tests/test_tenants_core_2690.py` | 4ecbedbc6 (before the rebase) | 75 passed |
| the same three files after the rebase onto CORE's shell (a2852a0d9) | 944ed1828 | 75 passed |
| route-wide checks: `test_mfa_stepup_gates_2490`, `test_raw_body_order`, `test_get_routes_read_conn`, `test_routers_table_2440`, `test_singletons_registered`, `test_audited_refusals_sa2_04`, `test_secfix2_pub07_guard_first`, `test_wire_routers_e_2480`, `test_wire_ratchet_2480`, `test_i18n_backend_2490`, `test_error_contract_inventory_2490`, `test_plan_routes_unique` | 944ed1828 | 1031 passed (a first attempt stopped when the PC's disk filled up - not a product result) |
| `scripts/gen_wire_types.py --check`, `scripts/api_inventory.py --check` (2067 routes) | 944ed1828 | clean |
| `tsc --noEmit` (app and tests configurations) | 016d8bc80 work tree | 0 errors |
| `eslint` on the changed frontend files | 016d8bc80 work tree | clean |
| `scripts/design_ratchet.py`, `scripts/lazy-tags-check.mjs` | 88f340d64 work tree | no count above the baseline; OK |
| `frontend/tests/unit-tenants-structure-2690.spec.ts` + CORE's `unit-tenants-core-2690.spec.ts` (updated for the new tab) | 88f340d64 | 20 passed (9 + 11) |
| `frontend/tests/evidence-tenants-structure-2690.spec.ts` (desktop, tablet 1024x768, phone) | - | NOT_RUN at the time of this note (queued on the PC: a red run at the shell without the structure tab, then the green run) |

Two test corrections after the first green-path run (the rule each checks is unchanged): the size test now sends a file between the
import's cap and the app-wide request cap and expects the import's own refusal, and a far larger body the app-wide cap's 413; the
ten-floor test reads each floor through the tree's own `GET /floors/{id}` (there is no list route per building).

NOT_RUN: the full backend suite and the full frontend suites (the release gate's job); every run on the test server (offline);
a lab or phone check (no device is touched). No pixel baseline is added or changed (the evidence spec saves plain screenshots).

## Interfaces other rows use

* `tenants/tenants-structure.ts` - element `<tenants-structure>` (the section screen; takes `.route`, loads its own data).
* `tenants/structure-picture.ts` - `<tenants-structure-picture>`: `.rows` (`PicFloor[]` from `storedRows` / `planRows` /
  `importRows` in `structure-logic.ts`), `kind`, `current`, `active`, `interactive`; events `floor-pick` `{ key }`, `unit-pick`
  `{ key, floor }`. CORE's read-only `<tenants-building>` stays the residents' picture.
* `api/tenants-structure.ts` - `structureEditor`, `structureWizard`, `addTreeFloor`, `addUnit`, `changeUnit`, `removeUnit`,
  `mergeUnit`, `copyFloor`, `importPreview`, `importApply`.
* Server: `services/tenants/structure.py` (`editor_view`, `revision_token`, `may_edit`, `insert_floor`, `atomic`) and
  `services/tenants/importer.py` (`preview`, `apply`, `MAX_FILE_BYTES`); error codes `tenants_structure_moved`,
  `tenants_plan_changed`, `tenants_unit_has_cards` (details `cards`), `tenants_import_stale`, `tenants_import_gone`,
  `tenants_import_too_large`.

## Merge notes

* No migration.
* One-line additions to shared registrations: `routers/__init__.py` (the router mount), `scripts/gen_wire_types.py` (family
  `TenantsStructure`); CORE's category shell `frontend/src/tenants/shell.ts` (the section id in the union type, the
  `TENANTS_SECTIONS` line `{ id: 'structure', need: ['tenants.structure'] }` after residents, the `TENANTS_SCREENS` line, the
  `WORD` entry), `frontend/src/i18n/tenants.ts` and its English pack (`structure.r` / `structure.c` = "מבנה הבניין" /
  "Building structure"); CORE's `tests/unit-tenants-core-2690.spec.ts` now expects the structure tab (sections, screens, tabs,
  permissions). Later rows that add their own lines to the same lists merge line by line. Regenerated: `contracts/API_INVENTORY.md`, `frontend/src/api/generated/wire-tenants-structure.ts`,
  `frontend/src/i18n/lang/en.ts` (the language-pack index renumbers its imports: on a conflict re-run
  `node scripts/i18n-split-langs.mjs` from `frontend/`).

## Decisions and open questions (the recommended option was built)

1. Adding a missing floor needs `tenants.structure` only (not the tree's `site.content.configure`); it is audited as the tree's
   `floor.create` and passes the step-up gate like the tree's own route.
2. The chairperson of `structure.editors = management_and_chair` is a committee holder with `tenants.payments.manage` on the building.
3. The import is per building: a row naming another building is an error, not a second import.
4. The import does not carry consent, door access or notes (phase 1A).
5. The screen is its own tab of the category ("מבנה הבניין", after the residents' tab), offered only to holders of
   `tenants.structure`; the alternative was a view inside the residents' tab (the change request lists six tabs).
6. The screen keeps its own small vocabulary (apartment / unit, resident / contact cards) in `i18n/tenants-structure.ts`; it can
   switch to CORE's `tenantsWord` after the merge.
7. A system administrator also holds the committee right in the shipped roles (CORE's table) - worth a look by CORE; nothing here
   depends on it.
