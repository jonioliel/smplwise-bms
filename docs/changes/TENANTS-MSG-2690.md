# TENANTS-MSG-2690 - messages to residents (audience, preview, delivery, read receipts, reminder)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-MSG-2690`, from `pilot/TENANTS-GATE-2690` at 46b7e8550 with `pilot/TENANTS-CORE-2690` at 6cabcee3a merged in; review-fix pass 2026-12-15 on top, after merging GATE 843427bf1 (its security fixes, 0251 changed in place), CORE 7b4c301a3 and then ea672d19b, and WA cf0c3adcf |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 8, 12 and 13; `docs/security/TENANTS_RESIDENT_GATE.md` (the residents' routes) |
| Status | **Built; the security review of 2026-12-15 is fixed (the high finding, the four medium, the eight low and one note - see "Review fixes"). Review fixes: the row's file 40 passed (red first: 16 failed); the neighbour lane of 25 files 1342 passed and 12 failed - 2 fixed here, 10 belong to rows CORE and GATE (reproduced on their branches); type checks and lint clean; the evidence and build lane waits on the test server - see "Tests".** |
| Next step | 1. the evidence and build lane on the test server (the row's queued job takes the branch head when it starts - see "Test server run"); 2. merge after rows CORE, WA and GATE; 3. row PAGE registers the residents' feed with one line (merge notes); 4. row FILE applies the read-receipt rule to the activity part (interfaces) |

## Review fixes (2026-12-15)

The independent security review of 2026-12-15 (at e83304f68) found one high, four medium and eight low points and two notes. Every
point below has a test written first and run red on the unfixed code (see "Tests"). Four owner questions were answered with the
recommended option (see "Decisions" - A to D).

| Point | What was wrong | What changed | Test (`tests/test_tenants_messages_2690.py`) |
|---|---|---|---|
| High | A reminder replaced the queued WhatsApp request of the same person in the held list: a withdrawal could no longer cancel the first request, and the person could get the message and the reminder back to back | Every request is held under its own handle id (`_PENDING[message][handle id]`), the rows being handed over are tracked (`_HANDOVER`); each request has its own number on its row (`wa_requests`, the interface reference is `<row id>:<n>`) and only the row's latest request writes its state; a reminder never goes by WhatsApp to a person whose earlier request of this message is still on its way (reason `whatsapp_pending`); a withdrawal cancels every request of the message, the reminders' included | `test_a_reminder_never_queues_over_a_whatsapp_on_its_way_and_withdraw_cancels_every_request`, `test_an_outcome_of_an_earlier_request_never_overwrites_the_latest` |
| Medium 1 | The same send request twice (a retry after a lost answer, a double press, a replay) created two messages | The preview's token is `<plan hash>.<nonce>` (a new nonce per preview); the send compares the plan part and keeps the whole token as the message's one-time send key (`tenant_messages.send_key`, unique). The same request again answers the first message (201, the same id) and sends nothing; a new preview of the same draft is a new send. The screen ignores a press while a send is under way | `test_the_same_send_request_twice_sends_once` |
| Medium 2 | The reminder preview listed the unread people by name also for a reader allowed counts only | Names only for a reader who may see receipts by name (`not_reached[].people` empty for everybody else); the send preview names nobody (decision A) | `test_previews_name_nobody_and_the_reminder_names_only_for_a_names_reader` |
| Medium 3 | The messages part of the resident file showed delivery and read times per person whatever the read-receipts setting said | The part shows those times only to a reader who may see receipts by name on that building (`messages.receipts_mode`), blank otherwise; the activity rows of reading are row FILE's to filter (interfaces) | `test_the_file_part_shows_read_times_only_to_a_names_reader` |
| Medium 4 | A reminder of an urgent message went out urgent (outside the share, to everybody with consent) for any sender | Urgent only for a sender who may send urgent (`tenants.messages.urgent`, or the committee under `messages.urgent_by`); for anybody else the reminder goes as a normal message - inside the share, by the normal channel rule | `test_a_reminder_of_an_urgent_message_is_urgent_only_for_a_holder_of_urgent` |
| Low 1 | The compose answer carried the canned messages to any signed-in user | Templates only for a caller who may send somewhere; such a caller still gets 200 with fixed values only, so the screen keeps its "no building" state | `test_compose_carries_no_templates_for_a_caller_who_may_send_nowhere` |
| Low 2 | The send preview named unreachable residents and the reason | Counts per reason only (decision A, CR 8.1 as written) | `test_preview_counts_channels_and_who_will_not_get_it` (adjusted), `test_previews_name_nobody_...` |
| Low 3 | A withdrawal while the WhatsApp requests were being handed over missed the later ones | The hand-over reads the message state before it starts (nothing handed over after a withdrawal) and again when it ends (cancel everything when it is no longer `sent`) | `test_a_withdraw_during_the_hand_over_cancels_the_rest` |
| Low 4 | A person reached by WhatsApp only got every reminder by WhatsApp | At most two WhatsApp requests per person per message - the message and one reminder (decision B); after that the reminder preview says `whatsapp_limit` | `test_whatsapp_only_residents_get_at_most_two_whatsapp_messages_and_a_fourth_reminder_is_refused` (also the fourth reminder: 409 `tenants_remind_limit`) |
| Low 5 | A committee holder kept reading the building's messages after sending was taken away | The sent messages are read by whoever may send to the building (the committee rule included) or holds `tenants.receipts` there (decision C) | `test_a_committee_holder_without_sending_reads_only_with_the_receipts_permission` |
| Low 6 | A withdrawn message still worked as the residents' paging cursor | The cursor must be a `sent` message: a withdrawn id answers the uniform 404 | `test_a_withdrawn_message_is_not_a_paging_cursor` |
| Low 7 | An error while handing a request over, after the commit, answered 500 for a message that was sent | The error is caught per request; that row ends `not_sent` with the closed reason `interrupted`; the answer is the sent message (201) | `test_a_failing_hand_over_still_answers_sent` |
| Low 8 | Counts over a one-person audience are a receipt by name | Below three people a counts-only reader sees `receipts: "small"`: no delivered / read counts and no reminder (409 `tenants_receipts_small`); a names reader is not affected (decision D) | `test_read_counts_are_hidden_below_three_people_for_a_counts_reader` |
| Note 2 | The audit row of a send did not say whether the sender declared the message as publishing | `tenants.message.sent` carries `publishing` (and `tenants.message.reminded` carries `urgent`) | `test_the_send_audit_row_carries_the_publishing_flag` |
| Neighbour lane | The residents' gate routes imported the operator-side service `messages`, outside the gate's import allow-list (found by the neighbour lane, not by the review) | The resident's side moved to the gate service module `gate_message_store.py` (unchanged functions) | `test_tenants_gate_attacks_2690.py::test_gate_modules_import_allow_list` (failed in the lane, passes) |
| Neighbour lane | Row CORE's registry test expected no resident-file part and no gate router, and this row registers both | The two lines accept the rows merged so far (merge notes) | `test_tenants_core_2690.py::test_the_registries_exist_and_are_empty` (failed in the lane, passes) |

Not changed, recorded:

- Note 1 (a card reused for a new resident shows the building messages it received before): not code - operator guidance "a new
  resident is a new card".
- Templates are installation-wide (one building's committee reads another building's canned messages through compose; any holder of
  `tenants.manage` somewhere may delete or fill the list of 200); `GET /tenants/messages/templates` answers any holder of
  `tenants.messages.send` somewhere, a committee holder whose sending was taken away included. By design today; per-building
  templates would be a later change.
- The activity rows `message.delivered` / `message.read` are written whatever the setting says (they are the record); who may see
  them in the resident file is row FILE's part (interfaces).
- Held WhatsApp requests live in the one server process (as before): after a restart this row no longer holds them, so a reminder
  may go by WhatsApp to a row still marked `queued` (still at most two requests per person).
- The in-app reminder is a mark on the resident's message (`reminded_at`), not a second delivery, so it is not held back for a
  resident who has not fetched the message yet (the "not before the message" rule is enforced for WhatsApp, where it sends).
- A reminder whose preview reaches nobody (every unread person blocked) is refused by the screen (no confirm button, a "nobody"
  line); the server still accepts it and counts it against the three.
- The residents' overall WhatsApp ceiling: waits for the WhatsApp row's fix (interfaces, decisions 5).
- The screen's double-press guard has no automatic test of its own; the server's one-time send key is the protection and is tested.

## What changed

### Server (`smplwise_vms/backend/smplwise/`)

- `migrations/0245_tenants_messages.sql`: `tenant_messages` (the message, its channels, the preview's counts and plan hash at send
  time, the one-time send key `send_key` - unique, state sent / withdrawn), `tenant_message_recipients` (one row per card, **fixed at
  send time**: the channel - app, WhatsApp or none - the reason it is not reached, app seen / read, the WhatsApp state and reason of the
  row's latest request, `wa_requests` = how many WhatsApp requests it was given, reminders) and `tenant_message_templates`.
- `services/tenants/audience.py`: the ready rules (`all`, `owners`, `tenants`, `committee`, `business`, `without_app`) over one
  building, narrowed to floors and units picked on the building picture. A floor or unit id of another building answers 404.
- `services/tenants/delivery.py`: the channel plan per card - the app always for a paired card; WhatsApp per the setting
  `messages.whatsapp`, the per-message switch, the consent (`marketing_consent` for a publishing message) and the mapping;
  who is not reached and why (`no_phone`, `no_consent`, `marketing_consent`, `whatsapp_off`, `whatsapp_unavailable`); the board
  items (the notices module on, the boards of that building only - enabled, not deleted); the WhatsApp estimate from
  `wa.estimate` (count, minutes, the share, urgent, a `late` flag when no time can be estimated or it is over a day); the
  preview token `<plan hash>.<nonce>` (the plan hash covers the building, the rule, the content, every card with its channel and
  the boards; the nonce makes each preview's token a one-time send key - review fix M1).
- `services/tenants/messages.py`: the store. Send writes the message and its recipients in one write transaction after it
  recomputes the preview (a different token answers 409 with the new preview); WhatsApp goes out **after the commit**, through
  `wa.send_message` only, and each outcome is written to its recipient row in its own transaction. Withdraw drops the message
  from the residents' feed, archives the board notice and cancels queued WhatsApp. The reminder goes to live cards that did not
  read, under the same channel rules, at most three times. The residents' feed and the read mark (a first read also
  records the delivery when the feed was never fetched) moved to `gate_message_store.py` in the review-fix pass (below). Here
  also: the templates and the residents' file part (`messages`).
- `services/tenants/gate_messages.py`: the residents' gate routes - `GET /api/messages`, `GET /api/messages/before/{id}` (the
  cursor is a path segment: the gate refuses query strings), `POST /api/messages/{id}/read` (idempotent by `client_request_id`).
  A resident sees only messages sent to his own cards; any other id answers the uniform 404.
- `services/tenants/gate_message_store.py` (review-fix pass): the resident's side of the store - the feed, its paging position,
  delivered and read marks - a gate service module, so the gate routes import only what the gate's import allow-list names
  (security document, boundary 2; `test_gate_modules_import_allow_list`), as row INBOX does with `gate_inquiry_store.py`. It was
  inside `messages.py` (the operator side) before; the functions did not change.
- `routers/tenants_messages.py` + `wire/tenants_messages.py`: `compose`, `preview`, `send` (201), the sent list and detail,
  `withdraw`, `remind/preview`, `remind`, templates list / create / delete. A message to a building needs
  `tenants.messages.send` for that building (urgent: `tenants.messages.urgent`, or the committee when the building's
  `urgent_by` allows it); a building-scoped user can neither preview nor send to another building, nor read its messages. The
  sent detail counts per channel and per WhatsApp state with the refusal reasons, and names per the `receipts` setting (names /
  counts / small - under three people for a counts reader / none). No phone number in any answer. Audit: `tenants.message.sent` / `withdrawn` / `reminded`,
  `tenants.message_template.created` / `deleted`; residents' activity rows are content-free (the message id under `msg`).

### Operator screen (`frontend/src/tenants/tenants-messages.ts`)

- Three panels - who (a ready rule; floors and units on the building picture, eight floors a page), what (a template, the
  subject and the body, urgent when allowed, the board and its days, WhatsApp per message) and who gets it (the server's
  preview: people, in the app, by WhatsApp, on the board, who will not get it and why, the WhatsApp count and the estimated
  time, a warning when it may be late). Desktop: side by side; tablet and phone: one step at a time. No page scroll.
- The send needs a second press ("yes, send to N") and carries the preview's token; a changed audience shows the new
  preview with a note and sends nothing.
- Sent messages (a dialog, eight a page): counts, every WhatsApp state, the refusal reasons in words (the residents' overall
  allowance included), names per the read-receipts setting, the reminder with its own preview and a second press, the
  withdrawal with a second press.
- Texts: `i18n/tenants-messages.ts` (Hebrew) and `i18n/lang/en/i18n/tenants-messages.ts` (English); generated wire types
  `api/generated/wire-tenants-messages.ts`; client `api/tenants-messages.ts`.

### Residents' page (`frontend/src/resident/section-messages*.ts`)

- `section-messages-feed.ts`: the feed state and the gate paths (no DOM): the newest page, the older page under it, open =
  read once with one request id per message (a retry reuses it), offline and failure states.
- `section-messages.ts` + `section-messages.css`: the drawing, built from text nodes only with the page's classes and tokens
  (no inline style, no HTML string); unread, urgent and reminder marks. It exports `MESSAGES_HOME_PART` and
  `registerMessagesSection(register)`.
- `section-messages-text.ts`: Hebrew and English side by side (the page imports nothing outside `src/resident`).

### Shared files (one line each, marked `TENANTS-MSG-2690`)

| File | Line |
|---|---|
| `smplwise_vms/backend/smplwise/routers/__init__.py` | `Mount("tenants_messages", "tenants"),` after `tenants_devices` |
| `scripts/gen_wire_types.py` | `"TenantsMessages": ("wire-tenants-messages.ts", ("tenants_messages",)),` in `FAMILIES_E` |
| `frontend/src/i18n/lang/en.ts` | the import of the en pack and its `'i18n/tenants-messages'` entry |
| `frontend/src/tenants/shell.ts` | `messages: { tag: 'tenants-messages', load: () => import('./tenants-messages') },` in `TENANTS_SCREENS` |
| `scripts/i18n_missing_keys.mjs` | `src/resident/` counts as a public page - **the identical change of row PAGE** (d13ad8757), so the two merge as one |

`gate_messages` was already listed in `registry.GATE_ROUTER_MODULES` by row GATE.

Review-fix pass: `smplwise_vms/backend/tests/test_tenants_core_2690.py` (row CORE's test), `test_the_registries_exist_and_are_empty`
- the two lines that expected no resident-file part and no gate router now accept the parts and gate modules of the rows merged so
far (each part once, from `registry.FILE_PART_IDS`; at most `GATE_ROUTER_MODULES` routers). Rows INBOX and PAY register parts too
and still carry the old lines: **the same two lines on those branches** merge as one.

### Tests

| Check | Where | Result |
|---|---|---|
| `tests/test_tenants_messages_2690.py` written first, before any product code (0a84bfc17) | PC | first run: 25 failed, 1 passed; the passing test (another building's id) was made stricter (a valid preview first) -> **26 failed** |
| `tests/test_tenants_messages_2690.py` on the built row | PC | **26 passed**, exit 0 |
| `tests/unit-tenants-messages-2690.spec.ts` (the residents' feed, its words, the contract with the page) | PC | **7 passed** (written with the code: no red run) |
| `node scripts/unused-exports.mjs --enforce` | PC | OK, no export outside the baseline |
| `node scripts/i18n_missing_keys.mjs --json` | PC | `i18n/tenants-messages`: 147 keys, 0 missing, 0 gap, 0 placeholder; app hard-coded Hebrew 0 |
| `scripts/gen_wire_types.py --check`; `scripts/wire_ratchet.py` | PC | both exit 0 (892 unmodelled routes = baseline) |
| eslint on the row's src files | PC | 0 errors (the two spec files are outside the lint config) |
| `scripts/design_ratchet.py`; `scripts/gate/lint_spec_waits.py` on the two specs | PC | no count above baseline; 0 findings |
| neighbour lane (27 backend files), type check, unit guards, build, evidence (3 projects) | test server | queued, see "Test server run" |

The evidence spec `tests/evidence-tenants-messages-2690.spec.ts` covers: the audience of a floor and a unit, the template,
the preview's counts and the reason, no phone number on the screen, the second press and the send with the token, a changed
audience (409 with the new preview, nothing sent), the sent detail (counts, the refusal reason in words, names, the reminder,
the withdrawal), and the residents' feed drawn from its own module in a blank page (marks, open = read once, the older page).

#### Review-fix pass (2026-12-15)

| Check | Where | Result |
|---|---|---|
| `tests/test_tenants_messages_2690.py` on the merged base before any fix (GATE 843427bf1, CORE 7b4c301a3, WA cf0c3adcf merged; f42974596) | PC | 26 passed |
| **Red first**: the 14 new tests and the 2 adjusted expectations (4e7f6d2d7, tests only) against the unfixed code | PC | **16 failed** of 16 selected (compose templates, the paging cursor 200 instead of 404, a hand-over error raised, held requests left after a withdrawal, no `publishing` in the audit row, ...) |
| `tests/test_tenants_messages_2690.py` with the fixes (675bd9634) | PC | **40 passed**, exit 0 |
| `tests/test_singletons_registered.py` (the new module-level state is registered) | PC | 4 passed, exit 0 |
| Neighbour lane at 675bd9634, 25 files: `test_tenants_core_2690`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_wa_2690`, `test_wire_routers_e_2480`, `test_wire_ratchet_2480`, `test_wire_drift_2550`, `test_wire_route_coverage_2460`, `test_wire_notices_2470`, `test_routers_table_2440`, `test_migrations`, `test_get_routes_read_conn`, `test_local_auth_inventory`, `test_building_reach_round14`, `test_error_envelope_step0_2500`, `test_error_envelope_family2_2500`, `test_error_envelope_family45_2520`, `test_gate_always_run`, `test_capabilities`, `test_i18n_backend_2490` / `b` / `c`, `test_notices_106`, `test_notices_perm_295`, `test_notices_security_295` | PC (limiter, 57 min) | 1342 passed, **12 failed**: 2 from this row, fixed in 159f691bb (CORE's registry test; the gate import allow-list - "Review fixes"); 10 not from this row, each reproduced on that row's own code (below) |
| - `test_get_routes_read_conn`: `test_converted_get_answers_while_the_write_lock_is_held` x4 (`GET /tenants/summary`, `.../structure`, `.../units/{id}/cards`, `.../cards/{id}`: "the request opened no labelled request connection") | PC, on a clean checkout of `pilot/TENANTS-CORE-2690` at ea672d19b (removed afterwards) | the same 4 failed there: row CORE's |
| - `test_gate_always_run::test_every_package_scanner_is_listed_or_reviewed` (`test_tenants_core_2690.py`, `test_tenants_gate_attacks_2690.py` walk the package and are not on `tests/gate_always_run.json`) | same CORE checkout | failed there with `test_tenants_core_2690.py`; GATE's attacks file adds the second name: rows CORE and GATE (one line each in the shared list) |
| - `test_wire_routers_e_2480` x4 (`ModuleNotFoundError: smplwise.wire.tenants_devices`) and `test_get_routes_read_conn::test_get_routes_on_the_write_connection_are_allow_listed` (`GET .../gate-link`) | `pilot/TENANTS-GATE-2690` at 843427bf1 has the same files (router `tenants_devices`, models in `wire/tenants_gate.py`, no allow-list line) | row GATE's (merge note 3) |
| After the neighbour fixes (159f691bb), each file alone: `test_tenants_messages_2690` / `test_tenants_gate_2690` / `test_tenants_gate_attacks_2690` / `test_tenants_core_2690` | PC | 40 / 43 / 59 / 40 passed, each exit 0 |
| After merging CORE ea672d19b (aea1cff6a), each file alone: `test_tenants_core_2690` / `test_tenants_messages_2690` | PC | 43 / 40 passed, each exit 0 |
| ruff (rule set F, as the backend lint lane) on `messages.py`, `delivery.py`, `gate_messages.py`, `gate_message_store.py`, `routers/tenants_messages.py`, `wire/tenants_messages.py` | the test server's ruff, the files streamed on stdin (no checkout) | all checks passed |
| `scripts/gen_wire_types.py --check`; `scripts/wire_ratchet.py` | PC, before and after the CORE merge | exit 0; 892 = baseline |
| Type check (`tsc --noEmit`) of the app (`tsconfig.json`) | PC (limiter), at 675bd9634 | exit 0, no finding |
| Type check of the tests (`tsconfig.tests.json`) | PC (limiter), finished after the CORE merge | exit 0, no finding |
| Type check of the app on the merged tree (aea1cff6a) | PC (limiter) | queued behind other agents' jobs - NOT_RUN when this note was written (the app check at 675bd9634 and the tests check after the merge are clean; the merge brought only row CORE's own screen and text changes) |
| eslint (`--pass-on-unpruned-suppressions`) on the screen, both catalogues, the generated wire file, and CORE's merged screen files | PC | 0 errors (the evidence spec is outside the lint configuration) |
| `scripts/i18n_missing_keys.mjs --json` | PC, after the CORE merge | `i18n/tenants-messages` 151 keys, 0 missing / gap / placeholder; hard-coded Hebrew 0 |
| Unit specs (`playwright.unit.config.ts`, `--workers=2`): `unit-tenants-messages-2690`, `unit-i18n-lang-packs-2443`, `unit-i18n-en-ratchet-2490` | PC (limiter) | 22 passed, 1 failed: the en ratchet's "Hebrew kept on purpose ... does not grow" counts 877 against `docs/i18n/EN_RATCHET.json` 876. Not from this pass: no file that holds kept literals changed since e83304f68; the files that did change since the ratchet was set (`api/incidents.ts`, `api/messaging-policy.ts`, `api/nvr-settings.ts`, `screens/insights-settings.ts`, `screens/investigate-incidents.ts`) came with the base. The ratchet was not raised here |
| `scripts/gate/lint_spec_waits.py` on the evidence spec; `scripts/design_ratchet.py`; `frontend/scripts/unused-exports.mjs --enforce` | PC | 0 findings; no count above baseline; OK |

#### Test server run

NOT_RUN yet: the job `~/work/msg2690_job.sh` (targeted files only: the row's file and 26 neighbours, the wire checks, type check,
lint, unit guards, build, the evidence on desktop, tablet and phone) still waits in `~/work/slotc.sh` (at the review-fix pass about
twenty targeted jobs waited for the one lane open beside a WisKey run). It takes the branch head when it starts - the first line of
`~/work/TENANTS-MSG-2690-result.txt` names the head it tested - and writes the evidence screenshots, the two new screen states
(`remind-miss-*.png`, `small-*.png`) included.

### NOT_RUN

- The residents' feed inside the real residents' page (row PAGE is not on this branch; the feed is drawn from its own module
  in the evidence spec). Runs after the merge with PAGE: `npx playwright test -c playwright.resident.config.ts`.
- The evidence spec (`tests/evidence-tenants-messages-2690.spec.ts`: desktop, tablet, phone; the two new states included) and the build (`vite build`): not run in the review-fix pass - they are in the row's queued test-server job (below). The full backend suite: the release gate's job.
- Pixel baselines: none added by this row.
- A real WhatsApp send: tests use `tests/tenants_wa_fake.py` only (by design).

## Interfaces later rows use

- Residents' page (PAGE): `MESSAGES_HOME_PART` (`id: 'messages'`, `order: 10`, `feature: 'messages'`, `render(ctx)`), the shape of
  the page's `HomePart`; `registerMessagesSection(register)`.
- WhatsApp ceiling (the WhatsApp row's review fix, on `pilot/TENANTS-WAFIX-2690` at 6dee9d528, not yet on `pilot/TENANTS-WA-2690`):
  `delivery.build` takes the estimate from `wa.estimate` - the one place; the fix computes the residents' ceiling inside
  `wa.estimate` with the same signature, so the preview's minutes and its `late` warning follow the ceiling with no change in this
  row. Until then the warning stays as written; refusals for the allowance already show in the sent detail as their own reason.
- The WhatsApp interface as this row uses it: `wa.send_message(db, card_id=, text=, ref=, urgent=, publishing=, on_outcome=)`,
  `Handle.id`, `Handle.done()`, `Handle.cancel()`, `Outcome.handle_id`, `Outcome.ref`; the reference is `<recipient row id>:<n>`
  (allowed by `wa.REF_RE`). The WhatsApp row's fix keeps all of these.
- Resident file (FILE) and privacy (PRIVACY): the residents' file part `messages` (`registry.FilePart`), rows per card the viewer may
  see, delivery / read times only for a names reader. **For the activity part:** the actions in `messages.RECEIPT_ACTIONS`
  (`message.delivered`, `message.read`) are read receipts - show them only when `messages.receipts_mode(viewer, building_id) ==
  "names"` (the same rule as the sent message's screen and this part). Retention of messages is not implemented here (the janitor
  is out of scope).
- Inquiries / payments (INBOX / PAY): the same pattern for the residents' routes (`gate_rules`, `write_once`, the uniform 404).

## Merge notes

1. Merge after CORE, WA and GATE (this branch contains GATE 843427bf1, CORE ea672d19b and WA cf0c3adcf - item 5).
2. With PAGE: add one line to `frontend/src/resident/sections.ts` -
   `import { registerHomePart } from './registry'; import { registerMessagesSection } from './section-messages'; registerMessagesSection(registerHomePart);`
   (or the same as a side-effect import if PAGE prefers `import './section-messages';` with the call inside the module). The
   feed then replaces the page's empty home (order 10 = content). `scripts/i18n_missing_keys.mjs` carries the identical change
   on both branches.
3. `smplwise/wire/tenants_messages.py` follows the E-block naming (`smplwise.wire.<router module>`). Note: GATE's router
   `tenants_devices` has its models in `wire/tenants_gate.py`; if the E-block guard asks for `wire/tenants_devices.py`, that is
   GATE's line, not this row's. **Confirmed by the neighbour lane of the review-fix pass** (GATE's own lanes did not run these
   files): `test_wire_routers_e_2480.py` fails 4 tests on `ModuleNotFoundError: smplwise.wire.tenants_devices` (`test_the_block`
   and the three `[tenants_devices]` cases; the `[tenants_messages]` cases pass), and `test_get_routes_read_conn.py` fails on
   `GET /api/v1/tenants/buildings/{building_id}/gate-link` (takes the write connection, not in `tests/get_write_allowlist_*.txt`).
   Both come from GATE 843427bf1 and are left to row GATE (its router, its allow-list line). Also for GATE: `gate_app` pairs
   `GATE_ROUTER_MODULES` with `gate_routers()` by position (`zip`), while `gate_routers()` skips the modules not merged yet - on a
   tree where an earlier module is missing, a router gets another module's feature word. Not reached on this branch
   (`gate_messages` is first).
4. The migration number 0252 is provisional (header), like 0250 / 0251. It was changed in place in the review-fix pass (new columns
   `tenant_messages.send_key` with a unique partial index, `tenant_message_recipients.wa_requests`): a database that ran the earlier
   0252 lacks them - do not keep a row build's database (as for 0250 / 0251).
5. This branch contains GATE 843427bf1, CORE ea672d19b and WA cf0c3adcf (merged without conflicts; the generated wire files were
   checked with `gen_wire_types.py --check`). WA did not yet contain its review fix (the residents' ceiling): nothing to wire here when
   it lands (interfaces).
6. Shared files in this pass: the two lines of row CORE's registry test (above, "Shared files"); otherwise the row's own files and
   the generated `wire-tenants-messages.ts`.
7. For row CORE (reproduced on `pilot/TENANTS-CORE-2690` at ea672d19b, not changed here): `test_get_routes_read_conn.py`
   `test_converted_get_answers_while_the_write_lock_is_held` fails for `GET /tenants/summary`, `.../buildings/{id}/structure`,
   `.../units/{id}/cards` and `.../cards/{id}` ("the request opened no labelled request connection"), and
   `test_gate_always_run.py::test_every_package_scanner_is_listed_or_reviewed` asks for `test_tenants_core_2690.py` in
   `tests/gate_always_run.json` (with GATE merged, also `test_tenants_gate_attacks_2690.py` - row GATE's line).

## Decisions and open points (recommendation first)

1. The board channel needs only the send permission for the building (recommended), not also the notices permission - the
   notice is created on behalf of the message and archived with it.
2. A board with no building (site-wide) is not used for a building's message (recommended: a message belongs to one
   building); the alternative is to add site boards when the site has one building.
3. Retention of messages and recipient rows: not implemented in this row (recommended: the privacy row's janitor).
4. The templates have server routes (list / create / delete) but no management screen yet (recommended: a small list in the
   settings page later); the compose answer carries the templates.
5. The preview's WhatsApp estimate does not yet know the residents' overall ceiling: it will through `wa.estimate` when the
   WhatsApp row's fix lands (no change here, see interfaces); until then the sent detail shows every refusal for the allowance by its
   own reason.

Owner questions of the review-fix pass (the recommended option was built; open for the owner to change):

A. The send preview shows counts only - who will not get it, per reason, no names (as in the design). **Built.** Alternative: names
   for a holder of `tenants.view`.
B. A resident who gets messages by WhatsApp only gets reminders too, but at most two WhatsApp messages per message (the message and
   one reminder). **Built.** Alternatives: no WhatsApp reminder at all; or every reminder.
C. A committee member whose sending was taken away keeps reading the building's messages only with the separate read permission
   (`tenants.receipts`). **Built.** Alternative: keep reading (they are residents and received the messages).
D. For an audience of fewer than three people the read counts are hidden from a counts-only reader (and so is the reminder, whose
   own counts would show who did not read). **Built.** Alternatives: another threshold; or no threshold.
