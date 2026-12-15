# TENANTS-INBOX-2690 - residents' inquiries (Tenant Relations wave 4)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-INBOX-2690`, from `pilot/TENANTS-GATE-2690` at 46b7e8550; `pilot/TENANTS-CORE-2690` (6cabcee3a, then its review fixes 7b4c301a3) and `pilot/TENANTS-PAGE-2690` (ceb64fce1 with the section registry of the residents' page, then d9aa345f0) are merged in |
| Design | `docs/changes/CR-TENANTS-2690.md` (sections 5.4, 7, 8.1, 8.2, 13 "Inquiries") and `docs/security/TENANTS_RESIDENT_GATE.md` (T8, T10, T17, T18, T20) |
| Status | **Built: server, the operator inbox tab and the residents' tab.** See "Tests" for what ran on the PC and what is NOT_RUN |
| Next step | 1. the gate row fixes the feature naming of plug-in routers (merge note 1) - until then the residents' tab is hidden on a real gate; 2. the page row lets a section keep its own request id (merge note 2) - until then an offline item that lost its answer can be sent twice; 3. the browser lanes on the test server; 4. the migration renumbers with the train |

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
  `frontend/tests/evidence-resident-inquiries-2690.spec.ts` + `frontend/playwright.resident-inbox.config.ts` (built residents' bundle,
  in-memory gate, three sizes, he/en).

## Interfaces for other rows

| For | Interface |
|---|---|
| MSG | `inquiries.register_reply_listener(fn)`: `fn(conn, inquiry_row, card_row_or_None)` after an operator answer is written, inside its transaction (queue, do not send; raising rolls the answer back). Not used here: the answer reaches the app by itself |
| FILE | resident-file part `inquiries`: `count(conn, viewer, card_id)` and `page(conn, viewer, card_id, cursor, size)` -> rows `{id, at, subject, addressed_to, state, ticket}`; only what the viewer may see |
| PRIVACY | `gate_inquiry_store.delete_inquiry(conn, data_dir, inquiry_id)` removes an inquiry, its messages and its photo files (the retention pass and erasure call it); retention setting `retention.inquiries_months` (CORE) |
| PAGE | the residents' tab registers through `registerSection` (feature `inquiries`, order 30) |
| the train | `/api/me` `features` lists `inquiries` once the gate's naming is fixed (merge note 1) |

## Merge notes

1. **Gate (bug found, not edited here):** `gate_app.build_inner` names a plug-in router by `zip(registry.GATE_ROUTER_MODULES,
   registry.gate_routers())`, but `gate_routers()` skips modules not merged yet - so with `gate_messages` absent the inquiries router is
   reported as feature `messages` and the residents' page hides the inquiries tab. Recommended one-line fix in `build_inner`:
   `features.append(getattr(router, "gate_feature", None) or name.removeprefix("gate_"))` (this row sets `router.gate_feature =
   "inquiries"`), or let `gate_routers()` return the module name with the router. `test_gate_routes_exist_only_while_the_gate_is_on`
   is red on this branch until then.
2. **Page (interface, not edited here):** `GateClient.write()` builds `{...body, client_request_id: id}`, so a section cannot keep its
   own request id across retries; an offline item whose answer was lost would be stored twice. Recommended one-line change:
   `client_request_id: typeof body.client_request_id === 'string' ? body.client_request_id : id`. The residents' tab already passes its
   id (`sendBody`). The section api has no upload and no binary read either, so the residents' tab neither attaches nor shows a photo
   yet (the gate routes exist and are tested); an `upload(path, file, fields)` / `blob(path)` door would close that.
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
6. **Migration 0253** is in the reserved block: the contiguity tests are red on row branches until the train renumbers.
7. One-line additions to shared files: `routers/__init__.py` (mount `tenants_inquiries`), `scripts/gen_wire_types.py` (family
   `TenantsInquiries`), `services/tenants/backup_lists.py` (`tenant_inquiry_canned` next to the row's three tables),
   `tests/singletons_constant_tables.txt` (`inquiries._REPLY_LISTENERS`), `frontend/src/tenants/shell.ts` (`TENANTS_SCREENS`),
   `frontend/src/resident/sections.ts` (one import).
8. Photo files: the tables travel in the project backup (`backup_lists.py`); the files under `<data>/tenants/inquiries/` do not yet -
   `backup.py` `FILE_COLUMNS` / `RESTORABLE_ROOTS` are shared and left to the privacy row's backup rules (open question 3).

## Tests

RESULTS_PLACEHOLDER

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
