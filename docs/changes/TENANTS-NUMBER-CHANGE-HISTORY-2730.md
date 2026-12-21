# TENANTS-NUMBER-CHANGE-HISTORY-2730 - after a number change, the new number sees none of the previous holder's history and gets a limited copy; review fixes of TENANTS-PRIVACY-PHONE-SWAP-2730

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-NUMBER-CHANGE-HISTORY-2730`, from `origin/pilot/TENANTS-PRIVACY-DEPARTED-2730` (`dd5bf5f7a`; it holds TENANTS-PRIVACY-PHONE-SWAP-2730, whose watch week this row builds on, and the departed-resident rows) |
| Rows | **TENANTS-NUMBER-CHANGE-HISTORY-2730** (registered 18.12) and the **review fixes of TENANTS-PRIVACY-PHONE-SWAP-2730** (the security review of 19.12 of the number swap and the departed resident: its findings 1 and 2, blocking, and 3, 8 and 9; the lead put them on this branch - same mechanism, same files). One change note for both, as the lead asked. |
| Status | **Built and pushed for the 2.73 train.** Red first (`873f69087`, corrected in `b0af51a77` - two of its tests tried to move rows of the append-only activity log; against the old code at `873f69087`, 18 tests: **16 failed, 2 guards passed**), then the fix (`4f2cc5516`). On the PC: the row's files and their neighbours - 917 tests, 915 passed, 1 skipped, 1 failed (a request asked in the change's own second; fixed in the same commit and re-run with the privacy files: 219 tests, 219 passed); the frontend checks green (section Tests). Playwright evidence and pictures: NOT_RUN (the server is off for this wave). |
| Migration | **None.** Everything is built on the four columns of PHONE-SWAP's migration (`phone_changed_at`, `phone_changed_by`, `same_person_at`, `same_person_by`) and on the activity log. No column, no CHECK value, no new table. |
| Next step | 1. The lead merges the branch into the 2.73 train after PHONE-SWAP and DEPARTED (this branch contains both). 2. The train's gate runs the NOT_RUN items in section Tests. 3. Registry: the row's status and evidence lines (in the agent's report; `management/*.json` was not edited here). 4. The owner's questions below (built as recommended). |

## The finding, in short

PHONE-SWAP (2.73) opened a watch week after the management writes another number on a card: requests wait, the one who wrote the
number does not carry them out, the previous number is told, and the new number's phone does not see the card's earlier inquiries.
What was still open:

* **The copy.** A copy asked from the new number inside the week waited until the week ended - and then held everything of the card:
  the previous holder's inquiries (to the committee and to the management) with their conversation, the messages they received and
  read, their consent answers, payment reports, activity rows, app-link sends and earlier privacy requests.
* **The inquiry list** took the newest 50 before it hid the earlier ones, so the previous holder's inquiries could push the new phone's
  own out of the list, and the limits of new inquiries counted the hidden ones (a refusal that said the card has earlier inquiries,
  and stopped the new phone from writing).
* **The review of 19.12** (blocking): one manager could keep the previous number from being told (remove the number, then write a new
  one in a second edit), and the new number's phone saw the card's earlier **messages** and **privacy requests** at once.

## What changed - TENANTS-NUMBER-CHANGE-HISTORY-2730

### The copy (`gate_privacy_data.build_copy`, `gate_number_watch.copy_from`)

* A copy request asked **inside the watch week** of the card's last number change, while nobody confirmed that the new number is the
  same person, holds only what was recorded on the card **since the change** - wherever it is delivered: the app's
  `GET /r/api/privacy/copy` (`pd.ready_cuts`) and the management's hand-over (`privacy.copy_of_request`). The limit is decided by when
  the request was asked (such a copy waits for the end of the week anyway; a change withdraws every open request, so the card's last
  change is the one the request came after). A copy asked after the week holds everything, like the inquiry list then (residual risk 8;
  see question 1). Another manager's "same person" confirmation gives the whole copy.
* Section by section (`CopyPart.limit`, a new field; a section registered without one is left out whole of such a copy - fails closed):
  * kept: the card (its name and apartment are what the app shows the new number anyway), the extra units, the apartment's payment
    rows (the payments tab's own rule), the phones of the card's number now;
  * the card's earlier marketing answer and app-link send marks (dated before the change) are blanked;
  * only rows dated since the change: inquiries (both addressees), messages received, payment reports, link sends, privacy requests
    (never one the change withdrew - it was open when the number changed, so it was the previous holder's, even in the same second);
  * only rows strictly after the change: the activity rows and the consent answers - the rows the change itself wrote are about the
    previous holder (their requests withdrawn, their consent reset - its `from` is their answer - their number told); a consent reset
    by a number change is never in such a copy.
* The copy names the time: `limited_from` (a list of times, one per limited card; `[]` for a whole copy). The cards without a limit
  are read together exactly as before; a limited card's sections are read after them.
* The resident's page (`section-privacy.ts`) shows under the copy's summary: "The copy leaves out what was recorded on the card before
  its number was changed on {date}." (Hebrew and English).
* The management's list: `copy_from` on an open or ready copy request inside the week (null otherwise), and the screen
  (`tenants-privacy.ts`) says "The copy will hold only what was recorded since the number change on {date}, unless another manager
  confirms it is the same {resident}" (Hebrew and English). The hand-over's `privacy.export` row carries `limited: true`; the app's too.

### The inquiry list and its limits

* `gate_inquiry_store.inquiries_of_cards(..., hidden=)`: the earlier inquiries are left out by the query itself, before `LIST_MAX`.
* `check_new_inquiry(..., since=)`: the unopened inquiries and today's inquiries are counted from the change's time when the phone does
  not see the card's history - the previous holder's inquiries neither block the new phone nor reveal themselves through a refusal.
  The new phone's own inquiries are counted as before.
* The committee's inquiries: both addressees are hidden alike (list, conversation, reply, photo) - pinned with a photo now.

## Review fixes (Fable, 19.12) - TENANTS-PRIVACY-PHONE-SWAP-2730

| Finding | Fix |
|---|---|
| **1 (blocking)** a manager removes the number, then writes a new one: nobody is told, nothing logged | `privacy.number_notice` treats a **removed** number like a changed one (same consent rule, same one-a-day limit): the removal already tells the previous number. Every change of an existing number is logged (`privacy.notice` `kind: number`, `notice: none` when nobody is told). A notice that could not be queued is logged (`outcome: not_queued`) and does not count against the day's limit. The watch week opens at the second edit (a number written on a card without one - as before; pinned). The management's list shows, for a request inside the week, whether the previous number was told: `number_notice` = `sent` / `pending` / `not_sent` (the notices of the 7 days before the change count, so the removal's notice is seen), and the screen says so. |
| **2 (blocking)** the new phone sees the card's earlier messages and privacy requests during the week | `gate_app.Resident.hidden` (computed with the session: `gate_number_watch.hidden_since`) and `gate_number_watch.hidden_sql` apply the inquiries' rule in the reading itself: the messages feed, its paging cursor, "delivered" and "read" (`gate_message_store`), the resident's request list (`gate_privacy_data.requests_of`, also after "I did not ask for this"; a request the change withdrew is hidden even when it was asked in the change's second) and the home screen's count of requests on the resident's behalf (`/r/api/me` `privacy_behalf`). A message sent to the card before the change answers like one the resident never received (404); after another manager's confirmation, or after the week, they show again. |
| **3** a consent switched off by the management just before the change cancels the notice | `privacy._consent_for_notice`: a consent the management or the residents' import switched off (from `yes`) in the 7 days before the change, with no answer by the resident since, still counts for this notice (a security notice). The resident's own "no" (the app, the opt-out word) always holds; a reset by an earlier number change was another number's. |
| **8** hidden inquiries counted in the list's cut and in the limits | Fixed with the row (above). |
| **9** a notice that could not be queued stays "queued" and holds the next one | Fixed with finding 1 (`not_queued`). The second half (the background task and the commit) was not changed: see "Not fixed here". |

**A phone paired to a card without a number change** (the lead's extra check): a manager with `tenants.manage` cannot - a pairing
needs the code the number receives by WhatsApp, and approving a phone that waits for approval only lets in a phone that already passed
that code. The **system administrator** can produce a one-time join code for a card whose number refused WhatsApp
(`POST /tenants/cards/{id}/join-code`, `system.configure` only, logged as `pair.join_code`) and hand it to anybody; a phone paired with
it sees the card's whole history and no watch week opens. Recorded, not changed (question 4).

**Not fixed here** (the review's other findings, outside this row's files or not small): 4 (a removal, then a "former resident"
erasure skips the wait - DEPARTED's path), 5 (the migration's final number - the train's merge), 6 (the history shows again by itself
after 7 days - an owner decision, question 1), 7 (a change made before the upgrade opens no week), 9 second half (a test of the notice
through the HTTP path with the real queue), 10, 11, 12.

## Wire and routes

* `TenantPrivacyRequest` gains `number_notice` (`sent` | `pending` | `not_sent` | null) and `copy_from` (a time or null);
  `frontend/src/api/generated/wire-tenants-privacy.ts` regenerated (`scripts/gen_wire_types.py`). No new route.
* The copy (app and hand-over) gains the top-level key `limited_from` (a list of times). The copy is a download (`NO_JSON`).
* `privacy.notice` rows: `notice: none` also for a removal, `outcome: not_queued` (new value). `privacy.export` rows: `limited: true`.
* No new activity action, no new refusal code.

## Tests

New test files (red first):

* `smplwise_vms/backend/tests/test_tenants_number_change_history_2730.py` (9) - the copy in the app and in the management's
  hand-over (both addressees' inquiries, messages, payment reports, link sends, consent answers, activity rows and earlier requests of
  the previous holder are not in it; the new phone's own are; `limited_from`; the hand-over's log row `limited`), the management's
  list (`copy_from`), another manager's confirmation (the whole copy), a copy asked after the week (the whole copy), a card whose
  number never changed (unchanged), the committee and the management inquiry and its photo hidden from the new phone, the list cut
  after the hiding, the limits of new inquiries.
* `smplwise_vms/backend/tests/test_tenants_privacy_phone_swap_review_2730.py` (9) - review findings 1 (removal then a new number:
  one notice, the week opens at the second edit, a request waits; `notice: none` logged; `not_queued` logged and not counted;
  `number_notice` sent / pending / not_sent), 3 (a consent the management switched off just before; the resident's own "no" and an
  old switch-off are kept), 2 (messages: feed, cursor, read, delivered; privacy requests and the home screen's count).

| Run (PC, through the machine's heavy-job queue) | Result |
|---|---|
| Red: both files against the old code (`873f69087`, tests of `b0af51a77`) | **16 failed, 2 passed** - the 2 are guards that pass by design: the committee inquiry and its photo were already hidden in the list by PHONE-SWAP (the copy test is the red one for the committee), and the resident's own "no" was never overridden. Failures for the expected reasons: the previous holder's committee inquiry in the copy, no `copy_from` / `limited_from` / `number_notice`, the new phone's inquiry missing from the list, `inquiry_limit` from hidden inquiries, no notice at a removal, no `not_queued` row, no notice after a switch-off, the old message and the old requests listed. (A first red run, before `b0af51a77`, failed 18 of 18, two of them on the append-only log.) |
| Green 1 (`4f2cc5516` without the last request rule): the 2 new files, `test_tenants_privacy_phone_swap_2730`, `..._departed_2730`, `test_tenants_privacy_2690`, `..._on_behalf_2710`, `..._behalf_harden_2720`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_inquiries_2690`, `test_tenants_messages_2690`, `test_tenants_core_2690`, `test_tenants_wa_2690`, `test_tenants_multi_unit_2700`, `test_tenants_residents_2690`, `test_tenants_import_2690`, `test_tenants_file_2690`, `test_tenants_link_2690`, `test_tenants_answers_a_2690`, `test_tenants_structure_2690`, `test_tenants_answers_b_msg_2690`, `test_tenants_answers_b_inbox_2690`, `test_backup.py`, `test_backup_sensitive.py`, `test_wire_routers_b_2450.py` (generated types `--check`), `test_wire_route_coverage_2460.py`, `test_wire_ratchet_2480.py`, `test_wire_drift_2550.py`, `test_routers_table_2440.py`, `test_router_sql_ratchet_2620.py`, `test_tenants_android_2690.py` | 917 tests: **915 passed, 1 skipped, 1 failed** - an erasure recorded in the same second as the number change was listed to the new phone; fixed (a request the change withdrew is the previous holder's, whatever its second) |
| Green 2 (`4f2cc5516`): the 2 new files and the privacy files (`phone_swap`, `departed`, `privacy_2690`, `on_behalf`, `behalf_harden`, `gate_2690`) | **219 passed**, 0 failed |
| Frontend, one run: `tsc --noEmit -p tsconfig.json`, `tsc --noEmit -p tsconfig.tests.json` | both clean |
| `eslint` on the changed source files | clean (the two evidence specs are outside the lint's files) |
| `vite build -c vite.resident.config.ts`, then `unit-resident-2690`, `unit-tenants-privacy-phone-swap-2730`, `unit-tenants-privacy-behalf`, `unit-i18n-en-ratchet-2490`, `unit-i18n-lang-packs-2443` (`playwright.unit.config.ts`, 2 workers, `SW_RESIDENT_BUNDLE` = the fresh build) | **61 passed**, the resident budget test included (39,825 bytes gzip as summed here, under 43,008) |
| `ruff check` on the changed Python files | clean |

**NOT_RUN** (for the train's gate on the server):

* Playwright evidence and their pictures: `tests/evidence-tenants-privacy-2690.spec.ts`, `tests/evidence-tenants-privacy-behalf.spec.ts`
  (their mocks carry the two new request fields as null, so their rows look as before), `tests/evidence-resident-privacy-2690.spec.ts`
  (the copy's summary gains one line only for a limited copy). Command (frontend folder):
  `npx playwright test tests/evidence-tenants-privacy-2690.spec.ts tests/evidence-tenants-privacy-behalf.spec.ts tests/evidence-resident-privacy-2690.spec.ts --workers=2`
* `npm run lint` over the whole of `src`, `npm run gate:unused-exports`, the full backend suite (the gate).
* A test of the number notice through the full HTTP path with the real queue (the review's missing test 10) - not written.
* The runner watch (`push_watch`): the server is off for this wave.

## Questions (built as recommended; the owner may change them)

1. **After the week, does the history show again by itself?** Built: **yes, as the row says** ("until 7 days pass or a second manager
   confirms") - the inquiry list, the messages and the requests show again after the week, and a copy asked after the week holds
   everything (residual risk 8). Option b (the review's finding 6): the history before a change stays hidden, and a copy stays
   limited, until another manager confirms it is the same person, with no time limit - closes the "card handed to the next tenant by
   editing" case too, but a resident who really changed their phone needs a manager to act before seeing their own history.
2. **A copy asked inside the week, delivered after it.** Built: it stays limited (decided by when it was asked; the confirmation is
   possible only while the week runs). The resident can ask again after the week for the whole copy once this one is handled. Option
   b: decided at the download (then the limit would never apply - such a copy always waits for the end of the week).
3. **What stays in a limited copy.** Built: the card (name, apartment, the new number), the apartment's payment rows, the extra units and
   the number's own phones stay; everything dated before the change goes. Option b: the card's dates and the apartment's payment rows
   from before the change go too (the card keeps only the new number).
4. **The system administrator's join code** pairs a phone to a card without changing its number, so no week opens. Recommended: a)
   leave it (the administrator's tool, logged, the administrator is "another manager" for the week anyway); b) a pairing by a join code
   opens the same week (the earlier history hidden for 7 days unless another manager confirms).
5. **The notice and the WhatsApp consent.** Built: a consent the management switched off in the 7 days before the change still counts
   (the review's recommendation). Option b: the security notice goes to every previous number whatever its consent (only a resident's
   own "no" by the opt-out word stops it).
