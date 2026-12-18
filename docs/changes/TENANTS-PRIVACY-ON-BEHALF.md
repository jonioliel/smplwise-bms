# TENANTS-PRIVACY-ON-BEHALF - a privacy request recorded on behalf of a resident (Tenant Relations, 2.71)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-ON-BEHALF-2710`, from `origin/release/2700-all` 27002cb01 |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 5.7-5.9; `docs/security/TENANTS_RESIDENT_GATE.md` sections 10, 11; `docs/changes/TENANTS-PRIVACY-2690.md` (the privacy row this one extends) |
| Status | **Built**, round 1 red first (tests `db91f60ce`, code `b4ce7f99d`, the evidence fix and screenshots `63dfccfb7`); **round 2 built** (red `157d9af51`, `e1562b30c`, then the code). Every number in "Tests" is from a real run on the PC |
| Round 2 | The review (`private/review/REVIEW_TENANTS_PRIVACY_ON_BEHALF_2710_2026-12-17.md`, APPROVED with minor fixes) and the owner's decision on its M1 (17.12): see "Round 2" below. Red first (`157d9af51` the review's tests, `e1562b30c` the owner's M1), then the code (`41f51faad`) |
| Round 3 | The re-review (`..._R2_2026-12-18.md`, APPROVED with minor fixes) and the lead's decisions 18.12: see "Round 3" below. Red first (`b3bdddfc5`), then the code |
| Migration | **0253_tenants_privacy_behalf.sql** (round 2, the owner's M1; round 3: `whatsapp_at` and the backfill of open erasures recorded on behalf before it): `hold_until`, `notice`, `withdrawn_why`, `whatsapp_at` on `tenant_privacy_requests`. **The number is re-checked when the train merges this branch** (0253 = the next free number after 0252 on `release/2700-all`; a row that lands first with 0253 means this file is renumbered - nothing reads the number) |
| Next step | 1. the train merges this branch (no conflict expected outside the files listed in "Merge notes"; re-check the migration number); 2. the registry lines at the end go into `management/*.json` (this row does not edit them) |

## What changed

The server route to record a request already existed (`POST /tenants/privacy/requests`, row TENANTS-PRIVACY-2690); no screen used it, so
the client call had been removed in 2.69. This row adds the screen and the transparency around it.

### Server

* **The activity row says "on the resident's behalf"** (`services/tenants/gate_privacy_data.ask`): a request the management records
  writes `privacy.requested` with `{kind, via: "management", on_behalf: true}`. Who = the row's actor (`actor_kind` user, `actor_ref` the
  user id), for whom = the row's card, when = the row's time. The same row is audited (`tenants.privacy.requested`, the `privacy.` prefix)
  with the acting principal, the card as the resource and `on_behalf` in its details. A request asked in the app keeps `{kind, via: "app"}`.
* **The management's view names the recorder** (`services/tenants/privacy.view` / `_LIST_SQL`): `asked_by_name` - the recorder's name
  read from `users` at read time (display name, else user name), as the resident file's log does (`file._names`); `""` for a request from
  the app or a user no longer known. Wire: `TenantPrivacyRequest.asked_by_name`.
* **The record's answer says when nothing new was recorded**: `privacy.record` returns `(request, existing)`; the route answers
  `{request, existing}` (new wire model `TenantPrivacyRecorded`). `existing` = an open request of that kind was already there (asked in
  the app, or recorded earlier) - it is the answer, and no second row or log line is written (the existing rule: one open request per
  card and kind).
* **The resident's view carries `via`** (`gate_privacy_data.request_view`, the gate's `GET` / `POST /api/privacy`): `management` = the
  request was recorded on the resident's behalf. No staff name or id ever reaches the resident (security document section 11: the gate
  never names staff; `asked_by` and `handled_by` stay out of the gate's answers and out of the person's copy).
* Unchanged on purpose: permission (`tenants.manage` on the card's building - `require` with the audited 403; a building the caller does
  not manage is the uniform 404), one open request per card and kind, and the rule that a request recorded in the management is carried
  out by **another** manager (409 `tenants_privacy_second_manager`). Nothing closes a request by itself: the retention pass deletes only
  handled requests.
* Generated files re-made: `frontend/src/api/generated/wire-tenants-privacy.ts` (`scripts/gen_wire_types.py`), `contracts/API_INVENTORY.md`
  (`scripts/api_inventory.py`: the record route's model name).

### Web interface

* **Operator, privacy tab** (`frontend/src/tenants/tenants-privacy.ts`): a button "בקשה בשם דייר" ("Request for a resident") in the tab's
  top bar, shown only when the summary says this user manages a building (`can_manage`). A row the management recorded now reads
  "הוגשה בשם הדייר על ידי <name>" ("Made on the resident's behalf by <name>"), or "... על ידי ההנהלה" when the user is no longer known;
  a row from the app still reads "מהאפליקציה". The tab's note after recording: recorded for <name>, another manager will handle it - or
  "already has an open request like this (from the app / recorded by the management); no second request was recorded".
* **The dialog** (`frontend/src/tenants/privacy-behalf.ts`, element `tenants-privacy-behalf`, inside the real `sw-dialog`): building
  (a select only when the user manages several), a search of the building's current residents by name or apartment (the existing
  `POST /tenants/buildings/{id}/cards/search` - the text in the body, never in the address), at most five results as radio rows with
  name, apartment, floor and an "has the app" tag, "N more - narrow the search" instead of a longer list (the dialog never scrolls),
  the kind (copy / erasure; for an erasure: "nothing is erased now - another manager carries it out after typing ERASE"), a check box
  "the request came from <name> personally (by phone, at the office or in writing)", and the transparency note: logged under your name
  with the time and the resident's name, another manager or the system administrator handles it, the resident's page shows it was made
  on their behalf by the management. "Record the request" stays disabled until a resident is picked and the box is ticked.
* **Pure logic** (`frontend/src/tenants/privacy-behalf-logic.ts`): the managed buildings, the search body, what is still missing, the
  answer's outcome, the row's source. Client call `recordRequest` in `privacy-api.ts`.
* **Residents' page** (`frontend/src/resident/section-privacy.ts`, "my data"): an open or ready request with `via: 'management'` shows
  "הבקשה הוגשה בשמך על ידי חברת הניהול. אם לא ביקשת אותה, אפשר לפנות לחברת הניהול." under its line (Hebrew and English side by side, the
  page's own words table). The resident's own requests show nothing new.
* Texts: every operator text through `tr()` of `i18n/msg/tenants-privacy.ts` with its English in
  `i18n/lang/en/i18n/msg/tenants-privacy.ts` (the unused "נרשמה בהנהלה" removed). Words that depend on the site kind (resident / tenant,
  apartment / unit) come from `tenantsWord` / `tenantsWordFor`. No host-platform name anywhere.
* Design: built in the real components with the module's existing tokens and patterns (the tab's panel, tags and dialog; the
  impeccable skill's refinement path - an Operate surface, the incumbent look as the authority, its craft floor checked).

## Round 2 - the review's findings and the owner's decision on M1

### The owner's decision on M1 (17.12, option a, with settings)

The review's M1: an erasure recorded on the resident's behalf could be carried out before the resident knew of it. The owner decided:

1. **A wait.** An erasure recorded on the resident's behalf is not carried out before `hold_until` (the time it was recorded + the
   setting `privacy.behalf_erase_wait_days`, default 7, 0-30, fixed at recording). The server enforces it in
   `services/tenants/privacy.before_erase` (the one hold every erasure passes): 409 `tenants_privacy_on_hold`, Hebrew and English text,
   `hold_until` in the details. The row reads "ממתינה עד <date>" and has no erase button until then. Nothing runs by itself afterwards:
   another manager carries it out as before. A copy never waits; neither does the resident's own erasure from the app.
2. **A notice to the resident when it is recorded**, through the module's existing ways only (no new channel): the residents' page
   (the card's number has a paired phone; the home screen's card "the management made a request on your behalf", from the gate's
   `/api/me` `privacy_behalf`) and the module's WhatsApp interface (`wa.send_message`, only when `wa.may_receive` allows it and a
   WhatsApp number is mapped). The WhatsApp text has no staff name, no link, no building; it leaves after the transaction committed.
   The way (`app` / `whatsapp` / `app_whatsapp`), or `none` (no channel) / `off` (the setting), is kept on the request (`notice`),
   logged and audited (`privacy.notice`), and shown to the management: "לא נשלחה הודעה: אין לדייר ערוץ". A WhatsApp notice that did
   not leave turns `failed` (the outcome is logged too).
3. **"לא ביקשתי"** on the residents' page beside an open request made on the resident's behalf (`POST /<prefix>/api/privacy/not-requested`):
   it withdraws the request (`withdrawn_why: not_requested`), logged and audited with the resident's device as the actor; the
   management sees "הדייר ביטל: לא ביקש". Only the resident, only their own request, only while it is open (another resident, a staff
   session, a handled or carried-out request: 404/401, nothing changes). Not shown once the request was handled.
4. **Settings** in the module's existing settings screen (the privacy group, the same rows): the wait (0-30 days, default 7; at 0 the
   warning "מחיקה בשם דייר תתבצע בלי זמן המתנה לדייר") and "הודעה לדייר" (default on; when off, "בקשה בשם דייר תוגש בלי הודעה לדייר").
   Both are **system** keys (`system.configure`): the protection is against the management itself (a custom role with
   `tenants.configure` gets 403). Every change is audited by the existing settings route (`tenants.settings`, `from`/`to` per key).
   The settings live in the existing settings document - no migration for them; the migration is for the three request columns.

### The review's other findings

* **M2 (lead's decision):** the record's body now requires `attested: true` and `channel` (`in_person` / `phone` / `written`); both
  go into the activity and audit rows. Anything else - a missing or false `attested`, another channel, an extra field - is 422. The
  dialog has a channel choice (nothing chosen by default) and the confirmation box; "Record the request" waits for both. This replaces
  decision 5 below (the box was the screen's only).
* **L1** a declined request made on the resident's behalf keeps the "made on your behalf" mark on the resident's page.
* **L2** `existing` is decided by the write itself (`gate_privacy_data.ask_one`: the insert, or the unique index's refusal).
* **L3** fail closed: a recorder without a user id records nothing (403 `tenants_privacy_no_actor`); a request with an empty
  `asked_by`, or a caller without a user id, never counts as "another manager".
* **L4** the recorder shows as "display name (username)" when they differ; a purged account shows nothing ("by the management").
* **L5** security document section 11 and section 14 item 11 rewritten (the owner's decision, the transparency rules, what stays open).
* **L6** exact codes per role in the tests (viewer 403, committee 403, another building's manager 404, each denial audited).
* **Note 8** the recorder may decline what they recorded - locked in a test.
* **Review case 9 (deviation, kept):** a new number on the card withdraws an open request made on the resident's behalf, like every
  request (TENANTS-PRIVACY-2690 P7); the review's case is pinned as this behaviour, with `withdrawn_why: number_changed`.



## Round 3 - the re-review (`REVIEW_TENANTS_PRIVACY_ON_BEHALF_2710_R2_2026-12-18.md`, APPROVED with minor fixes) and the lead's decisions

No way around the wait was found. The lead decided (18.12):

* **M1 - requests from before 0253.** Migration 0253 gives an open erasure recorded on the resident's behalf before it (2.69 and 2.70
  already had the route) the default wait - 7 days from the upgrade - and `notice: none` (nobody told the resident). A copy, the
  resident's own request and a handled one are left as they were. A restore does not bring one back without its wait either: a
  restored archive made before 0253 carries such rows with no `hold_until`, and `privacy.hold_legacy` (run by `after_restore`) gives
  them the same wait from the restore.
* **M2 - repeated records and notices,** fixed limits in code (`privacy.py`: `BEHALF_RECORDS_MAX`, `BEHALF_RECORDS_DAYS`,
  `NOT_REQUESTED_DAYS`, `WHATSAPP_NOTICE_HOURS`), documented in the security document section 11: at most 3 records on the resident's
  behalf per card and kind in 30 days (409 `tenants_privacy_behalf_limit`, Hebrew and English); none of that kind for 30 days after
  "I did not ask for this" (409 `tenants_privacy_resident_cancelled`) - the resident may still ask in the app; at most one WhatsApp
  notice on the resident's behalf per card in 24 hours - a held one is `..._limited`, logged and shown to the management. A record
  while a request of that kind is open is not limited (the open request is the answer; nothing is written).
* **L1** the page notice is `page` - "posted on the resident's page" (never "told" or "read"). **L2** a WhatsApp notice is
  `..._queued` until the transport confirms it (`..._sent`) or refuses it (`..._failed`); an unknown outcome or a stop between the
  commit and the send leaves it queued. The notice is now one closed word of `page`, the WhatsApp state, or both (`page_...`), plus
  `none` / `off` (migration 0253's CHECK; new column `whatsapp_at` for the one-a-day limit). **L3** an early attempt to carry out an
  erasure is refused and logged and audited (`privacy.erase_held` with `hold_until`). **L4** "לא ביקשתי" has a confirmation step -
  the page's own two-step control ("כן, לא ביקשתי" / "ביטול"). **L5** `not_requested` checks that its update changed one row before
  it logs. **L6** a test pins that a wait shortened after the request was recorded does not shorten it.
* The re-review's 13 missing cases are tests (marked "re-review case N" in the row's test file).

## Decisions (open questions took the recommended option)

1. **No new permission - `tenants.manage`.** The route already required it on the card's building; the built-in management role holds
   every permission of the module, so a separate "record on behalf" permission would be held by the same people and separate nobody
   (the same reasoning as TENANTS-PRIVACY-2690 decision 9). The control that matters is the existing second-manager rule.
2. **The resident sees "by the management", not the staff member's name.** The security document (section 11) keeps staff identities
   away from the resident (the copy has no acting user's name; the gate's views carry no handler). The management's own list and the
   resident file's log name the recorder; the resident's page says only that the management made it on their behalf, and how to object.
3. **No migration (round 1; round 2 added 0253 for the owner's M1).** The recorder is the request's existing `asked_by`, the mark is the existing `via`; the name is read at read time
   (a renamed user shows the new name, as in the resident file's log). The log row itself is the permanent record of who did it.
4. **An explicit `on_behalf` in the log row,** although `via: management` implies it: the installation's audit log is read outside this
   module (exports, reviews) and should say it in words.
5. ~~The confirmation box is the screen's only.~~ **Replaced in round 2 (review M2):** the server requires `attested: true` and the
   `channel` and keeps both in the log - the manager's word becomes part of the record (it still grants nothing by itself).
6. **Current residents only.** The card search shows current residents and the route reads live cards only, so a former resident
   (removed, not yet purged) cannot get a request recorded - unchanged here; see open question 1.
7. **"Has the app" in the picker** - the manager sees at once that this resident could ask in the app themself (the request is still
   allowed: the resident may have asked for help).
8. **Recording again is not an error.** The open request is the answer (as the gate does for the app), and the screen says which one it
   was (from the app / recorded by the management) so the manager does not believe a new one was made.

## Open questions (the recommendation first)

1. A former resident (card removed, inside the purge period) who asks the management for a copy: **recommended** - a follow-up row lets
   the management record a copy request for a removed, not yet purged card (the copy route already refuses a purged card). Other: keep
   current residents only (today's behaviour).
2. The name shown for the recorder: **recommended (built)** - the user's current display name. Other: freeze the name at recording time
   (needs a column and a migration).

## Tests

Every number below is from a real run on the PC (`run_heavy`); nothing here is assumed.

**Red first** (tests-only commit `db91f60ce`, `tests/test_tenants_privacy_on_behalf_2710.py`, 6 tests, the PC): **3 failed, 3 passed**.
* failed, each for its own reason: the log row without `on_behalf` (`AssertionError`, the detail had only `kind` and `via`); the view
  without `asked_by_name` (`KeyError`); the record's answer without `existing` (`KeyError`);
* passed at once - they pin rules that already held and that this row must keep: the permission refusals (viewer 403 audited,
  committee and another building refused, nothing written), the app's path with no automatic closing, the erasure needing another
  manager and the typed word.

**Green** (the code commit `b4ce7f99d` and the spec fix after it; `run_heavy`, the PC):
* `test_tenants_privacy_on_behalf_2710.py` + `test_tenants_privacy_2690.py` + `test_migrations.py` + `test_wire_drift_2550.py` +
  `test_wire_consumption_2450.py` (one pytest run): **96 passed**, exit 0.
* `test_tenants_privacy_on_behalf_2710.py` + `test_routers_table_2440.py` + `test_tenants_file_2690.py` + `test_tenants_core_2690.py`
  (one pytest run): **86 passed**, exit 0. The new file: **6 of 6** in both runs.
* `test_tenants_gate_attacks_2690.py` (the gate's route walk; the gate's privacy answers gained `via`): **76 passed**, exit 0.
* `ruff check` (the four server files and the new test): clean. `scripts/gen_wire_types.py` and `scripts/api_inventory.py` re-made
  (the drift and route-table tests above read them).
* `tsc --noEmit -p tsconfig.json`: exit 0; `tsc --noEmit -p tsconfig.tests.json`: exit 0; `eslint` (the touched sources): exit 0;
  `npm run gate:unused-exports` (`--enforce`): exit 0; `npm run build`: exit 0; `npm run build:resident`: exit 0.
* unit, node only: `unit-tenants-privacy-behalf.spec.ts` **5 passed** + `unit-resident-2690.spec.ts` **35 passed**
  (`SW_RESIDENT_BUNDLE=frontend/dist-resident`): **40 passed**.
* evidence, three projects (desktop 1440x900, tablet 1024x768, phone 390x844), `--workers=2`, the fresh builds:
  * first run, `evidence-tenants-privacy-behalf` + `evidence-tenants-privacy-2690` + `evidence-resident-privacy-2690`: **27 passed,
    3 failed** - the new spec's first test (x3) read `toBeVisible()` on the `sw-dialog` host, which is not laid out (its box is in the
    top layer); the spec now reads the dialog's search field. Both existing privacy specs passed (21).
  * after the fix, `evidence-tenants-privacy-behalf`: **9 passed** (3 tests x 3 projects): the dialog (five residents at most, "2 more",
    "has the app", the transparency note, disabled until a resident and the box, the erase note, no scroll in the page or the dialog),
    the body sent (`{card_id, kind}` only; the search text in the body), the row "הוגשה בשם הדייר על ידי נועה כהן" waiting for another
    manager, the open request answered and said so, no button without a managed building, and the residents' page mark without a
    staff name.
* Screenshots (`docs/design/evidence/TENANTS-PRIVACY-ON-BEHALF/`, three sizes each): `dialog-*`, `list-*`, `existing-*`, `resident-*`.
  Checked by eye: RTL, the module's tags, panel and dialog; nothing clipped; the phone's dialog is the module's bottom sheet and fits.
  The impeccable detector (`impeccable detect`) on the three changed UI files: no finding.

### Round 2 (the review's findings and the owner's M1; every number from a real run on the PC, `run_heavy`)

**Red first.**
* `157d9af51` (the review's tests, against the round 1 code): backend `test_tenants_privacy_on_behalf_2710.py` **18 failed, 2 passed**
  (passing at once: extra fields refused, module off); `unit-tenants-privacy-behalf.spec.ts` did not load (no `BEHALF_CHANNELS`);
  `evidence-tenants-privacy-behalf` **9 failed, 3 passed** (the round 1 residents' page test, 3 sizes).
* `e1562b30c` (the owner's M1, against the review fixes, M1 not built): the same backend file **13 failed, 18 passed** (the 18 = the
  review's tests, now green; the two older tests that set the wait to 0 failed with the M1 ones); the unit spec did not load; the M1
  evidence tests **9 failed, 3 passed** (the passing one pins that no "I did not ask" shows for a handled or own request).

**Green.**
* `on_behalf` + `test_tenants_privacy_2690` + `test_migrations` + `test_wire_drift_2550` + `test_wire_consumption_2450`: **120 passed**,
  exit 0 (the first run stopped at one failure: the 2.69 copy test's log order now holds `privacy.notice` - the test was updated).
* `test_routers_table_2440` + `test_tenants_file_2690` + `test_tenants_core_2690` + `test_tenants_gate_attacks_2690` +
  `test_tenants_gate_2690` + `test_tenants_wa_2690`: **234 passed**, exit 0.
* After the last edits, `on_behalf` + the two wire checks: **66 passed** (the row's file: 31 of 31).
* `ruff check` (the touched server files and tests): clean. `gen_wire_types.py` and `api_inventory.py` re-made.
* `tsc` app and tests: exit 0; `eslint` (the touched files): exit 0; `gate:unused-exports` (`--enforce`): exit 0; `npm run build` and
  `npm run build:resident`: exit 0.
* unit: `unit-tenants-privacy-behalf` (7) + `unit-resident-2690` (35): **42 passed** (the first run: 41 + 1 failed - the home parts
  list now holds `privacy-behalf`; the list was updated and the part registers after `consent`).
* evidence, three sizes, `--workers=2`: `evidence-tenants-privacy-behalf` + `evidence-tenants-privacy-2690` +
  `evidence-resident-privacy-2690` + `evidence-tenants-settings-answers-a-2690`: first run **48 passed, 6 failed** (the erase note's
  text changed with the wait - the test now reads the new words; the L1 test's second page reopened on the settings tab - it now waits
  for either tab), after the fixes **54 passed**.
* Screenshots refreshed (three sizes each): `dialog-*` (the channel choice), `list-*`, `existing-*`, `resident-*`,
  `resident-declined-*` (L1), `waiting-*` (the wait, the notice lines, the resident's cancel, the erase button after the wait),
  `resident-home-*` and `resident-not-mine-*` (the home notice, the wait's day and "לא ביקשתי"), `settings-*` (both warnings).
  Checked by eye: RTL, the module's look, nothing clipped, no sideways scroll. The settings page scrolls on a phone as it did before
  (the privacy group already had 13 rows; it now has 15).

### Round 3 (the re-review and the lead's decisions; every number from a real run on the PC, `run_heavy`)

**Red first** (`b3bdddfc5`, tests only, against the round 2 code `41f51faad`):
* backend `test_tenants_privacy_on_behalf_2710.py`: **9 failed, 34 passed**. Failed: the notice words (WhatsApp queued, the WhatsApp
  failure, the page notice, the two cards of one number - `app` instead of `page`), the restore of an archive from before 0253 (no
  wait, no `none`), the cap and the one-a-day WhatsApp limit, the 30 days after "I did not ask" (a fourth record answered 200), the
  early attempt (no `privacy.erase_held` row), the unknown WhatsApp outcome. The migration test passed in that run only because the
  round 3 migration file was already on disk; run alone against the round 2 migration file it **failed** (`hold_until` stayed
  `NULL`). The 34 passing at once include the cases that pin behaviour already right (L6's shortened wait, the resident's own erasure
  during the wait, a moved or removed card, `wa_consent = no`, the declined / replayed / malformed "I did not ask", the settings'
  refusals).
* L5's test was written after the code: run against `not_requested` without the row-count check it **failed** (`True is False`, the
  log row written); with the check it passes.
* evidence (`-g "waits: until when|home screen tells"`, the round 2 builds): **6 failed** (3 sizes x 2): the new notice words and the
  confirmation step.

**Green** (the code commit after `b3bdddfc5`):
* `on_behalf` + `test_tenants_privacy_2690` + `test_migrations` + `test_wire_drift_2550` + `test_wire_consumption_2450`: **133 passed**,
  exit 0.
* `test_routers_table_2440` + `test_tenants_file_2690` + `test_tenants_core_2690` + `test_tenants_gate_attacks_2690` +
  `test_tenants_gate_2690` + `test_tenants_wa_2690`: **234 passed**, exit 0.
* After the last test edits (L5's test, L6's comment), `on_behalf` + the two wire checks: **72 passed**, exit 0 (the row's file: 44 of 44).
* `ruff check` (the touched server files and tests): clean. `gen_wire_types.py` re-made (`PrivacyNotice`); no route changed, so
  `contracts/API_INVENTORY.md` is unchanged.
* `tsc` app and tests: exit 0; `eslint` (the touched files): exit 0 (3 warnings, none new); `gate:unused-exports` (`--enforce`): exit 0;
  `npm run build` and `npm run build:resident`: exit 0.
* unit: `unit-tenants-privacy-behalf` + `unit-resident-2690` with `SW_RESIDENT_BUNDLE=frontend/dist-resident`: **42 passed**.
* **The residents' page weight** (js + css of `dist-resident`, node gzip - the budget test's own measure): **42,495 bytes** of the
  43,008-byte budget (42 KB), **513 bytes left** (round 2: about 42,100). The confirmation step reuses the page's `twoStep` control.
* evidence, three sizes, `--workers=2`: `evidence-tenants-privacy-behalf` + `evidence-tenants-privacy-2690` +
  `evidence-resident-privacy-2690` + `evidence-tenants-settings-answers-a-2690`: **54 passed** (the answers-a-2690 screenshots it
  rewrites were restored, not committed).
* Screenshots (three sizes): `waiting-*` (the new notice words: posted on the page, WhatsApp queued / sent / held by the 24 hours),
  new `resident-not-mine-confirm-*` (the confirmation step); `dialog-*`, `existing-*`, `settings-*` re-shot by the same run. Checked by
  eye: RTL, nothing clipped, the module's look.

**NOT_RUN**: the full backend suite (not allowed on the PC); the test server (reserved for the 2.70 train); `test_tenants_gate_2690.py`
(no privacy route in it; the gate's `GET` / `POST /api/privacy` answers are covered by `test_tenants_privacy_2690.py`, the new file
and the gate attacks file); pixel baselines (none exist for these screens, and none were uploaded); any real site.

**Note for the lead (the PC's heavy-job queue)**: one `run_heavy` call of this row passed a multi-line `bash -c` script; `run_heavy.sh`
reads a slot owner with `cut -d' ' -f1`, which gives one value per line, so the owner check never matched and the call held both slots
(about 12 minutes, 19:33-19:46 UTC) without running. It was stopped, its two slot folders and its queue ticket (all with this row's
dead pid) were removed, and the rest of the row ran from a one-line script. Recommended for `run_heavy.sh`: read only the first line of
the owner file (`head -1 | cut -d' ' -f1`), or refuse a command with a newline.

## Merge notes

* Other rows' files touched (a line or a few each): `services/tenants/gate_privacy_data.py` (`ask`'s log detail, `request_view`'s
  `via`), `services/tenants/privacy.py` (`_LIST_SQL`, `view`, `record`), `routers/tenants_privacy.py` (the record route's answer),
  `wire/tenants_privacy.py`, `frontend/src/tenants/tenants-privacy.ts`, `privacy-api.ts`, `frontend/src/resident/section-privacy.ts`,
  the English pack of `msg/tenants-privacy`, and `frontend/tests/evidence-tenants-privacy-2690.spec.ts` (its fixture gets
  `asked_by_name`; the row text "נרשמה בהנהלה" became "הוגשה בשם הדייר על ידי ההנהלה").
* Generated files (`frontend/src/api/generated/*.ts`, `contracts/API_INVENTORY.md`) are re-made after a merge, never hand-merged.
* Round 2 touched more shared files: `services/tenants/settings_doc.py` (two system keys), `activity.py` (`privacy.notice`),
  `gate_privacy.py` (the "I did not ask" route), `gate_app.py` (`/api/me` `privacy_behalf`), `wire/tenants_resident.py`
  (`ResidentMe.privacy_behalf`), `frontend/src/tenants/logic.ts` (`settingWarning`), `system-tenants.ts` (the warning line),
  `i18n/tenants-screens.ts` (+ English), the residents' page (`section-home.ts`, `section-privacy.ts`, `store.ts`, `api.ts`, `text.ts`),
  `tests/unit-resident-2690.spec.ts` (the home parts list gains `privacy-behalf`), `tests/test_tenants_privacy_2690.py` (its helper
  sends the new required fields; the copy's log order includes `privacy.notice`).
* **Migration 0253_tenants_privacy_behalf.sql: re-check the number at merge** (another row that lands first with 0253 means this file
  is renumbered; nothing reads the number, and the migration is additive).
* The residents' bundle: **42,495 bytes** gzip of the 43,008-byte budget (`unit-resident-2690`), **513 bytes left** (round 3). A row
  that lands first and grows the page may push it over: re-measure after the merge.
* Round 3 touched: migration 0253 (new notice words, `whatsapp_at`, the backfill), `activity.py` (`privacy.erase_held`),
  `privacy.py` (limits, notice, `hold_legacy`, `after_restore`), `routers/tenants_privacy.py` (two codes), `gate_privacy_data.py`
  (`NOTICES`, the copy's columns, L5), `wire/tenants_privacy.py` (`PrivacyNotice`), `tenants-privacy.ts` and its English pack,
  `resident/section-privacy.ts` (the confirmation step).

## Release note line

* he: קשרי דיירים: איש הנהלה יכול להגיש בקשת פרטיות (עותק או מחיקה) בשם דייר שאין לו גישה לאפליקציה; ההגשה נרשמת ביומן על שמו עם אופן הפנייה, הדייר מקבל הודעה ויכול לבטל ("לא ביקשתי"), מחיקה ממתינה 7 ימים (ניתן לשינוי בהגדרות) ומנהל נוסף מבצע אותה. ההגשות בשם דייר מוגבלות (3 מכל סוג ב־30 יום; אף אחת במשך 30 יום אחרי "לא ביקשתי"; הודעת וואטסאפ אחת ביום).
* en: Tenant Relations: a manager can record a privacy request (a copy or erasure) on behalf of a resident without app access; it is logged under their name with how it came, the resident is told and can cancel it ("I did not ask for this"), an erasure waits 7 days (a setting) and another manager carries it out. Records on a resident's behalf are limited (3 per kind in 30 days; none for 30 days after "I did not ask"; one WhatsApp notice a day).

## Registry lines (for `management/*.json`; not edited by this row)

* tasks.json, row `TENANTS-PRIVACY-ON-BEHALF`: state `review`, branch `pilot/TENANTS-PRIVACY-ON-BEHALF-2710`, head (see the report),
  change note `docs/changes/TENANTS-PRIVACY-ON-BEHALF.md`.
* test_catalog.json: `smplwise_vms/backend/tests/test_tenants_privacy_on_behalf_2710.py` (44 tests, tier M, security),
  `frontend/tests/unit-tenants-privacy-behalf.spec.ts` (7 tests), `frontend/tests/evidence-tenants-privacy-behalf.spec.ts` (8 tests x 3
  projects).
* The migration list: `0253_tenants_privacy_behalf.sql` (re-check the number at merge).
* tasks.json (follow-up, open question 1): a copy request recorded for a former resident inside the purge period.
