# TENANTS-PRIVACY-2690 - resident privacy: consent, opt-out, retention, a person's copy, erasure, restore (Tenant Relations)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-2690`, from `origin/release/2690-all` 81a3503ce; `origin/release/2690-all` cfa162ccf merged in (regular merge, no conflict) |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 5.7-5.9, 6, 10, 11; `docs/security/TENANTS_RESIDENT_GATE.md` sections 10, 11 (consent, the person's copy, erasure); `private/planning/tenant-relations/WAVE2_BRIEF.md` |
| Status | **Built**, red first (tests `17381bb25`, code `63e44743a`; fixes of the test server's run 1 `34030236c`). **Review round 2** (the security review of 16.12, `private/review/REVIEW_TENANTS_FILE_PRIVACY_2026-12-16.md`): `origin/release/2690-all` 872f55cd5 merged in, red tests `f01ce9f28`, fixes in the commit after it - see "Review round 2". **Review round 3** (the re-review of 16.12, `private/review/REREVIEW_TENANTS_FILE_PRIVACY_2026-12-16.md`: approved with light fixes): red tests `37712c319`, fixes in the commit after it - see "Review round 3". Tests: see "Tests" - every number there is from a real run |
| Next step | 1. the train merges this branch **without** a file section in the copy (lead decision a of 16.12; follow-up row TENANTS-MYDATA-FILE); 3. the registry lines at the end go into `management/*.json` (this row does not edit them) |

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
* **Former residents** (round 2: see "Review round 2", P4 and P8 - a passed `lives_until` removes the card and the purge waits the
  period; a card of a deleted apartment, floor, building or site is purged a period after that deletion): a removed card is purged -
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
  inquiries (conversation, photos as metadata only), the apartment's payments **from the move-in month, without the treasurer's means,
  reference or decision** (round 2, P2) and the person's own reports, phones, the activity log about the person (including the file's
  reveal and export rows - when and what, never the staff member's identity), app-link sends, privacy requests. Never: the management's
  note, number hashes, keys, other residents, staff identities. **The copy is complete without a "file" section** (lead decision a of
  16.12): there is no place kept for one (`DERIVED_TABLES` removed); a later row adds it through its own function.
* **Erasure** (`privacy.erase_card`): inquiries that became service tickets keep their row with an empty subject, their conversation and
  files removed; other inquiries are deleted; delivery rows and link sends of the person are deleted; the card is removed (if live) and
  purged. The building's records stay: payment rows of the apartment, tickets, the activity log (append-only; round 2, P3: its rows of
  the card keep what changed, never a value). Activity `privacy.erase` with counts.
* **Backup and restore** (`services/tenants/backup_lists.py`, one line in `services/backup.py`): the project backup carries the module's
  lists; devices, tokens, replayed answers and pairing attempts are in `NEVER` (now also `tenant_inquiry_photo_refusals`). Because `NEVER`
  tables are not touched by a restore, live phones used to survive it; `after_restore(conn)` (called by the restore before the lease
  settings report) now ends every live phone (`ended_reason` `restore`) and deletes every token and replayed answer: after a restore every
  phone must pair again. Round 2 (P5, P13): it also erases again whoever was erased or purged after the archive, and writes one audit
  row `tenants.restore.after` with the counts.
* **Gate routes** (`services/tenants/gate_privacy.py`, feature `privacy`):
  * `GET /<prefix>/api/privacy` (read connection `tenants.gate.privacy`) - the session's own requests and whether a copy is ready;
  * `POST /<prefix>/api/privacy` `{kind, client_request_id}` through `write_once` - the stored answer holds only the request views, never
    personal data; an erasure from the app is a request: the management carries it out;
  * `GET /<prefix>/api/privacy/copy` (read connection `tenants.gate.privacy.copy`) - the copy of the session's own ready cards only, then
    `privacy.export` logged per card on a separate write (`tenants.gate.privacy.copy_log`); `Cache-Control: no-store`, `nosniff`.
* **Operator routes** (`routers/tenants_privacy.py`, `ModuleFirstRoute`: the uniform 404 while the module is off, before the body is read):
  list (read connection; the buildings the caller manages), record a request (management), fulfil (a copy -> ready; an erasure needs
  `confirm: "ERASE"` and step-up when the owner turned it on), decline with a reason, hand over the copy as a file (`tenants.manage` +
  `tenants.file.export`, step-up for exports, `privacy.export` logged on a side write before the body leaves), the retention view
  (values and due counts). Round 2: no "erase now" route (P1); a request recorded in the management is carried out by another
  manager; the copy leaves out the parts the caller may not see; every route decides by the card's building now. Wire models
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
  retention is its own view. Round 2: a request this user recorded shows "waiting for another manager" instead of its action; the
  opt-out word's counts under the retention; the erase texts (operator and resident) list what stays.

## Review round 2 (the security review of 16.12)

Every finding was pinned by a test first (red commit `f01ce9f28`: **21 failed, 1 passed** on the PC - the one that passed, P7's "an
erased card is never used again", already held), then fixed. "Green" numbers are in "Tests".

| Finding | Fix | Test(s) |
|---|---|---|
| P1 (high) the management's copy bypassed the part permissions; one manager could record and carry out | each part of the hand-over needs the permission that shows it elsewhere on the card's building (number: `tenants.phones` / the committee rule; inquiries: `tenants.inbox`, `tenants.inbox.committee`; payments: `tenants.payments.view` / committee rule; messages: `tenants.receipts`); a part left out is emptied and named in `omitted` (file and log row); a full number in the file writes `reveal.phone` beside `privacy.export`. A request recorded in the management is carried out (fulfil) only by another user than its recorder (409 `tenants_privacy_second_manager`; the list says `second_needed`); the "erase now" route is gone. Why dual approval and not a permission: Decision 9 | `test_p1_*` (2) |
| P2 (high) payments before the move-in, the treasurer's means and reference | the copy's payments start at the move-in month - `gate_payments.move_in_periods`, the payments tab's own function (a card without "lives from": the month it was created); `means`, `reference`, `paid_via`, `decided_at`, `reported_at` moved to `EXCLUDED_COLUMNS` | `test_p2_*` |
| P3 (high) a name stayed in the log after erasure | a rename writes `{"changed": true}` (store.py); the purge rewrites the card's older `card.updated` rows that still hold a value (a name, the number's last digits, a date) to `{"changed": true}` per key, inside the log's one delete window (`retention.forget_card_values`; id, time and action kept); the pass does the same for cards purged before this fix. `card.updated` is the only action of the module that writes a person's values (checked: every other `activity.record` call carries ids, counts, closed words or an apartment's own label - `unit.updated`, not about a person) | `test_p3_*` (2) |
| P4 (high) a card on a deleted floor stopped the pass and could not be erased | a card of a deleted apartment / floor / building / site counts as removed at that deletion and is purged a period after it; removal and purge go through `remove_card_anyway` (no live-parent check); every step and every card in a savepoint of its own - a failure is counted (`failed` in the pass's audit row) and logged without a value, the rest runs. Red at runtime: `TenantsError tenants_card_gone` in the pass and a 500 on the erasure | `test_p4_*` (4) |
| P5 (medium) a restore brought erased residents back | `privacy.after_restore`: whoever the merged log says was erased (`privacy.erase`) or purged (`card.purged`) and the restored data holds unpurged is erased / purged again, each card in a savepoint; counts in the audit row `tenants.restore.after` | `test_p5_*` |
| P6 (medium) authorisation by the building at asking time | every route reads the card's building now (`card_building_id`); the list shows a moved card's request to the new building's manager only | `test_p6_*` |
| P7 (medium) a re-used card | a new number on the card withdraws its open and ready requests (`privacy.withdrawn`, why `number_changed`, through the card hook); an erased card can never be edited, moved or given a number (pinned). Blocking the re-use of a live card by editing it is the card editor's (CORE) - Decision 10 | `test_p7_*` (2) |
| P8 (medium) a mistyped `lives_until` purged at once | a passed `lives_until` only removes the card (at the pass's time); the purge waits `former_resident_days` from that removal, as for a removal by hand | `test_p8_*` |
| P9 (medium) a lost opt-out word | a failed job is tried again three times (30 s, 2 min, 10 min); counts received / applied / unchanged / retried / failed / dropped (numbers only) in the retention view; the queue cap is tested | `test_p9_*` (2) |
| P10 (low) the app's copy could flood the log | the app reads its ready copy at most 5 times an hour per card (429 `rate_limited`, `Retry-After`) | `test_p10_*` |
| P11 (low) the floor checked only when written | the pass and the view take max(value, floor) at read, also when a broken stored set reads as the defaults | `test_p11_*` |
| P12 (low) requests that never close; the hand-over ignored the window and the purge | the purge withdraws the card's requests (except the erasure being carried out); the hand-over refuses after `ready_until` and for a purged card; two asks at once answer the open request (the unique index's error is caught) | `test_p12_*` (2) |
| P13 (low) no trace of a restore; host-level restores | the audit row above; the host-level case is residual risk 9 in `docs/security/TENANTS_RESIDENT_GATE.md` section 14 | `test_p5_*` |
| P14 (low) a number on several cards | documented: residual risk 7 | - |
| P15 (low) what stays after an erasure | the list in the security document section 11; the operator's erase dialog and the resident's erase text say the same in short | evidence spec (dialog text) |
| P16 (low) installation-wide due counts | `retention.due(buildings=)`: the caller's buildings only (an installation-wide manager also sees the cards of deleted buildings) | `test_p16_*` |
| I1 (merge condition) FILE's table in "my data" | lead decision a: merged without the file section; `DERIVED_TABLES` and the snippet removed; follow-up row TENANTS-MYDATA-FILE (a dedicated function without a viewer) | `test_i1_*` |

## Review round 3 (the re-review of 16.12 - approved with light fixes)

Red first (`37712c319`, the PC): **3 failed** - each for its own reason (the restore's answer had no `tenants`; the card with `-` in
its id gave `failed` 1; the refusal did not name the system administrator). Green numbers in "Tests".

| Finding | Fix | Test |
|---|---|---|
| N1 (medium) a re-erasure that fails during a restore was silent and never tried again | `privacy.reconcile` (what the restore ran) also runs in every hourly retention pass: a card the log says was erased (`privacy.erase`) or purged (`card.purged`) that still holds data is erased / purged again, each card in a savepoint, a failure counted (`erased_again`, `purged_again`, `failed` in the pass's counts and audit row). The restore's answer carries `tenants` {phones_ended, erased, purged, failed} (wire `BackupRestoreBackupTenants`), as does its audit row | `test_r3_a_re_erasure_that_fails_in_a_restore_is_reported_and_the_next_pass_finishes_it` |
| N3 (low) the savepoint name was built from the card id | one fixed name (`tenants_retention_step`; nested savepoints repeat it - SQLite uses the innermost); the step names in the log carry no id | `test_r3_a_card_id_with_a_dash_is_purged_like_any_other` |
| N6 (low) a restore cannot erase again what the log no longer knows | documented: residual risk 9 of `docs/security/TENANTS_RESIDENT_GATE.md` - an archive older than the log's period, a restore on a new installation; what the management does then; keep archives no longer than the log's period | - |
| N2.3 (low) a single manager | the waiting row and the refusal say who can carry it out: "ממתינה לאישור של מנהל נוסף או של מנהל המערכת" (the catalogue `i18n/msg/tenants-privacy.ts` + English pack; the refusal text in `privacy.TEXTS`) | `test_p1_a_request_recorded_...` (one assertion added), evidence spec |

Not in this round (the lead's decisions of 16.12): N4 (the request's activity rows filed under the building at asking time) - open;
N5 (no limit on the management's hand-over) - at the merge through FILE's export window (Merge notes); N7 (a failed step visible only
in the audit row) - the health warning stays a follow-up; N8 (a floor deleted by mistake) - a note for the catalogue row; the hourly
reveal cap - follow-up row TENANTS-REVEAL-HOURLY-CAP.

## Threat model (for the deep review)

| # | Threat | Answer | Test |
|---|---|---|---|
| P1 | A resident asks for another person's data (another card id, another request id) | the gate never takes a card or request id: the session decides; the copy holds only the session's own ready cards | `test_one_resident_cannot_reach_anothers_request_or_copy` |
| P2 | A manager of building B, or the committee, reaches a request of building A | `_request_of` reads through the viewer: a request of an unmanaged building is the uniform not-found; every route `require`s `tenants.manage` on the building | same test |
| P3 | Consent given by an inbound WhatsApp message (a forged or replayed "yes") | the inbound path calls only `withdraw`; no inbound text can set consent | `test_an_inbound_message_can_only_withdraw_and_only_for_its_own_number` |
| P4 | An opt-out word from another number withdraws a resident's consent | the number is the sender's own WhatsApp id; only cards holding that number's hash change | same test |
| P5 | An inbound flood fills memory or the log | non-words dropped before the queue; queue capped at 500 (a full queue is counted); nothing logged with the number or text | `test_an_inbound_message_can_only_withdraw_and_only_for_its_own_number`, `test_p9_the_opt_out_queue_is_capped_and_a_full_queue_is_counted` |
| P6 | The hook's answer tells whether a number is a resident's | the same answer for a known and an unknown number | same test |
| P7 | An export carries a column it should not (a later change adds a column to a query) | allow-list per table; every row re-checked; a stray key stops the copy (500, no data) | `test_an_export_never_carries_a_column_outside_the_allow_list` |
| P8 | A copy leaves without a trace | the management's copy is logged (sensitive class) and audited before the body leaves; the gate logs per card | `test_the_managements_copy_is_logged_before_it_leaves_and_reads_on_the_read_connection` |
| P9 | A ready copy stays readable for ever | `ready_until` (7 days); the pass closes it (-> done) | `test_the_retention_pass_deletes_exactly_what_is_due` |
| P10 | Erasure from the app alone (a stolen phone erases a resident) | the app only asks; the management carries it out with a typed confirmation (and step-up when on) | `test_an_erasure_asked_in_the_app_waits_for_the_management` |
| P10b | One manager erases a resident, or takes a resident's whole copy, alone | a request recorded in the management is carried out by another manager; no "erase now" route; the hand-over leaves out what the caller may not see | `test_p1_*` |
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
9. **Round 2, P1 - two managers, not a permission.** `docs/security/` has no four-eyes mechanism and no approver permission to reuse;
   the built-in management role holds every permission of the module, so a separate "approve" permission would be held by the same
   people and separate nobody. What exists is a sensitive permission + step-up + the log; on top of it, a request the management records
   is carried out by another user than its recorder (identity, not role). A request from the resident's app needs one manager (the
   resident is the other party). An installation with one manager: the resident asks in the app, or the system administrator carries it
   out (open question 2).
10. **Round 2, P7 - card re-use.** An erased (purged) card is never used again (cannot be edited, moved or given a number; pinned). A
   live card given to the next tenant by editing name and number is not blocked in this row (the card editor is CORE's): the new number
   withdraws the card's privacy requests, ends the old number's phones and clears consent; the card's history stays with it (residual
   risk 8). Recommended follow-up for CORE: the editor warns when name and number change together on a card with history.
11. **Round 2, P8 and P4 - the purge clock starts at the removal.** A passed `lives_until` removes; a deleted parent counts as a removal
   at its deletion; the purge is always `former_resident_days` later.
12. **Round 2, P3 - no value in the log.** Rows are rewritten (not deleted) so the building's record keeps "what changed, when"; the
   rewrite is the log's one existing delete window, so the core's "one delete path" test still holds.

## Open questions (the recommendation first; built as recommended where it applies)

1. ~~FILE's export table in "my data"~~ - **closed by the lead (decision a, 16.12)**: merged without the file section; follow-up row
   TENANTS-MYDATA-FILE builds a dedicated function without a viewer.
2. The person's activity rows at erasure: **recommended (built)** - kept (append-only, no values, the building's record; card purged,
   so they read "former resident"; they leave by the retention clock). Other: delete them at erasure (needs a second delete path in the
   log, which the core's test forbids today).
3. A new consent notice text: **recommended (built)** - the version is stored with every answer; asking again on a new version is a
   later decision. Other: ask every resident again when the version changes.
4. The retention pass while the module is off: **recommended (built)** - it runs (retention is a duty). Other: pause it with the module.
5. (round 2) An installation with a single manager: **recommended (built)** - the second approver may be any other user with
   `tenants.manage` on the building (e.g. the system administrator); the resident can always ask in the app. Other: let the recorder
   carry out after a waiting time (weaker).
6. (round 2) A failed card in the retention pass: **recommended (built)** - counted in the pass's audit row and logged without a value.
   Other: also an orange health warning (needs a tenants health hook - not in this row). **Lead, 16.12: the health warning stays a
   follow-up.**
7. (round 2) The card editor and re-use: **recommended** - a CORE follow-up warns when name and number change together on a card with
   history (Decision 10). Other: block it outright.
8. (round 2, FILE's F2) Showing a phone number has no rate limit; this row's copy writes `reveal.phone` but adds no limit of its own -
   the limit belongs where numbers are shown (FILE / CORE). **Lead, 16.12: follow-up row TENANTS-REVEAL-HOURLY-CAP, not now.**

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

**Review round 2, PC** (`run_heavy`, each file on its own, at the fix commit's tree; the train's head 872f55cd5 merged in):
* red (`f01ce9f28`, the 22 new tests): **21 failed, 1 passed** - every failure for the finding's own reason (e.g. P4:
  `TenantsError tenants_card_gone` in the pass and a 500 on the erasure; P1: no `second_needed` / `omitted`; P2: periods from before
  the move-in; P3: the names in `card.updated`); the one that passed (an erased card is never used again) already held.
* green, the same 22: **22 passed**; the whole `test_tenants_privacy_2690.py`: **49 passed** (exit 0).
* neighbours, each file separately, all exit 0: tenants core **45 passed**, gate **46**, gate attacks **76**, residents **23**, structure
  **33**, backup **8**, restore safety **11**, janitor **12**, singletons **4**, error contract inventory **7**, wire drift **15**, wire
  ratchet **7**, wire route coverage **5**, routers table **10**, GET routes on the read connection **815**, RBAC matrix **2**.
* `test_tenants_wa_2690.py`: first run **31 passed, 1 failed**, the second run **32 passed** (exit 0). The one that failed,
  `test_a_failed_job_whose_outcome_cannot_be_written_logs_no_provider_text`, is a timing race of that test: the worker writes its
  "database is locked" line after its in-flight count drops, so `settle()` can return before the line is there (the captured log shows
  it arriving after the assertion). This row does not touch `wa.py`, `delayed_worker.py` or the test. Alone, under other jobs' load:
  1 of 3 passed here, 3 of 3 on the train's head; then alternating the two trees under the same load: **5 of 5 passed on each**.
  Recommended for the WhatsApp row: the test waits for the line (or the worker logs before it drops the count).
* `gen_wire_types.py` and `api_inventory.py` re-made (the erase route gone, `second_needed`, `opt_out`); app build (`npm run build`):
  exit 0; residents' build: exit 0; `tsc -p tsconfig.tests.json`: exit 0; eslint (the five touched files): exit 0; English report:
  `msg/tenants-privacy` 54 keys, 0 missing.
* `evidence-tenants-privacy-2690` + `evidence-resident-privacy-2690` + `unit-i18n-en-ratchet-2490`, three projects (`--workers=2`):
  **39 passed** (the "waiting for another manager" row, the opt-out counts, the erase texts' "what stays").

**Review round 3, PC** (`run_heavy`, each file on its own):
* red (`37712c319`, the two new tests and the extended P1 test): **3 failed** (reasons in "Review round 3").
* green: the same 3 **passed**; the whole `test_tenants_privacy_2690.py`: **51 passed** (exit 0).
* neighbours, each file separately, all exit 0: backup **8 passed**, restore safety **11**, backup drill **13**, off-box restore **16**,
  janitor **12**, tenants core **45**, wire drift **15**, wire ratchet **7**.
* `gen_wire_types.py` re-made (`wire-backup.ts`: the restore's `tenants`); app build (`npm run build`): exit 0;
  `tsc -p tsconfig.tests.json`: exit 0; eslint (the three touched files): exit 0; `evidence-tenants-privacy-2690`, three projects
  (`--workers=2`): **9 passed** (the waiting row's new text).

**NOT_RUN**: the full backend suite; the test server (rounds 2 and 3 ran on the PC only); the residents' browser spec in round 3 (no
residents' text changed); pixel baselines (this row adds no pixel spec); the
residents' red browser step (round 1, above); any check on a real site (none is allowed for this row).

Screenshots (run 1, test server `~/work/TENANTS-PRIVACY-2690-out/shots/`): the operator list (three sizes), the phone's retention view,
the residents' consent, "my data", the ready copy and the erase confirmation (three sizes each).

## Merge notes

* **TENANTS-FILE-2690** (not merged into this branch; the lead merges both on the train). **The person's copy is complete without a
  file section** (lead decision a of 16.12, review item I1): the card's activity rows - the file's `reveal.*` and `file.exported` rows
  included - are already the copy's `activity` section (`at`, `action`, `actor_kind` only); a unit's own rows are not about a person.
  There is no `DERIVED_TABLES` and no place kept for a section; follow-up row **TENANTS-MYDATA-FILE** adds one later through a dedicated
  function that needs no viewer and never names staff (it then adds its table to the allow-list and its section to `_PARTS`).
  * FILE's action words (`file.py` ACTION_WORDS) need labels for this row's actions `privacy.ready`, `privacy.declined` and (round 2)
    `privacy.withdrawn` - in `file.py` (he, en) and in `frontend/src/tenants/file-words.ts` + its English pack (re-review M2); the
    committee filter should leave out `privacy.%` (review F4 - FILE's file).
  * **FILE's two tests that expect "old name -> new name"** for a live resident go red at the merge: this row's P3 fix logs a rename as
    `{"changed": true}` only. Update their expectation to "the name changed" (re-review M1).
  * **The management's hand-over of a ready copy passes FILE's export window** (re-review M3 / N5): in
    `routers/tenants_privacy.hand_over_copy`, before the body is built, `take_window(request, v, building, "export")` (FILE's
    `routers/tenants_file.py`), plus one assertion in `test_tenants_privacy_2690.py` that the window's refusal comes before any log row.
  * If FILE ever adds a table: a retention rule (`retention.RULES`), its columns in `EXPORT_COLUMNS` / `EXCLUDED_COLUMNS` (or
    `NOT_ABOUT_A_PERSON`), and a `backup_lists` decision - the schema walks fail until it does; anything about the person that FILE's own
    export grows must also be cleared by `privacy.erase_card`. A new action that writes values must be added to
    `retention.VALUE_ACTIONS` (round 2, P3).
* `frontend/src/i18n/lang/en.ts` is generated: after merging another row's catalogue, re-run `node scripts/i18n-split-langs.mjs`
  (import numbers shift; never hand-merge). The same for `contracts/API_INVENTORY.md` (`scripts/api_inventory.py`) and
  `frontend/src/api/generated/*.ts` (`scripts/gen_wire_types.py`) - re-made, never hand-merged (re-review M4).
* Edits in other rows' files (one or few lines each): `services/tenants/activity.py` (`privacy.ready`, `privacy.declined`, round 2
  `privacy.withdrawn` in ACTIONS), `services/tenants/store.py` (round 2, P3: a rename logs `{"changed": true}` instead of the names),
  `services/tenants/privacy.py` registers a card hook at import (`registry.register_card_hook`: a new number withdraws requests),
  `gate_app.py` (consent stores the notice version), `backup_lists.py` (`NEVER` + `after_restore`), `services/backup.py` (one call;
  round 2: it passes `settings.data_dir` so a restore can erase again; round 3: its counts go into the answer as `tenants`),
  `wire/backup.py` (round 3: `BackupRestoreBackupTenants` and the `tenants` field of the restore's answer),
  `services/janitors.py` + `tests/test_janitor.py` (one step, golden line), `services/ha_sync.py` (`inbound_wanted`, the privacy hook,
  `inbound_rejudge`), `routers/__init__.py` (one mount), `scripts/gen_wire_types.py` (one family), `vocabulary.py` + `i18n/tenants.ts` +
  English pack (the word "privacy"), `tenants/shell.ts` (the tab), `resident/registry.ts` / `sections.ts` / `section-settings.ts` (settings
  parts), `tests/gate_always_run.json` (this row's file), and the tab pins in `unit-tenants-core-2690.spec.ts`,
  `evidence-tenants-shell-2690.spec.ts`, `evidence-tenants-structure-2690.spec.ts` (a `tenants.manage` user now sees "פרטיות").
* Migration number 0249 follows the train's 0243-0248; a later row takes 0250.

## Registry lines (for `management/*.json`; not edited by this row)

* tasks.json, row `TENANTS-PRIVACY-2690`: state `review`, branch `pilot/TENANTS-PRIVACY-2690`, head (see the report), change note
  `docs/changes/TENANTS-PRIVACY-2690.md`.
* tasks.json: a new row **TENANTS-MYDATA-FILE** (the file section of the person's copy through a dedicated function without a viewer,
  never naming staff; review I1).
* tasks.json: new follow-up rows (lead, 16.12): **TENANTS-REVEAL-HOURLY-CAP** (an hourly ceiling on showing numbers) and a health
  warning for a retention pass step or card that keeps failing (re-review N7; name to be chosen by the lead).
* test_catalog.json: `smplwise_vms/backend/tests/test_tenants_privacy_2690.py` (51 tests, tier M, security), `frontend/tests/evidence-resident-privacy-2690.spec.ts`
  (4 tests x 3 projects), `frontend/tests/evidence-tenants-privacy-2690.spec.ts` (3 tests x 3 projects).
