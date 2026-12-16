# TENANTS-INBOX-2690 - residents' inquiries (Tenant Relations wave 4)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-INBOX-2690`, from `pilot/TENANTS-GATE-2690` at 46b7e8550 (its security review fixes 843427bf1, then its round 2 97ce2e429, merged in later); `pilot/TENANTS-CORE-2690` (6cabcee3a, then 7b4c301a3, ea672d19b and 87b301a5b) and `pilot/TENANTS-PAGE-2690` (ceb64fce1 with the section registry of the residents' page, then d9aa345f0 and 0260d13ea) are merged in |
| Design | `docs/changes/CR-TENANTS-2690.md` (sections 5.4, 7, 8.1, 8.2, 13 "Inquiries") and `docs/security/TENANTS_RESIDENT_GATE.md` (T8, T10, T17, T18, T20) |
| Status | **Built: server, the operator inbox tab and the residents' tab. Security review of 2026-12-16 ("approved with conditions"): the four mediums and five of the lows are fixed in this branch** (see "Review round 2026-12-16"). See "Tests" for what ran on the PC and on the test server, and what is NOT_RUN |
| Next step | 1. the gate row allow-lists or converts its `gate-link` GET (merge note 9); 2. the gate and core rows settle the three gate tests that a reserved or clashing prefix breaks once both are merged (merge note 18 - not this row's code); 3. the review round's runs on the test server (see "Tests"); 4. the migration renumbers with the train. Done since the review: the gate's feature naming (merge note 1), review M2 and L6 (GATE 97ce2e429, merge note 16), the read-connection test of the core router class (CORE 87b301a5b, merge notes 10 and 17) |

## What changed

### Backend (`smplwise_vms/backend/smplwise`)

* `migrations/0253_tenants_inquiries.sql` (provisional number in the reserved block): `tenant_inquiries` (card, unit, building,
  addressee `committee` / `management`, subject, state `new` / `open` / `answered` / `closed`, the ticket it became and its number,
  the device and request id it came from, counters of answers and answers the resident has seen, revision), `tenant_inquiry_messages`
  (resident or user author, text, the canned reply it started from, request id), `tenant_inquiry_files` (one re-encoded photo per
  message; pending until a message uses it), `tenant_inquiry_canned` (the installation's canned replies). Unique keys back "stored once"
  (device + request id) and "one ticket per inquiry".
* `services/tenants/gate_inquiry_store.py`: the data layer both sides share (importable by the gate: it uses only modules on the gate's
  import allow-list). Addressees by the building's setting `inquiries.address`, the photo switch `inquiries.photo`, the resident's view
  of a state (`sent`, `seen`, `answered`, `in_handling` while the ticket is open, `closed` when the inquiry or its ticket is closed),
  the conversation, photo storage under `<data>/tenants/inquiries/` with a storage cap and cleanup of unused uploads, and
  `delete_inquiry` (for the privacy row).
* `services/tenants/gate_inquiries.py`: the resident's gate routes, plugged in through CORE's `registry.GATE_ROUTER_MODULES`
  (`gate_inquiries`): `GET /api/inquiries`, `POST /api/inquiries`, `POST /api/inquiries/photo` (multipart, kind `photo`, through the
  tickets image intake: re-encoded JPEG, metadata stripped, WebP and non-images refused), `GET /api/inquiries/{id}`,
  `POST /api/inquiries/{id}/reply`, `GET /api/inquiries/{id}/photos/{photo_id}`. The session decides whose data; a foreign inquiry,
  card or photo answers the uniform 404. Strict JSON bodies (closed key set, request id shape), every write through
  `gate_app.write_once` and the tables' unique keys. Answers are signed "the committee" / "the management", never by a person.
* `services/tenants/inquiries.py`: the operator side. Visibility by addressee and building (`tenants.inbox` for the management,
  `tenants.inbox.committee` for the committee); an inquiry is `new` until one of its addressees opens it. Paged inbox with filters and
  counts, the conversation, free and canned replies, close, "open a service ticket" through `services/tickets/create.create_ticket`
  as the operator who pressed (the tickets module checks `tickets.create` in the department and audits a refusal; the action is absent
  and its route answers 404 while the tickets module is off; at most one ticket per inquiry, written in the same transaction),
  canned replies (read by every inbox holder, written by `tenants.inbox` at the installation, audited), the resident-file part
  `inquiries` (CORE's registry), activity rows `inquiry.opened` / `inquiry.replied` / `inquiry.closed` / `inquiry.to_ticket` with
  ids and closed words only, server texts `tenants_inbox.*` (he/en), and the thin hook `register_reply_listener` for row MSG.
* `routers/tenants_inquiries.py` + `wire/tenants_inquiries.py`: `GET /tenants/inquiries`, `GET /tenants/inquiries/{id}`,
  `POST .../{id}/reply`, `POST .../{id}/close`, `POST .../{id}/ticket`, `GET .../{id}/photos/{photo_id}` (image/jpeg, nosniff, no
  store), `GET/POST /tenants/inquiry-replies`, `PATCH/DELETE /tenants/inquiry-replies/{id}`; the router uses CORE's `ModuleFirstRoute`
  (the uniform 404 while Tenant Relations is off, before the body is read); every write optimistic (`revision`, 409 on a stale one).
  The GET handlers that write a side row (opening a new inquiry, an audited refusal) hold a read connection, never the write one.

### Frontend (`frontend/src`)

* `tenants/tenants-inbox.ts` (one line in `tenants/shell.ts` `TENANTS_SCREENS`): the inquiries tab - filters (open / new / closed,
  with the new count), the paged list, the conversation (latest messages, earlier ones page), the answer box with canned replies,
  close (second press), "open a service ticket" (department, category, title, description, place; offered only when the server says
  so), canned replies management for `tenants.inbox` holders. Two columns on a wide screen, list then conversation on a phone; nothing
  scrolls inside the tab. `api/tenants-inquiries.ts`, `api/generated/wire-tenants-inquiries.ts`, `i18n/tenants-inbox.ts` (+ English
  pack `i18n/lang/en/i18n/tenants-inbox.ts`, `i18n/lang/en.ts` regenerated by `scripts/i18n-split-langs.mjs`).
* `resident/section-inquiries.ts` (one import line in `resident/sections.ts`) + `resident/inquiries-logic.ts`: the residents' tab
  (feature `inquiries`) - my inquiries with their status, a new inquiry (addressee as the building allows; the apartment when there
  are several), the conversation and a reply, and an outbox: an item written offline waits on the phone with its own request id and is
  sent when the connection returns (a timed retry, at most every 15 s). Drawn with the page's own classes (see merge note 4).

### Tests

* `tests/test_tenants_inquiries_2690.py` (28 tests), `frontend/tests/unit-tenants-inbox-2690.spec.ts` (node),
  `frontend/tests/evidence-tenants-inbox-2690.spec.ts` (the operator tab on the real build, mocked routes, three sizes),
  `frontend/tests/evidence-resident-inquiries-2690.spec.ts` + `frontend/playwright.resident-inbox.config.ts` (built residents' bundle,
  in-memory gate, three sizes, he/en).

### Review round 2026-12-16 (security review, `private/review/REVIEW_TENANTS_INBOX_SECURITY_2026-12-16.md`)

* **M1 - an offline inquiry is sent once, end to end.** `frontend/src/resident/api.ts` `GateClient.write()` keeps a request id the
  section passes in the body when it has the gate's shape (`^[A-Za-z0-9-]{8,64}$`); any other write gets a fresh id as before. The
  page row's file, edited here with the lead's permission (merge note 2).
* **M3 - photo quotas counted in the database.** Per card: 30 photos and 120 MiB in 30 days; per inquiry: 10 photos and 40 MiB; the
  installation: 2 GiB, the sum of the stored photos (the folder walk stays as a second guard). Beyond them a clear refusal: 409
  `photo_limit_card` / `photo_limit_inquiry` / `storage_full` (409 and not 507: the gate answers every 5xx as a bare server error,
  and the residents' page retries a 5xx). A refusal is counted per day and reason in the new table `tenant_inquiry_photo_refusals`
  (0253; a count, no device, card or content). The operator sees it: `GET /tenants/inquiry-photos` (every inbox holder: used of the
  cap, level `ok` / `near` at 80 % / `full` at 95 %, photos stored, refusals of the last seven days, what a purge would free) and a
  warning line in the inquiries tab. The management frees space: `POST /tenants/inquiry-photos/purge {closed_days: 30|90|180|365}`
  (`tenants.inbox` at the installation, audited `tenants.inquiry_photos.purged` with counts only) removes the photos of inquiries
  closed that long ago; the conversations stay. The tab's "free space" dialog picks the age and shows what will go.
* **M4 - unused photos and the delete function.** A photo uploaded and never attached goes after 24 hours, or as soon as its device
  is no longer live: the janitor step `tenants inquiry photos` (`inquiries.janitor`, a read first) runs `sweep_pending`.
  `delete_device_photos(conn, data_dir, device_id)` lets the privacy erasure reach them. `delete_inquiry` now answers a `Removal`
  (`found`, `rows`, `files`, `bytes`, `failed`, `ok`): its files go first, a file that could not be removed is reported by its photo
  id (logged with ids only) and nothing of the inquiry is deleted, so a retry finds it (a file already gone counts as removed); a
  stored path that is not a photo folder under the root is reported and never followed. It also deletes the gate's replay rows of the
  inquiry's writes (create, replies, photo uploads - their stored answers carry the subject and the texts). Every removal shares the
  rule "no row without its file, no file without its row".
* **Lows taken here:** L1 the residents' photos decode in their own slot (`DECODE_SLOT`), never the public tickets listener's; L2 the
  photo file is written before the write transaction (removed again when refused, replayed or rolled back) and the files of dropped
  pending photos are removed after the commit; L3 new inquiries per card are capped in the database (10 unopened, 10 a day; 409
  `inquiry_limit`); L4 a request id that names an inquiry no longer the session's answers 409 `request_reused` (was a 500 that the
  page retried for ever); L7 hostile photos through the gate (body above the cap 413, a non-image named `.jpg` 415, a PNG named `.jpg`
  re-encoded, a huge side and a 20-megapixel PNG 422, another device's pending photo 422, the hourly photo window 429, storage full);
  L8 a message keeps its line breaks (the subject stays one line).
* **Left as follow-ups:** L4 page side - with the server's 409 the outbox no longer sticks on that case; an item that meets a 5xx for
  days still waits at the head (recommendation: drop an item after 48 hours and say so). L5 - inquiries follow a card when its number
  is edited instead of the card being replaced (product decision; recommendation: the gate hides inquiries older than the number's
  change). L6 and M2 - fixed by the gate row in its round 2 (97ce2e429, merged here): a body above 16 KiB only for an upload route
  (kind `photo`, at most 8 MiB + 64 KiB) and only once the session is known; the import allow-list is per file, so this row's two
  lines left the shared list in `test_gate_modules_import_allow_list`.
* **The gate round's recommendation, taken:** with photos switched off the photo route answers 404 before the multipart form is
  parsed (the session and the switch are read first; the switch again after the parse).

## Interfaces for other rows

| For | Interface |
|---|---|
| MSG | `inquiries.register_reply_listener(fn)`: `fn(conn, inquiry_row, card_row_or_None)` after an operator answer is written, inside its transaction (queue, do not send; raising rolls the answer back). Not used here: the answer reaches the app by itself |
| FILE | resident-file part `inquiries`: `count(conn, viewer, card_id)` and `page(conn, viewer, card_id, cursor, size)` -> rows `{id, at, subject, addressed_to, state, ticket}`; only what the viewer may see |
| PRIVACY | `gate_inquiry_store.delete_inquiry(conn, data_dir, inquiry_id) -> Removal` removes an inquiry, its messages, its photo files and folders and the gate's replay rows of its writes; `Removal.ok` False names the photos whose file could not be removed (the inquiry is kept for a retry). `delete_device_photos(conn, data_dir, device_id) -> Removal`: a device's photos that no inquiry uses yet (erasure of a person). The retention pass and erasure call them; retention setting `retention.inquiries_months` (CORE) |
| PAGE | the residents' tab registers through `registerSection` (feature `inquiries`, order 30) |
| the train | `/api/me` `features` lists `inquiries` once the gate's naming is fixed (merge note 1) |

## Merge notes

1. **Resolved by GATE 97ce2e429 (a router's own `gate_feature` names it); kept for the record. Gate (bug found, not edited here):** `gate_app.build_inner` names a plug-in router by `zip(registry.GATE_ROUTER_MODULES,
   registry.gate_routers())`, but `gate_routers()` skips modules not merged yet - so with `gate_messages` absent the inquiries router is
   reported as feature `messages` and the residents' page hides the inquiries tab. Recommended one-line fix in `build_inner`:
   `features.append(getattr(router, "gate_feature", None) or name.removeprefix("gate_"))` (this row sets `router.gate_feature =
   "inquiries"`), or let `gate_routers()` return the module name with the router. `test_gate_routes_exist_only_while_the_gate_is_on`
   is red on this branch until then.
2. **Page row's file, edited here (review M1, with the lead's permission):** `frontend/src/resident/api.ts` `GateClient.write()` keeps
   the `client_request_id` a section passes in the body when it has the gate's shape (new const `REQUEST_ID_RE`), so an offline item
   whose answer was lost is stored once; any other write still gets a fresh id (a kept id takes none from `newId`). Proved by
   `unit-tenants-inbox-2690.spec.ts` (lost answer, retry, one inquiry; a missing or malformed id is replaced) and the residents'
   evidence spec (the in-memory gate stores the inquiry and drops its answer). The page row takes the change as is. Still open for the
   page row: the section api has no upload and no binary read, so the residents' tab neither attaches nor shows a photo yet (the gate
   routes exist and are tested); an `upload(path, file, fields)` / `blob(path)` door would close that.
3. **Cross-row edit for the security review:** `tests/test_tenants_gate_attacks_2690.py` `test_gate_modules_import_allow_list` allows
   two more modules for `gate_*.py`: `services.tickets.image_intake` and `services.tickets.public_multipart` - the public listener's
   hostile-upload pair, needed for the resident's photo (T20). The gate modules import them as modules (`import
   smplwise.services.tickets.image_intake as image_intake`), so the test sees exactly these names. No ticket creation is reachable
   from the gate.
4. The page's node unit run imports the sections, so a section cannot import its own `.css` file; the residents' tab uses the page's
   classes (`device`, `card`, `tag`, `seg`, `field`, `btn`). A section stylesheet needs a door in the page's entry.
5. **Expected reds of other rows' pins** (they assert "nothing plugged in yet"): CORE `test_the_registries_exist_and_are_empty`
   (`file_parts()` / `gate_routers()` are no longer empty) and the frontend `unit-tenants-core-2690.spec.ts` "the tabs" test
   (`TENANTS_SCREENS` now `['residents', 'inquiries']`, tabs `['residents', 'inquiries', 'board']`). The train updates the pins.
6. **Migration 0253** is in the reserved block (provisional): `tests/test_migrations.py` passes on this branch (7 passed); the train
   renumbers it if the merged order needs it.
7. One-line additions to shared files: `routers/__init__.py` (mount `tenants_inquiries`), `scripts/gen_wire_types.py` (family
   `TenantsInquiries`), `services/tenants/backup_lists.py` (`tenant_inquiry_canned` next to the row's three tables),
   `tests/singletons_constant_tables.txt` (`inquiries._REPLY_LISTENERS`), `frontend/src/tenants/shell.ts` (`TENANTS_SCREENS`),
   `frontend/src/resident/sections.ts` (one import).
8. Photo files: the tables travel in the project backup (`backup_lists.py`); the files under `<data>/tenants/inquiries/` do not yet -
   `backup.py` `FILE_COLUMNS` / `RESTORABLE_ROOTS` are shared and left to the privacy row's backup rules (open question 3).
9. **Still open after GATE 97ce2e429 (the round did not touch `routers/tenants_devices.py`); re-run 2026-12-16 at 42e98eb15: the only failure of `test_get_routes_read_conn.py`, 795 passed. Gate route on the write connection (found, not edited here):** `routers/tenants_devices.py` `GET
   /tenants/buildings/{building_id}/gate-link` (the gate row's review fix) takes `get_conn` and is not in
   `tests/get_write_allowlist_*.txt`, so `test_get_routes_on_the_write_connection_are_allow_listed` is red after merging the gate row.
   The gate row allow-lists it with its reason (it makes the link on first use) or moves the first-use write aside.
10. **Resolved by CORE 87b301a5b (the module check reads on the request's labelled connection); kept for the record. Core router class and the read-connection test (found, not edited here):** with CORE's `ModuleFirstRoute` the module-off 404 is
    answered before the route's own connection is opened, so `test_converted_get_answers_while_the_write_lock_is_held` finds no
    labelled request connection for every GET of the module - CORE's own (`/tenants/summary`, `/structure`, `/cards`, `/cards/{id}`)
    and this row's four (`/tenants/inquiries`, `/{id}`, `/{id}/photos/{photo_id}`, `/tenants/inquiry-replies`). The core row either
    switches the module on in that test or labels the route class's own read. Nothing here writes on a GET connection.
11. **Page row's import test (found, not edited here):** `unit-resident-2690.spec.ts` "imports nothing outside src/resident" matches
    any path segment `resident`, so the existing `calendars/cal-page.ts` -> `./resident` (the room-booking flow, older than this wave)
    fails it; the page row narrows the pattern to `src/resident/`.
12. **Gate wire family without its module (found, not edited here):** the gate row's line in `scripts/gen_wire_types.py`
    (`TenantsGate` -> `tenants_devices`) has no `smplwise/wire/tenants_devices.py`, so `test_wire_routers_e_2480.py` fails
    `test_the_block` and the three `[tenants_devices]` cases. This row's family (`TenantsInquiries`) passes all of them.
13. **English ratchet, kept Hebrew 877 > 876:** not from this row (its files carry no `i18n-keep` mark and add no kept line against any
    of the three merged rows); it comes with the merged rows. The train raises `keptTotal` with the reason, or the row that added it
    lowers it.
14. **Janitor registry, one line each (review M4):** `services/janitors.py` gets the step `tenants inquiry photos`
    (`services.tenants.inquiries:janitor`, needs `db`, `data_dir`) after `tickets messaging`, and `tests/test_janitor.py` `GOLDEN` the
    same line. Another row adding a step at the same place merges by keeping both lines.
15. **The gate turns every 5xx into a bare 500** (`gate_app` forward): so this row answers a full storage with 409 `storage_full`, not
    the image intake's 507 (the old code's 507 never reached the resident). If the gate row later passes 507 through, the page still
    should not retry it; 409 stays the right word for the residents' surface.
16. **Review M2 (the gate reads the body only after the session) - merged (GATE 97ce2e429):** this row's photo route declares
    `kind: photo`, `body: multipart`, `max_body` 8 MiB + 16 KiB in `router.gate_rules` (under the gate's `UPLOAD_MAX`, 8 MiB + 64 KiB)
    and reads `request.scope["gate"].body` inside the route, after the edge resolved the session; without a session the gate answers
    401 without reading. Re-run after the merge: see "Tests". No test of this row sends a body slowly; one that does patches the
    gate's time constants (`gate_app.DEADLINE_S` / `IDLE_S`, `MULTIPART_DEADLINE_S` / `MULTIPART_IDLE_S`) the way the gate's own tests do.
17. **Resolved with merge note 10. Read-connection test (merge note 10) also lists the new GET** `/tenants/inquiry-photos` (read connection, side write aside like
    the inbox); it is red for the same reason as the module's other GETs until the core row's change.
18. **Gate tests against the core row's prefix rule (found, not edited here; not this row's code):** with CORE c9e71a42d (the
    residents' page path refuses a reserved name and the tickets prefix when it is saved) merged next to GATE 97ce2e429, three gate
    tests fail on this branch: `test_gate_never_claims_a_reserved_prefix` (attacks) and
    `test_gate_prefix_equal_to_tickets_prefix_leaves_tickets_alone` save such a prefix through the settings page to prove the gate
    ignores it, and get the new 422 `reserved` / `tickets`; `test_health_warns_while_the_gate_prefix_clashes` writes the switch
    directly and the health check reads `open` instead of `conflict` (not traced here; the core row's change of the prefix rules is
    the likely cause). The gate row sets the prefix in those tests without the settings page (its loop already does), or the two
    rows agree what the health check reports for a stored name the settings page now refuses. The gate branch alone does not hold
    CORE c9e71a42d, so its own runs stay green.

## Tests

All runs on the PC, one file at a time (`.venv` Python 3.12, `-p no:cacheprovider`), unless said otherwise.

### Review round 2026-12-16

**Red first** - the tests-only commit 6405c0179, run with the implementation set aside (13 new backend tests and the janitor's
golden list): **13 failed, 1 passed** - the one that passed is `test_hostile_photos_at_the_gate` (review L7 asked for tests of
behaviour the gate already had). The frontend unit test of the page client (M1), `unit-tenants-inbox-2690.spec.ts` before the change to `resident/api.ts` (heavy
queue): **1 failed, 10 passed** - the retry carried `req-000002` instead of the item's own id (`req-000001` the first time).
The operator storage evidence tests (three) were written with the implementation, not before it.

**Green** (PC, head 151c0fd6b and then the merges of CORE 87b301a5b and PAGE 0260d13ea):

| Command | Result |
|---|---|
| the 13 new backend tests + the janitor's golden list (first run) | 13 passed, 1 failed - storage full answered 500: the gate turns every 5xx into a bare server error -> 409 `storage_full` (merge note 15); re-run: 1 passed |
| `pytest tests/test_tenants_inquiries_2690.py` (41 tests) | 40 passed, 1 failed - `test_gate_routes_exist_only_while_the_gate_is_on`, the gate's feature naming (merge note 1) |
| `pytest tests/test_janitor.py` | 12 passed |
| `pytest tests/test_backup.py` | 8 passed |
| `pytest tests/test_singletons_registered.py` | 4 passed |
| `pytest tests/test_migrations.py` | 7 passed |
| `pytest tests/test_tenants_gate_attacks_2690.py` (before GATE 97ce2e429) | 58 passed, 1 failed - `test_gate_never_claims_a_reserved_prefix` (merge note 18) |
| `pytest tests/test_tenants_gate_2690.py` (before GATE 97ce2e429) | 42 passed, 1 failed - `test_gate_prefix_equal_to_tickets_prefix_leaves_tickets_alone` (merge note 18) |
| `pytest tests/test_routers_table_2440.py` | 10 passed |
| `pytest tests/test_get_routes_read_conn.py` (head 42e98eb15) | 795 passed, 1 failed - the gate row's `gate-link` GET (merge note 9); the core router class's failures are gone (merge note 10) |
| `scripts/gen_wire_types.py --check` / `wire_ratchet.py` / `request_strict_ratchet.py --check` / `wire_route_coverage.py` | rc 0 each - 892 unmodelled JSON routes (baseline 892), 144 tolerant web-UI models |
| `node scripts/unused-exports.mjs --enforce` | OK - no export outside the baseline |
| `scripts/design_ratchet.py` | no count above the baseline |
| `node scripts/i18n_missing_keys.mjs` | catalogue `i18n/tenants-inbox`: 0 missing; totals unchanged (kept Hebrew 877, merge note 13) |

**After the page client fix (M1, 6b742f552) and the merge of GATE 97ce2e429 (33e1bffac):**

* Red first for the gate round's recommendation (photos off, refused before the form is parsed): the test alone at 33e1bffac -
  **1 failed** (a broken form got 422 `invalid_body`); the same test (its final form, which compares with the gate's one 404 body)
  against the route before the fix - **1 failed**, same 422; with the fix c5d2feed6 - **passed** (with the old photos-off test:
  2 passed).
* ruff on the test server over the seven changed backend files: one unused import in the test file (F401), removed in 66988f821; the
  other six "All checks passed".

| Command | Result |
|---|---|
| heavy queue, head c5d2feed6: `playwright test -c playwright.unit.config.ts unit-tenants-inbox-2690.spec.ts unit-resident-2690.spec.ts` | 35 passed, 1 skipped (the page row's bundle check, needs a build) - the M1 test included |
| heavy queue, head c5d2feed6: `tsc --noEmit -p tsconfig.json` / `-p tsconfig.tests.json` | rc 0 / rc 0 |
| `pytest tests/test_tenants_inquiries_2690.py` (42 tests, head c5d2feed6) | 41 passed, 1 failed - the new photos-off test asserted a fixed code where the gate answers its one 404 body; the test is corrected (status and body equal to a whole upload's), then 2 passed with the old photos-off test. `test_gate_routes_exist_only_while_the_gate_is_on` now passes (merge note 1 resolved) |
| `pytest tests/test_tenants_gate_attacks_2690.py` (head c5d2feed6) | 64 passed, 1 skipped, 1 failed - `test_gate_never_claims_a_reserved_prefix` (merge note 18) |
| `pytest tests/test_tenants_gate_2690.py` (head c5d2feed6) | 42 passed, 2 failed - `test_gate_prefix_equal_to_tickets_prefix_leaves_tickets_alone`, `test_health_warns_while_the_gate_prefix_clashes` (merge note 18) |
| `pytest tests/test_janitor.py` (head c5d2feed6) | 12 passed |
| test server, `~/work/slotc.sh`: the frontend job (tsc, eslint, unused exports, ratchet, unit, both evidence specs, the residents' bundle) and the backend job (24 files + the wire checks) | NOT_RUN at the time of writing - both wait in the queue behind the 2.66 release gate and fetch the branch head when they start |

**Red first** - `tests/test_tenants_inquiries_2690.py` on the tests-only commit 2ab48bdfb (no implementation): **28 of 28 failed**
(the gate routes absent: the uniform 404 / `link_unavailable`; the operator routes absent).

**Green** (head after the merges of CORE 7b4c301a3, PAGE d9aa345f0 and GATE 843427bf1; the first two files again after CORE ea672d19b):

| Command | Result |
|---|---|
| `pytest tests/test_tenants_inquiries_2690.py` | 27 passed, 1 failed - `test_gate_routes_exist_only_while_the_gate_is_on`, the gate's feature naming (merge note 1) |
| `pytest tests/test_tenants_gate_attacks_2690.py` | 59 passed (with the allow-list addition, merge note 3) |
| `pytest tests/test_tenants_gate_2690.py` | 43 passed |
| `pytest tests/test_tenants_core_2690.py` | 42 passed, 1 failed - `test_the_registries_exist_and_are_empty`, expected (merge note 5) |
| `pytest tests/test_singletons_registered.py` | 4 passed |
| `pytest tests/test_backup.py` | 8 passed |
| `pytest tests/test_get_routes_read_conn.py` | 786 passed, 9 failed - `test_get_routes_on_the_write_connection_are_allow_listed` (the gate row's `gate-link` GET, merge note 9) and `test_converted_get_answers_while_the_write_lock_is_held` for the module's eight GETs, CORE's four included (merge note 10) |
| `pytest tests/test_routers_table_2440.py` | 10 passed |
| `pytest tests/test_migrations.py` | 7 passed |
| `scripts/gen_wire_types.py --check` | rc 0 |
| `scripts/wire_ratchet.py` | rc 0 - 892 unmodelled JSON routes, every count equals its baseline |
| `scripts/request_strict_ratchet.py --check` | rc 0 - 144 tolerant web-UI models |
| `scripts/wire_route_coverage.py` | rc 0 (report only) |
| `scripts/gate/lint_spec_waits.py` on the three new specs | 0 findings |
| `node scripts/unused-exports.mjs --enforce` (after adf8c3f8e) | OK - no export outside the baseline |
| `scripts/design_ratchet.py` (after adf8c3f8e) | no count above the baseline |
| frontend `tsc --noEmit -p tsconfig.tests.json` (heavy queue) | rc 0 |
| frontend unit specs `unit-tenants-inbox-2690`, `unit-resident-2690`, `unit-tenants-core-2690`, `unit-i18n-lang-packs-2443` (heavy queue, `--workers=2`) | 52 passed, 2 failed, 1 skipped (the operator-bundle check, no build present) - the two: CORE's "the tabs" pin (merge note 5) and the page row's import test (merge note 11); all ten of this row's tests passed |
| static import check of the five new backend modules (no unused imports) | clean (ruff is not installed on the PC; the lane runs it on the test server) |

**Earlier, before the merges** (green run on 45b55a58c): the 28-test file 24 passed, 4 failed (the feature naming, and three where the
activity log refused a ticket number - fixed: the activity row keeps the ticket id only); the three re-run: 3 passed.

**Test server, run 1** (`~/work/inbox2690_job.sh` in `~/work/slotc.sh`, head be68074ac):

| Step | Result |
|---|---|
| pytest, 23 files (the row's file, CORE, GATE, attacks, WA, image intake, multipart, backup, wire, request strictness, routers table, singletons, migrations, read connections, local auth, error envelope, i18n) | 1378 passed, 15 failed, 3 skipped - all 15 are the reds named in merge notes 1, 5, 9, 10 and 12; none in this row's own code |
| `gen_wire_types --check`, `wire_ratchet`, `request_strict_ratchet --check`, `wire_route_coverage` | rc 0 each |
| `tsc` app and tests | rc 0 / rc 0 |
| eslint of the row's files | rc 0 |
| unused exports | rc 1 - seven exports of this row without a caller -> fixed in adf8c3f8e (the export dropped; `updateCannedReply` removed) |
| design ratchet | rc 1 - two colour and three px literals in `tenants-inbox.ts` -> fixed in adf8c3f8e (tokens) |
| lazy tags, spec lint | rc 0 / 0 findings |
| unit specs (11 files) | 96 passed, 3 failed, 1 skipped - CORE's "the tabs" pin (note 5), the page row's import test (note 11), the English ratchet's kept-Hebrew count 877 > 876 (note 13) |
| operator build, bundle budget | rc 0 / rc 0 (entry 650.4 KB gzip) |
| operator inquiries evidence (`evidence-tenants-inbox-2690.spec.ts`, three sizes) | **15 passed** |
| category shell evidence (CORE's spec, with the inquiries tab present) | 15 passed |
| residents' bundle | rc 0 - 17.21 KB gzip (cap 40 KB) |
| residents' inquiries evidence (three sizes) | 8 passed, 1 failed - phone, offline: the browser's offline switch let the routed request through, so the item was stored before the "waiting" check -> the spec now drops the gate's calls itself while "down" (adf8c3f8e) |
| residents' page evidence (row PAGE's spec, with the inquiries tab registered) | 21 passed |
| built residents' bundle unit check | 1 passed |

**Test server, run 2** (`~/work/inbox2690_job2.sh`, on the pushed head with the fixes above and CORE ea672d19b merged; the residents' evidence three times over) - **queued, NOT_RUN at the time of writing**: submitted to `~/work/slotc.sh`, it waited behind
about twenty targeted jobs. It writes `~/work/TENANTS-INBOX-2690-result2.txt` (type check, lint of the row's files, unused exports,
design ratchet, unit specs, the operator build with `evidence-tenants-inbox-2690.spec.ts`, the residents' bundle with
`playwright.resident-inbox.config.ts --repeat-each=3`) and removes its own worktree. Until it is read, the offline phone spec after the
fix and the type check after the dropped exports are unproven; unused exports and the design ratchet after the fix were run on the PC
(above).

**NOT_RUN** (with the exact command):

* the whole backend suite - by rule never on a row branch (the train's gate runs it);
* pixel baselines - none added (the evidence specs take screenshots, no baseline);
* a real phone (Android app) - the residents' tab is checked in the browser on the phone size only.

## Decisions and open points (recommendation taken, listed for the owner)

1. Who sees an inquiry: the holders of the addressee's permission on its building; the built-in management role holds both, so the
   management also sees inquiries addressed to the committee (the change request's role table). "New" ends for everyone when one
   addressee opens it.
2. A resident's reply to an answered inquiry moves it back to "open"; a closed inquiry takes no reply (the resident opens a new one).
3. Photo files are not in the backup yet (merge note 8). Recommendation: include them with the privacy row's backup rules.
4. "Open a service ticket" carries the title and description the operator chose (prefilled from the inquiry), not the resident's
   identity or number; the ticket's place defaults to "building · unit".
5. The resident sees the ticket's number and "in handling", and "closed" when the ticket reaches a final state - not the ticket's
   inner statuses.
6. Canned replies are one list for the installation (not per building), written by `tenants.inbox` holders at the installation.
7. Photo uploads are pending for 24 hours at most (at most five per device); unused ones are removed.
