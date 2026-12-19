# TENANTS-COMMITTEE-STEPUP-2740 - the step-up on the committee actions that open a seat (Tenant Relations 1B, 2.74)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-STEPUP-2740`, from `origin/pilot/TENANTS-COMMITTEE-SCREEN-2740` at `5f65b409c` |
| Origin | Security review F5, finding F6 (`docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md`): the step-up hook covered the phone approval only; the option recorded there - gate adding a member, resuming one and changing a capacity to chair the same way - is what this row builds |
| Status | **Built, review fixes in** - code `40944f5fe`, red tests `c5dbe15cc` (run red before the code); the independent re-check of F6 (2026-12-19, "approved with fixes"): red tests `39afb6976`, fixes `faf3c9dc0` (section "The re-check of F6" below). Every number under "Tests" is from a real run on the PC through the heavy-job limiter (`run_heavy.sh`); the test server was kept for the 2.73 full check and was not contacted |
| Migration | None |
| Owner decision kept | Step-up stays OFF by default (owner answer Q2 = b of 2026-11-24): with it off nothing in this row asks anything |
| Next step | 1. the train merges the branch after `pilot/TENANTS-COMMITTEE-SCREEN-2740`, before MODE (it is cut from SCREEN; rebase on the 2.74 train base with SCREEN); 2. the registry lines at the end go into `management/*.json` (this row does not edit them); 3. the residual risk R1 below goes to the owner |

## What changed

### Server (`routers/tenants_committee.py`, `services/tenants/committee.py`)

While step-up applies to the caller (`security.step_up` on, the channel covered - `security.step_up_local` for Ingress - and a method to
prove with), three more actions call the same hook the phone approval already called, `step_up.guard(conn, request, principal,
"tenants.committee.manage")`, after the route's authorisation and its cheap refusals, and before anything is written:

| Action | Route | When it asks |
|---|---|---|
| Add a member | `POST /tenants/committee/members` | always (any capacity): with `committee.app_devices` = `any` an added member alone holds a seat - review F6's case |
| Resume a suspended member | `PATCH /tenants/committee/members/{member_id}` | `state: active` on a membership that is `suspended` now |
| Raise a member's rank | `PATCH /tenants/committee/members/{member_id}` | `capacity` above the membership's current one, by `RANK`: member < treasurer < chair (also on a suspended membership). Member to treasurer opens the payment approvals (`committee.payments` = `chair_treasurer`, the default) - re-check of F6, S1 |

* `RANK` (`member` 0, `treasurer` 1, `chair` 2) is what `committee.capacity_can` implies: a treasurer never holds more than a chair, a member
  never more than a treasurer. A test pins that it ranks exactly the capacities of `committee.CAPACITIES`.
* The cheap refusals come first (re-check of F6, S2): adding a card that is not a live card of the building (404) or already has a live
  membership (409 `tenants_committee_member_exists`), and a PATCH on an ended membership (409 `..._ended`) or with a stale revision
  (409 `..._moved`) answer before the gate - so with `security.step_up_minutes` = 0 a request refused anyway never spends the one-request
  proof. They are `committee.check_add` and `committee.check_live` (new, public; `add` itself calls `check_add`, `change` / `end` keep
  `_checked`), and they run again inside the write, in the same BEGIN IMMEDIATE transaction. The caller already holds
  `tenants.committee.manage` on the building when they run, so answering first discloses nothing he could not read on the screen.
* The decision for a PATCH (`_widens`) reads the row inside the request's own write transaction (`get_conn` is BEGIN IMMEDIATE), so it
  judges exactly the row the change will apply to. One request that resumes and promotes asks once (the gate marks the request).
* What lowers or keeps authority asks nothing: suspending, a step down in rank (chair to treasurer, treasurer to member), the same rank, a
  change that changes nothing, ending a membership, revoking a phone.
* A refusal is the gate's own: 403 `step_up_required` with the action `tenants.committee.manage`, the caller's methods and the verify
  path; the request's writes are rolled back (nothing written: no membership row, no change, no activity row) and the refusal is audited
  (`auth.step_up.required`, with the method and the route). A current code at `POST auth/step-up/verify` (the shell's dialog sends the
  action with it) records the proof; the same request then passes, and the proof covers the window (`security.step_up_minutes`, 5 by
  default; 0 = one request per proof), as for every other gated change.
* Step-up off (the default): the hook passes at once - nothing changes for any installation that did not switch it on.
* No new permission, setting, word, wire model or migration. The routes' summaries (and so `contracts/API_INVENTORY.md`, regenerated)
  name the hook.

### Operator UI

No source change. Every call of the committee screen goes through `api/client.ts`, whose central handler opens the shell's step-up dialog
(`components/sw-step-up-dialog.ts`) on a 403 `step_up_required` and sends the same request once more after a confirmation - as it already
did for the phone approval. A new evidence spec proves it on the committee screen itself (below). The dialog shows its general sentence
("to change settings, users or permissions ..."): `tenants.committee.manage` has no name of its own in the dialog's action list (as for the
phone approval before this row) - question 1 below.

### Documents

* `docs/changes/CR-TENANTS-1B-2740.md` section 5.4: the two route rows name the step-up hook (as the approval row did); the PATCH row names
  "a resume or a rise in rank (member < treasurer < chair)".
* `tests/test_tenants_committee_2740.py`: two docstring sentences that said adding and resuming are not gated now point to this row's tests.

## The re-check of F6 (independent review, 2026-12-19: approved with fixes)

| Finding | What it said | Done |
|---|---|---|
| S1 (medium) | Member to treasurer widens authority (the treasurer approves payments) without the step-up: `_widens` knew only the chair | Every rise in rank asks (`RANK`, member < treasurer < chair); a step down never does. The "asks nothing" test no longer counts member to treasurer as free (it was the only test a rank-based rule failed); a new test pins member to treasurer (with the seat's payment approvals closed while refused) and treasurer to chair. CR 5.4, the router's text, the evidence spec's mock and this note follow |
| S2 (low) | The gate ran before the validity checks: with a 0-minute window a duplicate add spent the proof | The cheap refusals answer before the gate (above); a new test with `security.step_up_minutes` = 0 pins that a duplicate add, a card of another building and a stale revision are answered without asking and before the proof, then the proof serves the next real change, and an ended membership answers 409 without asking |
| S3 (low) | No ratchet on the committee write routes (`tenants.committee.manage` is not one of `step_up.GATED_PERMISSIONS`, so the central ratchet does not see them) | `test_every_committee_write_route_asks_or_says_why_not`: every write route under `/tenants/committee` of the real app is in `ASKS` (and the static route scan of `tests/step_up_route_scan.py` sees it reach `step_up.guard`) or in `NEVER_ASKS` with its reason; a new route in neither list fails, and so does a listed route that is gone |
| S4 (note) | A manager with no step-up method enrolled is never asked, even with step-up on | No code change (the system's breadth, not this row's): residual risk R1 below |

### Residual risks (for the owner)

* **R1 - no method, no question.** While step-up is on, a caller with no method to prove with (no authenticator code, passkey or phone
  key) is not asked at all (`step_up.not_applicable`: `no_method`) - here as on every other gated change of the system. A manager
  account that never enrolled a method adds members, resumes and promotes them without a question. The same breadth: the local channel
  (Ingress) is not asked while `security.step_up_local` is off (the default), and a long-lived access token from outside is not asked
  (owner decision Q48). Closing it is a system
  decision (for example: with step-up on, refuse the gated changes to a caller without a method and send him to enrol), not a committee
  one.
* **R2 - the proof is a window, not the action.** A proof covers the session's window (`security.step_up_minutes`, 5 by default) for every
  gated change, whatever action it was given for (the `action` sent to `auth/step-up/verify` is for the audit only) - as everywhere else.
  With the window set to 0, one proof is good for one gated request.

## Tests

### Server: `tests/test_tenants_committee_stepup_2740.py` (12 tests, new: 9 with the row, 3 with the re-check of F6)

Through the real gate, never a stand-in for it: the operator enrols the authenticator code on the local channel, `security.step_up_local`
is on, the step-up clock is moved past the 5-minute window so the enrolment's own proof is stale, and the proof is a current code at
`POST auth/step-up/verify` (with the action, as the shell's dialog sends it). Each gated case checks the 403 `step_up_required` (action,
methods, verify path), that nothing was written (no membership row, no change, no activity row) and the audited `auth.step_up.required`
row with its method and route.

| Test | What it pins |
|---|---|
| `test_adding_a_member_asks_a_fresh_step_up_and_a_refused_add_opens_no_seat` | review F6's case: `committee.app_devices` = `any`, a paired phone; the refused add opens no seat; after the code the add passes (the `auth.step_up.ok` row names the action) and the seat opens |
| `test_resuming_a_suspended_member_asks_a_fresh_step_up` | the membership stays suspended at its revision; only the suspension's activity row |
| `test_making_a_member_the_chair_asks_a_fresh_step_up` | the capacity stays; a suspended member made the chair is asked too |
| `test_making_a_member_the_treasurer_asks_a_fresh_step_up` (S1) | committee mode on, an approved phone: member to treasurer is refused, the row stays and the seat's payment approvals stay closed; after the code they open; past the window treasurer to chair is refused too; `RANK` ranks exactly `CAPACITIES` |
| `test_one_request_that_resumes_and_promotes_asks_once` | one refusal row for the one request; after the code both apply |
| `test_one_proof_covers_the_window_and_after_it_the_next_action_asks_again` | one proof: resume, add and promote; 6 minutes later the next promotion is refused |
| `test_a_buildings_manager_is_asked_the_same` | a `tenants_manager` scoped to the building, with his own code |
| `test_suspending_a_step_down_a_no_op_ending_and_revoking_ask_nothing` | step-up on and stale: no-op resume, no-op chair, the same rank, chair to treasurer, treasurer to member, suspend, revoke, end - no refusal row |
| `test_the_cheap_refusals_answer_before_the_gate_and_keep_a_one_request_proof` (S2) | `security.step_up_minutes` = 0: a duplicate add (409), a card of another building (404) and a stale revision (409) ask nothing, before and after a proof; the proof then serves the resume that needs it, and the next rise is refused (one proof, one request); an ended membership answers 409 without asking |
| `test_every_committee_write_route_asks_or_says_why_not` (S3) | the real app's write routes under `/tenants/committee` equal `ASKS` + `NEVER_ASKS` (each with its reason); each route in `ASKS` reaches `step_up.guard` by the static route scan |
| `test_with_step_up_off_by_default_the_three_actions_ask_nothing` | `security.step_up` never written (the default) with a code enrolled and the local channel covered: add, resume, promote pass, no refusal row |
| `test_with_step_up_switched_off_the_three_actions_ask_nothing` | the same with the switch written `off` |

### Runs of the first build, `40944f5fe` (PC, `run_heavy.sh`, this row's files only)

| Check | Result |
|---|---|
| **Red**, the new file on `c5dbe15cc` (before the code) | **9 tests: 6 failed, 3 passed.** Each of the six gated tests failed at its first refusal check (`assert r.status_code == 403`: the action answered 201 / 200); the three "asks nothing" tests passed (coverage of what must not change) |
| `scripts/api_inventory.py` | exit 0; 2151 routes; two summaries changed (POST and PATCH of `/tenants/committee/members`) |
| ruff (the repository's F rules) on the router and the two test files | clean |
| Server, after the code: `test_tenants_committee_stepup_2740`, `test_tenants_committee_2740`, `test_mfa_stepup_2490`, `test_mfa_stepup_gates_2490` (the route-table ratchet), `test_mfa_secfix_2500` (step-up off by default), `test_secfix_stepup_lockout_2520`, `test_release_check` | **103 tests: 102 passed, 1 failed** - `test_release_check`, only its check "shipped UI bundle built from these sources (www/build-stamp.json)" (checked by running `release_check.run_checks` on the tree: no other required check fails). The same check fails on the base (recorded in `TENANTS-COMMITTEE-SCREEN-2740.md`; the files it lists are earlier rows' generated wire types); this row changes no file under `frontend/src`; the train rebuilds `www` at release |
| tsc, the tests project (`tsconfig.tests.json`, includes the new spec) | exit 0 |
| eslint on the new spec | exit 0, nothing checked: `frontend/tests` is outside the lint configuration (an "ignored file" warning). No file under `frontend/src` changed |
| `npm run build` (tsc of the app project, then vite build) | exit 0 |
| Playwright `--workers=2`, desktop 1440x900, tablet 1024x768, phone 390x844, on the build: `unit-tenants-committee-2740`, the new `evidence-tenants-committee-stepup-2740` and `evidence-tenants-committee-2740` | **54 passed (1.8m)**: 9 + 3 + 6 tests at three sizes. The new spec passed on its first run. `dist` and `test-results` were deleted after it; the committee screen's own screenshots the run rewrote were restored (they belong to SCREEN) |

### Runs of the re-check fixes (PC, `run_heavy.sh`, one job: red on the red commit's code, then the fix applied, then green)

| Check | Result |
|---|---|
| **Red**, the test file of `39afb6976` on the code before the fixes | **12 tests: 2 failed, 10 passed.** S1: `test_making_a_member_the_treasurer_asks_a_fresh_step_up` failed at its first refusal check (member to treasurer answered 200, not 403); S2: `test_the_cheap_refusals_answer_before_the_gate_and_keep_a_one_request_proof` failed at its first check (the duplicate add answered 403 `step_up_required`, not 409). The S3 ratchet passed: it pins a list that was right, and it fails only on a later route left out of it |
| `scripts/api_inventory.py` | exit 0; 2151 routes; one summary changed (PATCH of `/tenants/committee/members/{member_id}`: "a resume or a rise in rank") |
| ruff (the repository's F rules) on the router, `services/tenants/committee.py` and the two test files | clean |
| Server, after the fixes: `test_tenants_committee_stepup_2740`, `test_tenants_committee_2740`, `test_tenants_gate_attacks_2690` (with the gate's import allow-list), `test_mfa_stepup_2490`, `test_mfa_stepup_gates_2490`, `test_mfa_secfix_2500`, `test_secfix_stepup_lockout_2520`, `test_release_check` | **182 tests: 181 passed, 1 failed** - `test_release_check` again, and again only the UI-bundle stamp: `release_check.run_checks` on the tree, through the limiter, answered 1 required check failing of 29, "shipped UI bundle built from these sources (www/build-stamp.json)", its listed files the earlier rows' generated wire types (this branch changes no file under `frontend/src`; the train rebuilds `www` at release). All 12 of this row's tests passed |
| tsc, the tests project | exit 0 |
| `npm run build` | exit 0 |
| Playwright `--workers=2`, three sizes, on the build: `evidence-tenants-committee-stepup-2740` (its mock now rank-based) | **9 passed (1.6m)**: 3 tests at three sizes. `dist` and `test-results` were deleted after it; the four screenshots the run rewrote were restored (no screen changed; the committed ones stay) |

### The new evidence spec (`frontend/tests/evidence-tenants-committee-stepup-2740.spec.ts`, 3 tests at three sizes)

On the real build against mocked routes (invented names), with the server's refusal modelled as `services/step_up.py` answers it: adding a
member opens the shell's step-up dialog over the committee screen (its general sentence about permissions), the code goes to
`auth/step-up/verify` with the action and the same request is re-sent once; resuming a suspended member and cancelling sends nothing more,
keeps the member suspended and the screen shows the refusal, then a code resumes it; making a member the chair from the member dialog asks
the same and the capacity changes after the code (the treasurer, so a rise; the mock's rule is the server's `_widens`, rank-based since
the re-check of F6). Nothing scrolls with the dialog open (the page, and the dialog itself). This spec was not
run red first: the screen has no code of its own for the dialog (the shell's handler serves every call), so it proves that path on this
screen rather than a change. Screenshots: `docs/design/evidence/TENANTS-COMMITTEE-STEPUP-2740/` (`add-step-up`, `resume-step-up`,
`chair-step-up` at desktop, tablet and mobile).

## Not run

* **The full gate** (the whole server suite and the whole browser suite) and anything on the test server: the server is kept for the 2.73
  full check and was not contacted. The train's gate runs it. To repeat this row's lanes there:
  `cd smplwise_vms/backend && python -m pytest tests/test_tenants_committee_stepup_2740.py tests/test_tenants_committee_2740.py tests/test_tenants_gate_attacks_2690.py tests/test_mfa_stepup_2490.py tests/test_mfa_stepup_gates_2490.py tests/test_mfa_secfix_2500.py tests/test_secfix_stepup_lockout_2520.py -q`
  and `cd frontend && npm run build && npx playwright test tests/evidence-tenants-committee-stepup-2740.spec.ts tests/evidence-tenants-committee-2740.spec.ts tests/unit-tenants-committee-2740.spec.ts --workers=2`.
* **The committee screen's unit and evidence specs after the re-check fixes**: not re-run (no file under `frontend/src` changed, and their
  mocks do not model the step-up); they passed at `40944f5fe` (above).
* **The UI-bundle stamp** check of `test_release_check` (above): rebuilt at release.
* **A real authenticator app, passkey or phone key**: the server tests compute the current code from the enrolled secret (the same
  algorithm); the browser spec mocks the server. No lab or installation was touched.
* **Pixel baselines**: none for this row (no screen changed); the evidence screenshots are for review only.
* **The security reviewer's re-check of F6**: done (2026-12-19, approved with fixes; the fixes are above). A second look at the fixes
  themselves: not done.

## Open questions (built on the recommendation)

1. **Name the action in the step-up dialog?** (a) keep the general sentence about settings, users and permissions (built; true for a
   committee membership, and the phone approval showed it before this row); (b) add `tenants.committee.manage` to the dialog's action list
   with its own words ("a change in the committee", with the representatives' words on a commercial site) - a shell file and both language
   packs.
2. **Ending a membership and revoking a phone** stay without the step-up (they only take authority away). (a) keep (built); (b) gate them
   too.

## Merge notes

* Cut from `pilot/TENANTS-COMMITTEE-SCREEN-2740` (`5f65b409c`): merge after SCREEN. Files shared with SCREEN: `routers/tenants_committee.py`,
  `services/tenants/committee.py` (two small public functions, `check_add` and `check_live`; `add` calls the first; no new import, so the
  gate's import allow-list is unchanged), `tests/test_tenants_committee_2740.py` (docstrings only), `docs/changes/CR-TENANTS-1B-2740.md`
  (two table cells), `contracts/API_INVENTORY.md` (generated: a conflict is resolved by re-running `scripts/api_inventory.py`).
* Rows MODE (gate and the residents' page) and SCHEDULES are built in parallel on the same base; checked on 2026-12-19 against their
  pushed heads, neither changes any file this row changes (except the generated `www` bundle MODE carries, which this row does not touch).

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-STEPUP-2740` (a new row, phase 1B, version 2.74, after `TENANTS-COMMITTEE-SCREEN-2740`):

* `title`: `Committee screen: step-up on adding, resuming and raising a member's rank (review F5 F6)`
* `status`: `REVIEW`
* `depends_on`: `["TENANTS-COMMITTEE-SCREEN-2740"]`
* `evidence` (one line): `2026-12-19: branch pilot/TENANTS-COMMITTEE-STEPUP-2740, code 40944f5fe (red tests c5dbe15cc first: 9 tests,
  6 failed, 3 passed); re-check of F6 approved with fixes: red 39afb6976 (12 tests, 2 failed, 10 passed), fixes faf3c9dc0 (every
  rise in rank asks; cheap refusals before the gate; a ratchet over the committee write routes); PC through run_heavy: server - the
  row's file, the committee file, the gate attacks and the step-up files: 182 tests, 181 passed, 1 failed (release_check, the UI-bundle stamp only - 1 of 29 checks, as on the base);
  tsc tests and build passed; Playwright evidence 9 passed at 1440x900, 1024x768 and 390x844 (--workers=2; unit + both evidence
  specs 54 passed at 40944f5fe). No migration. Not run: full gate, test server (kept for 2.73). Change note
  docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-STEPUP-2740-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.74 release gate is the proof)
* `commit`: `faf3c9dc0`
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md", "docs/design/evidence/TENANTS-COMMITTEE-STEPUP-2740/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_stepup_2740.py`,
  `frontend/tests/evidence-tenants-committee-stepup-2740.spec.ts`
