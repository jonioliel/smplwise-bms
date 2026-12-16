# TENANTS-PRIVACY-2690 - resident privacy: consent, opt-out, retention, a person's copy, erasure, restore (Tenant Relations)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-2690`, from `origin/release/2690-all` 81a3503ce; `origin/release/2690-all` cfa162ccf merged in (regular merge, no conflict) |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 5.7-5.9, 6, 10, 11; `docs/security/TENANTS_RESIDENT_GATE.md` sections 10, 11 (consent, the person's copy, erasure); `private/planning/tenant-relations/WAVE2_BRIEF.md` |
| Status | **Built**, red first (tests `17381bb25`, code `63e44743a`; fixes of the test server's run 1 `34030236c`; the resident file's lines in the copy red-first in the last commit). Tests: see "Tests" - every number there is from a real run |
| Next step | 1. a deep security review of this row (the threat model below is its starting list); 2. on the train, after TENANTS-FILE-2690: register the file's lines in the copy as "Merge notes" shows (and answer question 1); 3. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## What changed

### Server

* **Migration `0249_tenants_privacy.sql`** (additive): `tenant_privacy_requests` - a request of one card: `kind` copy / erase, `state`
  open / ready / done / declined / withdrawn, `via` app / management, who asked (a device or a user reference), the gate's
  `client_request_id`, the decline `reason` (a closed word: not_verified / records_kept / duplicate / other), when it was handled and by
  whom, how long a ready copy stays visible (`ready_until`), revision. A partial unique index keeps one open (open or ready) request per
  card and kind. No personal data in the table (a test reads it).
* **Consent** (`services/tenants/gate_app.py`, `gate_privacy_data.NOTICE_VERSION`): the existing once-after-the-first-sign-in question now
  stores the notice version beside the answer, its time and the way (`app`) - in the card (`wa_consent_notice`) and in the activity row's
  detail (`notice`). The residents' page sends only `{answer, client_request_id}`; the gate adds the version.
* **Opt-out** (`services/tenants/privacy.py`):
  * from the app (the existing consent switch), from the management (the card), or by the agreed WhatsApp word
    (`wa.is_opt_out_word`). The inbound path can only withdraw: a "yes" or any other text never gives consent.
  * the inbound word is handled by `on_ha_event(db, msg)`, called from `ha_sync.on_message` beside the tickets hand-off. It drops buttons,
    group messages and anything that is not an opt-out word before the queue; the number is the sender's own (digits of the WhatsApp
    id), so a word sent from another number withdraws only that number's consent. A delayed worker (`OptOutWorker`, queue capped at
    500 - a flood is dropped, whatever the number) runs `wa.inbound_opt_out`. The hook's answer does not depend on whether the number is
    a resident's. Nothing is logged with the number or the text.
  * `ha_sync`: `inbound_wanted(db)` - the WhatsApp event subscription is kept while the tickets want it OR the Tenant Relations module is
    on; `privacy.follow_subscription(db)` (called by the retention janitor every minute) re-judges the subscription when the module is
    switched (`ha_sync.SYNC.inbound_rejudge()`).
  * stops WhatsApp before the next send: the delayed WhatsApp worker re-reads `may_receive` at the job's run, so a message queued before
    the opt-out is not sent (test with the fake WhatsApp: a queued message, then the management's opt-out, then a word opt-out of another
    card - neither is sent). The WhatsApp budget counts only sent messages, so a dropped one costs nothing.
* **Retention** (`services/tenants/retention.py`): one janitor step `tenants retention` (`services/janitors.py`, after the inquiry photos),
  hourly (`Every(3600)`, reset with the test resets):
  * `RULES` - a rule and its reason for **every** table of the module (kept / purge / clock / window / gate / with_parent). A test walks
    the migrated database: a `tenant_*` table without a rule fails, as does a rule for a table that no longer exists.
  * the periods come from the module's settings (`retention.messages_months` 12, `inquiries_months` 24, `payments_months` 24,
    `activity_months` 24, `activity_sensitive_months` 36 for reveals and exports, `link_sends_months` 12, `former_resident_days` 30),
    never below the system floors (`retention.floor_months` 6, `retention.floor_days` 7).
  * what it deletes: sent messages (and their delivery rows) after the period; closed inquiries (their conversation and stored photos
    through `inquiries.delete_inquiry`); closed payment demands with their rows and reports; the activity log inside the existing
    `activity.retention_pass` (still the only delete of the log); app-link sends (stale ones settled first, a queued one is never
    deleted); handled privacy requests; ready copies past their window (-> done); ended phones, pairing attempts and replayed answers
    (`gate_devices.retention`); orphan tokens and seen-marks; deleted message templates after 30 days; photo-refusal counts after 90 days.
    Open inquiries and open demands are kept whatever their age. An audit row `tenants.retention.pass` carries the counts only.
  * the pass runs while the module is off as well (retention is a duty, not a feature).
* **Former residents**: a card removed (or whose `lives_until` passed) more than `retention.former_resident_days` ago is purged -
  `privacy.purge_card`: name, phone, note, the number's hash and the consent fields are cleared, the role becomes `other`, `purged_at` is
  set, the payment reports of the card are deleted, and when no live card holds the number its phones, tokens, replayed answers,
  seen-marks and pairing attempts go too. Old rows keep the card id and read "former resident" (the screens already show the word for a
  purged card). Activity `card.purged {why}`.
* **The person's copy** (`services/tenants/gate_privacy_data.py`): `EXPORT_COLUMNS` (what a copy may carry) and `EXCLUDED_COLUMNS` (what it
  never carries) per table - together they cover **every column of every table** (a test fails for a column in neither list), plus
  `NOT_ABOUT_A_PERSON` for tables with no personal data. The copy is built part by part (`CopyPart`, `register_part` refuses a column or a
  table outside the list - the list is extendable by a later row with one `register_part` call); every row of every part is checked
  against the list once more before it leaves, and a key outside it stops the whole copy (`ExportLeak` -> the operator's route answers 500
  `tenants_privacy_copy_failed`, no data). Parts: the person's cards (with building and apartment), consent history, messages received,
  inquiries (conversation, photos as metadata only), the apartment's payments and the person's own reports, phones, the activity log
  about the person (including the file's reveal and export rows - when and what, never the staff member's identity), app-link sends,
  privacy requests. Never: the management's note, number hashes, keys, other residents, staff identities.
* **Erasure** (`privacy.erase_card`): inquiries that became service tickets keep their row with an empty subject, their conversation and
  files removed; other inquiries are deleted; delivery rows and link sends of the person are deleted; the card is removed (if live) and
  purged. The building's records stay: payment rows of the apartment, tickets, the activity log (append-only; its rows keep only the card
  id). Activity `privacy.erase` with counts.
* **Backup and restore** (`services/tenants/backup_lists.py`, one line in `services/backup.py`): the project backup carries the module's
  lists; devices, tokens, replayed answers and pairing attempts are in `NEVER` (now also `tenant_inquiry_photo_refusals`). Because `NEVER`
  tables are not touched by a restore, live phones used to survive it; `after_restore(conn)` (called by the restore before the lease
  settings report) now ends every live phone (`ended_reason` `restore`) and deletes every token and replayed answer: after a restore every
  phone must pair again.
* **Gate routes** (`services/tenants/gate_privacy.py`, feature `privacy`):
  * `GET /<prefix>/api/privacy` (read connection `tenants.gate.privacy`) - the session's own requests and whether a copy is ready;
  * `POST /<prefix>/api/privacy` `{kind, client_request_id}` through `write_once` - the stored answer holds only the request views, never
    personal data; an erasure from the app is a request: the management carries it out;
  * `GET /<prefix>/api/privacy/copy` (read connection `tenants.gate.privacy.copy`) - the copy of the session's own ready cards only, then
    `privacy.export` logged per card on a separate write (`tenants.gate.privacy.copy_log`); `Cache-Control: no-store`, `nosniff`.
* **Operator routes** (`routers/tenants_privacy.py`, `ModuleFirstRoute`: the uniform 404 while the module is off, before the body is read):
  list (read connection; the buildings the caller manages), record a request (management), fulfil (a copy -> ready; an erasure needs
  `confirm: "ERASE"` and step-up when the owner turned it on), decline with a reason, hand over the copy as a file (`tenants.manage` +
  `tenants.file.export`, step-up for exports, `privacy.export` logged on a side write before the body leaves), erase a card now
  (`POST /tenants/cards/{id}/erase`, a request is recorded and closed with it), the retention view (values and due counts). Wire models
  `wire/tenants_privacy.py`, generated `frontend/src/api/generated/wire-tenants-privacy.ts`; API inventory re-made.

### Web interface

* **Residents' page** - "my data" (`frontend/src/resident/section-privacy.ts`), a part of the settings tab registered through a new
  `registerSettingsPart` (`registry.ts`, rendered by `section-settings.ts` before "sign out"); only where the gate carries the `privacy`
  feature. Ask for a copy; a ready copy is shown in the page as a summary per part and copied whole (JSON) to the clipboard - the page
  builds no link and no file (the page's own rules forbid both); erasure asked on a second press, with what stays; a declined request
  with its reason; a failed first reading with "try again"; Hebrew and English side by side.
* **Operator privacy tab** (`frontend/src/tenants/tenants-privacy.ts`, `privacy-api.ts`, words `i18n/msg/tenants-privacy.ts` + the English
  pack): the tab `#/tenants/privacy` for `tenants.manage`, after payments. Requests (open / all, pages of 6 - nothing scrolls), kind and
  state tags, "former resident" for a purged card, prepare a copy, download it, erase after typing ERASE (the dialog says what stays),
  decline with a reason; beside it the retention periods with what is due now and a link to the module's settings. On a phone the
  retention is its own view.

## Threat model (for the deep review)

| # | Threat | Answer | Test |
|---|---|---|---|
| P1 | A resident asks for another person's data (another card id, another request id) | the gate never takes a card or request id: the session decides; the copy holds only the session's own ready cards | `test_one_resident_cannot_reach_anothers_request_or_copy` |
| P2 | A manager of building B, or the committee, reaches a request of building A | `_request_of` reads through the viewer: a request of an unmanaged building is the uniform not-found; every route `require`s `tenants.manage` on the building | same test |
| P3 | Consent given by an inbound WhatsApp message (a forged or replayed "yes") | the inbound path calls only `withdraw`; no inbound text can set consent | `test_an_inbound_message_can_only_withdraw_and_only_for_its_own_number` |
| P4 | An opt-out word from another number withdraws a resident's consent | the number is the sender's own WhatsApp id; only cards holding that number's hash change | same test |
| P5 | An inbound flood fills memory or the log | non-words dropped before the queue; queue capped at 500; nothing logged with the number or text | the drop of non-words: `test_an_inbound_message_can_only_withdraw_and_only_for_its_own_number`; the cap itself has no dedicated test (review item) |
| P6 | The hook's answer tells whether a number is a resident's | the same answer for a known and an unknown number | same test |
| P7 | An export carries a column it should not (a later change adds a column to a query) | allow-list per table; every row re-checked; a stray key stops the copy (500, no data) | `test_an_export_never_carries_a_column_outside_the_allow_list` |
| P8 | A copy leaves without a trace | the management's copy is logged (sensitive class) and audited before the body leaves; the gate logs per card | `test_the_managements_copy_is_logged_before_it_leaves_and_reads_on_the_read_connection` |
| P9 | A ready copy stays readable for ever | `ready_until` (7 days); the pass closes it (-> done) | `test_the_retention_pass_deletes_exactly_what_is_due` |
| P10 | Erasure from the app alone (a stolen phone erases a resident) | the app only asks; the management carries it out with a typed confirmation (and step-up when on) | `test_an_erasure_asked_in_the_app_waits_for_the_management` |
| P11 | Erasure loses the building's records (payments, tickets, the log) | those rows stay with the card id only | `test_erasure_keeps_the_buildings_records_without_the_persons_details` |
| P12 | A restore brings back live pairings (an old backup re-enables a lost phone) | the backup never carries a pairing; `after_restore` ends every live phone and deletes tokens | `test_a_backup_carries_the_lists_never_a_pairing_and_a_restore_leaves_every_phone_to_pair_again` |
| P13 | A new table keeps personal data for ever (a later row forgets the rule) | the schema walk fails for a table without a retention rule, export decision or backup decision; the file is in `gate_always_run.json` | `test_every_table_of_the_module_has_*`, `test_every_column_of_every_table_has_an_export_decision` |
| P14 | A purged number can still pair or receive | the purge deletes the number's phones, tokens and attempts when no live card holds it; the card's hash is cleared | `test_a_resident_who_left_is_purged_after_the_period_and_old_rows_read_former_resident` |
| P15 | A queued WhatsApp message goes out after the opt-out | `may_receive` re-read when the job runs | `test_an_opt_out_by_the_management_or_by_word_stops_a_queued_whatsapp_message` |
| P16 | A gate answer stored by `write_once` keeps personal data 24 hours | the POST answer holds only request views | `test_the_privacy_requests_hold_no_personal_data` |

## Decisions (open questions took the recommended option)

1. The management's note about a resident is **not** in the person's copy (an internal working note); everything else about the person is.
2. The copy is JSON. The resident sees a summary in the app and copies it whole to the clipboard; the management hands it over as a file.
3. Photos are listed in the copy as metadata (when, size), not as image bytes.
4. Inquiries that became service tickets keep their row (subject cleared, conversation and files removed) so the ticket's link stays.
5. A restore ends **every** pairing (not only those created after the backup): simpler and safe; pairing attempts are kept (24 hours).
6. Tables without personal data (`NOT_ABOUT_A_PERSON`): building links, pairing attempts, device tokens, replayed answers, seen-marks, the
   log's delete window, message templates, canned replies, photo-refusal counts.
7. The notice version is a constant in code (`wa-consent-2026-12`); a new notice text bumps it and the question is asked again only if a
   later row decides so (not in this row).
8. The retention pass runs while the module is off.

## Open questions (the recommendation first; built as recommended where it applies)

1. FILE's export table in "my data": **recommended** - FILE's `export_table` gains `names=False` (the `who` column is the actor's kind in
   words, never a staff member's name) and a way to run for a building without a staff principal (the management level of that
   building); the train then registers the `file` section (Merge notes). Other: the person's copy carries staff names as the file
   screen shows them.
2. The person's activity rows at erasure: **recommended (built)** - kept (append-only, no values, the building's record; card purged,
   so they read "former resident"; they leave by the retention clock). Other: delete them at erasure (needs a second delete path in the
   log, which the core's test forbids today).
3. A new consent notice text: **recommended (built)** - the version is stored with every answer; asking again on a new version is a
   later decision. Other: ask every resident again when the version changes.
4. The retention pass while the module is off: **recommended (built)** - it runs (retention is a duty). Other: pause it with the module.

## Tests

Every number below is from a real run; nothing here is assumed.

**Red first** (test server, the tests-only commit `17381bb25`):
* `test_tenants_privacy_2690.py` (28 tests then): **3 failed, 25 errors, 0 passed** (the services it imports did not exist).
* `evidence-tenants-privacy-2690.spec.ts`, desktop: **3 failed** of 3 (no privacy tab).
* `evidence-resident-privacy-2690.spec.ts`, desktop: **NOT_RUN as red** - Playwright's web server needs the main app's build, which the
  job built only after that step (the spec turned green at the tip, below).
* The 29th test (the resident file's lines in the copy, added after the lead's note of 16.12) was run red on the PC first:
  **1 failed** (`DERIVED_TABLES` missing), then green.

**Test server, run 1 at `5a37fb1d2`** (the row's code + the train's head merged; targeted queue):
* backend, 32 files (this row's file, tenants core / gate / gate attacks / board / WhatsApp / WhatsApp budget / inquiries / payments /
  messages / residents / link, janitor, migrations, downgrade check, ha_sync, tickets inbound x2, backup, restore safety, off-box
  restore, singletons, gate always-run, GET routes on the read connection, wire ratchet / consumption / drift / route coverage, routers
  table, error contract inventory, strict requests, RBAC matrix): **1578 passed, 3 failed**:
  * `test_tenants_core_2690::test_the_registries_exist_and_are_empty` - the gate router pin did not list `gate_privacy` -> pin updated;
  * `test_singletons_registered` - the copy's part registry -> listed in `singletons_constant_tables.txt` (filled at import, like
    `registry._FILE_PARTS`; a reset would empty it);
  * `test_gate_always_run::test_every_package_scanner_is_listed_or_reviewed` - **not this row**: four files of other rows
    (`test_count_forms_2660.py`, `test_count_nouns_2670.py`, `test_pdf_ligatures_2660.py`, `test_support_window_2670.py`) are missing
    from `gate_always_run.json` on `release/2690-all` itself; left for the train.
* `gen_wire_types.py --check`: exit 0. App build (`npm run build`, tsc + vite): exit 0. `tsc -p tsconfig.tests.json`: exit 0.
  eslint (`src/tenants`, `src/resident`, the new catalogue): exit 0. Bundle budget (`--enforce`): exit 0.
* unit specs (resident, resident payments, tenants core, tenants board, i18n packs, English ratchet, no host branding): **75 passed,
  1 skipped**.
* residents' bundle + `evidence-resident-privacy-2690` / `evidence-resident-2690` / `evidence-resident-payments-2690`, three projects:
  **66 passed**.
* `evidence-tenants-privacy-2690` / `evidence-tenants-shell-2690` / `evidence-tenants-structure-2690`, three projects: **45 passed,
  3 failed** - the erase test read `toBeDisabled()` on `sw-button` (a custom element) -> it now reads the reflected attribute.

**PC, after the fixes** (run 2 on the test server waited behind a pending gate and was withdrawn):
* app build, residents' build: exit 0; `evidence-tenants-privacy-2690` + `evidence-resident-privacy-2690`, three projects
  (`--workers=2`): **21 passed** (with the list paging at five rows, a full page served, and the shorter copy summary).
* `test_singletons_registered.py` + `test_tenants_core_2690::test_the_registries_exist_and_are_empty`: **5 passed** (exit 0).
* `test_tenants_privacy_2690.py` - the new test and the two export tests beside it: **3 passed**.
* `tsc -p tsconfig.tests.json`: exit 0.

**NOT_RUN**: the whole of `test_tenants_privacy_2690.py` after the last commit (its 28 earlier tests passed in run 1; the last commit
adds one test and touches only the copy's allow-list); the full backend suite; pixel baselines (this row adds no pixel spec); the
residents' red browser step (above); any check on a real site (none is allowed for this row).

Screenshots (run 1, test server `~/work/TENANTS-PRIVACY-2690-out/shots/`): the operator list (three sizes), the phone's retention view,
the residents' consent, "my data", the ready copy and the erase confirmation (three sizes each).

## Merge notes

* **TENANTS-FILE-2690** (`pilot/TENANTS-FILE-2690` at c4caa3936; **not merged into this branch**, by the lead's instruction of 16.12 -
  the lead merges both on the train). What FILE gives (its own words, 16.12): no table of its own; what the file shows is the card's
  activity rows (phone shown, code shown, file exported) with **no value in them**; a unit's file also shows the unit's own rows (no
  card); inquiries, payments and messages stay in their rows' tables; the audit log is append-only without values; its hidden-values
  list is empty until the doors stage. The lead approved FILE's recommendation: "my data" uses FILE's export table.
  * **Already in this row** - the card's activity rows are in the copy and covered by erasure: the copy's section `activity` is every
    activity row of the person's cards (`card_id`), keys `at`, `action`, `actor_kind` only (never `detail_json`, `actor_ref` or a staff
    name), so the file's `reveal.*` and `file.exported` rows are in it; erasure purges the card, and those rows (append-only, no values)
    stay as the building's record with the card id only - they then read "former resident" and leave with the log's retention clock
    (`activity_sensitive_months` for reveals and exports). A unit's own rows (no card) are not about a person and are not in a copy.
  * **Ready for the merge** - `gate_privacy_data.DERIVED_TABLES["file_lines"]` = the export table's header as keys (`part`, `when`,
    `item`, `state`, `who`, `details`); a part on it is accepted by `register_part`, and a line with any other key stops the copy
    (`test_the_resident_files_export_lines_join_the_copy_through_their_own_allow_list`).
  * **To do on the train, after FILE is merged** (one registration, in a non-gate module - `services/tenants/privacy.py`, which may
    import `file.py`; the gate modules may not):
    ```python
    from . import file as tfile
    def _file_lines(conn, cards):  # cards: [{id, unit_id, phone_key}] - read what the Subject needs again by id
        out = []
        for c in cards:
            card = dict(conn.execute("SELECT id, name, unit_id, building_id FROM tenant_cards WHERE id = ?", (c["id"],)).fetchone())
            s = tfile.Subject(conn, building_id=card["building_id"], unit_id=card["unit_id"], card=card)
            v = <a viewer that sees the person's whole file: the management level of that building>
            table = tfile.export_table(v, s, tfile.parts_for(v, card["building_id"], "full"), lang)
            out += [dict(zip(gate_privacy_data.DERIVED_TABLES["file_lines"], line)) for line in table[1:]]
        return out
    gate_privacy_data.register_part(gate_privacy_data.CopyPart("file", "file_lines", gate_privacy_data.DERIVED_TABLES["file_lines"], _file_lines))
    ```
    Two things FILE's function needs for this (question 1 below): a way to build the table **without a principal** (the gate's copy has
    a resident session, not a staff user), and `who` as the actor's kind in words, **never the staff member's name** (today it is
    `actor_name or the kind`). The resident page's summary adds one word for the new section (`sFile`, he/en) in
    `resident/section-privacy.ts`.
  * FILE's action words (`file.py` ACTION_WORDS) need labels for this row's new actions `privacy.ready` and `privacy.declined`.
  * If FILE ever adds a table: a retention rule (`retention.RULES`), its columns in `EXPORT_COLUMNS` / `EXCLUDED_COLUMNS` (or
    `NOT_ABOUT_A_PERSON`), and a `backup_lists` decision - the schema walks fail until it does; anything about the person that FILE's own
    export grows must also be cleared by `privacy.erase_card`.
* `frontend/src/i18n/lang/en.ts` is generated: after merging another row's catalogue, re-run `node scripts/i18n-split-langs.mjs`
  (import numbers shift; never hand-merge).
* Edits in other rows' files (one or few lines each): `services/tenants/activity.py` (`privacy.ready`, `privacy.declined` in ACTIONS),
  `gate_app.py` (consent stores the notice version), `backup_lists.py` (`NEVER` + `after_restore`), `services/backup.py` (one call),
  `services/janitors.py` + `tests/test_janitor.py` (one step, golden line), `services/ha_sync.py` (`inbound_wanted`, the privacy hook,
  `inbound_rejudge`), `routers/__init__.py` (one mount), `scripts/gen_wire_types.py` (one family), `vocabulary.py` + `i18n/tenants.ts` +
  English pack (the word "privacy"), `tenants/shell.ts` (the tab), `resident/registry.ts` / `sections.ts` / `section-settings.ts` (settings
  parts), `tests/gate_always_run.json` (this row's file), and the tab pins in `unit-tenants-core-2690.spec.ts`,
  `evidence-tenants-shell-2690.spec.ts`, `evidence-tenants-structure-2690.spec.ts` (a `tenants.manage` user now sees "פרטיות").
* Migration number 0249 follows the train's 0243-0248; a later row takes 0250.

## Registry lines (for `management/*.json`; not edited by this row)

* tasks.json, row `TENANTS-PRIVACY-2690`: state `review`, branch `pilot/TENANTS-PRIVACY-2690`, head (see the report), change note
  `docs/changes/TENANTS-PRIVACY-2690.md`.
* test_catalog.json: `smplwise_vms/backend/tests/test_tenants_privacy_2690.py` (29 tests, tier M, security), `frontend/tests/evidence-resident-privacy-2690.spec.ts`
  (4 tests x 3 projects), `frontend/tests/evidence-tenants-privacy-2690.spec.ts` (3 tests x 3 projects).
