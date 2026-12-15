# TENANTS-PAY-2690 - payment tracking (Tenant Relations, wave 4)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PAY-2690`, from `pilot/TENANTS-GATE-2690` (46b7e8550) with `pilot/TENANTS-CORE-2690`, `pilot/TENANTS-RESIDENTS-2690` and `pilot/TENANTS-PAGE-2690` merged in (regular merges); the gate's security fixes (843427bf1) and the core / residents review fixes (6fd44c96f) merged again on 15.12 |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 5.5, 6, 7, 8.1, 10, 13 "Payments"; `docs/security/TENANTS_RESIDENT_GATE.md` (the gate's router registry, T1, T9) |
| Status | **Built**: server, management screen, residents' page section. **Tests: NOT_RUN so far** - one job is queued on the test server (see "Tests") |
| Next step | 1. read the queued test-server job's result (`~/work/TENANTS-PAY-2690-result.txt`) and fix what it finds; 2. row MSG delivers the reminders through `payments.due_reminders()`; 3. the one-line fix in the gate's feature list (merge note 1) |

## What changed

### Server

* **Migration `0254_tenants_payments.sql`** (additive: three new tables and their indexes, nothing existing touched):
  * `tenant_charges` - a demand of one building: title, `amount_minor` (an INTEGER of minor units, 1 to 100 000 000, checked by type),
    currency (ILS / USD / EUR), first due date, recurrence (`once` / `monthly`), the audience rule as given, payee text, payment link,
    open / closed, how many monthly periods are open, revision.
  * `tenant_charge_units` - one row per unit of the audience and period: stored state `unpaid` / `reported` / `paid` / `exempt`
    (`late` is never stored: it is an unpaid row after its due date), how a paid row was decided (`approval` / `report`), the treasurer's
    means (a closed word) and reference (at most 40 characters), times, revision; unique per demand, unit and period.
  * `tenant_payment_reports` - each "I paid": the row, the reporting card, an optional means word, the time.
  * No column for a card number, a bank account, an IBAN or a standing order (a test reads the schema for those words).
* **`services/tenants/gate_payments.py`** - the rules both sides share, kept in a gate module because the gate's import allow-list
  admits only `gate_*` modules of the tenants package: the five states and `late`, the site's local day (`time.zone`), the monthly
  calendar (the day clamped to the month), the audience (exact units, else floors x unit kinds - apartments, shops and offices by
  default; units added later do not join a demand already made), lazy opening of the next monthly period (two weeks before its due date,
  at most 24 missed periods in one pass), the reminder rules, the "I paid" transition, and the residents' two gate routes:
  * `GET /<prefix>/api/charges` - the open demands' rows of the resident's own units only (the session decides), what is due first;
    each row says state, due date, the reminder of the day, payee and link, and whether "I paid" is offered. Never who reported, never
    the treasurer's means or reference. 404 (the uniform one) when every building of the resident has the payments tab off.
  * `POST /<prefix>/api/charges/{row_id}/report` - body `{client_request_id, means?}` only; once per request id through the gate's
    `write_once`; a row of another unit is the uniform 404; `treasurer_only` answers 409 `report_off`. The row moves to `reported`, or
    to `paid` when the setting says a report is enough.
* **`services/tenants/payments.py`** - the operator service: create (one row per unit of the audience), the list, a period's rows in the
  screen's order, the building picture, the counts (with the money expected and the money marked paid), the treasurer's marks (`paid`
  needs a means and a reference, `exempt`, back to `unpaid`), close, the export table (the screen's rows, order and words),
  `due_reminders()` (the interface for row MSG, below) and the resident-file part `payments`. A title, payee, link or reference that
  looks like a card number (13-19 digits passing the checksum) or an IBAN is refused; the link must be one `https://` address.
* **`routers/tenants_payments.py`** + **`wire/tenants_payments.py`** (behind the core's module gate: the uniform 404 while off, before
  any permission or body check):

  | Route | Who | What |
  |---|---|---|
  | `GET /api/v1/tenants/charges?building_id&state&offset&limit` | sees payments | the buildings whose payments the caller sees (`can_manage` each) and one page of demands |
  | `POST /api/v1/tenants/charges` | `tenants.payments.manage` | a new demand (201); unknown keys refused (422) - no card, bank or standing-order field exists |
  | `GET /api/v1/tenants/charges/{id}?period` | sees payments | the demand, its periods, the period's rows, the building picture, the counts, the paid-mark setting; reporters only for `tenants.payments.manage` |
  | `POST /api/v1/tenants/charges/{id}/units/{unit}/mark` | `tenants.payments.manage` | `{period, action: paid / exempt / unpaid, revision, means?, reference?}`; 409 on a stale revision |
  | `POST /api/v1/tenants/charges/{id}/close` | `tenants.payments.manage` | `{revision}`; the demand leaves the residents' page, opens no new period |
  | `GET /api/v1/tenants/charges/{id}/export?period&lang` | sees payments | CSV (BOM, formula-safe cells, `no-store`), audited before the file leaves |

  "Sees payments" is the core's `Viewer.sees_payments(building)` (`tenants.payments.view`, and for a committee holder the
  `committee.payments` setting) AND the building's `payments.enabled`; a building outside that is the uniform 404, never "forbidden".
  A holder who sees but may not manage gets the core's audited 403 on a write. Every write is audited
  (`tenants.payments.create / mark / close / export`) and leaves its activity row.
* One-line registrations: `routers/__init__.py` (the mount), `scripts/gen_wire_types.py` (family `TenantsPayments`,
  generated `frontend/src/api/generated/wire-tenants-payments.ts`), `services/tenants/activity.py` (three words: `payment.reset`,
  `charge.created`, `charge.closed`), `contracts/API_INVENTORY.md` regenerated.

### Management screen (`frontend/src/tenants/`)

* `<tenants-payments>` (`tenants-payments.ts`), one line in `TENANTS_SCREENS` (shell.ts). Three columns that never scroll, in the look
  of the residents tab (it reuses `residents-styles.ts`):
  * the building's demands, paged, each with its newest period and a settled meter, "to approve" / "late" tags;
  * the building picture by payment state (`payments-picture.ts`, `<tenants-payments-picture>`): paid / reported / unpaid / late /
    exempt, a unit outside the demand faint and not pickable; a state is never told by colour alone (the cell's name, late's corner
    mark, exempt's dashed frame); counts above, the period chooser of a monthly demand;
  * the unit: its facts and, for a manager, approve with a means and a reference, exempt, back to unpaid ("reject the report" on a
    reported row); with no unit picked, the rows that wait for approval and the late ones. A committee holder without
    `tenants.payments.manage` sees the same screen in view-only and never the reporter's name.
  * The bar: open / closed / all, the building picker, export (the shown period, the page's language), close, new demand (a dialog:
    title, amount per unit, currency, due date, one-off / monthly, audience - the whole building / floors / units and unit kinds -
    payee, optional https link; a line says there is no card, bank or standing-order field).
  * Below 1100 px the demands list becomes a picker in the bar; below 900 px one column at a time (building / unit).
* `payments-logic.ts` (pure: minor units, the forms and their bodies, the card / IBAN check the server uses, refusals),
  `payments-words.ts` (the export's state and means words), `payments-api.ts`; texts he + en (`i18n/msg/tenants-payments.ts`, its
  English pack, `i18n/lang/en.ts` regenerated by `scripts/i18n-split-langs.mjs`).

### Residents' page (`frontend/src/resident/section-payments.ts`)

* Registered through the page's section registry (`feature: 'payments'`, order 30) with one line in `sections.ts`. The apartment's rows
  with their state, due date, the reminder of the day ("the due date is near" / "due today" / "the due date has passed"), payee, and the
  payment link as text with a copy key (the page builds no link from stored text - its own guard). "I paid" is a second press with an
  optional means; the gate's answer never names a resident. Offline: the saved copy, "I paid" waits for a connection. What the section
  holds in memory is keyed to the paired device. Its words (he + en) live in the module.

### Reminders (in the app; delivery waits for row MSG)

* Setting keys of the core: `payments.remind_before_days` (default 3, 0 = off), `payments.remind_on_day`, `payments.remind_weekly_after`.
* In the app: every resident row carries `notice` (`before` within the window, `due_today`, `late`), shown on the residents' page; the
  management sees late rows in its picture and list.
* Delivery: `services/tenants/payments.due_reminders(conn, on)` returns the rows whose reminder is due on day `on` (`kind`: `before` -
  exactly N days before, `due_today`, `overdue` - every 7 days after) with the live cards of each unit. It sends nothing; row MSG
  (message delivery, still being built) calls it from its own sender. No message machinery is duplicated here.

## Tests

**No test of this row has run yet.** The PC limiter's queue held 15-17 jobs all evening, so the red run, the backend run and the
frontend run never got a slot there and were withdrawn when the test server came back. Everything (red and green) is queued as ONE
job in the test server's targeted queue:

* job: `~/work/pay2690_job.sh 180058fc2` under `~/work/slotc.sh` (started 15.12 about 20:45 UTC, about 24 jobs ahead of it);
* results: `~/work/TENANTS-PAY-2690-result.txt` (one line per step, `DONE` at the end), outputs in `~/work/pay2690-out/`;
* what it runs: red 1 - `tests/test_tenants_payments_2690.py` on the tests-only commit `fd17f49fc`; red 2 - the head's two unit specs
  and the management browser spec (desktop) against the server-only commit `8b3989693`; then on the head: the row's backend file,
  21 neighbour files (gate, gate attacks, core, residents, WhatsApp, migrations, backup, wire models / ratchet / drift / coverage /
  consumption, error contract, auth inventory, routers table, request-strict, i18n), `gen_wire_types.py --check`, `wire_ratchet.py`,
  tsc (app and tests), eslint on the changed files, lazy tags, missing texts, the client-path check, five unit specs, the app build and
  the residents' page build, the two new browser specs and the shell / residents browser specs on three projects, and the residents'
  page spec of TENANTS-PAGE-2690.

Expected red on the head by design: `test_tenants_core_2690.py::test_the_registries_exist_and_are_empty` (merge note 2); the
migration contiguity checks (merge note 5); `test_me_names_the_payments_feature` is xfail until the gate fix (merge note 1).

### NOT_RUN (the test server is offline)

Run on the test server, in a checkout of `pilot/TENANTS-PAY-2690` at its head:

* the backend neighbours and the full suite (the release gate's job):
  `cd smplwise_vms/backend && python -m pytest -q tests/test_tenants_payments_2690.py tests/test_tenants_gate_2690.py tests/test_tenants_gate_attacks_2690.py tests/test_tenants_core_2690.py tests/test_tenants_residents_2690.py tests/test_wire_ratchet_2480.py tests/test_wire_consumption_2450.py tests/test_routers_table_2440.py tests/test_migrations.py tests/test_request_strict_f123_2520.py tests/test_backup.py tests/test_error_contract_inventory_2490.py`
  then `python -m pytest -q` (whole suite);
* the frontend:
  `cd frontend && npm run build && npm run build:resident && npx playwright test tests/evidence-tenants-payments-2690.spec.ts tests/evidence-resident-payments-2690.spec.ts tests/evidence-resident-2690.spec.ts tests/evidence-tenants-shell-2690.spec.ts tests/evidence-tenants-residents-2690.spec.ts --workers=2`;
* pixel baselines for the two new screens - none committed by this row.

## Interfaces for other rows

* **Row MSG (messages):** `payments.due_reminders(conn, on) -> [{row_id, charge_id, building_id, unit_id, period, due_date, kind,
  card_ids}]`, `kind` in `before` / `due_today` / `overdue`. Call it once a day per site day; the words of the message are MSG's.
* **Row FILE (resident file):** the file part `payments` (core registry): `count(conn, viewer, card_id)` and `page(conn, viewer,
  card_id, offset, limit)` - the unit's rows with `reported_by_card` (whether this card pressed "I paid"); empty for a viewer who does not
  see the building's payments or where the tab is off.
* **The gate:** router module `gate_payments` (already listed in `registry.GATE_ROUTER_MODULES`), route table in `router.gate_rules`.
* **The residents' page:** section id `payments`, feature `payments`.

## Merge notes

1. **Gate (TENANTS-GATE-2690), to fix there:** `gate_app.build_inner` pairs `registry.GATE_ROUTER_MODULES` with
   `registry.gate_routers()` by position (`zip`), but `gate_routers()` skips modules that are absent. With only `gate_payments`
   present, `/api/me` names the feature `messages`, so the residents' page shows no payments tab. Fix: pair each module name with its
   own router. `test_me_names_the_payments_feature` is marked `xfail(strict=False)` until then.
2. **Core test, red by design:** `test_tenants_core_2690.py::test_the_registries_exist_and_are_empty` asserts the gate-router and
   file-part registries are empty; this row registers one of each. The test should check the shape instead (or list the known parts).
3. **One-line edits in shared files:** `services/tenants/activity.py` (three words), `routers/__init__.py` (mount),
   `scripts/gen_wire_types.py` (family), `frontend/src/tenants/shell.ts` (`TENANTS_SCREENS`), `frontend/src/resident/sections.ts`.
4. **Generated files:** `frontend/src/i18n/lang/en.ts` (re-run `node scripts/i18n-split-langs.mjs` after merging other rows' tables),
   `frontend/src/api/generated/wire-tenants-payments.ts` (`python scripts/gen_wire_types.py`), `contracts/API_INVENTORY.md`
   (`python scripts/api_inventory.py`).
5. **Migration 0254:** the reserved number; the sequence / contiguity checks are red on this branch until 0252 / 0253 land (expected).
6. **No janitor step:** monthly periods open lazily on read (the management's reads in a short write of their own, the gate's read on
   its write connection). A daily janitor step can call `gate_payments.ensure_periods(conn, today)` later; it was not added here so the
   janitors' golden-order test stays untouched.
7. The residents' page pins its home parts in its own test, so this row adds no home card for reminders (they show in the payments tab).

## Registry lines (for `management/*.json`, not edited by this row)

* tasks.json: `TENANTS-PAY-2690` - built on `pilot/TENANTS-PAY-2690`; PC tests as above; test-server lane NOT_RUN.
* test_catalog.json: `smplwise_vms/backend/tests/test_tenants_payments_2690.py`, `frontend/tests/unit-tenants-payments-2690.spec.ts`,
  `frontend/tests/unit-resident-payments-2690.spec.ts`, `frontend/tests/evidence-tenants-payments-2690.spec.ts`,
  `frontend/tests/evidence-resident-payments-2690.spec.ts`.

## Decisions and open points (recommendation first)

1. One amount for every unit of a demand. Recommendation: keep for 1A. Alternative: per-unit amounts (by size or kind) later.
2. A bank account number in free text cannot be told from other numbers reliably; only card numbers (checksum) and IBANs are refused.
   Recommendation: keep, plus the form's line "no payment details here". Alternative: refuse every long digit run (blocks receipt numbers).
3. "I paid" carries no free text, only an optional means word. Recommendation: keep (no personal text to protect). Alternative: a short note.
4. A closed demand leaves the residents' page; its rows stay for the management and the export. Recommendation: keep.
5. Marks are still allowed on a closed demand (a late payment of an old period). Recommendation: keep. Alternative: lock closed demands.
6. The payment link is shown to residents as text with a copy key, because the page builds no link from stored text. Recommendation:
   the residents' page adds one safe external-link helper (https only, no referrer) and this section uses it. Alternative: keep copying.
