# TENANTS-COMMITTEE-SCHEDULES-UI-2750 - the schedule values: the management board and the committee's phone (Tenant Relations 1B, 2.75)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750`, from `origin/pilot/TENANTS-COMMITTEE-SCHEDULES-2740` fe5418dc8, with `origin/pilot/TENANTS-COMMITTEE-MODE-2740` 8dfdf414e merged in (`4c01542b8`) |
| Design | `docs/changes/CR-TENANTS-1B-2740.md` sections 5.5, 8 and 9; row SCHEDULES' change note `docs/changes/TENANTS-COMMITTEE-SCHEDULES-2740.md` and its security review (`private/review/REVIEW_TENANTS_COMMITTEE_SCHEDULES_2740_2026-12-19.md`: F2 (c), F3 and the opinion on question 3); the card `management/tasks/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md` |
| Status | **Built, red first, green on the test server** (`502018f39` tests, `fec777258` code, `9fc67ee3e` the 360 x 640 fix). **Security review 2026-12-20: approved with fixes** - the fixes are in (red `eb3d1d577` on the server; green `71c87f175`, `77bf5ce5b`, `05339d735`, `3495be6b9` on the PC; every reviewer mutant killed); section "Security review of 2026-12-20" |
| Migration | **None.** Nothing new is stored; one answer field is added (the preview's `warnings`); the review round adds a name rule (422) and no route |
| Next step | 1. the server's green run of the review round once the 2.74 gate frees the server (section "Not run": the command); 2. the train merges it after SCHEDULES and MODE (merge notes below), UNKNOWN's `left_enabled` with or before it; 3. the follow-up row for R6 (the lead registers it); 4. the registry lines at the end go into `management/*.json` |

## What changed

### Server (information only - no rule, no authority check, no route changed)

* **`services/committee_schedules.py`** - `preview_warnings()` and `PREVIEW_WARNINGS`: the exposure preview (`POST
  /api/v1/tenants/committee/items/preview`, unchanged route and permissions) answers `warnings`, closed words in a fixed order:
  * `relay` - an action of the schedule is on a plain switch (`schedule_policy` class `switch`): the system cannot see what a relay
    drives, so a lock, a siren or a gate wired to it would move with the committee's change (review F2 (c)). A helper never reaches a
    preview: `judge()` refuses `input_*`, `counter`, `timer`, `automation`, scripts and scenes as opaque, before any answer;
  * `protected` - a device of the schedule carries the switch-protection mark (`device_bulk_protected`): every change waits for a manager;
  * `door` - a door, gate or garage action (class `door`): every change waits for a manager;
  * `lowering` - the classifier's own flag (a change may open, unlock or disarm): the approver confirms it explicitly;
  * `disabled` - the schedule is off (review F3): every change waits for a manager, and an item stops when a change left it on;
  * `other_building` - a device of the schedule is placed, by the home mapping (`building_scope.entity_targets`), in another building
    than the committee's (the review's opinion on question 3: said, not refused - the exposer holds the rights over every device).
  What decides is unchanged: `check_exposure` still refuses the forbidden classes, `content_sensitive` still holds every change of a
  sensitive, lowering or protected schedule for a manager, the executor still re-checks everything.
* **`routers/tenants_committee_items.py`** - the preview passes the building it already resolved (`building_id=building`) to the
  service; nothing else.
* **`wire/tenants_committee_items.py`** - `TenantCommitteePreview.warnings: list[PreviewWarning]`; the generated
  `frontend/src/api/generated/wire-tenants-committee-items.ts` follows (`scripts/gen_wire_types.py`).
* **No new read route.** Every screen reads routes that exist: the board reads row SCHEDULES' operator routes, the phone reads the gate's
  `api/c/items`. Nothing of the security rules was changed.

### The management board (third column of "committee and permissions", `#/tenants/committee`)

* **`frontend/src/tenants/committee-items-register.ts`** - registers the panel in the column's registry (`committee-panels.ts`, id
  `schedules`, shown to a holder of `expose` or `approve` on the building); `tenants-committee.ts` imports the registration (one line)
  and passes the building's members (`.members`) so a request names who asked. The panel's own module loads only when the column is drawn.
* **`committee-items-panel.ts`** (`<tenants-committee-items>`):
  * the list: name, field and value, and the state tag - **active**, **paused**, **stopped** (with why: `broken_reason` in words),
    **waiting** (a request waits for a manager, `from ← to`), **in progress** (queued, applying, unknown); a count with the waiting
    ones; paged by the window's height (`itemRowsFor`), so the control screen never scrolls; read again every five seconds for two
    minutes while a request is in progress;
  * an item's dialog, **request**: the value now and the bound, the last request (from, to, who - the member's name or "a manager" -,
    when, its state and reason); for a holder of `approve` and a waiting request: **approve** / **decline** with a reason (not now,
    against the policy, safety, other); a manager's **undo** of the last applied change while its value is current; a change of a
    lowering item asks for an explicit confirmation (`confirm_lowering`) before approve or undo can be pressed;
  * an item's dialog, **setting** (a holder of `expose`): the bound (from / to, a 24 h clock or minutes), the step (1, 5, 10, 15, 30,
    60), the Hebrew and English names, **pause changes**, **remove the item** (a second press). A stopped item is not edited: remove and
    expose again;
  * **expose a value** in three steps: *what* (a schedule the server offers - one already exposed is not offered, a disabled or a
    sensitive one is marked -, a slot, the field), with the standing line that alarm, siren, lock, script, scene or helper schedules are
    never offered; *bound and names* (a first bound an hour each side on the value's step, judged before sending by the server's own
    closed rules); *check* - the server's preview: the value now, whether every change waits for a manager, and **its warnings in
    words**. A `relay` warning asks the administrator to confirm, with a check box, that what the relay drives has no lock, siren or gate
    before "expose to the committee" can be pressed;
  * every write passes the server's step-up guard: the API client turns `403 step_up_required` into the shell's step-up dialog and sends
    the request again once (`api/client.ts`), so the panel has no step-up code of its own.
* **`committee-items-logic.ts`** (pure, Node-tested), **`committee-items-words.ts`** (every closed word of the server in words: the wait,
  fail, decline and stop reasons, the warnings; Hebrew first through the tab's `tr()`, so a commercial site says נציגות), **`committee-items-api.ts`**.
* English: 134 new texts in `frontend/src/i18n/lang/en/i18n/msg/tenants-committee.ts`.

### The committee's phone (the residents' page, committee mode)

* **`frontend/src/resident/committee-mode.ts`** - a **schedule changes** row on the committee home when the gate's home says
  `can.schedules`; the view `items` loads the part by a dynamic import the first time (a retry when it does not load). No call of its own
  was added (the part reads the gate).
* **`frontend/src/resident/committee-schedules.ts`** - a part of its own (`committee-schedules-<hash>.js`):
  * one exposed value to a screen with a pager: the name, the field, the value now in large figures with **less / more** buttons that stay
    inside the bound and on the step (a value the schedule left off the step comes back onto it), the bound line, the changes left today;
  * **review before sending**: from and to, "waits for the management's approval" or "is made right away", the undo window, the changes
    left today; **send** or **change**;
  * the last request in four words - **pending** (queued, waiting for the management, being made), **done** (made, made and undone),
    **failed** (not made, not approved, expired, withdrawn), **unknown** - on one line with its from and to; below it only the exact
    state when the tag does not say it already, and the reason from the gate's closed words; **withdraw** a request nothing carried out
    yet (a second press); **undo to …** while the gate offers it (with nothing moved the undo stands alone: asking needs a moved value,
    and moving the stepper brings "check before sending" back);
  * while a request is being carried out (queued, applying, unknown) the gate is read again every four seconds, at most 45 times (the
    gate's own three-minute hold for an unclear outcome), only while the screen is shown (review R3: one pure decision, `nextPoll`;
    the screen and the page's visibility are checked when the timer fires). A read that fails is tried again later, twice as late each
    time and at most 30 s, and it counts against the same 45. Coming back to the screen - from another tab of the page, or the page
    shown again (`visibilitychange`) - reads the gate again and starts the count again. Once the 45 are used while the request still
    moves, a **Refresh** control takes the place of "review before sending" (beside "withdraw" for a queued one);
  * a value of a field or kind the part does not know (a newer server) shows its name and **Not available**, with no stepper and no
    control; a request state it has no words for shows its group's word only, never the server's own word (review R4);
  * a 404 asks for `me` again: a seat that may no longer change schedules goes back to the committee home (committee mode then draws what
    `me` says); a seat that still may, answered 404 again, is a phone the building does not let change schedules (`committee.
    schedules_devices = app` and a browser): the screen says it works only from the residents' app;
  * nothing is saved on the phone; no style file (a constructed sheet); only modules of the entry are imported (`dom`, `text`,
    `inquiries-logic`), so the part stays one chunk of its own. Every screen fits 360 x 640 (a window under 44em high takes a 44 px
    stepper and a tighter card; the touch targets stay 44 px).

## Security

For the row's own review. Nothing here changes who may do what; the server decides and checks everything again.

| Screen | Shown to | Route it reads / writes | What it shows |
|---|---|---|---|
| Board, the list and an item | an operator holding `tenants.committee.expose` or `tenants.committee.approve` on a live building (`_building` + `_any_of`, row SCHEDULES; anyone else: the audited 403 or the uniform not-found) - the panel is not even loaded otherwise | `GET /api/v1/tenants/committee/items?building_id=` | the building's exposed values: names, field, value, bound, step, state and stop reason, the last request (from, to, member id, time, state, reason) |
| Board, a member's name on a request | the same operator | the screen's own `GET /api/v1/tenants/committee` (already loaded; the members list) | the name of the member who asked, never a phone number |
| Board, deciding | `tenants.committee.approve` + step-up | `POST .../changes/{id}/approve` `{confirm_lowering}`, `/decline` `{reason}`, `/undo` `{confirm_lowering}` | - |
| Board, the item's setting | `tenants.committee.expose` + step-up | `PATCH .../items/{id}` `{revision, min, max, step, name_he, name_en}` or `{revision, paused}`, `DELETE .../items/{id}?revision=` | - |
| Board, exposing | `tenants.committee.expose` (the candidates and the preview check it too); step-up for the write only - the preview is a read without step-up (review R2, answer 2a) | `GET .../items/candidates?building_id=`, `POST .../items/preview`, `POST .../items` | candidate schedules the exposer may change (names, slots and their values, enabled, sensitive, taken), the preview (value now, sensitive, lowering, enabled, revision, **warnings**) |
| Phone, schedule changes | a committee member's phone with an open seat whose capacity may change schedules (`committee.schedules`, `schedules_by`), and - with `committee.schedules_devices = app` - an attested app device; anything else is the gate's uniform 404 | `GET /r/api/c/items`, `POST /r/api/c/items/{id}/value` `{client_request_id, from, to}`, `/undo` and `/withdraw` `{client_request_id}` | the seat's buildings' exposed values: the names, field, value, bound, step, state, whether a change waits, changes left today, the last request (from, to, state, reason, whether by the committee) and the undo offer; never a member's name, a phone number or a schedule's real name |

* The warnings are words, not controls: an operator could skip the relay check box only by not exposing; the server never trusts it.
* `other_building` reads the home mapping (area -> floor -> building) already used by the building scope; it names no device in the answer.
* The phone's 404 path asks for `me` once and then reads once more; it never loops (a second 404 shows the app-only note).

## Security review of 2026-12-20 (approved with fixes)

The row's review (`private/review/REVIEW_TENANTS_COMMITTEE_SCHEDULES_UI_2750_2026-12-20.md`, at `795741df7`): **approved with fixes**.
The fixes sit on top of it: red `eb3d1d577` (the tests alone), green `71c87f175` and `77bf5ce5b` (the R7 words shortened).

| Finding | What was done |
|---|---|
| **R1** (mandatory) - the guards the new screens call were not pinned | `smplwise_vms/backend/tests/test_tenants_committee_schedules_ui_guards_2750.py`, 8 tests: (a) with step-up on, PATCH (bound, name, pause), DELETE and a manager's undo answer `step_up_required` and nothing moves; (b) the role matrix of 403s - a viewer of the building on every route, schedule rights without `tenants.committee.expose` on every exposer route (the preview and the candidates included), `expose` without `approve` on approve / decline / undo, the management company on the exposer routes; (c) a chair of building B gets the uniform 404 (the same body as an unknown item) on value / undo / withdraw of building A's item, nothing is recorded, and A's item is absent from her list; (d) the phone's answer has exactly the agreed keys (top level, item, request, undo: closed sets compared with `==`) - with no request, a waiting one, one a manager approved and one made at once with its undo - and never `decided_by` after the approval. The code was right, so these pass at `eb3d1d577` by design; they are proven by the reviewer's mutations (table below) |
| **R2** (answer 2a) - the note said the preview passes step-up | the preview stays a read without step-up; the Security table above now says so |
| **R3** - the phone's polling | one pure decision `nextPoll` (exported with `POLL_CAP = 45`, `POLL_MS = 4000`): every 4 s while a request is carried out and the screen is shown, at most 45 reads; a failed read keeps the polling going, twice as late each time (at most 30 s), and counts against the same 45; the screen and the page's visibility are checked when the timer fires; coming back to the screen (another tab of the page) and `visibilitychange` to visible read again; a **Refresh** control once the cap is reached while the request still moves. Unit: the cap, the hidden stop, the backoff; phone evidence on a driven clock: 1 + 45 reads with one failed read among them, then Refresh; no read while another tab is shown, one read on coming back, then the polling again |
| **R4** - an unknown `field` blanked the screen | `fieldKnown`; such a value shows its name and **Not available** ("לא זמין"), no stepper and no control, and the pager still works (phone evidence). Info part: a request state the part has no words for shows its group's word only, never the server's word (phone evidence) |
| **R5** - names | `routers/tenants_committee_items.py`: a `field_validator` on `name_he` / `name_en` of the expose body and the PATCH body - trimmed, the Hebrew one never empty, no C0 / DEL / C1 control character and no direction embedding, override or isolate (U+202A-202E, U+2066-2069): the 422 `validation`. Tested on POST and PATCH, both names, nothing stored; a trimmed name is kept trimmed; an English name of spaces is an empty one |
| **R6** (answer 1a) - the relay confirmation leaves no record | a follow-up row the lead registers (the server asks for `relay_ack` and writes it into the exposure's log row - a rule change). **Not in this branch** |
| **R7** (answer 3a) - what the phone is told | `fail.authority_lost` and `fail.changed_outside` read "ההנהלה תבדוק את זה." / "The management will check it." under the "not done" tag (unit test: the two are equal and name neither rights nor "elsewhere") |
| **R8** (info) - the limits of the warnings | recorded: `other_building` is silent for a device placed in no building; `relay` is the class `switch` only (a relay shown as a light is a light here); the warnings are of the preview's moment (the rules judge again on expose, the words are not shown again) |
| **R9** (info) - the client's own checks | `mayAsk`'s bound and step check now has unit lines (mutant F04 is killed). Recorded: a browser in an app-only building sees the row and then reads "only from the residents' app" (as designed); a member of two buildings' committees gets one flat list with no building name |
| **R10** (info) - memory after a sign-out | recorded: the part's answer stays in a module variable until the part is drawn again; it is never drawn for another person (the owner check resets first) and never stored. A `reset()` called from committee mode's own reset is left to a later row (it touches MODE's file) |

**`left_enabled`** - the screens' part of row **TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750**: the new failure reason of row
TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 (`86bc24487`, `FAIL_REASONS` ends with `left_enabled`) has its words on the board
(`FAIL_WORDS.left_enabled`, "השינוי נעצר: התזמון נשאר פעיל" / "Stopped: the schedule was left on") and on the phone
(`fail.left_enabled`, the same words). The board's unit test compares `FAIL_WORDS` with the server's `FAIL_REASONS` plus
`left_enabled`, so it holds before and after UNKNOWN merges (after it, the union is the tuple itself).

## Bundle measurements

`npm run build:resident` on the test server at `9fc67ee3e` (Vite's gzip figures):

| Chunk | Raw | Gzip |
|---|---|---|
| entry `resident-*.js` | 106.89 kB | 37.53 kB (unchanged by this row) |
| `committee-mode-*.js` (MODE's part; this row adds the row, the view and the loader) | 20.92 kB | 7.55 kB |
| `committee-schedules-*.js` (this row's part, loaded only on entering) | 16.72 kB | 6.05 kB |

The bundle test (`unit-resident-2690.spec.ts`, `SW_RESIDENT_BUNDLE` = that build) passed: the entry within 42 KiB gzip, each part
outside the entry named `committee-*`, at most 12 KiB, all of them at most 16 KiB, no operator module.

## Tests

Every run against fakes (the fake scheduler world for the server; mocked routes and an in-memory gate for the screens); no device, no
Home Assistant. Machines: **PC** = the workstation; **server** = the test server through its slot B queue (the lead's update of
2026-12-20 01:05 opened it for heavy runs; the PC queue held 16 jobs). Playwright always with `--workers=2`.

### Red (the tests before the code, commit `502018f39`)

| Machine | What | Result |
|---|---|---|
| PC | `pytest tests/test_tenants_committee_schedules_ui_2750.py` | **7 failed, 1 passed** - `KeyError: 'warnings'` (the preview has no warnings; the wire model has no field). The one that passes, `test_the_warnings_change_no_rule`, checks rules that already hold |
| server | the same file | **7 failed, 1 passed** (28.5 s), the same seven |
| server | `unit-tenants-committee-items-2750.spec.ts`, `unit-resident-committee-schedules-2750.spec.ts` | **red: neither loads** - `Cannot find module .../src/tenants/committee-items-logic` and `.../src/resident/committee-schedules` ("No tests found") |

### Green

| Machine | Commit | What | Result |
|---|---|---|---|
| PC | `fec777258` | the row's server file | **8 passed** |
| PC | `fec777258` | eslint, the 8 changed source files | clean |
| PC | `fec777258` | `impeccable detect --json` on the panel and the phone part | `[]` (no finding) |
| server | `fec777258` | pytest: the row's file + 8 neighbours (`test_tenants_committee_schedules_2740`, `test_tenants_committee_2740`, `test_tenants_committee_mode_2740`, `test_tenants_core_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_privacy_behalf_harden_2720`, `test_tenants_privacy_2690`, `test_wire_consumption_2450`) | **313 passed, 1 failed** - the expected one, below |
| server | `fec777258` | `scripts/gen_wire_types.py --check` | pass |
| server | `fec777258` | run 1 of the frontend steps | eslint, `tsc -p tsconfig.tests.json`, both builds and the bundle test passed; **3 failures found and fixed in `9fc67ee3e`**: the phone's request screens were 15, 57 and 21 px taller than 360 x 640 (pending, done, failed); the operator evidence expected "1 ממתינים לאישור" where the catalogue's count agreement rightly says "1 ממתין לאישור" |
| server | `9fc67ee3e` | eslint (the two changed files), `tsc --noEmit -p tsconfig.tests.json` | clean |
| server | `9fc67ee3e` | unit: the two new specs, `unit-tenants-committee-2740`, `unit-resident-committee-2740`, `unit-i18n-en-ratchet-2490` | **37 passed, 1 failed** - the inherited ratchet failure, below |
| server | `9fc67ee3e` | `npm run build:resident`; bundle test `unit-resident-2690.spec.ts` | build passed; **36 passed** |
| server | `9fc67ee3e` | phone evidence `playwright.resident-committee-schedules.config.ts` (360 x 640, 412 x 915, 1024 x 768) | **18 passed** - no scroll, 44 px targets, no CSP refusal on every screen |
| server | `9fc67ee3e` | MODE's phone evidence `playwright.resident-committee.config.ts` (committee mode with the new row) | **15 passed** |
| server | `9fc67ee3e` | `npm run build`; operator evidence `evidence-tenants-committee-items-2750.spec.ts` + SCREEN's `evidence-tenants-committee-2740.spec.ts` (desktop 1440 x 900, tablet 1024 x 768, phone 390 x 844) | build passed; **31 passed, 2 skipped** (the English test is desktop only) |
| server | `9fc67ee3e` | `ruff check` of the 3 server files and the test file | all checks passed |

**The two failures that are not this row's** (nothing of this row touches them):

* `test_tenants_privacy_2690.py::test_migration_0249_is_the_next_number_and_the_sequence_is_contiguous` - the migrations jump from
  0254 to 0258: row SCHEDULES' provisional number (its change note lists the same expected failure; it passes once the train
  renumbers). This row adds no migration.
* `unit-i18n-en-ratchet-2490.spec.ts` "hard-coded Hebrew outside the catalogues only goes down" - `tenants: 0 -> 6`: the six Hebrew
  literals of the commercial-site word swap in `frontend/src/tenants/committee-words.ts` (row SCREEN). That file and
  `docs/i18n/EN_RATCHET.json` are identical to the base `fe5418dc8`; the 2.74 train (`RELEASE-2740-TRAIN`) already reads those words
  through the catalogue. This row's new files add no hard-coded Hebrew (the missing-keys report lists only `committee-words.ts` under
  `tenants`; the residents' page is a public page with its own Hebrew and English).

### The review round (2026-12-20)

**Red** - the tests alone, commit `eb3d1d577`, on the **server** (slot B), before the fixes:

| What | Result |
|---|---|
| `pytest tests/test_tenants_committee_schedules_ui_guards_2750.py` | **1 failed, 7 passed** (32.6 s): the names test fails (an empty name is stored, nothing refuses a control or direction character). The seven R1 guard tests pass, as they must: the guards were right; the mutations below prove them |
| unit: `unit-tenants-committee-items-2750.spec.ts`, `unit-resident-committee-schedules-review-2750.spec.ts` | **red: the run does not load** - `committee-schedules` provides no export `POLL_CAP` (the polling decision did not exist) |
| `npm run build:resident`; phone evidence (360 x 640, 412 x 915, 1024 x 768) | build passed; **12 failed, 15 passed** - per window the same four: R7 (the failed request still read "changed elsewhere"), the 45-read cap (2 reads, not 46: a failed quiet read ended the polling), the other tab (no read on coming back: 1, not 2), the unknown field (the screen drew nothing) |

**Green** - on the **PC** (through `run_heavy`, one slot; the lead's update of 03:35 closed the server's queue to new work for the
2.74 gate). Run 1 at `77bf5ce5b`, run 2 at `3495be6b9` (after the cap an unknown outcome says "you can refresh", not "checking
again"; "not available" in quiet type; no Refresh beside the withdraw confirmation):

| Run | What | Result |
|---|---|---|
| PC | `pytest tests/test_tenants_committee_schedules_ui_guards_2750.py` at `71c87f175` | **8 passed** (130.6 s) |
| 1 | `tsc --noEmit -p tsconfig.json` and `-p tsconfig.tests.json` | clean |
| 1 | eslint, the 3 changed source files (the test files are outside eslint's set) | clean |
| 1 | unit: `unit-tenants-committee-items-2750`, `unit-resident-committee-schedules-review-2750`, `unit-resident-committee-schedules-2750`, `unit-tenants-committee-2740`, `unit-resident-committee-2740`, `unit-i18n-en-ratchet-2490` | **45 passed, 1 failed** - the inherited ratchet `tenants: 0 -> 6` (below; unchanged) |
| 1 | `npm run build:resident`; bundle test `unit-resident-2690.spec.ts` | build passed (the part 18.02 kB, **6.43 kB gzip**; committee-mode 7.55 kB; the entry 37.53 kB, unchanged); **36 passed** |
| 1 | phone evidence (360 x 640, 412 x 915, 1024 x 768) | **27 passed** (9 tests a window: the 6 of the row and the 3 of the review) |
| 1 | MODE's phone evidence `playwright.resident-committee.config.ts` | **15 passed** |
| 1 | pytest: the guards file, `test_tenants_committee_schedules_ui_2750.py`, `test_tenants_committee_schedules_2740.py` (after the mutants, the tree restored) | **72 passed** (375 s) |
| 2 | eslint, the 3 changed source files; `tsc --noEmit -p tsconfig.tests.json` | clean |
| 2 | unit: the board's spec and the two phone specs | **26 passed** |
| 2 | `npm run build:resident`; bundle test | build passed (the part 18.18 kB, **6.48 kB gzip**, within its 12 kB; the entry 37.53 kB); **36 passed** |
| 2 | phone evidence (360 x 640, 412 x 915, 1024 x 768) - the pictures in the change | **27 passed** |
| 2 | MODE's phone evidence | **15 passed** |
| 3 | pytest at `4b8b9d90f`: `test_mfa_stepup_gates_2490`, `test_tenants_gate_attacks_2690`, `test_tenants_committee_mode_2740`, `test_tenants_core_2690`, `test_wire_consumption_2450` | **175 passed** (712 s) |

**The reviewer's mutants, run again** (on the PC, in this row's worktree, each restored with `git checkout` after its run; the server
ones on the guards file, stopping at the first failure; the screen ones on the two phone unit specs, and three of them on the phone
evidence too, against a bundle built from the mutant):

| Mutant | What | Result | Killed by |
|---|---|---|---|
| M03 | PATCH item without `_exposer` | **killed** | the step-up test |
| M04 | DELETE item without `_exposer` | **killed** | the step-up test |
| M05 | a manager's undo without `_approver` | **killed** | the step-up test |
| M18 | `_approver` without `require(approve)` | **killed** | the viewer test (decline) |
| M07 | the preview without `require(expose)` | **killed** | the schedule-rights-without-expose test |
| M08 | the candidates without `require(expose)` | **killed** | the schedule-rights-without-expose test |
| M17 | the list without `_any_of` | **killed** | the viewer test |
| M24 | gate: an item of any building for any seat | **killed** | the other building's seat test |
| M15 | gate: the request answer gains `decided_by` | **killed** | the closed keys test |
| M16 | gate: the item answer gains `schedule_id` | **killed** | the closed keys test |
| F01 | the polling cap 45 -> 45000 | **killed** | unit (2 tests); phone evidence, the 45-read test |
| F02 | the timer's "screen is shown" check made `true` | **killed** | unit (the source line); phone evidence, the other-tab test |
| F02b | `nextPoll` without its hidden stop | **killed** | unit |
| F04 | `mayAsk` without the bound and step | **killed** | unit (R9) |
| F05 | an unknown state shows the server's word again | **killed** | phone evidence, the unknown-field test |
| L01 | the board's words without `left_enabled` | **killed** | the board's unit test (closed words) |
| L02 | the phone's words without `fail.left_enabled` | **killed** | the review's phone unit test |

### Evidence

`docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-UI-2750/` (55 screenshots: the board's 22 from the server run at `9fc67ee3e`; the
phone's 33 from the PC's run 2 of the review round, at `3495be6b9`):

* the board: `operator-1-list`, `-2-request` (a waiting request, the lowering confirmation), `-3-step-up`, `-4-expose-what`,
  `-5-expose-bound`, `-6-expose-check` (the warnings and the relay confirmation), `-7-stopped`, each `-desktop`, `-tablet`, `-mobile`;
  `operator-8-english-desktop`;
* the phone: `resident-1-item`, `-2-review`, `-3-pending`, `-4-done`, `-5-failed`, `-6-unknown`, `-7-app-only`, `-8-english`,
  `-9-english-review`, and from the review round `-10-refresh` (the 45 reads used: "you can refresh" and the Refresh control) and
  `-11-unknown-field` ("not available"), each `-phone-360`, `-phone-412`, `-tablet`.

### Design pass

The installed design skill (impeccable): its context loader (no PRODUCT.md: a narrow refinement on the incumbent look), the audit
reference and the craft floor were read before the UI edits; its detector found nothing. One change came of the floor: the stepper's
plus and minus are drawn SVG icons of the page's own style, not text glyphs. The phone screens keep committee mode's look (cards,
pill buttons, tags); the board keeps the committee tab's (the column's list rows and `sw-dialog`).

## Not run

**The review round** (2026-12-20):

* **The server's green run** at the head: the lead's update of 03:35 closed the server's queue to new work while the 2.74 gate runs,
  so the green ran on the PC. Still to run on the server once the lead opens it (the script `~/work/cschedui2750_job3.sh` is in
  place; it makes the 181-test set of the review and more): `git -C ~/smplwisebms fetch -q origin && git -C ~/smplwisebms worktree
  add --detach ~/work/TENANTS-COMMITTEE-SCHEDULES-UI-2750-<sha> <sha> && ln -s ~/smplwisebms/frontend/node_modules
  ~/work/TENANTS-COMMITTEE-SCHEDULES-UI-2750-<sha>/frontend/node_modules && ~/work/slotb.sh bash ~/work/cschedui2750_job3.sh green
  <sha>` - pytest (the guards file, the row's file, `_schedules_2740`, `test_mfa_stepup_gates_2490`, `test_tenants_gate_attacks_2690`,
  `test_tenants_committee_mode_2740`, `test_tenants_committee_2740`, `test_tenants_core_2690`, `test_wire_consumption_2450`), ruff,
  eslint, tsc, unit, both builds, the bundle test, the phone and MODE evidence, the operator evidence;
* **ruff** on the router and the new test file (the PC's environment has no ruff);
* **the operator evidence** (`evidence-tenants-committee-items-2750.spec.ts`): the board changed only by one word (`left_enabled`),
  pinned by its unit test; its evidence did not run in this round;

**The first round:**

* The server pytest set at `9fc67ee3e` - nothing of the server changed after `fec777258` (the fix touched two frontend files).
* The detector after the 360 x 640 fix (it ran before it, clean).
* The full gate, the pixel baselines, the whole residents'-page evidence suite and the whole operator evidence suite (only the specs
  named above); `scripts/release_check.py`.
* Any real device or Home Assistant: none was used or touched.
* MODE's newer head `f057fe381` is not merged here (the lead's instruction); the train merges it.

## Merge notes

* The branch holds `origin/pilot/TENANTS-COMMITTEE-MODE-2740` (merge `4c01542b8`, which brings `origin/release/2720-all` 8449ef1a9).
  Conflicts: `services/tenants/backup_lists.py` (both hooks kept - the committee items' `after_restore` and the privacy-on-behalf audit
  counts), `tests/test_tenants_core_2690.py` (both committee gate modules in the router list), `tests/test_tenants_gate_attacks_2690.py`
  (both per-file allowances: SCHEDULES' full module names for `gate_committee_items.py`, MODE's short names for `gate_committee.py` and
  `gate_committee_store.py`), and `contracts/API_INVENTORY.md` (regenerated with `scripts/api_inventory.py`: 2161 routes).
* MODE's newer head (`f057fe381`: the link setting and the RM1-RM3 fixes) is **not** merged here, by the lead's instruction: the train
  merges it when it boards.
* MODE's own merge condition carries over: row TENANTS-COMMITTEE-STEPUP-2740's S1 fix lands before or with MODE.
* Shared files touched: `frontend/src/tenants/tenants-committee.ts` (an import line and the panel's `.members`), `frontend/src/resident/
  committee-mode.ts` (the row, the view, the part's loader), the English pack of the committee tab, the generated wire types (re-run
  `scripts/gen_wire_types.py` on a conflict).
* `smplwise_vms/www-resident` is not rebuilt here (the train rebuilds the UI at release).

## Questions (built on the recommendation, first option)

Answered 2026-12-20 through the lead: 1a, 2a, 3a, 4a, 5a - as built.

1. **A schedule on a plain relay**: (a) recommended - the preview says it in words and the administrator confirms, with a check box,
   that no lock, siren or gate hangs on the relay before exposing (the server's rules unchanged: it already holds a protected relay
   for a manager); (b) the server refuses every relay schedule (a rule change, not in this row).
2. **A device placed in another building than the committee's**: (a) recommended - said in the preview, not refused (the exposer holds
   the rights over every device; the security review's opinion on question 3); (b) refused.
3. **The phone while a request is being carried out**: (a) recommended - read the gate again every four seconds, only while the screen
   is open, at most three minutes; (b) no automatic reading, a "refresh" button.
4. **Who asked, on the management board**: (a) recommended - the member's name from the committee's member list on the same screen;
   (b) "the committee" only.
5. **A manager's undo on the board**: (a) recommended - offered for the last applied change while its value is current, as the server
   allows, with the lowering confirmation; (b) the committee alone undoes, from the phone.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCHEDULES-UI-2750`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-20: branch pilot/TENANTS-COMMITTEE-SCHEDULES-UI-2750 (from SCHEDULES fe5418dc8, MODE 8dfdf414e
  merged 4c01542b8): red 502018f39 (server file 7 failed / 1 passed on PC and server; the two unit specs do not load), code
  fec777258, 360 x 640 fix 9fc67ee3e. Server (slot B): pytest row + 8 neighbours 313 passed, 1 failed (the expected migration
  contiguity of SCHEDULES' provisional 0258); wire check, eslint, tsc, ruff clean; unit 37 passed, 1 failed (the inherited ratchet
  tenants 0 -> 6 of committee-words.ts, fixed in the 2.74 train); bundle 36 passed (committee-schedules part 6.05 kB gzip); phone
  evidence 18 passed at 360x640, 412x915, 1024x768; MODE evidence 15 passed; operator evidence 31 passed, 2 skipped. No migration;
  no new route; the preview's warnings are information only. Security review 2026-12-20 approved with fixes; review round: red
  eb3d1d577 on the server (guards file 1 failed / 7 passed by design, units do not load, phone evidence 12 failed / 15 passed);
  green 71c87f175..3495be6b9 on the PC (the 2.74 gate held the server): guards + row + SCHEDULES pytest 72 passed, the review's
  other neighbours (mfa step-up, gate attacks, MODE, core, wire) 175 passed, tsc and eslint
  clean, unit 45 passed / 1 inherited, bundle 36 passed (part 6.48 kB gzip), phone evidence 27 passed, MODE evidence 15 passed; the
  reviewer's mutants M03 M04 M05 M07 M08 M15 M16 M17 M18 M24 F01 F02 F04 and F02b F05 L01 L02 all killed. Server green re-run and
  ruff pending the gate.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-SCHEDULES-UI-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `3495be6b9` (the review round's head)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md", "docs/design/evidence/TENANTS-COMMITTEE-SCHEDULES-UI-2750/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_schedules_ui_2750.py`,
  `smplwise_vms/backend/tests/test_tenants_committee_schedules_ui_guards_2750.py`,
  `frontend/tests/unit-resident-committee-schedules-review-2750.spec.ts`,
  `frontend/tests/unit-tenants-committee-items-2750.spec.ts`, `frontend/tests/unit-resident-committee-schedules-2750.spec.ts`,
  `frontend/tests/evidence-tenants-committee-items-2750.spec.ts`, `frontend/tests/evidence-resident-committee-schedules-2750.spec.ts`
  (config `frontend/playwright.resident-committee-schedules.config.ts`)

`management/tasks.json`, new rows for the lead (not this branch's work):

* the follow-up of review R6 (answer 1a; a suggested name: `TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750`): the expose body carries `relay_ack`; the server refuses a
  schedule whose preview warnings hold `relay` without it (422) and writes it into the `committee.item_exposed` log row.
* `TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750`: its screens' part is in this branch (`FAIL_WORDS.left_enabled`,
  `fail.left_enabled`, Hebrew and English); evidence: this note, section "Security review of 2026-12-20".
