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
| Neighbours + wire checks (structure, core, answers B struct, wire consumption, wire routers B-E), one run on the PC | see section 5 |
| `python scripts/gen_wire_types.py` | regenerated; the wire tests above run its `--check` |
| Frontend: tsc (app and tests), eslint on the touched files, vite build, Playwright `evidence-tenants-structure-2690.spec.ts -g "file import"` on desktop, tablet and phone | see section 5 |

New backend tests cover: order (reference before and after the creating row), a missing apartment, a cycle (and the unrelated row
still imports), a reference to the apartment of a refused row, a new vacant apartment, a number used in the new apartment,
duplicates (two rows of one apartment, a repeated reference, the second row standing in for a refused first), the preview's
dependency, no dependency for an existing apartment, and the rollback.

## 5. NOT_RUN and results to add

See the report of the lead; entries here are completed after the runs.
