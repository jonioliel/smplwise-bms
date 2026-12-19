# TENANTS-STEPUP-NO-MFA-WARNING-2750 - step-up on: the administrators and management users without a second factor, an orange warning in the health

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-STEPUP-NO-MFA-WARNING-2750`, from `origin/pilot/TENANTS-COMMITTEE-STEPUP-2740` at `8adcc4ebe` (itself on `TENANTS-COMMITTEE-SCREEN-2740`) |
| Origin | The re-check of F6, finding S4, recorded as residual risk R1 in `docs/changes/TENANTS-COMMITTEE-STEPUP-2740.md` ("The re-check of F6"): while step-up is on, a caller with no method to prove with is never asked (`step_up.not_applicable`: `no_method`) - a manager account that never enrolled a method adds, resumes and promotes committee members, and changes settings, without a question |
| Status | **Built** - red tests `24970642e` (run red before the code), code `241bbf24d`. Every number under "Tests" is from a real run on the PC through the heavy-job limiter (`run_heavy.sh`); the test server was not contacted. Server: 285 passed (12 files). Browser: 15 passed (this row's spec and HEALTH-WARN-2620's, three sizes) |
| Migration | None. No new setting, permission, wire model or route |
| Owner rules kept | Step-up stays OFF by default (owner answer Q2 = b of 2026-11-24): with it off nothing here shows. A non-blocking issue is an orange warning in the health, never a permanent top banner (owner rule 10.12, HEALTH-WARN-2620) |
| Next step | 1. the train merges the branch after `pilot/TENANTS-COMMITTEE-STEPUP-2740` (it is cut from it); 2. the registry lines at the end go into `management/*.json` (this row does not edit them); 3. the open questions below go to the owner; 4. R1 in `TENANTS-COMMITTEE-STEPUP-2740.md` can point here (that note is the other row's; not edited) |

## What changed

### Server

* **`services/step_up_coverage.py` (new).** `uncovered(conn)`: the active people (the compliance view's list, `factor_policy._people`:
  not deleted, purged, inactive or disabled) who hold, at any scope, a permission of `ASKED` and have no step-up method
  (`step_up.methods_of`: the authenticator code, a passkey that counts, an active phone key), sorted by name. `ASKED` is
  * `step_up.GATED_PERMISSIONS` - the settings, users and permissions the gate of `rbac.require()` asks for: the **administrators**
    (system administrators, site administrators, a holder of a configuration permission or a custom role with one);
  * `DIRECT_ASKED` - every permission a route passes to `step_up.guard` itself: `tenants.manage`, `tenants.structure`, `tenants.reveal`,
    `tenants.file.export`, `tenants.committee.manage` (the **management users**: Tenant Relations' management company role and the
    committee actions of TENANTS-COMMITTEE-STEPUP-2740) and `cases.share` (a case package to a device outside; held by site and system
    administrators only among the built-in roles).
  
  Not counted: the physical actions (`step_up.guard_action`: opening a door, disarming, a bypass - an operator's actions; question 1),
  the service identity (`identity.service_user_id`, exempt as in `factor_policy`), an inactive or disabled account. HA's own MFA is not a
  step-up method (the gate does not accept it), so a person with only that is counted - the gate never asks him either.
* **`services/health_report.py`.** `step_up_methods_check(conn, names=False)`, one of the optional checks of `build()`: only while
  `security.step_up` is on and `uncovered` is not empty; id `step_up_methods`, status `warn` (level `warning`, orange), label "אישור לפני
  שינויים רגישים" / "Confirm before sensitive changes" (the heading of the step-up card in the settings), `meta.missing` = the count. The
  text says how many have not registered a second factor and therefore are never asked, and where to turn it on ("החשבון שלי"); one person
  has its own sentence (not "1 מנהלים"). `build(..., names=False)`: with `names` the text adds " · בלי דרך אימות: <names>" - the first 10 by
  name, the rest counted ("ועוד N"). A database before the factor tables, or any read error, drops the check (the report never fails for it).
* **`routers/health.py`.** `GET /health/report` (system.configure, unchanged) builds with `names` = `rbac.is_system_admin(caller)`: a system
  administrator sees who; a holder of system.configure who is not one sees the count. The route's summary is unchanged (so
  `contracts/API_INVENTORY.md` is too).
* **Who else reads `build()`** - all without names: `GET /health/modules` (the check goes to the module "core", as any check not listed in
  `module_health.MODULES`), the log export with the health included (`POST /health/logs/export`: the check's status, label and text, so
  the count), readiness. The support window's document and the fleet report keep their own allow-lists of checks
  (`support_technical.CHECKS`, `fleet_report.COMPONENTS`), which do not include this one.
* **No banner.** `summary()` (`GET /health/summary`, every signed-in user: the top bar, the status dot, the bell) is not changed and never
  carries the check - also with `health.banner_warnings` on (the owner's opt-in for orange warnings in the banner): a count of
  administrators without a second factor is not for every operator, and the owner asked for the health screen.

### Operator UI

* `screens/system-diagnostics-health-view.ts`: the card `step_up_methods` (drawn like every check: orange, badge "אזהרה", its text) gets a
  text key "להגדרות האבטחה" / "Security settings" (the push-help key's style, `.hcard .linkbtn`) that opens Users & permissions › Two-step
  verification (`/system/access?tab=factor`, `sw-factor-policy-admin`: the step-up switch and the compliance view). English in
  `i18n/lang/en/i18n/msg/system-a.ts`.

## Tests

### Server: `tests/test_stepup_no_mfa_warning_2750.py` (9 tests, new)

Through the real app and the real step-up method rules: the people sign in with the developer identity (the username is the display
name, so the names are invented usernames), roles are bound in the database, the authenticator code is enrolled through
`auth/second-factor/enroll` + `confirm` with the current code. World: a system administrator (bootstrap), a management user
(`tenants_manager`), a holder of system.configure who is not a system administrator (a custom role), an operator, a management user with
the code, the service identity (system_admin) and an inactive system administrator.

| Test | What it pins |
|---|---|
| `test_with_step_up_off_the_health_says_nothing` | never written (the default) and written `off`: no check |
| `test_with_step_up_on_the_health_counts_administrators_and_management_users_without_a_method` | on: one check, `warn` / `warning`, count 3, label and text; exactly the system administrator, the management user and the system.configure holder - not the operator, the manager with the code, the service identity or the inactive account |
| `test_a_method_takes_a_person_off_the_count_and_with_nobody_left_the_warning_is_gone` | an enrolment lowers the count; with everyone enrolled the check is gone |
| `test_only_the_system_administrator_sees_the_names` | the system administrator's report ends with the three names; the system.configure holder's has the count and no name or id; an operator gets 403 |
| `test_the_other_readers_of_the_report_get_the_count_only` | `build()` without `names` (the support / fleet / readiness readers) and `GET /health/modules`: no names |
| `test_the_warning_never_reaches_the_top_bar` | `GET /health/summary` (operator and administrator), with `health.banner_warnings` on: no such item |
| `test_the_hebrew_and_english_texts_and_one_person_in_the_singular` | the Hebrew and English texts for 3, and for 1 (its own sentence) with the name |
| `test_a_long_list_names_the_first_ones_and_counts_the_rest` | with the cap at 2: two names and "ועוד 1" / "and 1 more" |
| `test_every_permission_a_route_asks_for_itself_is_counted` | an AST scan of the package: the permissions passed to `step_up.guard` directly equal `DIRECT_ASKED` (a new one fails until listed; a listed one that is no longer asked fails); `ASKED` = `GATED_PERMISSIONS` + `DIRECT_ASKED`; no physical permission in it |

### The evidence spec: `frontend/tests/evidence-stepup-no-mfa-warning-2750.spec.ts` (2 tests at three sizes)

On the real build against mocked routes (invented names): the health page shows the orange card with its text and the names, its key
"להגדרות האבטחה" opens `#/system/access?tab=factor`, and there is no top banner (the summary carries nothing, with the warnings-in-banner
setting on); without the check (step-up off) there is no card and no key. Screenshots: `docs/design/evidence/TENANTS-STEPUP-NO-MFA-WARNING-2750/`
(`health-no-method-desktop|tablet|mobile`).

### Runs (PC, `run_heavy.sh`, one job: red on the red commit's code, then the code restored, then green)

One job (`run_heavy.sh`): the changed files were set to the red commit's content (`git diff --quiet 24970642e` checked), the red lanes
ran, the code of `241bbf24d` was restored (`git status` clean checked), and the green lanes ran. `dist` and `test-results` were deleted
after each build; the HEALTH-WARN-2620 screenshots the green run rewrote were restored (and its new tablet ones removed).

| Lane | Result |
|---|---|
| **Red** - server, `test_stepup_no_mfa_warning_2750.py` on the base code | **9 tests: 7 failed, 2 passed.** The two that pass pin an absence (step-up off: no check; the summary never carries it) and must keep passing. The seven fail for the missing code: no check while step-up is on (`None`), `build()` has no `names`, no `step_up_methods_check`, no `services.step_up_coverage` |
| **Red** - build (`npm run build`: `tsc --noEmit` + `vite build`) | passed |
| **Red** - Playwright, `evidence-stepup-no-mfa-warning-2750.spec.ts` (`--workers=2`) | **6 tests: 3 failed, 3 passed.** The card test failed at all three sizes on the key "להגדרות האבטחה" (not found: the view drew the card itself, as it draws any check, but had no key); the no-card test passed (it pins an absence) |
| **Green** - server: the row's file, `test_health_report`, `test_health_warn_2620`, `test_health_report_char_2450`, `test_module_health_2610`, `test_count_nouns_2670`, `test_count_forms_2660`, `test_i18n_backend_2490`, `test_i18n_backend_2490b`, `test_support_window_2670`, `test_mfa_stepup_2490`, `test_tenants_committee_stepup_2740` (`SW_WIRE_STRICT=1`) | **285 tests, 285 passed** |
| **Green** - `ruff --select F` on the five Python files | passed |
| **Green** - eslint on the two changed frontend files; `tsc -p tsconfig.tests.json` | both passed |
| **Green** - the English ratchet (`scripts/i18n_missing_keys.mjs --ratchet`) and the count-forms check (`scripts/count_forms_check.mjs`) | **both exit 1, on findings outside this row** (see "Not run"): "hard-coded tenants: 0 -> 6" and one finding in `msg/tenants-committee`. This row adds no hard-coded text and changes no file in the Tenant Relations module; its one new UI text is a catalogue key with its English |
| **Green** - build | passed |
| **Green** - Playwright, this row's spec + `evidence-health-warn-2620.spec.ts` at 1440x900, 1024x768 and 390x844 (`--workers=2`) | **15 tests, 15 passed** |

## Not run

* **The full gate** (the whole server suite and the whole browser suite) and anything on the test server: the server is kept for the
  train's full check and was not contacted. To repeat this row's lanes there:
  `cd smplwise_vms/backend && python -m pytest tests/test_stepup_no_mfa_warning_2750.py tests/test_health_report.py tests/test_health_warn_2620.py tests/test_module_health_2610.py tests/test_count_nouns_2670.py tests/test_mfa_stepup_2490.py -q`
  and `cd frontend && npm run build && npx playwright test tests/evidence-stepup-no-mfa-warning-2750.spec.ts tests/evidence-health-warn-2620.spec.ts --workers=2`.
* **The English ratchet and the count-forms check are red on findings of the base, not of this row** (found here, not fixed here - the
  files are `TENANTS-COMMITTEE-SCREEN-2740`'s): the ratchet counts 6 hard-coded Hebrew literals in the module `tenants` (the ratchet file
  allows 0), and the count-forms check flags one Hebrew text in `frontend/src/i18n/msg/tenants-committee.ts` (the membership-end
  confirmation, "החברות של {name} תסתיים..."). Both are in files this row does not change; neither check was run on the base itself to
  compare. For the committee rows or the train.
* **Pixel baselines**: none taken. The card shows only with the check, and no pixel spec's mock carries it; the evidence screenshots are
  for review only.
* **The screen in English**: no browser run in English; the English texts of the check are pinned by the server test, the key's English
  is in the catalogue (`msg/system-a.ts`) and the English ratchet reads it.
* **A real authenticator app, passkey or phone key**: the server tests enrol the code by computing it from the enrolled secret (the same
  algorithm); the browser spec mocks the server. No lab or installation was touched.
* **An independent review** of this row: not done.

## Open questions (built on the recommendation)

1. **Who is counted?** (a) the administrators (the gated settings, users and permissions) and the holders of a permission a route asks
   for itself - the Tenant Relations management, the committee, sharing a case package (built); (b) also every holder of a physical action
   (a door, disarming, a bypass) - mostly operators, so a large number, and step-up on a physical action is its own switch.
2. **Where does it show?** (a) only in the health screen, as an orange card with a key to the security settings (built: the owner's health
   rule, no banner); (b) also a notice in the bell for the system administrators.
3. **Closing R1 itself?** (a) a warning only - who has no method is still not asked (built); (b) while step-up is on, refuse a gated change
   to a caller with no method and send him to enrol - this closes R1 but can lock out an installation whose only administrator has no
   method, so it needs a way back first.
4. **Who sees the names?** (a) the system administrator only; others with the right to the health report see the count (built); (b) every
   holder of system.configure.
5. **Nobody left without a method?** (a) no card (built, like the other optional checks); (b) a green card "every manager has a method".

## Merge notes

* Cut from `pilot/TENANTS-COMMITTEE-STEPUP-2740` (`8adcc4ebe`): merge after it. Files shared with other rows: `services/health_report.py`
  (one function after `tenants_gate_networks_check`, one entry in `build()`'s list of optional checks, `build`'s new keyword `names`),
  `services/health_report_text.py` (five keys after the Tenant Relations gate texts), `routers/health.py` (two lines in `health_report`, one
  import), `screens/system-diagnostics-health-view.ts` (one key function, one import), the English pack `msg/system-a.ts` (one line).
  A conflict there is an addition beside another addition.
* `build()` callers that pass `probe` by keyword keep working; a test that replaces `health_report.build` with `lambda *a, **k` keeps
  working too (the router passes `names` by keyword).

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-STEPUP-NO-MFA-WARNING-2750` (registered BACKLOG in `18d6f8662`, `pilot/TRAIN-2740-REGISTRY`):

* `status`: `REVIEW`
* `depends_on`: `["TENANTS-COMMITTEE-STEPUP-2740"]`
* `evidence` (one line): `2026-12-19: branch pilot/TENANTS-STEPUP-NO-MFA-WARNING-2750, code 241bbf24d (red tests 24970642e first:
  server 9 tests, 7 failed, 2 passed; evidence spec 6 tests, 3 failed, 3 passed); PC through run_heavy: server - the row's file and the
  health, count-form, i18n, support, step-up and committee step-up files: 285 tests, 285 passed; ruff F, eslint, tsc tests and build passed;
  Playwright evidence 15 passed at 1440x900, 1024x768 and 390x844 (--workers=2, with HEALTH-WARN-2620); the English ratchet and the
  count-forms check red only on the base's Tenant Relations committee files. No migration. Not run: full gate, test server. Change note
  docs/changes/TENANTS-STEPUP-NO-MFA-WARNING-2750.md.`

`management/test_catalog.json`, row `AT-TENANTS-STEPUP-NO-MFA-WARNING-2750-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the release gate is the proof)
* `commit`: `241bbf24d`
* `evidence`: `["docs/changes/TENANTS-STEPUP-NO-MFA-WARNING-2750.md", "docs/design/evidence/TENANTS-STEPUP-NO-MFA-WARNING-2750/"]`
* test files: `smplwise_vms/backend/tests/test_stepup_no_mfa_warning_2750.py`,
  `frontend/tests/evidence-stepup-no-mfa-warning-2750.spec.ts`
