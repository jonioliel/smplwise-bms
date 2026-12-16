# TENANTS-ANSWERS-B-2690 - the owner's answers of 16.12, operator and management side

| | |
|---|---|
| Branch | `pilot/TENANTS-ANSWERS-B-2690`, cut from `origin/release/2690-all` at 872f55cd5 |
| Source | the owner's answers of 2026-12-16 (questions 14, 21, 23, 24, 25, 29, 31, 45, 47); design `docs/changes/CR-TENANTS-2690.md` |
| Parallel row | `pilot/TENANTS-ANSWERS-A-2690` (the gate, the link, WhatsApp, the connection screen and their settings) - not touched here; the shared settings file got only this row's lines |
| Migration | `0251_tenants_answers_b.sql` (one column; 0250 on the row branch - the train renumbered it after row A's `0250_tenants_join_codes.sql`) |

## State and next step

**State:** built and green on the PC. Five new backend test files were run red first (27 failing, 2 passing on existing
behaviour) and are green now (29 of 29). Every touched existing backend file passes (three needed their expectations moved to the new
rules, one needed the card rule moved to the gate file); every frontend check and evidence spec that was run passes. See "Results"
(real runs only); the runner's gate and the full suites are NOT_RUN.

**Next step:** the lead's review; the train merge (the migration number and the privacy row's allow-list, below); the browser
evidence on the test server if it did not run here.

## The answers and what was built

| Q | The owner's answer (16.12) | What was built |
|---|---|---|
| 14 | "I paid" takes a short note: plain text up to 140 characters, cleaned; seen by the treasurer and the management only, never by other residents | The gate's `POST /charges/{id}/report` takes an optional `note`: one line, at most 140 characters (`gate_payments.NOTE_MAX`), cleaned by the card rule (`model.clean_text`), and refused (422, `fields: ["note"]`) when it reads as a card or account number (`payments.refused_text("report_note", ...)`, the same rule as a demand's title). Stored in the new column `tenant_payment_reports.note`; served only inside `reporters[]` of the management's unit row (`tenants.payments.manage`: the treasurer and the management; a purged card's note reads empty). Never written to the audit or the activity rows. Residents' page: an optional field under "I paid" with the line "only the treasurer and the management see it"; a refused note keeps the box open with the text. Payments screen: "the resident's note" is a row of its own in the unit card while the report waits for the treasurer; after the decision, and on a tablet (where the decision form fills the card), it sits on the report's line (one line; the whole note is its title), so the card never scrolls. |
| 21 | A notice board that belongs to no building; a message "to the whole site" appears on it | A board of no building (`notice_boards.building_id` empty) is a board of every message on a site with **one** live building. On a site with several buildings the management (`tenants.messages.send` on the installation) is offered the switch "also on the N boards of the whole complex" (compose `site_boards`), and the preview and the send take `site_boards: true`; anybody else asking for it gets the audited 403. Without the board channel the switch changes nothing. NOT built: one message to the residents of every building in one send (open question 1). |
| 23 | Only the management and the system administrator edit the structure; the committee chairperson no longer | The setting `structure.editors` is gone (a stored old value is an unknown key and grants nothing; a PUT with it answers 422). `structure.may_edit` = `tenants.structure` on the building, nothing else. The chairperson keeps the structure tab read-only. Tests: the chairperson is refused (with the old value stored too) and cannot import into the structure. |
| 24 | The import brings consents and notes; an imported consent is recorded with the source "import" and the import time; the same check as a hand-entered consent; without card permission the import still brings floors and units | Three columns (Hebrew and English headers): WhatsApp consent, marketing consent, note. A consent cell is a closed word (yes / no / unknown; empty = no change); the values go through `store.create_card` / `update_card`, the same path as a hand edit, with `consent_via="import"`: `wa_consent_via = import`, `wa_consent_at` = the import time, the activity row `consent.changed` says `via: import` (the marketing consent keeps its time; it has no source column). No notice version: the manual path records none either (`wa_consent_notice` stays empty). The note is plain text by the card's own rule; an empty cell never clears it. Without card rights a row with these cells is `cards_not_allowed` and the floors and units still import. The preview lists per row which fields it sets (`sets`), never their values; totals `consents` / `notes`. |
| 25 | Merging units where both hold a card with the same phone merges the duplicate card; a setting, on by default; logged with both card ids; off = today's refusal | Setting `structure.merge_duplicates` (on). In a unit merge a card whose number already has a card in the target unit is folded into that card: its blank fields (from-date, until-date, note) and an unknown consent take the duplicate's values, the duplicate card is removed (its paired devices go with it - the person pairs again on the kept card), the activity row `card.merged` and the audit row `tenants.card.merged` carry `from_card` and `into_card`. The merge answer says `merged: N`. Off: `tenants_move_phone_taken` naming the card, as before. Proposal for a follow-up (not built): see "TENANTS-MULTI-UNIT". |
| 29 | A ticket opened from an inquiry names the resident (name and apartment); the phone by the viewer's phone permission; with the tickets module off nothing changes | Every ticket detail answer carries `resident`: `{inquiry_id, name, unit, building, removed, phone_masked}`, read live through the inquiry (nothing copied into the ticket's text). `phone_masked` only for a viewer who may see the building's numbers in Tenant Relations (`Viewer.sees_phones`), masked; `null` otherwise. `resident` is `null` for a ticket of no inquiry and while Tenant Relations is off; a removed or purged card reads "former resident". The ticket's overview shows one line "resident: name · apartment N · building · number". With the tickets module off the inquiry offers no ticket and the route answers 404 (unchanged, now tested). |
| 31 | The "needs a look" thresholds of the alarm statistics become settings (defaults 3 and half); the statistics screen shows the numbers of the setting | Incident settings `incident.stats.look_min` (3, 1-50) and `incident.stats.look_share` (50, 1-100). `incident_stats.rule()` reads them; the detector rows, the advice and the answer's `rule` follow them (the screen already prints `rule`). Settings page (Settings > security > live incident mode): one row with both numbers; not in the incident page's own settings sheet, which keeps its height. |
| 45 | Canned answers in the operator's inbox: editing too, keeping the revision | The canned-answers dialog has "edit" per answer: the same form fills, "save the change" sends `PATCH /tenants/inquiry-replies/{id}` with the revision (the server raises it by one; a stale one answers 409, the screen says so and reloads the list). |
| 47 | A setting that lets a sender who may see residents see the names of those who will not get the message, before sending; off by default (counts and reason only) | Setting `messages.preview_names` (off). On, and only for a sender holding `tenants.view` on the building, the preview answers `names: true` and each "will not get it" reason lists its people (card, name, unit - never a number). The stored message keeps counts only. Screen: one line per reason, the first three names and "and N more" (the panel never scrolls). Off: counts and reasons, as before. |

## TENANTS-MULTI-UNIT (proposal for a follow-up row, not built)

One person who holds several units (an owner of two apartments, a business with two shops). Today a number belongs to one card per
building, so the second unit is refused or (Q25) folded away. Proposal: a card keeps one home unit and gains a list of further units
(`tenant_card_units`: card, unit, role, from, until); the audience rules, the payments rows and the receipts count the person once per
message and once per unit's charge; pairing stays per number. Needs an owner decision on: who may add a unit to a card (management
only, recommended), whether a committee view shows the extra units, and how an import marks them. Estimated one row of the size of
TENANTS-STRUCT (backend, the residents' card and the import).

## Results

Backend, on the PC, one file at a time through `run_heavy.sh` (`pytest -q -p no:cacheprovider`):

| File | Red (before the code) | Green (now) |
|---|---|---|
| `tests/test_tenants_answers_b_struct_2690.py` (Q23, Q24, Q25) | 9 failed | 9 passed |
| `tests/test_tenants_answers_b_pay_2690.py` (Q14) | 4 failed | 4 passed |
| `tests/test_tenants_answers_b_inbox_2690.py` (Q29, Q45) | 4 failed, 2 passed (the tickets-off guard and the canned edit's server side existed) | 6 passed |
| `tests/test_tenants_answers_b_msg_2690.py` (Q21, Q47) | 7 failed | 7 passed |
| `tests/test_tenants_answers_b_stats_2690.py` (Q31) | 3 failed | 3 passed |

The existing backend files this change touches, same way (the last run of each counts; a file fixed after its first run says so):

| File | Result |
|---|---|
| `tests/test_tenants_core_2690.py` | 45 passed (the settings' expected keys: `structure.editors` out, the two new keys in) |
| `tests/test_tenants_structure_2690.py` | first run 2 failed (two refusal tests expected today's refusal, now a fold by default - they switch the setting off first); re-run 33 passed |
| `tests/test_tenants_import_2690.py` | first run 1 failed (the totals gained `consents` / `notes`); re-run 31 passed |
| `tests/test_tenants_payments_2690.py` | 37 passed (again after the card rule moved) |
| `tests/test_tenants_gate_attacks_2690.py` | first run 1 failed (`test_gate_modules_import_allow_list`: the gate file imported the operator file for the card rule - the rule moved to the gate file, see the merge notes); re-run 76 passed |
| `tests/test_tenants_messages_2690.py` | 40 passed |
| `tests/test_tenants_inquiries_2690.py` | 42 passed |
| `tests/test_tenants_board_2690.py` | 9 passed |
| `tests/test_tenants_gate_2690.py` | 46 passed |
| `tests/test_tenants_residents_2690.py` | 23 passed |
| `tests/test_tenants_wa_2690.py` | 32 passed |
| `tests/test_alarm_stats_2670.py` | 53 passed |
| `tests/test_liveevent_100.py` | 12 passed |
| `tests/test_setting_value_parity.py` | 8 passed |
| `tests/test_setting_callers_2440.py` | 7 passed |
| `tests/test_migrations.py` | 7 passed |
| `tests/test_tickets_detail.py` | 36 passed |
| `tests/test_tickets_api.py` | 26 passed |
| `tests/test_wire_routers_e_2480.py` | 134 passed |
| `scripts/gate/lint_backend.py --strict` | 0 findings (after the move) |

Frontend, on the PC through `run_heavy.sh` (Playwright `--workers=2`, the three views desktop 1440x900, tablet 1024x768, phone 390x844):

| Check | Result |
|---|---|
| `tsc` app / tests | exit 0 / exit 0 (last run after the last change) |
| `eslint` (the touched sources and specs) | clean |
| `vite build` / the residents' page build | exit 0 / exit 0 (both again after the last change) |
| `scripts/count_forms_check` | 0 findings |
| `i18n_missing_keys` | 20 missing, none of this row (three in `tickets/drawer-text` - `eta_date`, `w_stuck`, `photosMore` - were missing before) |
| `unit-tenants-core-2690.spec.ts` | 33 passed |
| `unit-tenants-payments-2690.spec.ts` | 36 passed |
| `evidence-tenants-messages-2690.spec.ts` | 24 passed |
| `evidence-tenants-inbox-2690.spec.ts` | 27 passed |
| `evidence-tenants-structure-2690.spec.ts` | 21 passed |
| `evidence-tenants-shell-2690.spec.ts` | 15 passed |
| `evidence-resident-payments-2690.spec.ts` | 12 passed |
| `evidence-tickets-drawer.spec.ts` | 16 passed, 11 skipped (the tablet view is skipped by that spec's design) |
| `evidence-alarm-procedure-2660.spec.ts` | 48 passed (the two numbers on the settings page) |
| `layout-incidents.spec.ts` | 48 passed (the incident page's sheet keeps its height, no new row in it) |
| `evidence-tenants-payments-2690.spec.ts` | runs 1 and 2: 1 failed, 23 passed (tablet: the unit card overflowed by the note's own row while the treasurer decides); fixed (on a tablet the note sits on the report's line); run 3: 24 passed |

NOT_RUN here: the runner's targeted gate and the full suites (the runner was busy with a gate; this row does not take its lock); the
browser evidence against a real test server (all screens ran against mocked answers); the privacy row's tests (that row's
branch, not on this base).

## Merge notes

1. **Migration number.** `0250_tenants_answers_b.sql` adds `tenant_payment_reports.note TEXT NOT NULL DEFAULT '' CHECK (length(note)
   <= 140)`. The base ends at 0248 and the privacy row (`pilot/TENANTS-PRIVACY-2690`) takes 0249; the train renumbers if another
   branch took 0250 first.
2. **The privacy row (TENANTS-PRIVACY-2690).** Add the column `tenant_payment_reports.note` to "my data" (the resident's own
   reports) and to the erasure of a card; its retention follows the payment reports (`retention.payments_months`). Until then a purged
   card's note is not served (`reporters()` answers an empty note), but the text stays in the row until the report row goes.
3. **Row A's areas.** `services/tenants/gate_payments.py` (the report route reads one more body key) and `frontend/src/resident/section-payments.ts`
   (one optional field) belong to the payments flow, not to the gate, link, WhatsApp or connection work; nothing else of the residents'
   page was touched. The settings file: `structure.editors` removed, `structure.merge_duplicates` and `messages.preview_names` added.
4. **Removed setting.** Any branch that still reads or tests `structure.editors` must drop it (stored values are ignored).
5. **The card / account rule moved.** `refused_text`, `looks_like_card`, `iban_spans` and their tables moved unchanged from
   `services/tenants/payments.py` to `services/tenants/gate_payments.py` (the gate's import allow-list forbids the operator file; the
   note is checked on the gate), and `payments.py` re-exports them, so every caller and test keeps its import. A branch that edits
   those functions in `payments.py` merges them into `gate_payments.py` instead.
6. **Ticket detail.** Every ticket detail answer gains the key `resident` (null unless the ticket came from an inquiry); the tickets
   router imports the Tenant Relations helper lazily.
7. **Generated client types** were regenerated (`scripts/gen_wire_types.py`): tenants structure, messages, payments.
8. `docs/changes/TENANTS-STRUCT-2690.md` "Who": the chairperson paragraph is marked superseded by Q23.
9. **Screenshots.** Taken on the PC against mocked answers: `docs/evidence/alarm-procedure-2660/settings-{desktop,tablet,mobile}.png` (the new row of the two numbers) and the new `docs/design/evidence/tickets-ui1/resident-{desktop,mobile}-light-classic.png`. The other screenshots the specs rewrote on the PC were put back (rendering differences only, no change of this row in them).

## Registry lines (for the lead; `management/*.json` not edited here)

* tasks: `TENANTS-ANSWERS-B-2690` - the owner's answers 14, 21, 23, 24, 25, 29, 31, 45, 47 of 16.12 (operator side); branch
  `pilot/TENANTS-ANSWERS-B-2690`; state: built, waiting for review and the train.
* tasks (proposed): `TENANTS-MULTI-UNIT` (above); `TENANTS-SITE-MESSAGE` - one message to the residents of every building (open
  question 1).
* test catalog: the five backend files above; `frontend/tests/evidence-tenants-messages-2690.spec.ts` (two tests: complex boards and
  names), `evidence-tenants-inbox-2690.spec.ts` (canned edit), `evidence-tenants-payments-2690.spec.ts` and
  `evidence-resident-payments-2690.spec.ts` (the note), `evidence-tickets-drawer.spec.ts` (the resident line),
  `unit-tenants-core-2690.spec.ts` and `unit-tenants-payments-2690.spec.ts` (the pure helpers).

## Open questions (recommendation first)

1. **Q21 - a message to the residents of the whole complex.** (a, recommended) a follow-up row: an audience "the whole complex" that
   creates one message per building in one send, each with its own preview counts; (b) keep it as built: per building, plus the
   complex boards switch.
2. **Q14 - how long the note is kept.** (a, recommended) as the payment report (the payments retention) and erased with the card -
   the privacy row; (b) blanked as soon as the treasurer marks the row paid.
3. **Q24 - the consent notice version.** (a, recommended) none for now, on the hand path and the import alike, until a consent notice
   text exists in the product; (b) record the current notice version on both paths now.
