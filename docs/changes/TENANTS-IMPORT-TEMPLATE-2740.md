# TENANTS-IMPORT-TEMPLATE-2740 - a downloadable template for the resident import (version 2.74)

| | |
|---|---|
| Branch | `pilot/TENANTS-IMPORT-TEMPLATE-2740`, cut from `origin/pilot/TENANTS-IMPORT-AREA-COLUMN-2730` (d04f0ab37, which holds TENANTS-IMPORT-SAME-FILE-UNITS-2730 and the area column) |
| Source | registry row `TENANTS-IMPORT-TEMPLATE-2740` (requirement R-TENANTS-IMPORT-TEMPLATE-2740-1), from question 1 of TENANTS-IMPORT-AREA-COLUMN-2730 |
| Migration | none |
| New dependency | none (`openpyxl` is not a dependency of the add-on; the xlsx is written with the standard library, as the importer reads it) |

## State and next step

**State:** built red-first (tests `90cd4ae16`, code `752a1e699`) and pushed. Red and green runs on the PC (run_heavy), results in section
4; open checks in section 6.

**Next step:** the lead runs the NOT_RUN items (section 6) on the server when it is back, and merges the row into the 2.74 train after its
parent TENANTS-IMPORT-AREA-COLUMN-2730 (and through it TENANTS-IMPORT-SAME-FILE-UNITS-2730).

## 1. Problem

The resident and unit import (`services/tenants/importer.py`) reads 14 columns under many Hebrew and English header names, but there was
no template to download and no guide: a manager had to guess the headers from one guidance line on the screen.

## 2. What changed

* **Route** `GET /api/v1/tenants/import/template?building_id=&format=xlsx|csv&lang=he|en` (routers/tenants_structure.py). The same gate
  as the import screen (`_import_gate`: the module gate's uniform 404, a building the caller may not read answers 404, the committee
  gets the audited 403 of `tenants.structure`), on the read connection. Nothing is stored or audited (the file holds no data). Answers
  the file with `Content-Disposition: attachment` and `Cache-Control: private, no-store`. A format or language that is not offered is
  a 422. Listed in the wire module's `NO_JSON` (it answers a file); `contracts/API_INVENTORY.md` regenerated.
* **The template** (`services/tenants/import_template.py`, new):
  * **Header row:** every column the importer reads, in the importer's order, each named in the requested language. The names come
    from the importer's own table: `importer.COLUMN_NAMES` is now the one table of column names, and `ALIASES` (what `map_columns`
    reads) and `FIELDS` are built from it. A column's header is its first name in that language; the unit column takes the site
    kind's word from `vocabulary.word("unit", ...)` (דירה / יחידה, Apartment / Unit) when the importer knows it. English headers get a
    capital first letter (the importer compares names case-folded). So a column or a name added to the importer reaches the template
    by itself, and the template cannot write a name the importer does not read. The area names were reordered so that the clearest
    name of each language comes first (`שטח במ״ר`, `area (m2)`); the set of names did not change.
  * **Sample row:** one row the import accepts as it is: floor 1, unit 1, the site kind's unit kind, entrance א / A, area 85.5, a
    name that says it is a sample (`דייר לדוגמה` / `Sample Resident`, commercial `עסק לדוגמה` / `Sample Business`), the number
    `050-000-0101` from the invented 050-000-0xxx block of the tests (tests/tenants_gate_world.py), role owner (commercial: business),
    language, both consents, and a note that says to replace or delete the row. The extra-units cell is empty (an extra unit must exist
    in the building or be created by another row of the file). The building cell is the building's own name, so the row belongs to the
    building it was downloaded for; a name a spreadsheet would read as a formula (`=`, `+`, `-`, `@`) is left out. The card cells follow
    the caller's card right, the import's own rule: without card rights (`none`) the row has no card field, without the numbers
    (`names`) it has no number - so the row imports for the person who downloaded it. The header always names every column.
  * **Excel:** a minimal, standard package (content types with the workbook, worksheet and styles overrides, relationships, styles):
    one sheet named by the site word (`דיירים` / `Residents`, commercial `עסקים` / `Businesses`), right to left for Hebrew, the header
    bold and frozen, every column formatted as text so a typed number keeps its leading zero, inline strings. The archive dates are
    fixed, so the same template is the same bytes.
  * **CSV:** UTF-8 with a BOM, comma, CRLF (what a Hebrew Excel opens intact; the importer reads it).
* **Importer** (`services/tenants/importer.py`): `COLUMN_NAMES` (above) and `field_of(header)` (the field a header names; `map_columns`
  uses it). No change to what a file imports.
* **Screen** (`frontend/src/tenants/tenants-import.ts`): before a file is chosen, under the guidance line, two buttons: "הורדת תבנית
  (Excel)" and "תבנית CSV" (English: "Download the template (Excel)", "CSV template"). Each fetches the server's file for the
  building in the document's language and saves it as `תבנית-ייבוא-<building>.xlsx|csv` (`import-template-<building>` in English;
  `errorsFileName` in structure-logic.ts takes the extension). A failure shows in the panel's error line. The guidance line
  (`imp.empty`) now ends with a pointer to the template, in Hebrew and English. API helper `importTemplate` in `api/tenants-structure.ts`.

## 3. Decisions and open questions

1. **Where the file is made: the server.** The requirement is that the header names come from the importer's own table and not from a
   second list that goes stale. The table lives in the backend (`importer.py`); a file built in the browser would need either a copy
   of the names in the frontend (the stale list) or a new JSON route to send them, plus an xlsx writer in the frontend bundle. A server
   route reuses the import screen's gate and card-right rule, and the round-trip test runs against the real importer in one process.
2. **openpyxl:** not in `requirements.txt` (it is installed on the workstation's global Python only). No dependency was added: the
   package is written with `zipfile` (the importer already reads xlsx with the standard library). Checked locally that openpyxl and the
   installed Excel open the files (section 4).
3. **The building cell of the sample is the building's name** (recommendation, built). Option b: leave it empty (a template not tied to
   a building). The name is not personal data and guarantees the row belongs to the building.
4. **One sample row, extra units empty** (recommendation, built). Option b: a second sample row (a storage unit the first row links),
   which shows the extra-units format but is one more row to delete.
5. **No guide sheet inside the xlsx** (recommendation: a later row if the owner wants it). The importer reads the first sheet only, so
   a second sheet "how to fill" (each column: required or not, allowed words) would be safe to add.

## 4. Tests (real results)

All runs on the workstation through `run_heavy.sh`, one job (2026-12-19, 16:16-16:47). The red run used a snapshot of the red commit
(`git archive 90cd4ae16`), so the code written meanwhile could not leak into it.

| Check | Result |
|---|---|
| **Red** backend: `tests/test_tenants_import_template_2740.py` at `90cd4ae16` | **28 failed, 1 passed**. The log holds the last 25 FAILED lines (pytest ran with `-qq`, which prints no count line); the 3 above them are the tests that expect 403 / 422 from the route (committee, `format=xls`, `format=pdf`), which cannot pass without it. The one pass is `test_module_off_answers_404` (an unknown path also answers 404 `not_found`). |
| **Red** frontend unit: `tests/unit-tenants-import-template-2740.spec.ts` at `90cd4ae16` | **3 failed** (of 3) |
| **Green** backend, one run: `test_tenants_import_template_2740.py` + `test_tenants_import_2690.py` + `test_tenants_import_area_2730.py` + `test_tenants_import_same_file_2730.py` + `test_tenants_multi_unit_2700.py` + `test_wire_ratchet_2480.py` | **130 passed, 0 failed** (the new file alone: 29) |
| ruff (F rules) on `import_template.py`, `importer.py`, `routers/tenants_structure.py`, `wire/tenants_structure.py` and the new test | all checks passed |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| `tsc --noEmit -p tsconfig.tests.json` | exit 0 |
| eslint on `tenants-import.ts`, `structure-logic.ts`, `api/tenants-structure.ts`, the two i18n tables | 0 errors, 0 warnings on them (the two spec files given to it are outside the eslint config: "file ignored") |
| **Green** frontend unit (`-c playwright.unit.config.ts --workers=2`): `unit-tenants-import-template-2740` + `unit-tenants-structure-2690` + `unit-i18n-en-ratchet-2490` | **20 passed** |
| `vite build`, then evidence `evidence-tenants-structure-2690.spec.ts -g "file import" --workers=2` (`SW_BASE_URL=http://127.0.0.1:4797/`, desktop, tablet, mobile) | **6 passed** (the existing file-import test and the new template test, on three sizes); `dist` and `test-results` deleted after the run |
| Screenshots `import-template-{desktop,tablet,mobile}` | looked at: the two buttons under the guidance line, Hebrew right to left, no scrolling (the spec's `noScroll` passed on all three) |
| `scripts/gen_wire_types.py` | no change (a NO_JSON route has no generated type) |
| `scripts/api_inventory.py` | the route added; the generated header now says 2.71.0 · 2146 routes (it said 2.70.0 · 2145 on the base) |
| Local check that other readers open the files (not a test of the suite) | the global Python's openpyxl 3.1.5 reads both xlsx files (sheet name, right to left for Hebrew only, frozen header, bold header, text format, 2 rows x 14 columns); the installed Excel opened the Hebrew xlsx, the English xlsx and the Hebrew CSV read-only and hidden (2 rows x 14 columns, `050-000-0101` kept as text, the Hebrew intact) |

The two-way check is `mismatch()` in the new test: it lists the columns the importer reads (`set(ALIASES.values())`) that no header names,
and the headers the importer does not read (`importer.field_of` is None). `test_the_check_fails_when_a_column_is_missing_or_unknown`
proves it fails both ways (a template without its last column; a template with an extra "קוד דלת" column), and
`test_a_column_added_to_the_importer_reaches_the_template_by_itself` adds a column to the importer's table and sees it in the template.
Every download (xlsx and csv, Hebrew and English) is read back by the import's own preview with every column mapped and none ignored;
the sample row previews with no error and no warning and applies (residential and commercial, all four files): the unit with its kind,
entrance and area 85.5, the card with the invented number, role, language and both consents. For each card right (`full`, `names`,
`none`) the sample previews without an error.

## 5. Files

`smplwise_vms/backend/smplwise/services/tenants/import_template.py` (new), `services/tenants/importer.py`, `routers/tenants_structure.py`,
`wire/tenants_structure.py`, `contracts/API_INVENTORY.md`; `frontend/src/tenants/tenants-import.ts`, `src/tenants/structure-logic.ts`,
`src/api/tenants-structure.ts`, `src/i18n/tenants-structure.ts` and its English table; tests
`smplwise_vms/backend/tests/test_tenants_import_template_2740.py` (new), `frontend/tests/unit-tenants-import-template-2740.spec.ts` (new),
`frontend/tests/evidence-tenants-structure-2690.spec.ts` (one new test and the mock's template answer).

The code commit also moves the new test's fixture import to a module assignment (`w = base.w`), so ruff has no F811 on it; the tests
themselves did not change.

## 6. NOT_RUN

The server is off; nothing ran there.

* Backend neighbours beyond the import tests (the router file and the shared route checks): from `smplwise_vms/backend/`,
  `python -m pytest tests/test_tenants_structure_2690.py tests/test_tenants_core_2690.py tests/test_get_routes_read_conn.py tests/test_route_cache.py tests/test_wire_routers_b_2450.py -q -o tmp_path_retention_policy=failed -o tmp_path_retention_count=1`
  (the route is a GET on the read connection, so `test_get_routes_read_conn` should pass; not run).
* The red run's exact count line (see section 4): `python -m pytest tests/test_tenants_import_template_2740.py -o addopts= -q` at `90cd4ae16`.
* Real Excel versions other than the workstation's, LibreOffice and Google Sheets: not tried.
* English evidence of the screen (the evidence spec runs in Hebrew; the English words are covered by the unit spec only).
* Pixel baselines: none cover the import screen, so none were refreshed.
* Migration: none.

## 7. Registry lines (not edited here: management/*.json is the lead's)

`management/tasks.json`, row `TENANTS-IMPORT-TEMPLATE-2740`:

```json
"status": "DONE",
"owner": "agent",
"commit": "<this note's commit on pilot/TENANTS-IMPORT-TEMPLATE-2740>",
"evidence": [
  "2026-12-19: Registered as BACKLOG from TENANTS-IMPORT-AREA-COLUMN-2730 (question 1: there is no import template or import guide).",
  "2026-12-19: Built on pilot/TENANTS-IMPORT-TEMPLATE-2740 (red 90cd4ae16, code 752a1e699): GET /tenants/import/template (xlsx and csv, he and en) from importer.COLUMN_NAMES, a sample row the import accepts, two download buttons and the guidance line. PC: red 28 failed / 1 passed (backend) and 3 failed (unit); green backend 130 passed, unit 20 passed, evidence 6 passed (3 sizes), tsc app and tests clean, eslint and ruff clean. Server lanes NOT_RUN (server off). docs/changes/TENANTS-IMPORT-TEMPLATE-2740.md."
]
```

`management/test_catalog.json`, entry `AT-TENANTS-IMPORT-TEMPLATE-2740-1`:

```json
"status": "PASS",
"commit": "<this note's commit>",
"environment": "workstation (Windows), run_heavy; fakes only; server lanes NOT_RUN",
"executed_at": "2026-12-19",
"evidence": [
  "smplwise_vms/backend/tests/test_tenants_import_template_2740.py (29 passed; with the import neighbours 130 passed)",
  "frontend/tests/unit-tenants-import-template-2740.spec.ts (3 passed; with neighbours 20 passed)",
  "frontend/tests/evidence-tenants-structure-2690.spec.ts -g \"file import\" (6 passed, desktop / tablet / mobile)",
  "docs/changes/TENANTS-IMPORT-TEMPLATE-2740.md"
],
"notes": "Red first: backend 28 failed / 1 passed, unit 3 failed at 90cd4ae16. The server neighbours in the note's NOT_RUN list are open."
```

If the lead prefers `READY_FOR_REVIEW` until the server neighbours run, the evidence line stays the same.
