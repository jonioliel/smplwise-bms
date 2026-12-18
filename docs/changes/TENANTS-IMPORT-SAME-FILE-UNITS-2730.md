# TENANTS-IMPORT-SAME-FILE-UNITS-2730 - an extra unit may be an apartment the same file creates (version 2.73)

| | |
|---|---|
| Branch | `pilot/TENANTS-IMPORT-SAME-FILE-UNITS-2730`, cut from `v2.71.0` (57d805184) |
| Source | registry row `TENANTS-IMPORT-SAME-FILE-UNITS-2730` (requirement R-TENANTS-IMPORT-SAME-FILE-UNITS-2730-1) |
| Migration | none (the plan lives in memory; the link table is the one of TENANTS-MULTI-UNIT) |

## State and next step

**State:** built and tested on the branch (section 4). Only the checks listed under NOT_RUN are open.

**Next step:** the lead runs the NOT_RUN commands on the server before the full gate, then merges the row into the 2.73 train.

## 1. Problem

The "extra units" cell of a resident import (TENANTS-MULTI-UNIT) accepted only apartments that already exist in the building. A person
who holds two new apartments therefore needed two imports: one for the structure, one for the link.

## 2. What changed

* **Importer** (`services/tenants/importer.py`): a label in the extra-units cell may now be an apartment that another row of the same
  file creates. Rows are read in file order, except that a row is read after the rows that name the apartment it links; a file
  without such a reference is read exactly as before. The link names the planned apartment by its plan key, and the apply writes
  all apartments first, then the cards, then the links, inside the existing single transaction (SAVEPOINT).
* **Errors, per row:** an apartment that is neither in the building nor created by a good row of the file is
  `extra_unit_unknown`; two rows that each link the apartment the other creates are `extra_unit_cycle`; a new apartment of kind
  vacant is `extra_unit_vacant`; the phone rules (`extra_unit_phone_taken`, `phone_limit`) hold for a new apartment too.
* **Duplicates:** several rows may name the same new apartment (several cards in it); the first good row creates it, a repeated
  reference in one cell links once. If the first row is refused, the next row of that apartment creates it.
* **Preview:** every row gets `depends_on` (`{unit, row}`: the apartment and the line of the row that creates it); totals get
  `same_file_links` when the file has such a link. The operator screen shows the dependency under the row. Wire model, generated
  types, Hebrew and English texts updated.
* **Rollback:** a refusal half-way through the apply (tested with a forced failure of the second link) leaves no apartment, card or
  link.

## 3. Decisions and open questions

* A cycle is refused per row (`extra_unit_cycle`) instead of being resolved. The apply could handle it (apartments are written first),
  but a file where two people each link the other's new apartment is almost surely a typo. Recommendation: keep; the owner may ask
  for support later.
* Question for the owner: none blocking.

## 4. Tests (real results)

| Check | Result |
|---|---|
| Red first: `tests/test_tenants_import_same_file_2730.py` before the change | 8 failed, 2 passed (the two that describe behaviour that already held) |
| `tests/test_tenants_import_same_file_2730.py` + `test_tenants_import_2690.py` + `test_tenants_multi_unit_2700.py`, one run on the PC | 80 passed |
| Runner watch at the pushed head 1d5ecad71 (`pilot-TENANTS-IMPORT-SAME-FILE-UNITS-2730__1d5ecad7.json`): tsc and the backend tests mapped to the changed files | tsc ok; backend 3 files, 74 passed, 0 failed |
| `python scripts/gen_wire_types.py` | regenerated; the wire tests above run its `--check` |
| Frontend tsc (app) | ok (runner watch above) |

New backend tests cover: order (reference before and after the creating row), a missing apartment, a cycle (and the unrelated row
still imports), a reference to the apartment of a refused row, a new vacant apartment, a number used in the new apartment,
duplicates (two rows of one apartment, a repeated reference, the second row standing in for a refused first), the preview's
dependency, no dependency for an existing apartment, and the rollback.

## 5. NOT_RUN

The run_heavy queue on the PC held 5 to 10 waiters for over an hour, so these did not run (the runner watch covered tsc and the backend):

* Playwright evidence for the dependency line under a preview row (the mock row 2 now carries `depends_on`; the spec asserts the text
  and that row 3 has none). From `frontend/` after `vite build`, on the server:
  `SW_BASE_URL=http://127.0.0.1:4731/ npx playwright test tests/evidence-tenants-structure-2690.spec.ts --workers=2 -g "file import"`
  (desktop, tablet, mobile).
* `tsc -p tsconfig.tests.json` (the edited spec) and eslint on `src/tenants/tenants-import.ts` and the two i18n files.
* Backend neighbours beyond the runner watch: `tests/test_tenants_structure_2690.py`, `test_tenants_core_2690.py`,
  `test_tenants_answers_b_struct_2690.py`, `test_wire_consumption_2450.py`, `test_wire_routers_b_2450.py` to `..._e_2480.py` (these run
  `gen_wire_types.py --check`; the types were regenerated and committed).
* The unit spec `unit-tenants-structure-2690.spec.ts` (logic files unchanged; not needed unless the lead wants the full lane).
* No pixel baselines were refreshed (the extra line is shown only for a row with a dependency).
