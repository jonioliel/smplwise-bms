# TENANTS-COMMITTEE-SCREEN-2740 - the "committee and permissions" screen (Tenant Relations 1B, 2.74)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-COMMITTEE-SCREEN-2740`, from `origin/release/2710-all` 6e65fd33c |
| Design | `docs/changes/CR-TENANTS-1B-2740.md` sections 2, 4, 5.4, 6, 7, 9 and 10.2 (the public English copy of the change request; this row writes it) |
| Status | **Built; security review F5 done (approved with fixes), the six fixes are in this branch** (section "Security review F5"). The server tests were committed before the code (`5c46caa37`, and `9c025f3fa` for the review fixes); every number under "Tests" is from a real run on the PC through the heavy-job limiter |
| Migration | **0256_tenants_committee.sql** - the 2.74 train's number (`docs/changes/RELEASE-2740-TRAIN.md` section 3). This branch numbered it 0254, provisional: the next free number after 0253 on `release/2710-all`; 2.73 took 0254 and 0255 (nothing reads the number) |
| Owner questions | CR section 12: none answered yet; the row is built on the recommendation (a) of each, as the rule for unanswered questions says |
| Next step | 1. the reviewer's re-check of the F5 fixes (optional; none blocked this row's merge); 2. the train merges the branch (rebase on `release/2720-all`; re-check the migration number; merge points below); 3. the registry lines at the end go into `management/*.json` (this row does not edit them); 4. rows MODE and SCHEDULES start from this branch |

## What changed

### Server

* **Migration 0256** (0254 on this branch; the 2.74 train's number) - two tables. `tenant_committee_members`: one membership of one card in one building (capacity member / chair /
  treasurer; state active / suspended / ended; who enabled and ended it, when, the end reason; a revision). A partial unique index keeps
  one live membership per card. `tenant_committee_devices`: a paired phone of the card's number approved (or waiting) for committee mode,
  per membership (state pending / approved / revoked; who decided and when; the end reason). Two triggers, whatever path writes: a phone
  that leaves its live state loses its approval (`device_ended`), and the purge of a card deletes its memberships and their phone rows.
  Nothing is backfilled: after the upgrade no card is a member and no phone is approved.
* **`services/tenants/committee.py`** - membership (add, change capacity or state, end), phone approval and revocation, "recently done",
  and the **committee seat** (`seat(conn, card_id, device_id)`) that row MODE's gate routes will use: the module and the gate on,
  `committee.app` on for the card's building, an active membership, the phone active and of the card's own number, and its approval
  (unless `committee.app_devices` is `any`). Everything is read from the database on every call. `capacity_can` is the capacity table of
  CR section 4.3. The module stays inside the gate's import allow-list (no rbac, no routers).
  * **A label is not authority**: a card's committee role is a label; only a membership row grants anything.
  * **The card hook** (same transaction as the card's change): a new number revokes the membership's phone approvals
    (`number_changed`) and suspends the membership (review F5 F3: a manager resumes it and approves the new phone); a move or a removal
    ends the membership (`moved`, `card_removed`) and revokes its phones (`member_ended`). A floor moved to another building ends the
    memberships of its cards (F4); a phone that ends writes the committee log row of its approval (F5).
  * Writes are versioned (409 `tenants_committee_member_moved` on a stale revision, 409 `tenants_committee_member_ended` on an ended
    membership, 409 `tenants_committee_member_exists` for a second live membership); approving an approved phone is idempotent.
* **Seven operator routes** (`routers/tenants_committee.py`, wire `wire/tenants_committee.py`), all behind the module switch first
  (`ModuleFirstRoute`: the uniform 404 before any permission check):
  `GET /tenants/committee` (the screen: buildings, members with their phones, counts, the building's committee settings with who may
  change each, the settings revision), `POST /tenants/committee/members`, `PATCH /tenants/committee/members/{member_id}`,
  `DELETE /tenants/committee/members/{member_id}?revision=`, `POST /tenants/committee/devices/{device_id}/approve` (the existing step-up
  hook, off by default), `POST /tenants/committee/devices/{device_id}/revoke`, `GET /tenants/committee/activity` (paged, `manage` only).
  A building the caller cannot open is the uniform 404; a write without `tenants.committee.manage` on the building is the audited 403. No
  route reaches a door, a schedule or any device: the screen writes membership rows, phone-approval rows and (through the existing settings
  route) the building's settings.
* **Three permissions** (`model.PERMISSIONS` 16 -> 19): `tenants.committee.manage` (`tenants_manager`, `system_admin`),
  `tenants.committee.expose` (`system_admin` only), `tenants.committee.approve` (`tenants_manager`, `system_admin`). All three sensitive
  (never implied); labels in Hebrew and English; no other role changed. `TenantsCan` gains the three flags.
* **Settings** (`settings_doc.py`): `committee.app`, `committee.app_devices`, `committee.app_messages_per_day`, `committee.schedules`,
  `committee.schedules_by`, `committee.schedules_devices`, `committee.schedules_per_day`, `committee.undo_hours` (defaults, owners,
  bounds and per-building flags as in CR section 4.4; every one closed by default). `phase1b.committee_schedules` is gone from the schema;
  a stored value (installation or a building's own) is read once as `committee.schedules` (`True` -> `approval` since security review F5 F2 - this line said `immediate` until RELEASE-2740-TRAIN; the code, `settings_doc.LEGACY`, and CR section 4.4 say `approval` - `False` -> `off`) and
  written under the new key on the next save.
  A ninth key, `committee.app_links` (on by default, management, per building: off refuses a phone message with a web address), came
  later with TENANTS-COMMITTEE-MODE-2740 (the owner's answer to its question 8, 2026-12-19); it is not this row's, and it joined the
  2.74 train with MODE (RELEASE-2740-TRAIN).
* **Logs**: the `committee.*` words of CR section 7 in the module's closed vocabulary; `committee.` joins the audited prefixes (every
  `committee.*` word is audited except `committee.change_requested`). Details are ids, closed words and from -> to only.
* **Privacy, retention, backup**: the person's copy carries the memberships with their phone rows (`CopyPart` "committee"); retention:
  memberships are deleted with the card's purge, phone rows go with their membership; a backup carries memberships and never a phone
  approval (`after_restore` deletes them; the phones are approved again); after a restore every live membership is suspended, or ended
  when its card is gone or in another building (review F5 F1).
* **Registry**: `GATE_ROUTER_MODULES` gains `gate_committee` and `gate_committee_items` so rows MODE and SCHEDULES add their files without
  editing the registry.
* **Vocabulary**: `committeeTab` ("ועד והרשאות" / "נציגות והרשאות"; English "Committee and permissions" / "Representatives and
  permissions").
* Generated: `frontend/src/api/generated/wire-tenants-committee.ts`, `wire-tenants.ts` (the three `can` flags),
  `contracts/API_INVENTORY.md` (seven rows).

### Operator UI

* **The tab** `#/tenants/committee` (between privacy and the notice board) for whoever holds one of the three permissions; the commercial
  site's words come from the existing vocabulary.
* **`frontend/src/tenants/tenants-committee.ts`** - three columns on a wide screen, three steps on a phone (a segmented step picker),
  nothing scrolls; lists page instead:
  1. **The committee**: members (avatar, name, unit, the state of their phones, a suspended tag, the capacity tag), paged by the window's
     height; "add a member" (a dialog: the capacity first, then the building's current cards through the residents' search, a card already
     a member marked, a card's committee label shown as a label only); "recently done" (`manage` only). Rows per page come from the
     window's height (`rowsFor`, measured in the evidence spec): 1440x900 four members and five activity rows; 1024x768 and a 390x844
     phone three and three; a shorter phone two and two.
  2. **What the committee may do**: the building's committee settings in four groups (on the phone / residents / schedules / access),
     one group at a time, with "n of m on". A switch, choice or number is saved through `PUT /tenants/settings` with the
     revision (a building's own value for a per-building key). A key this user may not change is locked and says who may ("only the system
     administrator" / "only the management company"). The two computer-role powers (adding and updating residents, opening payment demands)
     are read-only rows with a link to the roles screen. The door rows are locked, with no control.
  3. **Items the committee may change**: a panel registry (`committee-panels.ts`) that row SCHEDULES fills with one import line; until
     then "no exposed items".
  * A member opens in a dialog: capacity, the card label note, the phones of the card's number (a waiting phone: approve / decline; an
    approved one: revoke), suspend or resume, and end (a confirmation that says what happens).
  * A choice is an `sw-dropdown`, a number an input styled as on the settings page; a locked choice or number shows its value as text.
* Files: `tenants-committee.ts`, `committee-logic.ts` (pure: rows, locks, phone state, paging, rows per page), `committee-api.ts`,
  `committee-words.ts` (the screen's words; a commercial site swaps the committee words), `committee-panels.ts`; texts
  `i18n/msg/tenants-committee.ts` and its English pack; settings labels for the eight keys.
* Design tools used: ui-ux-pro-max and impeccable; built in the real `sw-*` components (sw-segmented, sw-toggle, sw-pager, sw-dialog,
  sw-state-panel, sw-avatar, sw-button, sw-field), the module's look kept.

## Security review F5

The review (private document, 2026-12-18, on `421d03a0a`) found no high finding and approved the row with fixes. Each fix below started
with a test that was run red before the code (`9c025f3fa`: 28 tests, 8 failed for the expected reasons, 20 passed), then the code.

| # | Finding | Fix | Test (`tests/test_tenants_committee_2740.py`) |
|---|---|---|---|
| F1 (medium) | A restore brought back a membership ended after the archive, and `committee.app` with the settings; with `committee.app_devices` = `any` the seat opened with no manager action | `backup_lists.after_restore` calls `committee.after_restore` (inside the restore's transaction, after the re-erasure): every active membership is suspended with a `committee.member_changed` row (reason `restore`, audited); one whose card is no longer live ends (`card_removed`), one whose card is now in another building ends (`moved`). The audit row `tenants.restore.after` carries `committee_suspended` / `committee_ended` (the restore's answer is a closed model and is unchanged). `committee.app` still returns with the settings document; the suspension closes every seat | `test_after_a_restore_no_seat_opens_without_a_managers_action_even_with_any_phone` (end and stop between backup and restore, `any` mode: suspended, no seat after a new pairing, the log row, the seat opens only after a manager resumes); `test_after_a_restore_a_membership_whose_card_is_gone_or_elsewhere_ends` |
| F2 (medium) | The old management switch `phase1b.committee_schedules` = on was read as `immediate`, a value of the administrator's key that the same building manager is refused | `settings_doc.LEGACY`: on -> `approval` (every committee change waits for a manager), off -> `off`; never `immediate` | `test_the_upgrade_never_gives_a_building_manager_a_schedules_mode_only_the_administrator_may_choose`; `test_the_old_committee_schedules_switch_is_read_once_as_the_new_setting` now expects `approval` |
| F3 (low) | A new number kept the membership active, so in `any` mode a card editor without `tenants.committee.manage` moved a seat to another number | The card hook suspends the membership on a new number, in every mode, with a `committee.member_changed` row (reason `number_changed`); its approvals are revoked as before. A suspended membership stays suspended | `test_a_number_change_suspends_the_membership_so_a_card_editor_cannot_move_a_seat`; the number-change test now expects `suspended` |
| F4 (low) | A floor moved to another building left the membership live under the old building | `floor_move.apply` calls `committee.floor_moved` in the move's transaction: the live memberships of the floor's cards end (`moved`) with their phone approvals and log rows (not added to the move's answer, a closed model) | `test_a_floor_moved_to_another_building_ends_the_memberships_of_its_cards` (through the real preview and move routes; the new building's manager can then add the card) |
| F5 (low) | A phone that ended lost its approval (the trigger) with no `committee.device_revoked` row | A device-end hook: `registry.register_device_end_hook` / `device_ended`, called by `gate_devices` in the transaction that ends a phone; the committee writes the `committee.device_revoked` row (reason `device_ended`, audited) for each approval the trigger revoked. The trigger stays as the safety net. Not covered: the gate key replacement ends every phone in one statement outside that path (it has its own audit row) and a restore deletes the approvals (its own audit row) | `test_a_phone_that_ends_loses_its_approval_with_it` now also expects the log and audit rows |
| F6 (low) | The step-up hook covers the phone approval only, untested | No code change, as instructed: a test proves it applies to the approval. **Option, not done:** gating adding a member, resuming one and changing a capacity to chair the same way (in `any` mode adding a member alone opens a seat) | `test_the_approval_of_a_phone_asks_the_step_up_when_it_is_on` (step-up applying: 403 `step_up_required` for `tenants.committee.manage`, nothing written; off: approved). Green before the code (coverage of the existing guard) |

Notes of the review kept for the next rows, no change here: N1 (the locked door row is a presentation lock; the key is an ordinary
administrator key that nothing reads), N2 (`expose` or `approve` alone reads the screen, as CR 5.4 says), N3 (row MODE must call `seat()`
inside the transaction of the action it authorises), N4 ("recently done" shows the acting staff member's name to the building's manager).
Also open: the first settings save after the upgrade writes the successor of the old key without its own from -> to audit entry.

Run after the code, through the heavy-job limiter, in one run: the committee file and its neighbours - settings
(`test_tenants_core_2690`), floor move (`test_mb_safety_2500`), backup (`test_backup`, `test_backup_sensitive`), `test_tenants_privacy_2690`,
`test_tenants_privacy_on_behalf_2710`, `test_tenants_gate_2690`, `test_tenants_gate_attacks_2690`, `test_tenants_structure_2690`,
`test_tenants_residents_2690` and `test_singletons_registered`: **406 tests, 405 passed, 1 failed** -
`test_a_backup_carries_the_memberships_and_never_a_phone_approval`, whose old expectation (the membership `active` after a restore) is
what F1 changes; it now expects `suspended`, and the committee file was run again: **28 passed**. ruff (the repository's F rules) on the changed
files: clean.

## Tests

All runs on the PC through the heavy-job limiter (`run_heavy.sh`), with this row's files only; the source tested is the code commit
`d6456d4f3` (the evidence spec then still had a temporary measuring test, since removed).

| Check | Result |
|---|---|
| Server, the 36 tenants, settings, roles, backup, gate-registry and release files (2033 tests collected) | first run: 2 failed, no other failure or error. `test_singletons_registered` (the committee module registered an empty reset; removed) and `test_release_check` (the design ratchet +2 px and +2 native select from this row, fixed; and the UI-bundle stamp, below). The totals line of that run was lost from the captured output |
| Server, second run: `test_tenants_committee_2740`, `test_tenants_core_2690`, `test_singletons_registered`, `test_release_check` (74 tests) | 73 passed, 1 failed: `test_release_check`, only its check "shipped UI bundle built from these sources (www/build-stamp.json)". It fails on the base branch too (the base already changed `wire-tenants-privacy.ts` and `intercom.ts` after the bundle's build commit); the train rebuilds `www` at release. Every other release check passes, the design ratchet included |
| `scripts/gen_wire_types.py --check`, `scripts/api_inventory.py` | exit 0; 2151 routes |
| `scripts/design_ratchet.py --base origin/release/2710-all` | no count above the baseline (px-literal 25506, native-select 263) |
| impeccable detect, the screen's files | no finding (a regex scan; the element rules need a page) |
| eslint, the screen's ten source files | exit 0 |
| tsc, the tests project | exit 0 (the run before it failed only on a type in the temporary measuring test, since removed) |
| tsc, the app project | exit 0 |
| Unit: `unit-tenants-committee-2740` (9) and `unit-tenants-core-2690` | 20 passed; with `unit-i18n-lang-packs-2443` beside them, 30 passed |
| `npm run build` | exit 0 |
| Evidence `evidence-tenants-committee-2740`, desktop 1440x900, tablet 1024x768, phone 390x844, `--workers=2`, on the build | 21 passed (1.2m): the six tests at three sizes (18) and the temporary measuring test at three sizes. The run before it: 11 failed, 10 passed - the phone showed four members beside five activity rows (the page scrolled 3 to 111 px), a wrong assertion in the test (a key of the app group checked as "another group"), and the empty state checked after a same-address `goto` that did not reload; fixed by measured rows per page, a fourth group (access) so the schedules group fits a 1024x768 window, and the test fixes |

Screenshots: `docs/design/evidence/TENANTS-COMMITTEE-SCREEN-2740/` (committee, worst case, no members, member dialog, add member,
locked rows, dark commercial at three sizes; the phone's powers and items steps).

## Not run

* **The red run** of the server tests: the test file was committed before the code (`5c46caa37`), but a run of it against the code-less
  tree was not recorded.
* **The full gate** (the whole server suite and the whole browser suite) and anything on the runner or the test server: not touched by
  this row; the train's gate runs it.
* **The settings page** with the committee group of twelve keys: no browser run of that page in this row (the keys, labels and bounds are
  covered by the server and unit tests). The train's settings specs and pixel baselines may need the larger group.
* **The UI-bundle stamp** check of `test_release_check` (see above): rebuilt at release.
* **The security review**: done (F5, approved with fixes; the fixes are above). Not re-checked by the reviewer after the fixes.
* **F5 follow-ups not done on purpose**: the step-up on adding, resuming and promoting a member (an option, F6); the audit entry of the
  old key's successor on the first save; a reason word for `restore` in the screen's "recently done" (the row shows "suspended" by the
  system).
* A real phone, the residents' page and the Android app: not in this row (rows MODE and SCHEDULES).

## Merge notes

* Migration number 0254 was provisional; the 2.74 train gave it 0256 (see the table above).
* Small edits in shared files: `services/tenants/model.py`, `settings_doc.py`, `activity.py`, `registry.py`, `retention.py`,
  `backup_lists.py`, `gate_privacy_data.py`, `vocabulary.py`, `roles.json`, `rbac_admin.py`, `rbac_admin_text.py`, `wire/tenants.py`,
  `routers/__init__.py`, `scripts/gen_wire_types.py`, `frontend/src/tenants/shell.ts`, `frontend/src/i18n/tenants.ts`,
  `tenants-screens.ts` and their English packs, `frontend/src/i18n/lang/en.ts` (regenerated by `node scripts/i18n-split-langs.mjs`),
  `tests/test_tenants_core_2690.py`, `frontend/tests/unit-tenants-core-2690.spec.ts`; for the review F5 fixes `services/floor_move.py`,
  `services/tenants/gate_devices.py` (one line each) and `tests/singletons_constant_tables.txt` (the device-end hook list). A conflict in a generated file is resolved by
  re-running its generator (`scripts/gen_wire_types.py`, `scripts/api_inventory.py`, `scripts/i18n-split-langs.mjs`).
* The settings page's committee group grows from four keys to twelve.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-COMMITTEE-SCREEN-2740`:

* `status`: `REVIEW`
* `evidence` (one line): `2026-12-18: branch pilot/TENANTS-COMMITTEE-SCREEN-2740, code d6456d4f3 (tests 5c46caa37 and 245171abe first);
  PC through run_heavy: server - the committee and neighbour files: 73 passed, 1 failed (release_check, the UI-bundle stamp only, failing
  on the base too); unit 20 passed (30 with the language packs); eslint and tsc clean; build passed; evidence 18 passed at 1440x900, 1024x768 and 390x844 (--workers=2).
  Migration 0254 provisional (0256 in the 2.74 train). Not run: full gate, settings page browser run, security review. Change note
  docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md.`
* `evidence`, a second line: `2026-12-18: security review F5 - approved with fixes; F1-F6 fixed in f17f08cfc (red tests 9c025f3fa run
  first: 8 failed, 20 passed); after the code, through run_heavy, the committee file and its backup, floor-move, settings, privacy, gate,
  structure, residents and singleton neighbours: 406 tests, 405 passed, 1 failed (the backup test whose expectation F1 changes; updated),
  then the committee file 28 passed. Not run: the full gate; the reviewer's re-check.`

`management/test_catalog.json`, row `AT-TENANTS-COMMITTEE-SCREEN-2740-1`:

* `status`: `NOT_RUN` as a catalog record (the branch runs are in this note; the 2.74 release gate is the proof)
* `commit`: `f17f08cfc` (the review F5 fixes; the screen itself `d6456d4f3`)
* `evidence`: `["docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md", "docs/design/evidence/TENANTS-COMMITTEE-SCREEN-2740/"]`
* test files: `smplwise_vms/backend/tests/test_tenants_committee_2740.py`, `frontend/tests/unit-tenants-committee-2740.spec.ts`,
  `frontend/tests/evidence-tenants-committee-2740.spec.ts`
