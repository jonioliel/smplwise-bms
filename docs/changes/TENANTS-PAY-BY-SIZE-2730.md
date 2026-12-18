# TENANTS-PAY-BY-SIZE-2730 - the amount of each unit: the same, by unit kind, or by area (version 2.73)

| | |
|---|---|
| Branch | `pilot/TENANTS-PAY-BY-SIZE-2730`, cut from `origin/release/2710-all` at 6e65fd33c |
| Source | the owner's plan of 2026-12-18, question 6 (left unanswered, so built with the recommendation: three ways per demand and a preview before it is sent); the payments row `docs/changes/TENANTS-PAY-2690.md`; one row per unit since `docs/changes/TENANTS-MULTI-UNIT.md` |
| Migration | `0254_tenants_pay_by_size.sql` (six new columns, nothing rewritten). **The final number is set at the merge** - see the merge notes |
| Module | Tenant Relations stays **off** by default; nothing here turns it on |

## State and next step

**State:** built red-first (tests `b616b6d35`, then the fix) and pushed. The results are in section 5 (real runs only; what did not
run is listed there as NOT_RUN).

**Next step:** the lead merges the row into the 2.73 train, gives the migration its final number, and runs the runner lanes listed
as NOT_RUN. Five owner questions are open (section 7), each built with the recommendation.

## 1. What it is

Until now a payment demand had one amount for every unit. Now each demand picks one of three ways:

1. **The same amount for everyone** - as before, and still the default (the request body is unchanged).
2. **An amount per unit kind** - apartment, shop, office, storage, vacant unit. A kind left without an amount is not charged: the
   kinds with an amount are the demand's audience kinds.
3. **A rate per square metre** - each unit's area (a new field on the unit, set in the building structure screen) times the rate,
   rounded half up to a whole currency unit (85.50 m2 x 12.50 = 1,068.75 -> 1,069).

Before the demand is opened, a **preview** lists every unit of its audience with its amount, the count and the total, paged (the
dialog never scrolls). A unit the chosen way cannot price (no amount for its kind, no area, zero after rounding, above the cap) is
named in the preview and the demand cannot be opened until it is fixed - no unit is ever left out silently.

## 2. Data model (`0254_tenants_pay_by_size.sql`)

| Table | Column | Meaning |
|---|---|---|
| `tenant_units` | `area_centi` | the unit's area in hundredths of a square metre (8550 = 85.50 m2), 1 .. 10,000,000, or NULL |
| `tenant_charges` | `split` | `same` (default) / `kind` / `area` |
| `tenant_charges` | `kind_amounts_json` | `{kind: minor units}` of a demand by kind (`{}` otherwise) |
| `tenant_charges` | `area_rate_minor` | minor units per square metre of a demand by area |
| `tenant_charge_units` | `amount_due_minor` | what this unit owes for the period (NULL on a row made before 0254: the demand's amount) |
| `tenant_charge_units` | `area_centi` | the area the row was priced by (a demand by area only) |

Every statement is `ALTER TABLE ... ADD COLUMN` with a `CHECK`; existing rows need no backfill (reads use
`COALESCE(cu.amount_due_minor, c.amount_minor)`). Money stays integer minor units; areas are integers (no float anywhere).
For a demand by kind or by area, `tenant_charges.amount_minor` holds the lowest unit amount of its first period, so an older reader
still sees a sensible "from" amount.

## 3. Every surface

* **Rules** (`services/tenants/gate_payments.py`): `SPLITS`, `area_amount(area_centi, rate_minor)`, `unit_price(...)` (amount or the
  problem code `no_amount` / `no_area` / `zero` / `too_high`), `priced_units` / `charge_priced_units`; `open_period` stores each row's
  own amount and area. A later monthly period prices each unit by its **current** area; a unit that cannot be priced then is left
  out of that period (see question 4).
* **Service** (`services/tenants/payments.py`): `clean_split` (a field of another way is refused, `not_in_split`), `preview` (writes
  nothing), `create_charge` refuses `tenants_split_units` (422, the units named in `details.units`), the counts, the export and the
  resident file use each row's own amount.
* **Routes** (`routers/tenants_payments.py`): `POST /tenants/charges` takes `split`, `kind_amounts`, `area_rate_minor` (all optional;
  the old body is unchanged); new `POST /tenants/charges/preview` (the same body and right as the create, 200 with the problems listed);
  `TenantCharge` gains `split`, `kind_amounts`, `area_rate_minor`; `TenantChargeUnit` gains `amount_minor` and `area_centi`.
* **Unit area** (`services/tenants/store.update_unit`, `PATCH /tenants/units/{id}`): `area_centi` (null clears it; one
  `unit.updated` activity line); shown in the structure picture and editor (`TenantUnit.area_centi`).
* **Screens:** the new-demand form has a segmented choice of the way, the amount of each kind or the rate (with the rounding rule
  written under it), then a preview step (paged, eight units a page; problems marked; "back to editing" keeps every value); the
  demands list, the picker and the picture header say how a demand prices ("by unit kind", "12.50 per m2"); a unit's row shows its
  own amount and the area it was priced by. The structure editor has an area field under the unit name (its label beside it and "m2" inside it: one row, so a phone's unit
  card does not scroll; below the narrow breakpoint the name's hint is the name input's title). Texts in Hebrew and English.
* **Privacy:** the new columns have a decision in `gate_privacy_data` (exported: the unit's area, the row's amount and area, the
  demand's way and rate; excluded: the demand's per-kind price list, a building-level setting like the audience rule).

## 4. Permissions

No new right. The preview needs `tenants.payments.manage` in the building, like the create (committee 403, another building's
manager and the module off: the uniform 404). The unit's area is edited with the structure right, like the unit's name.

## 5. Results

Real runs only, on this PC through `run_heavy.sh` (the test server was not touched).

* **Red first** (the red tests `b616b6d35`, before any code): `test_tenants_pay_by_size_2730.py` failed at its first test (no such
  column; the run stopped at the first failure with `-x`). The frontend specs were not run red (NOT_RUN: their imports and selectors
  did not exist yet, so they could only fail).
* **Backend, at the fix:** `test_tenants_pay_by_size_2730.py` 12 passed / 2 failed - both expectations of the test itself (a digit
  text becomes an integer by the column's affinity; 100 m2 x 33.33 is 333,300 minor units, not 33,300), corrected. Then 22 files in one
  run: the new file and the payments neighbours (`test_tenants_payments_2690`, `answers_b_pay`, `privacy`, `privacy_on_behalf_2710`,
  `file`, `multi_unit_2700`, `structure`, `answers_b_struct`, `core`, `gate`, `gate_attacks`, `import`, `link`, `residents`),
  `test_migrations`, the wire ratchet / consumption / drift, `test_routers_table_2440`, `test_request_strict_f123_2520`,
  `test_router_sql_ratchet_2620`: **656 passed, 1 skipped, 0 failed**. `scripts/gen_wire_types.py --check` clean;
  `frontend/scripts/api-client-check.mjs`: no tenants call outside the inventory.
* **Frontend:** `tsc` (app) - 1 error (a narrowed field, `be40b6f4c`), then 0; `tsc -p tsconfig.tests.json` 0; eslint on the touched
  files 0; `vite build` OK. Unit specs: `unit-tenants-pay-by-size-2730` + `unit-tenants-payments-2690` 21 passed / 1 failed (the same
  arithmetic slip in the expectation, corrected); `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443`,
  `unit-tenants-structure-2690`, `unit-tenants-multi-unit-2700` 33 passed.
* **Evidence, three sizes, `--workers=2`** (`evidence-tenants-pay-by-size-2730`, `evidence-tenants-payments-2690`,
  `evidence-tenants-structure-2690`): first run 51 passed / 6 failed - the area save button is an `sw-button` (read by its `disabled`
  attribute, as the spec's other buttons), and after a demand opens the measure caught the panels' 8 px slide-in (it now waits for
  the new demand's panels). A targeted re-run: the new-demand test 3/3; the area test 2/3 - **the phone's unit card scrolled 13 px**
  with the area row, fixed by keeping the area's label beside the field (`a61d4b39d`).
* **Final runs after the fixes.** At `a61d4b39d`: `tsc` (app) 0, eslint 0, unit specs (`unit-tenants-pay-by-size-2730`,
  `unit-tenants-payments-2690`, `unit-tenants-structure-2690`, `unit-i18n-en-ratchet-2490`) **39 passed**, build OK, evidence (the
  three specs x three sizes) **56 passed / 1 failed** - the area test on the phone still scrolled 6 px; fixed in `bf7cf0ff9` (below the
  existing narrow breakpoint the name's hint is the input's title instead of a line of its own). At `bf7cf0ff9`: eslint 0, build OK,
  `evidence-tenants-structure-2690` + `evidence-tenants-pay-by-size-2730` on three sizes **33 passed**. (`evidence-tenants-payments-2690`
  passed in full at `a61d4b39d`; `bf7cf0ff9` touches only the structure screen.)
* **NOT_RUN:** the full backend suite and the full frontend suites (never on this PC); the runner lanes (the test server was not
  free); pixel baselines (no pixel spec changed); the frontend red runs (above); the residents' page (unchanged by this row).

## 6. Merge notes

* **Migration number.** `0254_tenants_pay_by_size.sql` follows the base (`0253_tenants_privacy_behalf.sql`). If the 2.73 train takes
  0254 first, rename this file (six `ADD COLUMN`, no data change) and the `MIGRATION` constant at the top of
  `tests/test_tenants_pay_by_size_2730.py`.
* **Generated files:** `frontend/src/api/generated/wire-tenants-payments.ts`, `wire-tenants.ts`, `wire-tenants-structure.ts`
  (`scripts/gen_wire_types.py`) and `contracts/API_INVENTORY.md` (`scripts/api_inventory.py`) - regenerate after the merge.
* **Shared registrations:** `gate_privacy_data.EXPORT_COLUMNS` / `EXCLUDED_COLUMNS` (one line per table).
* **Not in this row:** a "parking" unit kind (question 1), an area column in the file import (question 3), the area or rate on the
  residents' page (question 5).

## 7. Questions for the owner (built with the recommendation)

1. **Parking ("חניה") as a unit kind.** The unit kinds are apartment, shop, office, storage and vacant; adding a kind changes the
   units table's check and needs a table rebuild migration that touches every unit. (a, recommended) a separate small row adds the
   kind with its own migration and tests; until then a parking space is entered as storage; (b) add it inside this row.
2. **The plan's question 6** (three ways per demand, a preview before sending): (a, built) as built; (b) a different split.
3. **Area in the file import:** (a, recommended) a follow-up adds an optional "area" column to the structure import; (b) area is
   typed per unit only.
4. **A monthly demand by area when a unit loses its area later:** (a, built) that unit is left out of the new period and the demand
   goes on for the others; (b) the new period is not opened until every unit has an area (the treasurer is told).
5. **The residents' page:** (a, built) a resident sees their own amount only; (b) also their area and the rate.
