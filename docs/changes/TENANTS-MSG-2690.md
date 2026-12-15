# TENANTS-MSG-2690 - messages to residents (audience, preview, delivery, read receipts, reminder)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-MSG-2690`, from `pilot/TENANTS-GATE-2690` at 46b7e8550 with `pilot/TENANTS-CORE-2690` at 6cabcee3a merged in |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 8, 12 and 13; `docs/security/TENANTS_RESIDENT_GATE.md` (the residents' routes) |
| Status | **Built. The row's backend file is green on the PC (26 passed); the residents' feed unit spec is green on the PC (7 passed). The neighbour lane, type check, lint and the evidence run on the test server - see "Tests".** |
| Next step | 1. merge after rows CORE, WA and GATE; 2. row PAGE registers the residents' feed with one line (merge notes); 3. when the residents' overall WhatsApp ceiling lands, feed it to the preview's estimate (interfaces) |

## What changed

### Server (`smplwise_vms/backend/smplwise/`)

- `migrations/0252_tenants_messages.sql`: `tenant_messages` (the message, its channels, the preview's counts and token at send
  time, state sent / withdrawn), `tenant_message_recipients` (one row per card, **fixed at send time**: the channel - app, WhatsApp
  or none - the reason it is not reached, app seen / read, the WhatsApp state and reason, reminders) and `tenant_message_templates`.
- `services/tenants/audience.py`: the ready rules (`all`, `owners`, `tenants`, `committee`, `business`, `without_app`) over one
  building, narrowed to floors and units picked on the building picture. A floor or unit id of another building answers 404.
- `services/tenants/delivery.py`: the channel plan per card - the app always for a paired card; WhatsApp per the setting
  `messages.whatsapp`, the per-message switch, the consent (`marketing_consent` for a publishing message) and the mapping;
  who is not reached and why (`no_phone`, `no_consent`, `marketing_consent`, `whatsapp_off`, `whatsapp_unavailable`); the board
  items (the notices module on, the boards of that building only - enabled, not deleted); the WhatsApp estimate from
  `wa.estimate` (count, minutes, the share, urgent, a `late` flag when no time can be estimated or it is over a day); the
  preview token (a hash of the building, the rule, the content, every card with its channel and the boards).
- `services/tenants/messages.py`: the store. Send writes the message and its recipients in one write transaction after it
  recomputes the preview (a different token answers 409 with the new preview); WhatsApp goes out **after the commit**, through
  `wa.send_message` only, and each outcome is written to its recipient row in its own transaction. Withdraw drops the message
  from the residents' feed, archives the board notice and cancels queued WhatsApp. The reminder goes to live cards that did not
  read, under the same channel rules, at most three times. The residents' feed, the read mark (a first read also records the
  delivery when the feed was never fetched), the templates and the residents' file part (`messages`).
- `services/tenants/gate_messages.py`: the residents' gate routes - `GET /api/messages`, `GET /api/messages/before/{id}` (the
  cursor is a path segment: the gate refuses query strings), `POST /api/messages/{id}/read` (idempotent by `client_request_id`).
  A resident sees only messages sent to his own cards; any other id answers the uniform 404.
- `routers/tenants_messages.py` + `wire/tenants_messages.py`: `compose`, `preview`, `send` (201), the sent list and detail,
  `withdraw`, `remind/preview`, `remind`, templates list / create / delete. A message to a building needs
  `tenants.messages.send` for that building (urgent: `tenants.messages.urgent`, or the committee when the building's
  `urgent_by` allows it); a building-scoped user can neither preview nor send to another building, nor read its messages. The
  sent detail counts per channel and per WhatsApp state with the refusal reasons, and names per the `receipts` setting (names /
  counts / none). No phone number in any answer. Audit: `tenants.message.sent` / `withdrawn` / `reminded`,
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

#### Test server run

NOT_RUN yet: the job `~/work/msg2690_job.sh` (targeted files only) waits in `~/work/slotc.sh`, which starts only when no WisKey run is active; it takes the branch head when it starts and writes `~/work/TENANTS-MSG-2690-result.txt`.

### NOT_RUN

- The residents' feed inside the real residents' page (row PAGE is not on this branch; the feed is drawn from its own module
  in the evidence spec). Runs after the merge with PAGE: `npx playwright test -c playwright.resident.config.ts`.
- Type check (`tsc`) of the app and the tests, the neighbour backend lane and the evidence spec: queued on the test server (above), not run yet.
- Pixel baselines: none added by this row.
- A real WhatsApp send: tests use `tests/tenants_wa_fake.py` only (by design).

## Interfaces later rows use

- Residents' page (PAGE): `MESSAGES_HOME_PART` (`id: 'messages'`, `order: 10`, `feature: 'messages'`, `render(ctx)`), the shape of
  the page's `HomePart`; `registerMessagesSection(register)`.
- WhatsApp ceiling (the separate review fix): `delivery.build` takes the estimate from `wa.estimate`; when `wa` can say how many
  residents' messages the overall allowance still allows, set `late` (or a new count) there and the preview shows the warning
  that is already written. Refusals for the allowance already show in the sent detail as their own reason.
- Privacy (PRIVACY): the residents' file part `messages` (`registry.FilePart`), rows per card the viewer may see; retention of
  messages is not implemented here (the janitor is out of scope).
- Inquiries / payments (INBOX / PAY): the same pattern for the residents' routes (`gate_rules`, `write_once`, the uniform 404).

## Merge notes

1. Merge after CORE, WA and GATE (this branch contains GATE 46b7e8550 and CORE 6cabcee3a).
2. With PAGE: add one line to `frontend/src/resident/sections.ts` -
   `import { registerHomePart } from './registry'; import { registerMessagesSection } from './section-messages'; registerMessagesSection(registerHomePart);`
   (or the same as a side-effect import if PAGE prefers `import './section-messages';` with the call inside the module). The
   feed then replaces the page's empty home (order 10 = content). `scripts/i18n_missing_keys.mjs` carries the identical change
   on both branches.
3. `smplwise/wire/tenants_messages.py` follows the E-block naming (`smplwise.wire.<router module>`). Note: GATE's router
   `tenants_devices` has its models in `wire/tenants_gate.py`; if the E-block guard asks for `wire/tenants_devices.py`, that is
   GATE's line, not this row's.
4. The migration number 0252 is provisional (header), like 0250 / 0251.

## Decisions and open points (recommendation first)

1. The board channel needs only the send permission for the building (recommended), not also the notices permission - the
   notice is created on behalf of the message and archived with it.
2. A board with no building (site-wide) is not used for a building's message (recommended: a message belongs to one
   building); the alternative is to add site boards when the site has one building.
3. Retention of messages and recipient rows: not implemented in this row (recommended: the privacy row's janitor).
4. The templates have server routes (list / create / delete) but no management screen yet (recommended: a small list in the
   settings page later); the compose answer carries the templates.
5. The preview's WhatsApp estimate does not yet know the residents' overall ceiling (recommended: wire it when that fix lands,
   see interfaces); until then the sent detail shows every refusal for the allowance by its own reason.
