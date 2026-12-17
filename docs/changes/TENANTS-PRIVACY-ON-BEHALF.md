# TENANTS-PRIVACY-ON-BEHALF - a privacy request recorded on behalf of a resident (Tenant Relations, 2.71)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-PRIVACY-ON-BEHALF-2710`, from `origin/release/2700-all` 27002cb01 |
| Design | `docs/changes/CR-TENANTS-2690.md` sections 5.7-5.9; `docs/security/TENANTS_RESIDENT_GATE.md` sections 10, 11; `docs/changes/TENANTS-PRIVACY-2690.md` (the privacy row this one extends) |
| Status | **Built**, red first (tests `db91f60ce`, code `b4ce7f99d`, the evidence spec's fix and the screenshots `63dfccfb7`). Every number in "Tests" is from a real run on the PC |
| Migration | **None** (no new column: the recorder is the existing `asked_by`, the mark is the existing `via`) |
| Next step | 1. the train merges this branch (no conflict expected outside the files listed in "Merge notes"); 2. the registry lines at the end go into `management/*.json` (this row does not edit them) |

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

## Decisions (open questions took the recommended option)

1. **No new permission - `tenants.manage`.** The route already required it on the card's building; the built-in management role holds
   every permission of the module, so a separate "record on behalf" permission would be held by the same people and separate nobody
   (the same reasoning as TENANTS-PRIVACY-2690 decision 9). The control that matters is the existing second-manager rule.
2. **The resident sees "by the management", not the staff member's name.** The security document (section 11) keeps staff identities
   away from the resident (the copy has no acting user's name; the gate's views carry no handler). The management's own list and the
   resident file's log name the recorder; the resident's page says only that the management made it on their behalf, and how to object.
3. **No migration.** The recorder is the request's existing `asked_by`, the mark is the existing `via`; the name is read at read time
   (a renamed user shows the new name, as in the resident file's log). The log row itself is the permanent record of who did it.
4. **An explicit `on_behalf` in the log row,** although `via: management` implies it: the installation's audit log is read outside this
   module (exports, reviews) and should say it in words.
5. **The confirmation box is the screen's only.** The server does not take a "the resident asked" flag: a client flag cannot grant
   anything, and the log already holds who recorded it. The box makes the manager state it before the request exists.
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
* No migration. If a later merge brings one, nothing here depends on its number.

## Release note line

* he: קשרי דיירים: איש הנהלה יכול להגיש בקשת פרטיות (עותק או מחיקה) בשם דייר שאין לו גישה לאפליקציה; ההגשה נרשמת ביומן על שמו, מנהל נוסף מטפל בה, והדייר רואה בדף שלו שהיא הוגשה בשמו.
* en: Tenant Relations: a manager can record a privacy request (a copy or erasure) on behalf of a resident without app access; it is logged under their name, another manager handles it, and the resident's page shows it was made on their behalf.

## Registry lines (for `management/*.json`; not edited by this row)

* tasks.json, row `TENANTS-PRIVACY-ON-BEHALF`: state `review`, branch `pilot/TENANTS-PRIVACY-ON-BEHALF-2710`, head (see the report),
  change note `docs/changes/TENANTS-PRIVACY-ON-BEHALF.md`.
* test_catalog.json: `smplwise_vms/backend/tests/test_tenants_privacy_on_behalf_2710.py` (6 tests, tier M, security),
  `frontend/tests/unit-tenants-privacy-behalf.spec.ts` (5 tests), `frontend/tests/evidence-tenants-privacy-behalf.spec.ts` (3 tests x 3
  projects).
* tasks.json (follow-up, open question 1): a copy request recorded for a former resident inside the purge period.
