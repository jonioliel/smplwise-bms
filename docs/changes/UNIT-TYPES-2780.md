# UNIT-TYPES-2780 - what a unit is called (version 2.78)

| | |
|---|---|
| Owner's request | 2026-12-22, approved: a mixed building needs its units called what they are - apartment, shop, floor, storeroom, parking or any other name, for example a hotel room with its number |
| Branch | `pilot/UNIT-TYPES-2780`, cut from `origin/pilot/PAGE-ACCESS-2770`; the base of 2.78 is the published 2.77.0, `release/2770-all` (97669d080, merged into the branch) |
| Migration | **0264** `0264_tenants_unit_types.sql` (numbered by the order the rows go out: 0261 METERS-EASY-CONNECT-2780, 0262 METER-CONTROL-SERVER-2780, 0263 the customers) |
| Builds on | TENANTS-CORE-2690, TENANTS-STRUCT-2690, TENANTS-UNIT-KIND-PARKING-2740, PAGE-ACCESS-2770 |

## 1. The rule

A unit has a **behaviour** and a **name**, and they are two columns.

* `tenant_units.kind` is what it behaves like, as before: apartment, shop, office, storage, parking. Payments by kind, message audiences,
  the import and the residents' app read it. No unit's kind changes with this row.
* `tenant_units.type_key` (new) is what it is called. NULL is the built-in type of the kind.
* A **type** names the kind it behaves like (`base`). Both columns are written together, also when the base of a type changes.
* **Vacant is a state.** `vacant` stays a value of `kind`, so no data and no reader breaks, but it is not offered as a type any more: a unit
  marked vacant keeps its type ("shop 12, vacant"). A unit that was vacant before the upgrade has no type on record; it reads with the neutral
  word ("יחידה 12" / "Unit 12") until someone chooses one. The product never guesses.

Built-in types: apartment, unit (the neutral word), shop, office, **floor** (a whole leased floor, behaves like an office), **room** (a hotel
room, behaves like an apartment), storeroom, parking. They live in the code; the table holds only what the administrator wrote. They can be
renamed and get their original name back; they are never removed and never change what they behave like.

**The one name.** The server writes a unit's name in the product's four languages (`unit_name`: `services/tenants/gate_unit_names.py`) and
every screen, message, export and page reads it (`frontend/src/i18n/unit-name.ts unitName`). No text puts a word of its own before a number.
A label that already begins with a type's word ("חדר 304") is shown as it is, never "חדר חדר 304". A language nobody translated shows the
Hebrew word. "Apartments" for several units is said only when each of them is one; otherwise "units".

**The number.** Free text up to 40 characters. One number may stand twice in a building under two types (apartment 1, parking 1), never
twice under one; a vacant unit without a type holds its number against every type.

## 2. What is built

* **Types** - Settings > Tenant Relations > "Unit types": the list (name, plural, icon, what it behaves like, how many units), add, edit,
  remove. A type in use is removed only with the type that replaces it; its units and defaults move, cards and payments do not change. Up to
  60 types, a name up to 24 characters. Needs `tenants.configure` for the installation.
* **Structure editor** - the unit card has a list of every type and a "vacant" key beside it. A new page "Types": the type of new units (the
  building and each floor; `tenant_unit_type_defaults`), and one change of many units - chosen across floors, a type, the vacant state or both,
  all or nothing. Needs `tenants.structure` on the building, as the rest of the editor.
* **The editor's pages follow the tabs settings** (owner's rule of 22.12). Editing, Types and Import were a fixed switch; they are the
  level-2 row `tenants.structure` of the tab registry now (`shell/nav.ts` `TAB_SECTIONS`), so Settings › General › Tabs orders and hides
  them and sets the bar's look, and the installation's or the person's choice of tabs, hybrid or dropdown (and the dropdown's look) applies.
  With nothing configured the row takes the look of every inner row (the compact underline).
* **New units** (by hand, by the quick start, by an import row without a type) take the floor's default, else the building's, else what the
  product did before: an apartment, and in a commercial building an office (by hand, the quick start) or the neutral "unit" (an import row).
* **Import** - an unknown type is a question, not a refusal. The preview lists the unknown words; each is mapped to a type (a similar one is
  offered first), made into a new type (only by people who may manage types), read as vacant, or left out with its rows. The answers travel as
  `kind_map`; saving opens when every word has one. A number that two units of the building carry needs the type column
  (`unit_ambiguous`).
* **Names everywhere** - building picture, resident card and file, messages, inquiries, service tickets, payments, committee, privacy, exports,
  the residents' app. The lobby poster names no unit, so nothing changed there.

### API (all new routes are in `page_routes.json`; `contracts/API_INVENTORY.md` regenerated)

| Route | Right |
|---|---|
| `GET /tenants/unit-types` | any reader of the module; counts only the caller's buildings |
| `POST /tenants/unit-types`, `PATCH`, `DELETE /tenants/unit-types/{key}` | `tenants.configure`, installation |
| `PUT /tenants/buildings/{id}/unit-type-defaults` | `tenants.structure` on the building |
| `POST /tenants/units/type` | `tenants.structure` on the building; the structure's revision is checked |

Changed: unit answers carry `type` and `unit_name`; `POST /tenants/units` and `PATCH /tenants/units/{id}` take `type` and `vacant` (`kind` is still
accepted); the wizard's exceptions take `type`; the import preview takes `kind_map` and answers `unknown_kinds`; the exported file of a unit is
`unit-file.csv`.

## 3. Migration 0264

Two tables (`tenant_unit_types`, `tenant_unit_type_defaults`) and one column (`tenant_units.type_key`). One update: in a building whose
`site.kind` is commercial, units of kind `apartment` take the built-in type `unit`, because those buildings have always read "unit 12". Nothing
else in any existing row changes. Both tables are in the backup list.

* **Rollback:** an older version ignores the tables and the column. A hotel room reads there as an apartment and a whole floor as an office, with
  the same payments. If the older version changes a unit's kind, the newer one ignores the type that no longer fits.
* **Restoring a 2.76 backup of a commercial site into 2.78:** the restored units have no type, so they read "apartment 12" until the type is set
  (one change of many units does it).

## 4. The guard against a fixed word

* `frontend/tests/unit-unit-types-2780.spec.ts` reads the sources and fails on a type's word in a text of the tenants screens, the residents'
  page or their catalogues, and on a fixed word before a unit's number. The few allowed places are listed in the test with their reason.
* `smplwise_vms/backend/tests/test_unit_types_2780.py` does the same for the server's texts. Allowed: the words of the types themselves and the
  headers and words a customer's own file may use.

## 5. Tests

State of 2026-12-23, morning. "Server" is the project's Linux check machine, "PC" the development computer.

**The final code (`f8d9dc26f`), server.** Every file of the branch was compared with the commit before the round, and the earlier results were deleted.

* TypeScript, sources and specs: clean. eslint: clean. Unit tests of the tenants' core and of the types: 26 passed.
* Guards: design ratchet, server error texts, downgrade check from v2.76.0, generated types: all pass.
* Browser, the screens this row touches, in the sizes each spec has: 512 passed, 1 failed. Among them the building page of the structure editor
  (1024 px wide in English, the 360x640 phone), the residents' several units, and `tabs-mode-apply` against the Vite development server.
* **The one failure looks like a late measurement, not a wrong layout.** `evidence-tenants-structure-building-page-2760`, desktop, Hebrew, the sweep of
  window heights: at 1280x720 the page scrolled by 5 px, on a loaded machine. The same test then passed 34 of 34 repeats. With the browser's
  processor slowed six times it failed 1 of 16 (8 px at 1280x700), and 1.5 s later nothing scrolled. This row does
  not change the code that measures and tightens (2.76), nor this test (its spec only got the types and names in the server's answers). Whether
  2.77 fails the same way was not checked. The test may fail again on a loaded machine.
* pytest, run again: the types, the import, the gate with its attack tests, the residents, the inquiries, privacy after a departure and the
  committee: 366 passed.

**Earlier in the round (server, migration number 0264).** After these runs the server's code changed only in `gate_privacy_data.py` (two tables got
their decision in the resident's copy of the data); the other later changes are in tests, and each changed test file was run again.

* pytest, the tenants module and its neighbours, 20 parts: 1472 passed, 1 skipped, 1 failed (pending the merge, below).
* Migrations, upgrade and backup: 74 passed, 2 failed (pending the merge, below). The upgrade is also checked on data made by 2.76.
* Rights and page access: 143 passed, 1 skipped. Wire models: 47 passed. Shared texts, routes and health: 169 passed.
* Browser, this row's evidence in three sizes: 24 passed (46 pictures in `docs/design/evidence/UNIT-TYPES-2780/`); its behaviour specs: 72 passed.
* Frontend unit tests, six shards: 7247 passed, 34 skipped, 2 failed. Both expected an answer without the unit's name; corrected, and the two files
  passed when run again (11).

**Pending the merge (3):** `test_migration_numbers_2750` (the sequence has no gap), `test_migrations_263_upgrade` (the numbers are contiguous) and
`test_tenants_privacy_2690::test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous`. They need 0261 to 0263.

**Pixel baselines.** One baseline spec draws a screen this row touches, `evidence-tenants-board-2690`; it passed unchanged on desktop and phone, so
no baseline is refreshed.

**NOT_RUN:** the branch entry check, and the full gate. Both run on the merged train.

## 6. For the merge

* **Pending the merge: the checks that the numbers are contiguous.** 0261 to 0263 belong to other rows, so those checks fail on this branch
  alone (section 5) and pass once the three are merged. The rule is unchanged. Should the number move again, it is in the file name, in
  `GUARDED_MIGRATIONS` (`db.py`) and in `MIGRATION` at the top of `tests/test_unit_types_2780.py`.
* Generated files (`frontend/src/api/generated/`, `contracts/API_INVENTORY.md`): resolve by running `scripts/gen_wire_types.py` and
  `scripts/api_inventory.py` on the merged tree.
* The built folders (`smplwise_vms/www*`) are not part of the branch.
* **With the customers' rows** (checked with `git merge-tree` against `pilot/CUSTOMER-TWO-DOORS-2780`, 2026-12-22): five files conflict, in every one
  both sides stay. `nav.ts`: both imports, the four new tab sections and their registrations. `system-tenants.ts` and `routers/tenants.py`:
  the imports. `unit-tabs-config.spec.ts`: the list holds `tenants.structure` and the `customers.*` sections, in the order of `nav.ts`.
  `tenants-residents.ts`: the customer's name stays the first line, and where the customers' side writes the unit's word and number the line is
  `unitName(u)`.
* **The customers' screens name a unit too.** `placeText` in `frontend/src/customer-card/words.ts` takes its word from a fixed table
  (`KIND_WORD`), so a hotel room would read "apartment 304" there. At the merge: the places in the answers of `services/customers.py` (its holdings
  and its matches read `u.label, u.kind`) get `unit_name` from `unit_types.add_names(conn, rows)`, `placeText` answers `unitName(h)` for a
  place with a unit, and `customer-card/` joins the folders the scan of section 4 reads.

## 7. Questions for the owner (built with the recommendation, (a))

1. **One number under two types** (apartment 1 and parking 1 in one building). (a) allowed (recommended); (b) every number once per building.
2. **"Vacant".** (a) a state beside the type, a vacant shop stays a shop (recommended); (b) a type of its own, as before.
3. **Who manages the types.** (a) whoever holds the Tenant Relations settings right for the whole installation (recommended); (b) also the
   manager of one building, for that building only.
4. **A commercial building's existing units** that read "unit 12". (a) keep "unit" (recommended); (b) call them "office".
5. **Payments by kind.** (a) an own type is counted with the kind it behaves like (recommended); (b) a separate amount for each type.

## 8. Registry lines (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "UNIT-TYPES-2780", "title": "Unit types: the administrator names what a unit is (apartment, shop, floor, hotel room, storeroom, parking or any name)",
 "epic": "TENANTS", "phase": "V2", "dependencies": ["TENANTS-STRUCT-2690", "TENANTS-UNIT-KIND-PARKING-2740", "PAGE-ACCESS-2770"], "chapters": [],
 "screens": ["#/system/tenants?group=types", "#/tenants/structure"], "owner_role": "fullstack", "requires_hardware": false,
 "acceptance": ["Types are added, renamed, translated and removed without a release; each behaves like a base kind", "Every screen, message, export and the residents' app shows the unit's own type and number; a test fails on a fixed word", "A default type per building and floor; the type of many units changes at once, all or nothing", "An import with an unknown type offers to map it or to create it", "Existing units of a 2.76 database keep their behaviour and their name"],
 "requirement_ids": ["R-UNIT-TYPES-2780-1"], "test_ids": ["AT-UNIT-TYPES-2780-1"], "status": "REVIEW", "blocker": null, "priority": "P1",
 "deliverables": ["smplwise_vms/backend/smplwise/services/tenants/unit_types.py", "smplwise_vms/backend/smplwise/services/tenants/gate_unit_names.py", "smplwise_vms/backend/smplwise/migrations/0264_tenants_unit_types.sql", "frontend/src/tenants/unit-types.ts", "frontend/src/tenants/structure-types.ts", "docs/changes/UNIT-TYPES-2780.md"],
 "evidence": ["2026-12-22: built red-first on pilot/UNIT-TYPES-2780; results and NOT_RUN in docs/changes/UNIT-TYPES-2780.md section 5; pictures in docs/design/evidence/UNIT-TYPES-2780/"],
 "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-UNIT-TYPES-2780-1", "requirement_ids": ["R-UNIT-TYPES-2780-1"], "task_ids": ["UNIT-TYPES-2780"],
 "title": "Unit types: rules, names, defaults, change of many units, import questions, migration from 2.76, no fixed word", "kind": "automated",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["pytest tests/test_unit_types_2780.py", "npx playwright test -c playwright.unit.config.ts tests/unit-unit-types-2780.spec.ts --workers=1", "npx playwright test tests/evidence-unit-types-2780.spec.ts --workers=1"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-22; branch results in docs/changes/UNIT-TYPES-2780.md section 5.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
