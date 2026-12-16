# TENANTS-FILE-2690 - the resident file and the apartment file (Tenant Relations)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-FILE-2690`, from `origin/release/2690-all` at `81a3503ce` (every tenants row of the train merged there) |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 2.1, 5.1, 6, 7.3, 8.1, 13 "Resident file"; owner answers q21-q24 (recommended options); `docs/security/TENANTS_RESIDENT_GATE.md` (nothing of the gate changes) |
| Status | **Built.** Server, screen, tests. No migration. See "Tests" for what ran and what did not. |
| Next step | 1. read the test server's job result (`~/work/TENANTS-FILE-2690-out/`, see "Tests") and fix what it finds; 2. the privacy row (`pilot/TENANTS-PRIVACY-2690`) covers the file's data in "my data" and in the erasure (see "Interfaces"); 3. the door phase registers its hidden values in `file.HIDDEN_VALUES` |

## What changed

### Server

* **`services/tenants/file.py`** (no table of its own, no migration) - who sees what, the parts, the paging and the export:
  * **Level** per building: `full` for a holder of `tenants.file` who is not bound by the committee settings (the management, the
    system administrator); a committee-bound caller gets the building's `committee.file`: `basic` (the card and the inquiries addressed
    to the committee), `with_payments` (the same, and payments while `committee.payments` lets this caller see them), `full` (all six
    parts). A reader of the building with neither gets the core's audited 403; anyone else the uniform 404.
  * **The three parts this row owns, registered in the core's file-part registry:** `details` (the card's own life from the activity
    log: created, edited, moved, removed, consent - who, when, "from -> to" as the core wrote it; a changed number is its last two digits;
    the history stays the management's below the full file), `access` (the empty state until the door phase; the hidden-value registry
    `HIDDEN_VALUES`, empty in phase 1A; per value `never` / `hidden` / `none`) and `activity` (the card's whole log in both directions,
    filters `who` = all / resident / management / system and `topic`). The other three parts are the rows' own (INBOX, PAY, MSG): drained
    through their cursors and sliced, so every part pages alike (`offset`, `limit` <= 50, `total`).
  * **Inquiries and tickets:** each inquiry carries the ticket it became (number, live state) only while the tickets module is on; off,
    the part shows inquiries only and nothing of a ticket (the standing rule: no ticket action while the module is off).
  * **The activity log follows the other parts' rules:** a committee-bound caller never sees reveals, exports or phone searches; payment
    rows only where the caller sees payments; delivery / read rows only where `messages.receipts` gives names; inquiry rows only for the
    inquiries this caller may read.
  * **The apartment file:** the union of the unit's live residents' parts (each row names its resident) and the unit's own history rows.
  * **The export table:** the parts and rows the caller sees, in the screen's words (Hebrew or English), one line per row; the number is
    never in it.
* **`routers/tenants_file.py`** + **`wire/tenants_file.py`** (the core's `ModuleFirstRoute`: the uniform 404 while the module is off,
  before any permission or body check; every route on the READ connection):

  | Route | Who | What |
  |---|---|---|
  | `GET /api/v1/tenants/cards/{id}/file` | the level above | the head: the core's card view and its place, the level, the parts and their counts, `tickets_on`, `can` (export, show the number, show a hidden value), the unit and its resident count |
  | `GET /api/v1/tenants/cards/{id}/file/{part}?offset&limit&who&topic` | the level above | one page of a part; a part outside the caller's level answers 404 |
  | `POST /api/v1/tenants/cards/{id}/file/reveal` `{value: "code"}` | the full file and `tenants.reveal` (committee: 404) | `privacy.codes = never`: 409 `tenants_reveal_off`; nothing stored: 409 `tenants_no_value` (no log row); else the step-up hook, the activity row `reveal.code` and its audit mirror committed, then `{value, shown, hide_after_s: 20}` |
  | `GET /api/v1/tenants/cards/{id}/file/export?lang` | `tenants.file.export` and the full file (committee: never) | CSV (BOM, formula-safe cells through `export_cells`, `no-store`); `file.exported` and its audit mirror committed before the file leaves |
  | `GET /api/v1/tenants/units/{id}/file` | the level above | the apartment file: the unit, all its live residents (the core's card view), former residents (the management only), the parts over the unit |
  | `GET /api/v1/tenants/units/{id}/file/{part}` | the level above | one page of a part of the apartment file |
  | `GET /api/v1/tenants/units/{id}/file/export?lang` | as the card's export | the apartment file as CSV, logged the same way (`scope: unit`) |

  The phone number keeps the core's own reveal route (`POST /tenants/cards/{id}/phone/reveal`); the file never carries it.
* One-line registrations: `routers/__init__.py` (the mount), `scripts/gen_wire_types.py` (family `TenantsFile`).

### Screen (`frontend/src/tenants/`)

* **`tenants-file.ts`** (`<tenants-file>`), drawn by the residents tab at `#/tenants/residents/file/<card|unit>/<id>`: the head (name,
  role, place, masked number, app, WhatsApp consent; "the resident / the whole apartment"; export; back to the residents), the parts the
  server lists as tabs with their counts (a dropdown on a phone), and on a wide screen the apartment's residents with the line that says
  who sees the file and that every show and export is logged. Details: the resident card of the residents screen (its logged number
  reveal included) beside the change history; on a phone one of the two at a time. Activity: the "who" filter. Access: the empty state
  and the hidden code with "show" (hidden again after the server's seconds). The screen never scrolls: a list is one server page of what
  its panel holds (measured); with the long lists set to scroll it takes the largest page and scrolls inside its own panel only.
* **`file-api.ts`**, **`file-logic.ts`** (pure: the address, the rows a panel holds, the "from -> to" lines, the day and time),
  **`file-words.ts`** (the server's values in words, the export's words), **`i18n/msg/tenants-file.ts`** + its English pack.
* The ways in: a file key on the resident card (`residents-card.ts`, property `fileHref`) and "the apartment's file" in the unit's
  heading (`tenants-residents.ts`), both only where the caller may open a file there; `tenants-residents.ts` takes the category page's
  route.

## Tests

New files: `smplwise_vms/backend/tests/test_tenants_file_2690.py` (16 tests), `frontend/tests/unit-tenants-file-2690.spec.ts`
(4 tests), `frontend/tests/evidence-tenants-file-2690.spec.ts` (10 tests x 3 projects; it also writes plain evidence pictures under
`test-results/tenants-file-2690/`, no pixel baselines of its own).

**Red first:** the tests-only commit `a68f1155d` came before any code. Backend file on the PC at that commit: **14 failed, 2 passed**
(the two that pass are "module off: 404" and "who may not: nothing", both already true of an unknown route). The unit and browser specs
cannot even load at that commit (their modules do not exist yet); the test server job below records that run too.

**Ran on the PC (16.12, one file at a time through the heavy-command queue), at the branch tip:**

| What | Result |
|---|---|
| `tests/test_tenants_file_2690.py` | 16 passed |
| `tests/test_tenants_core_2690.py` (the one-line edit), `tests/test_wire_consumption_2450.py`, `tests/test_wire_routers_e_2480.py` | no failure lines (counts not captured) |
| `tests/test_wire_ratchet_2480.py` | 7 passed |
| `tests/test_get_routes_read_conn.py -k tenants` | 27 passed (792 deselected) |
| `scripts/gen_wire_types.py`, `scripts/api_inventory.py` | regenerated; only this row's file / lines changed |
| `tsc --noEmit -p tsconfig.json` | clean |
| eslint on the changed screen files | clean |
| unit: the file spec, the EN ratchet, the ar/ru completeness, the language packs | 25 passed |
| `npm run build` | built |
| `evidence-tenants-file-2690.spec.ts`, desktop + tablet + phone, `--workers=2` | 30 passed (10 tests x 3 projects) |
| `evidence-tenants-residents-2690.spec.ts` (the residents screen with the new keys), three projects | 36 passed (with the file spec in the same run) |

**On the test server (one job through the targeted queue, `~/work/file2690_job.sh`):** red at `a68f1155d` (backend, unit, browser on
desktop) and, at the branch tip, the backend file with its neighbours (the tenants rows, read connection, wire ratchet / consumption /
drift / route coverage, routers table, error contract, strict requests, permission matrix), the wire check, the build, `tsc` of the
tests, eslint, the unit specs, both browser specs on the three projects and the bundle budget.
Result: **pending** when this note was written - the job's files are in `~/work/TENANTS-FILE-2690-out/` (`DONE` when it ends; numbered
`*.txt` per step, the pictures under `shots/`).

**NOT_RUN:** the whole backend suite and the release gate (the train's), pixel baselines (this row adds none and refreshes none),
any run against a real system.

## Interfaces for other rows

* **Row PRIVACY (`pilot/TENANTS-PRIVACY-2690`) - "my data" export and the erasure must cover what the file shows.** The file has no
  table of its own; what it shows lives in:
  * `tenant_activity` rows with `card_id` = the resident (the history and the activity log, including `reveal.phone`, `reveal.code`
    and `file.exported` rows, whose `detail_json` holds no value: `{"via": "file"}` / `{"scope", "parts", "rows", "lang"}`); for the
    apartment file also the unit's own rows (`card_id` NULL, `unit_id`);
  * the rows of INBOX, PAY and MSG (their own tables) - covered by those rows' own privacy hooks;
  * `file.HIDDEN_VALUES` (empty in phase 1A): the door phase that stores a code must also register its erasure.
  * The audit log keeps its `tenants.reveal.*` / `tenants.file.exported` rows (append-only, no value in them).
  * Suggestion: the "my data" export reuses `file.export_table(viewer, Subject(conn, ..., card=card), file.PARTS, lang)` for the parts
    the resident may see about himself.
* **The door phase:** `file.HIDDEN_VALUES["code"] = provider(conn, card) -> str | None`; the access part and the reveal route need no
  change.
* **Core:** the file parts `details`, `access`, `activity` are registered; `registry.file_parts()` now lists all six.

## Merge notes

1. **Core test edited (one line):** `tests/test_tenants_core_2690.py::test_the_registries_exist_and_are_empty` now expects the six
   file parts (this row registers the last three).
2. **One-line edits in shared files:** `routers/__init__.py` (mount), `scripts/gen_wire_types.py` (family `TenantsFile`),
   `frontend/src/tenants/residents-card.ts` (the file key), `frontend/src/tenants/tenants-residents.ts` (the route property, the file in
   place of the lists, the unit's file key), the residents' English pack (two texts).
3. **Generated files:** `frontend/src/api/generated/wire-tenants-file.ts` (`python scripts/gen_wire_types.py`),
   `frontend/src/i18n/lang/en.ts` (re-run `node scripts/i18n-split-langs.mjs` from `frontend/` after merging other rows' tables: the
   index is renumbered), `contracts/API_INVENTORY.md` (`python scripts/api_inventory.py`).
4. **No migration.** No janitor step. No new permission (`tenants.file`, `tenants.file.export`, `tenants.reveal` are the core's).
5. `GET /tenants/activity` (the building-wide log in the change request's outline) is not built here: the file's log is per card and
   per unit. See the open points.

## Registry lines (for `management/*.json`, not edited by this row)

* tasks.json: `TENANTS-FILE-2690` - built on `pilot/TENANTS-FILE-2690`; requirement `R-TENANTS-FILE-2690-1`; test
  `AT-TENANTS-FILE-2690-1` (status per "Tests").
* test_catalog.json: `smplwise_vms/backend/tests/test_tenants_file_2690.py`, `frontend/tests/unit-tenants-file-2690.spec.ts`,
  `frontend/tests/evidence-tenants-file-2690.spec.ts`.

## Decisions and open points (recommendation first)

1. "Inquiries only while the tickets module is off": read as - on, each inquiry shows the ticket it became with its live state; off,
   inquiries only, nothing of a ticket. Alternative: hide inquiries that became tickets while the module is on.
2. The committee's `full` level still keeps the reveals, the exports and receipts by name (per `messages.receipts`) as the management's,
   and the committee never exports. Recommendation: keep. Alternative: a setting that lets the committee export.
3. The building-wide activity log (`GET /tenants/activity`) is not built. Recommendation: a later row, with its own screen and paging.
4. The history is the management's below the full file (a committee with `basic` / `with_payments` sees the card, not its changes).
   Recommendation: keep.
