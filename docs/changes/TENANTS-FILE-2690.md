# TENANTS-FILE-2690 - the resident file and the apartment file (Tenant Relations)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-FILE-2690`, from `origin/release/2690-all` at `81a3503ce` (every tenants row of the train merged there); the train merged in again at `cfa162ccf` (round 1) and `872f55cd5` (round 2) |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 2.1, 5.1, 6, 7.3, 8.1, 13 "Resident file"; owner answers q21-q24 (recommended options); `docs/security/TENANTS_RESIDENT_GATE.md` (nothing of the gate changes) |
| Status | **Built; rounds 2 and 3 done** (the security and privacy review of 16.12, `private/review/REVIEW_TENANTS_FILE_PRIVACY_2026-12-16.md`: "approved with fixes" - F1-F7 and I1 fixed, red then green, see "Round 2"; the re-review `private/review/REREVIEW_TENANTS_FILE_PRIVACY_2026-12-16.md`: "approved with light fixes" - NF1 fixed, see "Round 3"). No migration. |
| Next step | 1. at the merge with the privacy row: M1-M4 of the re-review (see "Merge notes" 7); 2. read the test server's job (`~/work/TENANTS-FILE-2690-out/`; queued in round 1, it runs the branch tip when it starts); 3. the door phase registers its hidden values in `file.HIDDEN_VALUES` |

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

## Round 2 - the security and privacy review (16.12)

The review's FILE findings and the interface finding I1, each with a test that failed before the fix (the tests-only commit
`06d20e5c5`: on the PC **8 failed, 16 passed**) and passes after it.

| Finding | The fix | Test (`tests/test_tenants_file_2690.py`) |
|---|---|---|
| **F1** the log of a card was not limited to the viewer's buildings: after a move, the new building's manager saw the old building's rows and texts | `file._activity_where`: the history and the log hold only rows of the buildings where this viewer has the **full** file, each row judged by its own building's rules (committee, payments, receipts, inquiries); a row without a building takes its unit's. `_about` resolves an inquiry's subject, a title or an apartment's label only from those buildings (an apartment of another building is "—") | `test_f1_after_a_move_to_another_building_its_manager_sees_no_row_and_no_text_of_the_old_building` |
| **F2** (lead decision a) showing a number had no limit | One per-user window for **every reveal**: the core's `POST /tenants/cards/{id}/phone/reveal` and the file's `POST .../file/reveal` share it. The mechanism and the value of the search by a whole number (`residents.NumberSearches`, `privacy.phone_search_per_minute` a minute). Counted right before the log row (after the permission, the value and the step-up hook); past it **429 `rate_limited`**, `retry_after_s`, and the sentence "יותר מדי הצגות של מספרי טלפון וקודים בזמן קצר. אפשר לנסות שוב בעוד {wait} שניות." (count form for one by the shared filler). A refused reveal shows nothing and logs nothing; every allowed one is logged as before | `test_f2_showing_a_number_is_limited_per_user_and_every_show_is_still_logged` |
| **F3** the history showed the names of an erased former resident | `file.without_values`: a row of a card whose details were erased (`purged_at`) says which field changed (`{"changed": true}`) and never a value - also the rows written before the erasure (the reading side); the screen shows the field's name, the export the same | `test_f3_an_erased_former_residents_history_says_the_name_changed_and_never_shows_a_name` |
| **F4** the committee would see privacy requests in the log (they arrive with the privacy row) | A committee-bound viewer sees no `privacy.*` row (also with the topic "privacy"); the words of `privacy.ready` and `privacy.declined` added (server export and screen) | `test_f4_the_committee_never_sees_privacy_rows_in_the_activity_log` |
| **F5** (the owner's standing rule) a ticket's trace while the tickets module is off | No `inquiry.to_ticket` (or `ticket.*`) row in the log, its count or the export while the module is off; back with the module | `test_f5_while_the_tickets_module_is_off_the_log_shows_no_ticket_row` |
| **F6** (owner decision) removed residents in the apartment file for the committee | `Subject(former=...)`: the apartment file takes removed residents' rows and names only for a holder of `tenants.manage` on the building | `test_f6_the_committee_sees_no_removed_resident_in_the_apartment_file` |
| **F7** the export had no limit | Its own per-user window (the card's and the apartment's exports together), the same mechanism and value; past it 429 with "יותר מדי ייצואים של תיקים בזמן קצר. אפשר לנסות שוב בעוד {wait} שניות.", no file, no log row. (The review's other half - a POST instead of a GET - was not asked for; it stays an open point) | `test_f7_exports_are_limited_per_user_and_a_refused_export_logs_nothing` |
| **I1** (lead decision: the file's export table is **not** joined to "my data") | Nothing in the code prepared that join; the suggestion is removed from "Interfaces". `export_table` names a staff member only for a viewer who holds `tenants.manage` on the building; any other caller gets the closed actor words | `test_i1_the_export_table_names_staff_only_to_the_management` |

The screen: the two new words, and an evidence test that a refused export or "show" prints the server's sentence and downloads or
shows nothing (`round 2: past the per-user window ...` in `frontend/tests/evidence-tenants-file-2690.spec.ts`).

**Round 2 - ran on the PC (16.12, through the heavy-command queue, one file at a time), at the fix commit `968c2f980`:**

| What | Result |
|---|---|
| `tests/test_tenants_file_2690.py` before the fix (`06d20e5c5`) | **8 failed, 16 passed** (each failure on its finding's assertion) |
| `tests/test_tenants_file_2690.py` after the fix | **24 passed** |
| `tests/test_tenants_core_2690.py` (the core route edited) | 45 passed |
| `tests/test_get_routes_read_conn.py -k tenants` | 27 passed (792 deselected) |
| `tests/test_tenants_residents_2690.py` (the number search's window, unchanged) | 23 passed |
| `tests/test_count_forms_2660.py`, `tests/test_i18n_errors_en_2520.py` (the new sentences) | 89 passed, 9 passed |
| `scripts/gen_wire_types.py --check`, `scripts/api_inventory.py` | clean, no change |
| `npm run build` (tsc of the app included), `tsc -p tsconfig.tests.json`, eslint of the screen files | clean |
| unit: the file spec, EN ratchet, ar/ru completeness, language packs | 25 passed |
| `evidence-tenants-file-2690.spec.ts`, desktop + tablet + phone, `--workers=2` | **33 passed** (11 tests x 3) |

NOT_RUN in round 2: ruff (not installed in the PC's environment; the test server's job runs the backend lane), the whole backend
suite and the gate, pixel baselines (none of this row's).

## Round 3 - the re-review (16.12)

| Finding | The fix | Test |
|---|---|---|
| **NF1** with "numbers shown" (`privacy.phones_masked = shown`) a card read (`GET /tenants/cards/{id}`) returned the full number outside the window | `routers/tenants.py` `_card_read`: such a read is a reveal and passes the same per-user window (`services.tenants.file.take(app, v, building, "reveal")`); within it the number is logged (`reveal.phone` + its audit row) and shown as before; past it the card still answers - `phone_shown` absent, the masked number only, **no** log row - so the card screen never breaks (its "show" then answers the 429 with its sentence) | `test_nf1_with_numbers_shown_a_card_read_passes_the_reveal_window_and_past_it_answers_the_card_masked` - red at `b403e5108` (the third read still carried the full number), green after the fix |

**The public entry to the window for other rows:** `smplwise.routers.tenants_file.take_window(request, v, building_id, kind)` with
`kind` = `"reveal"` or `"export"` - call it right before the log row; past the window it raises 429 `rate_limited` (with
`details.retry_after_s` and the sentence) and counts nothing. A route that must answer anyway uses the service's
`smplwise.services.tenants.file.take(app, v, building_id, kind) -> int` (0 = allowed and counted, else the seconds to wait).

Ran on the PC (16.12, through the heavy-command queue, one file at a time):

| What | Result |
|---|---|
| `tests/test_tenants_file_2690.py -k nf1` at the tests-only commit `b403e5108` | **1 failed** (the third read carried the full number) |
| `tests/test_tenants_file_2690.py` after the fix | **25 passed** |
| `tests/test_tenants_core_2690.py` (the core function edited) | 45 passed |
| `tests/test_get_routes_read_conn.py -k tenants` | 27 passed (792 deselected) |

NOT_RUN in round 3: the screen (no screen file changed), the whole backend suite and the gate.

## Interfaces for other rows

* **Row PRIVACY (`pilot/TENANTS-PRIVACY-2690`) - "my data" export and the erasure must cover what the file shows.** The file has no
  table of its own; what it shows lives in:
  * `tenant_activity` rows with `card_id` = the resident (the history and the activity log, including `reveal.phone`, `reveal.code`
    and `file.exported` rows, whose `detail_json` holds no value: `{"via": "file"}` / `{"scope", "parts", "rows", "lang"}`); for the
    apartment file also the unit's own rows (`card_id` NULL, `unit_id`);
  * the rows of INBOX, PAY and MSG (their own tables) - covered by those rows' own privacy hooks;
  * `file.HIDDEN_VALUES` (empty in phase 1A): the door phase that stores a code must also register its erasure.
  * The audit log keeps its `tenants.reveal.*` / `tenants.file.exported` rows (append-only, no value in them).
  * Round 2 (I1, the lead's decision): the file's export table is **not** part of "my data"; nothing here registers or prepares it.
  * The reading side of an erasure is here (F3): once a card has `purged_at`, its history rows show no value. The writing side (stop
    writing name values, clean old rows) is the privacy row's (its P3).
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
6. **Round 2, a core route edited (three lines):** `routers/tenants.py` `reveal_phone` passes the per-user window of reveals right
   before its log row (`from .tenants_file import take_window`, imported in the function: the file router imports the core router).
   The core's own tests do not reach the limit (default 10 a minute).
7. **Round 3 (re-review), and what the merge with the privacy row needs:**
   * a core function edited (four lines): `routers/tenants.py` `_card_read` passes the window of reveals (NF1, see "Round 3");
   * **M3** - the privacy row's hand-over of the management's copy calls the public entry **`take_window(request, v, building_id,
     "export")`** (`from .tenants_file import take_window`) right before its log rows, so the copy shares the export window;
   * **M1** - with the privacy row's P3 ("the name changed", no values), `test_details_history_says_who_when_and_from_to` and
     `test_f3_...` expect `{"changed": true}` for a live card's name instead of "from -> to";
   * **M2** - the words of `privacy.withdrawn` in `services/tenants/file.py` `ACTION_WORDS` (he, en) and in
     `frontend/src/tenants/file-words.ts` with the English pack (the action exists only in the privacy row, so it is added at the merge);
   * **M4** - re-make the generated files (`python scripts/gen_wire_types.py`, `node scripts/i18n-split-langs.mjs`).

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
5. Round 2: the export stays a GET (F7's other half). Recommendation: a POST with the step-up hook, as the privacy hand-over, in a
   later row together with the residents' and payments' exports, so all exports change alike.
6. Round 2: the reveals' and exports' windows use the number search's value (10 a minute by default) - the lead's "same values".
   Recommendation: keep one setting; a separate one only if the owner asks.
