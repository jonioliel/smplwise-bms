# TENANTS-IMPORT-AREA-COLUMN-2730 - the resident import takes an area column (version 2.73)

| | |
|---|---|
| Branch | `pilot/TENANTS-IMPORT-AREA-COLUMN-2730`, cut from `origin/pilot/TENANTS-MOVE-PAY-DATES-2730` (76d69c3a8, which holds TENANTS-PAY-BY-SIZE-2730) |
| Contains | **`pilot/TENANTS-IMPORT-SAME-FILE-UNITS-2730` (2c4e34a57) is merged into this branch** (merge commit with one trivial conflict: the generated header of `contracts/API_INVENTORY.md`, resolved to the base's) |
| Source | the owner's plan of 2026-12-18: an optional area column in the resident import, filling the unit's area for TENANTS-PAY-BY-SIZE-2730 |
| Migration | none (`tenant_units.area_centi` comes from 0254, provisional number, of TENANTS-PAY-BY-SIZE-2730) |

## State and next step

**State:** built red-first (tests committed before the code) and pushed; results in section 4, open checks in section 5.

**Next step:** the lead runs the NOT_RUN items on the server when it is back, and merges the row into the 2.73 train together with its two parents.

## 1. What it is

The import file may carry one more optional column, the unit's area in square metres. It fills the unit's area, which a payment demand
by area (rate per square metre) prices the unit by.

* **Header names:** Hebrew (`שטח`, `שטח במ"ר`, `שטח (מ"ר)`, `מ"ר`, ...) and English (`area`, `area (m2)`, `size`, `sqm`, `m2`, ...). The column twice is the
  existing header error `tenants_import_header`.
* **Value:** a positive number, at most one decimal (`85`, `85.5`, `85,5`; a comma may stand for the point), ascii digits only, from 0.1 to 100000
  (the unit cap of 0254). Stored as hundredths of a square metre (85.5 -> 8550); no float is stored.
* **Wrong value:** the row is refused with `area_invalid`, the rest of the file goes on. A second row of the same apartment with another
  area is `area_conflict`; the same area twice is fine.
* **Effect:** a new apartment is created with the area; an existing apartment gets it when it differs (the same write as a hand edit:
  `store.update_unit`, one `unit.updated` line, revision +1); the same value or an empty cell changes nothing (an empty cell never clears
  an area).
* **Rights:** an area is a structure change, so it needs `tenants.structure` (`needs.structure` is true when the file sets an area on an
  existing unit); the committee cannot apply it.
* **Preview:** the row's `sets` holds `area`; totals get `areas` (only when the file sets one, so an older reader's totals stay as they were);
  the operator screen shows a tile "areas to set" and the column is listed among the found columns.
* **Texts:** the screen's guidance line (the empty state) names the column in Hebrew and English, with the column label and the two error
  texts.

## 2. Files

`services/tenants/importer.py` (alias, `parse_area`, plan `areas`, area on new units), `wire/tenants_structure.py` and the generated
`wire-tenants-structure.ts`, `frontend/src/tenants/tenants-import.ts`, `frontend/src/i18n/tenants-structure.ts` and its English table,
tests `tests/test_tenants_import_area_2730.py`.

## 3. Decisions and open questions

1. **No template file and no user guide for the resident import exist in the repository** (the only guidance is the screen's own line, which
   is updated in both languages). Recommendation: a downloadable template (xlsx with the column names in both languages) as its own row;
   not built here.
2. An empty area cell does not clear an area (clearing stays the structure editor's). Recommendation: keep.
3. A vacant unit may carry an area (a demand by area can still charge it). Recommendation: keep.

## 4. Tests (real results)

| Check | Result |
|---|---|
| Red first | the tests were committed before the code (`02152346c`); the failing run itself was **not recorded** (see NOT_RUN) |
| One PC run (run_heavy) of `test_tenants_import_area_2730.py` + `test_tenants_import_same_file_2730.py` + `test_tenants_import_2690.py` + `test_tenants_multi_unit_2700.py` + `test_tenants_pay_by_size_2730.py` | 109 tests: 108 passed, 1 failed. The failure was my own test reading the wrong key of the charge preview (`rows` instead of `units`); fixed in the test only (the code was not involved) |
| Re-run of the fixed test file alone | queued behind other jobs when this note was written - **NOT_RUN** until it is confirmed below or by the lead |
| `python scripts/gen_wire_types.py` | regenerated and committed |
| Frontend `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| Frontend `tsc --noEmit -p tsconfig.tests.json` | no output (clean) |
| eslint on `tenants-import.ts`, the two i18n tables and the generated wire file | no output (clean) |

## 5. NOT_RUN

* Everything that needs the server (it is off): the server lanes, the Playwright evidence of the import screen
  (`SW_BASE_URL=http://127.0.0.1:4731/ npx playwright test tests/evidence-tenants-structure-2690.spec.ts --workers=2 -g "file import"`, desktop, tablet, phone, after `vite build`).
* The red run of the new test file was queued behind 10 other heavy jobs and cancelled; the tests were committed before the code
  (commit "red tests"), but a failing run was **not** recorded.
* Playwright unit lane (`unit-tenants-structure-2690.spec.ts`, the i18n completeness/ratchet specs): the run started but the config needs a built `dist`,
  which was not built (disk). Command: `cd frontend && npx vite build && npx playwright test tests/unit-tenants-structure-2690.spec.ts tests/unit-i18n-en-ratchet-2490.spec.ts --workers=2`.
* Re-run of `tests/test_tenants_import_area_2730.py` after the one-line test fix (see section 4).
* Pixel baselines were not refreshed (only a hint text and one count tile changed).
* Migration: none added by this row.
