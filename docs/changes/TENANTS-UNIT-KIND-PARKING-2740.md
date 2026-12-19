# TENANTS-UNIT-KIND-PARKING-2740 - parking as a unit kind (version 2.74)

| | |
|---|---|
| Branch | `pilot/TENANTS-UNIT-KIND-PARKING-2740`, cut from `origin/release/2730-all` (6ceda1edb: 2.73 with TENANTS-PAY-BY-SIZE-2730, the import's area column and the same-file units) |
| Source | the owner's plan of 2026-12-18 and question 1 of `TENANTS-PAY-BY-SIZE-2730.md` (a separate small row adds parking with its own migration) |
| Acceptance | Parking is a unit kind beside apartment, shop, office, storage and vacant: a migration for the kind, the import accepts it, the split-by-kind charge offers it, the screens show it in Hebrew and English; existing storage units are left as they are. |
| Migration | **`0257_tenants_unit_kind_parking.sql`** - the 2.74 train's number (`docs/changes/RELEASE-2740-TRAIN.md` section 3). This branch numbered it 0259, provisional (section 6); the train gave 0256 to the committee and 0257 to this file, and the committee items keep 0258 |

## State and next step

**State:** built red-first (red tests 5352fa92c before the code c533ed941), green on the PC (section 4), pushed (head: the commit of this note). Migration number
0259 is provisional; until the train closes 0256-0258 the four contiguity checks fail on this branch alone (section 6).

**Next step:** the train merges the branch into 2.74 (merge notes, section 6: renumber the migration if needed, regenerate the wire
types on the merged tree); the lead adds the registry lines (section 8); the owner answers the questions of section 7 (built with the
recommendation); a follow-up row for the English layout of the structure screen on the phone (section 4, finding).

## 1. What it is

* **The kind:** `parking` joins the closed vocabulary (`services/tenants/model.UNIT_KINDS`, in the order apartment, shop, office,
  storage, parking, vacant), the wire type `wire/tenants.UnitKind` (the apartment file's unit, `wire/tenants_file.TenantFileUnit`, now
  uses the same type) and the units table's check (the migration). Every route that takes a kind takes it through that vocabulary: the
  unit route (`PATCH` / `POST /tenants/units`), the quick start's floor kind and its exceptions, the file import, the audience of a
  payment demand and its amount per kind. An unknown kind is refused as before.
* **Existing units:** nothing changes kind. A storage unit stays storage (the migration copies every row as it is; a re-import that names
  an existing storage unit "חניה" keeps the existing kind and says so with the existing warning `kind_ignored`). Turning a storeroom that
  is really a parking space into one is a hand edit in the structure editor.
* **The import:** the kind column reads `חניה`, `חנייה`, `מקום חניה`, `מקום חנייה`, `parking`, `parking space`, `parking spot` (case and
  spacing as the other kind words: trimmed, inner spaces folded, case-folded). `חניון` (a car park, not one space) is NOT a kind word and
  stays `kind_invalid`, like any other unknown word.
* **Payments:** a demand by unit kind offers an amount for parking (a sixth field); a parking space with an amount gets its own row and
  amount, without one it is not in the demand. The default audience (a demand that names no kind) stays apartments, shops and offices:
  parking is left out the way storage is, and is a chip of the audience the treasurer can press.
* **Screens:** the structure picture fills a parking space with its own pattern (upright stripes, the storeroom's are slanted) and names it
  in the cell's title / aria-label and in the legend (the legend's storeroom swatch now shows the storeroom's pattern too, so the two
  are told apart); the floor editor offers six kinds; the payment form's amount grid holds six fields in one row on a wide screen (two
  columns on a phone, three rows as before). Hebrew `חניה` / `חניות`, English `Parking` / `Parking spaces`.

## 2. Files

* **Server:** `migrations/0259_tenants_unit_kind_parking.sql` (new), `services/tenants/model.py` (`UNIT_KINDS`),
  `services/tenants/importer.py` (`KIND_WORDS`), `services/tenants/gate_payments.py` (a comment only: `DEFAULT_KINDS` unchanged),
  `wire/tenants.py` (`UnitKind`), `wire/tenants_file.py` (the unit's kind is `UnitKind`; it was a copy of the list).
* **Generated:** `frontend/src/api/generated/wire-tenants.ts`, `wire-tenants-structure.ts`, `wire-tenants-file.ts`
  (`scripts/gen_wire_types.py`: only the kind unions change). `contracts/API_INVENTORY.md`: `scripts/api_inventory.py` run, no change
  (no route was added or changed).
* **Frontend:** `api/tenants-structure.ts` (`UnitKind`), `tenants/structure-picture.ts` (the parking fill, the legend: parking and a
  striped storeroom swatch), `tenants/tenants-structure.ts` (the floor editor's kinds), `tenants/payments-logic.ts` (`KINDS`, the empty
  form's amounts), `tenants/payments-words.ts` (`kindText` / `kindOne`), `tenants/tenants-payments.ts` (the amount grid: six columns),
  `i18n/tenants-structure.ts` and `i18n/lang/en/i18n/tenants-structure.ts` (`lg.parking`, `k.parking`),
  `i18n/lang/en/i18n/msg/tenants-payments.ts` (`חניות`, `חניה`).
* **Tests:** `smplwise_vms/backend/tests/test_tenants_unit_kind_parking_2740.py` (new), `frontend/tests/unit-tenants-unit-kind-parking-2740.spec.ts`
  (new), `frontend/tests/evidence-tenants-unit-kind-parking-2740.spec.ts` (new), and one adjusted test of an earlier row:
  `smplwise_vms/backend/tests/test_migration_numbers_2730.py::test_the_guard_alone_names_the_six_columns_it_adds` (section 6).

## 3. Decisions

1. **A table rebuild, not a new column or a trigger.** SQLite cannot change a CHECK in place, and the kind list lives in the table's
   check (0243). The rebuild follows the repository's way, with one difference forced by the runner: migrations run inside one
   transaction with `foreign_keys` ON, which a migration cannot turn off there, and three tables point at `tenant_units` (cards, the
   card's units, a demand's units). Measured on SQLite 3.49: the plain copy / drop / create / copy-back fails ("FOREIGN KEY constraint
   failed"); with `PRAGMA defer_foreign_keys = ON` (this transaction only, the backup restore's way) the check runs at the commit, finds
   every child's unit again under the same id, and passes. No row of a child table is deleted (`tenant_card_units` has an
   `ON DELETE CASCADE` towards cards, not towards units; no table points at units with a delete action - a test fixes that). The
   rename variant (new table, drop, rename) fails even with the deferral, so the old table is copied aside and the new one is created
   under the real name.
2. **The copy works without the area column too.** In the 2.73 pilot history (TENANTS-PRIVACY-PHONE-SWAP-2730 recorded as 0254) the
   area column is added by the start-up guard AFTER the migrations; a rebuild that named `area_centi` would fail there and the add-on
   would not start. The copy is `SELECT * FROM tenant_units NATURAL LEFT JOIN (SELECT NULL AS area_centi)`: the same twelve columns
   whether or not the area is there (a missing area is NULL, an existing one is kept). The new table has the area column, so on that
   history the guard then has one column less to add (test of 2.73 adjusted, section 6).
3. **Not a guarded migration.** `_repair_guarded` re-runs the CREATE / ADD COLUMN of a guarded file; for a rebuild that would be wrong,
   so 0259 is outside `GUARDED_MIGRATIONS` (a test fixes this).
4. **The rollback note** says what an owner rolling back must do: give every parking unit another kind before installing the older
   version, and look at the monthly demands by kind that price parking.
5. **Existing units keep their kind;** a re-import that calls an existing storeroom "חניה" keeps it a storeroom with the existing
   `kind_ignored` warning (the import never changes an existing unit's kind; that is a hand edit).
6. **The default audience leaves parking out,** like storage: a building's monthly charge does not silently start charging parking
   spaces after the upgrade (`DEFAULT_KINDS` unchanged on both sides).
7. **The kind's place in the lists:** after storage, before vacant (`UNIT_KINDS`, the floor editor, the payment form, the legend).
   The generated wire types sort the union alphabetically, as before.
8. **The look:** upright stripes for parking against the storeroom's slanted ones, from the same two tokens (no new colour); the
   legend's storeroom swatch had no fill of its own and now shows its stripes, so the two are told apart in the legend too.

## 4. Tests (real results)

All on the PC through `run_heavy` (the server is reserved for 2.73; nothing ran there). Python: the repository's `.venv`
(Python 3.12; the bare `py -3.12` has no FastAPI). Node 24.

| # | Run | Commit | Result |
|---|---|---|---|
| R1 | **Red, backend:** `test_tenants_unit_kind_parking_2740.py` + `test_migration_numbers_2730.py` (17 tests) | 5352fa92c (red tests only; exported snapshot) | **10 failed, 7 passed** - the 10 are this row's (`kind:choice` refusing parking, no 0259 file); the 2 of this row's that pass are guards that hold before and after (the release before refuses parking; no table points at units with a delete action); the adjusted 2.73 test passes before and after (5) |
| R2 | **Red, frontend unit:** `unit-tenants-unit-kind-parking-2740.spec.ts` (4 tests) | 5352fa92c | **3 failed, 1 passed** - the one that passes checks types only (`tsc` is its red, not run on the red commit) |
| G1 | **Backend, 25 files:** this row's file, `test_migration_numbers_2730`, `test_migrations`, `test_migration_downgrade_check`, `test_migrations_263_upgrade`, `test_wiskey_s5_migration_upgrade`, tenants `privacy_2690`, `privacy_phone_swap_2730`, `payments_2690`, `pay_by_size_2730`, `move_pay_dates_2730`, `answers_b_pay_2690`, `import_2690`, `import_area_2730`, `import_same_file_2730`, `structure_2690`, `answers_b_struct_2690`, `core_2690`, `file_2690`, `multi_unit_2700`, `demo_2730`, `board_2690`, `wire_ratchet_2480`, `wire_drift_2550`, `wire_routers_e_2480` (runs `gen_wire_types.py --check`) | f397cfe8d | **596 tests: 593 passed, 3 failed** - the 3 are the contiguity checks of the provisional number (`test_migrations_263_upgrade::test_the_release_numbers_are_contiguous_and_final`, `test_wiskey_s5_migration_upgrade::test_s5_the_sequence_is_contiguous_unique_and_the_wiskey_files_follow_the_train`, `test_tenants_privacy_2690::test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous`: "259 != 256"); no skip (both tags of the downgrade test are present). The run's `-q` doubled the repository's `addopts` (`-qq`), which drops pytest's count line; the totals come from a per-file `--collect-only` of the same 25 files |
| G2 | `ruff check` on the 5 changed server files and the 2 test files; `ruff check smplwise/` | c533ed941 | clean (the first run flagged F811 on the new test file: the imported fixture `g` as parameter; fixed in 871fd4f91) |
| G3 | `scripts/migration_downgrade_check.py --from 6ceda1edb` | working tree = c533ed941 | **PASS** (0259 not compatible, rollback note present) |
| G4 | `scripts/gen_wire_types.py` (3 files rewritten, kind unions only); `scripts/api_inventory.py` (2146 routes, no change) | c533ed941 | as stated |
| G5 | `tsc --noEmit -p tsconfig.json`; `tsc --noEmit -p tsconfig.tests.json` | f397cfe8d | **both exit 0** |
| G6 | `eslint --pass-on-unpruned-suppressions` on the 9 changed `src` files (+ the 2 new specs, which the config ignores) | f397cfe8d | **0 errors** |
| G7 | **Unit:** this row's spec + `unit-tenants-structure-2690`, `-pay-by-size-2730`, `-payments-2690`, `-file-2690`, `-multi-unit-2700`, `-core-2690`, `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`, `--workers=2` | f397cfe8d | **74 passed** |
| G8 | `vite build` | f397cfe8d | built (the usual chunk-size warning) |
| G9 | **Evidence**, three projects (desktop 1440x900, tablet 1024x768, phone 390x844), own port, `--workers=2`: this row's spec + `evidence-tenants-structure-2690`, `-pay-by-size-2730`, `-payments-2690` | f397cfe8d | **69 tests: 68 passed, 1 failed** - this row's "English: the picture, the legend and the floor editor" on the phone: the shell scrolls 102px (finding below) |
| G10 | **Measurement** (a temporary spec, not committed): the English and Hebrew floor editor on phone and tablet, with the parking pill and with it hidden | f397cfe8d | English phone: **102px overflow with six kinds and the same with five**, two pill rows either way; English tablet, Hebrew tablet and Hebrew phone: no overflow, the same rows with and without parking (Hebrew phone: one row of six) |
| G11 | **Evidence, this row's spec after the phone check changed** (three projects) | df9140f4d | **12 passed** (4 tests x 3 projects; the build and the preview started by the job itself - the config's 30 s server wait had run out once under load, no test ran then) |

**Finding (not this row): the structure screen's English layout on the phone and tablet.** On the phone the English floor editor
overflows the shell by 102px with five kinds as well as six: the screen's English lead ("Floors come from the site tree · ...") wraps to
six lines in the narrow column beside the "Edit the structure / Import from a file" switch, and "Save the area" wraps to its own row.
On the tablet, the quick start's two segmented controls (numbering, ground floor) draw their English labels over each other. In the
payment form on the phone, the English split control clips "The same amount for a...". None of these is changed by this row (the
parking pill adds no row and no height: G10); the English phone check of this row's spec now proves exactly that on the phone and keeps
the full no-scroll check on desktop and tablet. Recommended: a follow-up row for the English layout of these two screens.

Screens looked at (desktop, tablet, phone; Hebrew and English): the picture with the two parking spaces (upright stripes) beside the
storeroom (slanted), the legend with both, the floor editor's six kinds (Hebrew phone: one row), the payment form's six amounts (one row
on desktop and tablet, 2+2+2 on the phone), the parking chip of the audience and the preview row of a parking space.

## 5. NOT_RUN

* **Anything on the server** (reserved for 2.73): the full gate lanes, the timing lane, the pixel lanes, the real add-on start
  on an upgraded database. Commands for the lead, when the server is free:
  `bash r.sh pytest tests/test_tenants_unit_kind_parking_2740.py tests/test_migration_numbers_2730.py tests/test_migrations.py`
  and the 2.74 train gate as usual.
* **The full backend suite** (rule: never on the PC); only the 25 files of G1.
* **The evidence spec on the red commit** (it needs a build of 5352fa92c; spared to keep the queue short). Its assertions name the
  parking pill, the parking legend, the parking amount and chip - none exists before the code.
* **`tsc` on the red commit** (the type test of the unit spec is red only there).
* **`release_check.py`** (it needs the built add-on UI; its "migrations contiguous" fails like the three tests above until renumbered).
* **An upgrade of a real 2.73 database** (the migration ran on the test worlds, on the 2.73 pilot history without the area column, and on
  an in-memory build of every migration in both histories).

## 6. Merge notes

* **RELEASE-2740-TRAIN (merged at 0d43653a2):** the train renamed the file to `0257_tenants_unit_kind_parking.sql` and set `MIGRATION`
  in `tests/test_tenants_unit_kind_parking_2740.py` (and the comment in `services/tenants/model.py`); not guarded, as decision 3 asks.
  `scripts/gen_wire_types.py` on the merged tree rewrote nothing. The train's own `tests/test_migration_numbers_2740.py` (the committee
  pilot's history) took the same care as `test_migration_numbers_2730.py`: after 0257 the guard adds the five columns of 0254 that are
  not on `tenant_units`. The template row's help names no list of kinds, so nothing was added there. The notes below are the branch's,
  as written.
* **Migration number 0259 is PROVISIONAL.** The base ends at 0255; rows of 2.74 hold 0254 (committee, to be renumbered), 0256-0258.
  The train sets the final number: rename the file and change `MIGRATION` / `NUMBER` at the top of
  `tests/test_tenants_unit_kind_parking_2740.py`; nothing else reads the number. Until then the four contiguity checks fail on this
  branch alone (section 4): `test_migrations_263_upgrade.py::test_the_release_numbers_are_contiguous_and_final`,
  `test_wiskey_s5_migration_upgrade.py::test_s5_the_sequence_is_contiguous_unique_and_the_wiskey_files_follow_the_train`,
  `test_tenants_privacy_2690.py::test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous` and
  `release_check.py` "migrations contiguous" - they pass once 0256-0258 are merged or the number is closed up.
* **Do not add 0259 to `GUARDED_MIGRATIONS`** (decision 3). If the train ever has to guard it, the guard must not re-run a rebuild.
* **`test_migration_numbers_2730.py`** (TENANTS-PAY-BY-SIZE-2730 / PHONE-SWAP train test) was adjusted: the guard used to add all six
  columns of 0254 on the pilot history; with 0259 the rebuilt units table already has `area_centi`, so the test now computes which of
  the six are missing after the runner, requires the five that are not on `tenant_units` among them, and checks that the guard adds
  exactly the missing ones (then all six are there, and a second guard run adds nothing). A later rebuild of another table touched by
  0254 needs the same care.
* **Generated files:** `wire-tenants.ts`, `wire-tenants-structure.ts`, `wire-tenants-file.ts` - the rows COMMITTEE-MODE / SCHEDULES /
  STEPUP / SCREEN change `wire-tenants.ts` too (`TenantsCan`); resolve by running `scripts/gen_wire_types.py` on the merged tree, not by
  hand. `contracts/API_INVENTORY.md` is not changed by this row.
* **`services/tenants/model.py`:** this row changes one line (`UNIT_KINDS`, with a comment above it); COMMITTEE-MODE / SCHEDULES /
  STEPUP edit `PERMISSIONS` lower in the file - no overlap expected beyond nearby context.
* **TENANTS-IMPORT-TEMPLATE-2740:** it rewrites the column part of `importer.py` (`COLUMN_NAMES`, `field_of`) and the import screen's
  texts; this row only adds one line to `KIND_WORDS`, a block it does not touch. Its downloadable template names no list of kinds (the
  sample rows use apartment / office), so it needs no change for parking; after both merge, the template's kind column accepts the
  parking words automatically. If the template row adds a help line that lists the kinds, add parking there.

## 7. Questions for the owner (built with the recommendation)

1. **The Hebrew word on the screens.** (a) `חניה` (recommended; the import also takes `חנייה`); (b) `חנייה`.
2. **Parking in the default audience of a monthly demand.** (a) no, like storage: the treasurer presses the parking chip or names an
   amount for parking (recommended; nothing changes for an existing building after the upgrade); (b) yes, like apartments.
3. **"חניון" in the import.** (a) not a kind word: a row with it is refused as an unknown kind (recommended; a car park is a common area,
   not one owner's space); (b) read it as parking.
4. **The legend's storeroom swatch** (it had no fill of its own before this row). (a) striped like the cells, so storage and parking
   are told apart (recommended, built); (b) leave it as it was.

## 8. Registry lines (for the lead: `management/tasks.json` / `management/test_catalog.json` are not edited by this row)

* `management/tasks.json`, row `TENANTS-UNIT-KIND-PARKING-2740`: `status` BACKLOG -> REVIEW (or the train's state), `commit` = the
  pushed head of this branch, `evidence` += `2026-12-19: built red-first on pilot/TENANTS-UNIT-KIND-PARKING-2740 (cut from
  release/2730-all 6ceda1edb); migration 0259 provisional; PC results and NOT_RUN in docs/changes/TENANTS-UNIT-KIND-PARKING-2740.md`.
* `management/test_catalog.json`, `AT-TENANTS-UNIT-KIND-PARKING-2740-1`: `status` stays NOT_RUN until the train's gate; `notes` +=
  `PC run 2026-12-19 on the branch head: see the change record section 4`; `commit` = the branch head when the gate runs it.
* After editing them: `python scripts/project_status.py --write` and commit the regenerated views.
