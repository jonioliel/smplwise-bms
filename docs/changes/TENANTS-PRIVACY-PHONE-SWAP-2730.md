# TENANTS-PRIVACY-PHONE-SWAP-2730 and TENANTS-PRIVACY-LOG-BUILDING-2730 - the watch week after a number change; a request's log rows follow the card

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-PHONE-SWAP-2730`, from `origin/release/2720-all` (`bc0652bb2`; the train already holds TENANTS-PRIVACY-BEHALF-HARDEN-2720, which this row builds on) |
| Rows | **TENANTS-PRIVACY-PHONE-SWAP-2730** (the review of a number swap by a manager, 18.12; its recommendations 1a-4a, the owner did not answer the questions so the recommendations hold - lead's prompt 18.12) and **TENANTS-PRIVACY-LOG-BUILDING-2730** (finding L2 of the review of the departed tenant's copy, F6, 18.12). One change note for both, as the lead asked. |
| Status | **Built and pushed for the 2.73 train.** Red first (`d8603551a`: 24 tests, 19 failed and 5 guards passed against the base with the 0254 migration in place), then the fix (`77eadacd3`, `59beadf05`; the runs below were made on `59beadf05`, the commit after it changes only comments, docstrings and this note). On the PC: the privacy files and their neighbours in one run - 772 tests, 771 passed, 1 skipped, 0 failed; the frontend checks green (section Tests). Playwright evidence and pictures: NOT_RUN (the server was busy with a full gate until about 21:30). |
| Migration | **0254** `smplwise_vms/backend/smplwise/migrations/0254_tenants_number_watch.sql` - four columns on `tenant_cards` (below). The number is the next free one on the branch's base; **the final number is set at the merge** (if another row of the train takes 0254, rename the file; nothing else names the number). |
| Next step | 1. The lead merges the branch into the 2.73 train and renumbers the migration if 0254 is taken. 2. The train's gate runs the NOT_RUN items below on the server (the exact list is in section Tests). 3. Registry: the two rows' status and evidence lines (the agent's report lists them; `management/*.json` was not edited here). |

## The finding, in short

A person with `tenants.manage` decides which number a card holds, and the residents' app session is the number. A request for a copy
or an erasure asked **from the app** needed one manager and no wait, so right after the management changed a card's number such a
request could be carried out at once - also by the person who wrote that number - without the wait, the notice and the second manager
that protect a request recorded on the resident's behalf (2.71). The new number's phone also saw the card's earlier inquiries at once.

## What changed - TENANTS-PRIVACY-PHONE-SWAP-2730

### 1a - the watch week (fixed in code: `WATCH_DAYS = 7`, `services/tenants/gate_number_watch.py`)

* `store.update_card`: when the management writes a **new** number on an existing card (a change, or a number added to a card that had
  none), the card records `phone_changed_at` (now) and `phone_changed_by` (the user id), and clears an earlier "same person"
  confirmation. The same number again (written otherwise), a removed number, a name or role change and a new card record nothing. The
  residents' import never changes the number of an existing card (it matches cards by their number), so it opens no week.
* A copy or erasure request recorded for the card while the week runs - **from the app or on the resident's behalf** - waits at least
  until the week ends: `hold_until` = the later of the behalf wait and the week's end (`gate_privacy_data.ask_one`, `privacy.record`);
  its `privacy.requested` row says `number_watch: true`.
* `privacy.fulfil`:
  * **the person who wrote the number does not carry the request out** - 409 `tenants_privacy_second_manager` with
    `details.why = number_changed` and its own text ("you recently changed the number on this card ..."), traced as
    `privacy.refused` {kind, why: number_changed, request}. Fails closed like the recorder rule: an unknown caller or writer is never
    "another manager". `_second_why(r, me)` returns `recorded` (the existing rule) or `number_changed`;
  * **a copy waits too** (before, only an erasure had a wait): 409 `tenants_privacy_on_hold` with `why: number_changed` and its own
    text; traced as `privacy.copy_held` (new action) or `privacy.erase_held` (now with `why` when it is the watch). The trace is once a
    day per person and request, as before.
* A request is "inside the watch" when it was created within the 7 days after the card's last change. That needs no new column on the
  requests: a number change withdraws every open and ready request of the card (`privacy.card_hook`, unchanged), so an open request is
  never older than the card's last change. (No column was added to `tenant_privacy_requests` on purpose: `privacy_schema.py` rebuilds
  that table for databases that ran an early text of 0253 and would drop it.)
* The management's list (`GET /tenants/privacy/requests`): each request carries `number_changed_at` (the change's time when the request
  came inside its week - also after the week, so the mark stays) and `second_why`. The screen shows "the number on the card was changed
  by the management on {date}", "waiting until {date}: the watch week after a number change", and for the writer "another manager or
  the system administrator carries it out: you recently changed the number on the card"; the prepare button is hidden while a copy waits.
* The resident's page (`section-privacy.ts`): an open request with a `hold_until` shows "not before {date}" also for the app's own
  request and for a copy (no staff name; the gate never names one).
* The resident's copy carries `phone_changed_at` and `same_person_at` (the person's dates); never `phone_changed_by` /
  `same_person_by` (staff ids: in `EXCLUDED_COLUMNS` and `NEVER_IN_A_COPY`). An erasure clears all four columns (`_CLEARED`).

### 2a - a WhatsApp notice to the previous number

* `PATCH /tenants/cards/{id}` (routers/tenants.py): when the number changed and the card had a number before,
  `privacy.number_notice(conn, before, after, actor)` decides inside the change's transaction: the previous number agreed to WhatsApp on
  this card (`wa_consent = yes` before the change) and a WhatsApp number is mapped to the residents' messages -> `whatsapp_queued`; at
  most one per card in 24 hours (`whatsapp_limited`); otherwise `none`. Logged as `privacy.notice` {kind: number, notice} - never the
  number. The job leaves **after the commit** (a FastAPI background task, like the other after-commit sends).
* `wa.send_previous` (new): one residents' message to the card's previous number - the digits and their key are handed over in memory
  only. Just before the send the queue checks that the card still holds another number (an undone change sends nothing: `withdrawn`)
  and that no live card of the previous number said no to WhatsApp (`no_consent`). Same account, budget, share and pacing as the
  residents' messages; the send ledger and the `tenants.whatsapp.send` audit row as for any message (the ledger keeps the number's key,
  never the digits); no `message.whatsapp` activity row (that is the card's own messages). The outcome is logged on the card:
  `privacy.notice` {kind: number, notice: whatsapp, outcome}.
* The text is fixed (Hebrew / English by the card's language), with no name, building or link: "The number on your card was updated.
  If you did not ask for this change, contact the management."

### 3a - the earlier inquiries and "the same person"

* `gate_inquiries`: while the week runs and nobody confirmed, an inquiry opened **before** the change is not listed for the card's
  phones, and its id answers 404 like an unknown one (read, reply, photo). Inquiries the new phone opens are seen. After the week the
  history is the card's again (residual risk 8 of the security document, updated).
* `POST /tenants/cards/{card_id}/same-person` {revision} (routers/tenants_privacy.py, `tenants.manage` on the card's building): another
  manager than the one who wrote the number - or the system administrator - confirms it is the same person; the earlier inquiries show
  again. The writer gets 409 `tenants_same_person_changer`; no running week or a second confirmation 409 `tenants_same_person_none`; a
  stale revision 409 `tenants_card_moved`; a committee member the audited 403. Logged and audited as `privacy.same_person` (new action;
  audited by the `privacy.` prefix). **It does not shorten the requests' wait** (see question 1).
* The card view of a manager (`TenantCardDetail.number_watch`: changed_at, until, changed_by_you, same_person_at; null when no week
  runs; never sent to a committee member) and a line on the card: "privacy requests watched until {date}" with "same resident" for
  another manager, "another manager confirms" for the writer, "confirmed as the same resident" after.

### 4a - the card form

The note beside a number change in the card form gains one sentence when a NEW number is typed (not for a removal): "A number change
opens 7 days of watch over privacy requests." (`opensNumberWatch` in `residents-logic.ts`).

## What changed - TENANTS-PRIVACY-LOG-BUILDING-2730

Every activity row about a privacy request is now written under the card's building **now** (`_building_of(r)` from `_LIST_SQL`'s
`card_building_id`, or `privacy.building_now(conn, card_id, fallback)`), not the building where the request was asked: the copy made
ready, the decline, the hold and refusal traces, the withdrawal by a number change or a purge, the withdrawal again after a restore, the
resident's "I did not ask for this" (`gate_privacy_data.not_requested`, the session card's building), and the outcome of the WhatsApp
notice. The building whose managers see and handle the request is the building its log rows count in.

## Storage - migration 0254

```sql
ALTER TABLE tenant_cards ADD COLUMN phone_changed_at TEXT;                 -- when the management last wrote a new number
ALTER TABLE tenant_cards ADD COLUMN phone_changed_by TEXT NOT NULL DEFAULT ''; -- who (a user id; never in a copy)
ALTER TABLE tenant_cards ADD COLUMN same_person_at TEXT;                   -- another manager confirmed the same person
ALTER TABLE tenant_cards ADD COLUMN same_person_by TEXT NOT NULL DEFAULT ''; -- who (a user id; never in a copy)
```

Times and staff ids only; an erasure clears them; a restore of an archive made before 0254 inserts the archive's columns only, so the
four columns come back empty (no week). Rollback: the columns are unused by older code; drop them with a table rebuild if ever needed.

## Wire and routes

* New route `POST /api/v1/tenants/cards/{card_id}/same-person` -> `TenantNumberWatchAnswer` {number_watch, revision}.
* `TenantPrivacyRequest` gains `second_why` (`recorded` | `number_changed` | null) and `number_changed_at`; `TenantCardDetail` gains
  `number_watch` (`TenantNumberWatch`, optional). `frontend/src/api/generated/wire-tenants*.ts` regenerated
  (`scripts/gen_wire_types.py`). The API inventory of the release grows by one route.
* New activity actions `privacy.copy_held`, `privacy.same_person`. New refusal codes `tenants_same_person_changer`,
  `tenants_same_person_none`; `tenants_privacy_second_manager` and `tenants_privacy_on_hold` carry `details.why = number_changed`.

## Tests

All on this PC, through the PC-wide heavy queue (`run_heavy.sh`), on 18.12 in the evening. Nothing ran on the test server.

| What | Result |
|---|---|
| Red tests, `tests/test_tenants_privacy_phone_swap_2730.py` at `d8603551a` (the base plus the 0254 migration) | **24 tests: 19 failed, 5 passed** - the five that passed are guards that must hold before and after (a name or role change opens nothing, the two restore paths, a request asked before the change is withdrawn by it) |
| The same file against the fix (single file, before the neighbours) | 24 passed (the two real-queue tests were added after this run and ran in the next one) |
| **Backend, one run** (`pytest -q`, 21 files): `test_tenants_privacy_phone_swap_2730.py test_tenants_privacy_2690.py test_tenants_privacy_on_behalf_2710.py test_tenants_privacy_behalf_harden_2720.py test_tenants_gate_2690.py test_tenants_gate_attacks_2690.py test_tenants_inquiries_2690.py test_tenants_core_2690.py test_tenants_wa_2690.py test_tenants_multi_unit_2700.py test_tenants_residents_2690.py test_tenants_import_2690.py test_wire_routers_b_2450.py test_wire_route_coverage_2460.py test_tenants_answers_a_2690.py test_tenants_file_2690.py test_tenants_link_2690.py test_tenants_messages_2690.py test_wire_ratchet_2480.py test_wire_drift_2550.py test_routers_table_2440.py` | **772 tests: 771 passed, 1 skipped, 0 failed** (exit 0; the skip is an existing one). `test_wire_routers_b_2450.py` runs `scripts/gen_wire_types.py --check`: the regenerated files match the models. |
| Frontend, one run: `tsc --noEmit -p tsconfig.json`, `tsc --noEmit -p tsconfig.tests.json` | both clean |
| `eslint` on the 10 changed source files | clean |
| `vite build -c vite.resident.config.ts`, then the unit files `unit-tenants-privacy-phone-swap-2730.spec.ts unit-tenants-residents-2690.spec.ts unit-tenants-privacy-behalf.spec.ts unit-resident-2690.spec.ts unit-resident-answers-a-2690.spec.ts` (`playwright.unit.config.ts`, 2 workers, `SW_RESIDENT_BUNDLE` = the fresh build) | **64 passed**, the resident budget test included: the page is **39,975 bytes gzip** (was 39,890; 3,033 bytes of headroom under 43,008) |
| `ruff check` on the changed Python files | clean |

**NOT_RUN** (for the train's gate on the server):

* Playwright evidence and their pictures, the screens this row touched: `tests/evidence-tenants-privacy-2690.spec.ts`,
  `tests/evidence-tenants-privacy-behalf.spec.ts`, `tests/evidence-tenants-residents-2690.spec.ts` (the phone-change note in the card
  form gains one sentence when a new number is typed - a picture taken there changes), `tests/evidence-resident-privacy-2690.spec.ts`
  (the residents' page; the gate's build step sets `SW_RESIDENT_BUNDLE`). The mocks of the first two were given the two new request
  fields (`second_why`, `number_changed_at` as null), so their rows look as before. Command (frontend folder):
  `npx playwright test tests/evidence-tenants-privacy-2690.spec.ts tests/evidence-tenants-privacy-behalf.spec.ts tests/evidence-tenants-residents-2690.spec.ts tests/evidence-resident-privacy-2690.spec.ts --workers=2`
* `npm run lint` over the whole of `src`, `npm run gate:unused-exports`, the full backend suite (the gate).
* The runner watch (it does not run before about 21:30).

## Questions (built as recommended; the owner may change them)

1. **Does "the same person" also lift the requests' wait?** Built: **no** - it only shows the earlier inquiries again; a copy or erasure
   asked inside the week still waits until the week ends (the confirmation is one manager's word, the wait is the protection).
   Option b: the confirmation also ends the wait (a second manager confirmed, so the resident does not wait).
2. **The watch length** is fixed in code (7 days, like the limits of a request on the resident's behalf - a management role cannot
   shorten it). Option b: a system setting (0-30 days, `system.configure`), like `privacy.behalf_erase_wait_days`.
3. **A previous number that never agreed to WhatsApp** is not told (no new channel, as decided for the notice of 2.71). Option b: a
   notice in the module's own page channel - not possible today: the previous number's phones are signed out by the change itself.
4. **The writer stays bound after the week** (like the recorder of a request on the resident's behalf): a request asked inside the
   week is never carried out by whoever wrote the number - a system administrator included - also once the week is over. Where one
   person is the only manager, they decline it and the resident asks again after the week (a request asked after the week has no
   wait and no second person). Option b: once the week is over, the writer may carry it out too.
