# SUPPORT-WINDOW-2670 - a support window for the installer

A site's manager gives an installer access for two hours, a day or a week, and it closes by itself.

## State and next step (kept current)

**Server, screen, specs, security model and all pixel baselines are done. The independent security review (no blocker, no high) is
answered: every finding is fixed with a test that failed first (section "15.12.2026, afternoon"); the runner job at bb3b84b75 is green.
The delta review closed all findings; its follow-ups D1-D5 are done (section "15.12.2026, evening", results below). Ready for the lead's
merge.**

| Stage | State |
| --- | --- |
| 1 Design (this page) | written |
| 2 Server with tests | done; own file 54 tests; neighbouring files on the runner (results below) |
| 3 Screen | done; built and walked in a real browser against a local backend (section "Real-backend walk"); browser specs and pixel baselines (results below) |
| 4 Security model for the review | written below ("Security model, for the independent review"), corrected after the review |
| 5 Independent security review | done; findings M1, L1-L4, N1-N3 fixed in bb3b84b75 (N4-N6 not asked for: not changed); delta review follow-ups D1-D5 done |

Branch `pilot/SUPPORT-WINDOW-2670`, base `release/2641-all` (b7f874d92) + origin/main v2.64.1 merged (e291d1443). Row for 2.67, not for a
release before it. Migration 0241 (reserved for this row; 0242 SHIFT-AUTO; on the 2.67 train 0240 is EVIDENCE-LINK, renumbered there
from 0243, since ALARM-STATS brings no migration): on this branch the sequence has a gap at 0240, so the contiguity checks pass only on the
integrated train (see the migration's header). 0241 is unreleased; the review fix added the end reason `startup` to its CHECK.

Next step: merged into the 2.67 train (RELEASE-2670-ALL, docs/changes/RELEASE-2670-ALL.md); 0241 keeps its number there. The train's
release gate is next.

### 15.12.2026: what was red and why (root cause first, then the fix)

Runner run of 14.12 (`~/work/SUPPORT-WINDOW-2670-out/log.txt`, at 2e34d0f84), read first:

1. Backend, almost every test errored: `FileNotFoundError: /tmp/sw2670/n1-0` at the setup of every test that uses `tmp_path`. Not the
   product: the job script gave pytest `--basetemp=/tmp/sw2670/<name>-<i>` without creating `/tmp/sw2670`, and pytest creates the given
   basetemp without its parents. The job script now makes the folder first.
2. Backend, one real failure: `test_audited_refusals_sa2_04::test_ratchet_unaudited_hand_written_403s_only_go_down` - the diagnostics
   route's own second check (`routers/support_window.py`) raised a hand-written 403 without an audit row. It now refuses through
   `rbac.audited_refusal` (the gate's action `support.window.refused`); the test widens the gate's list on purpose and expects the refusal
   and its row.
3. Type check of the specs: the mock's window object was typed from its first literal (`ended_at: null`), so an ended window did not fit.
   The mocks now use the wire type `SupportWindow`.
4. Unused exports: `SupportDuration` was exported and used only in its own file - now file-local.
5. Design ratchet: 17 new px literals in the card, the corner mark and the installer's page - replaced by spacing / radius tokens,
   `thin` borders and `PHONE_MQ`.
6. Evidence spec, 9 of 18 failed:
   - "dialog hidden" (6): the `sw-dialog` host has no box of its own (its dialog is in the top layer); the spec now checks a field inside it.
   - "1:29 instead of 1:30" (2): the page counts down on its own steady clock from 1:30, as designed ("never more than is left"); the spec
     accepts 1:29 or 1:30.
   - "GET me/prefs" asked by the installer's page (1, a real fault): `main.ts` read the personal language at once on every load. On the
     remote channel `arx/boot.ts` reads it again after the sign-in anyway, and for the installer that early read is a request outside the
     window - refused by the server and counted as an attempt in the manager's summary. The remote channel now reads it only in boot.ts
     (`startApp`), which the support page never reaches. Unit check added (`unit-support-window-2670.spec.ts`).

Runner run 1 of 15.12 (at 3b315732f), after those fixes:

7. `test_error_contract_inventory_2490::test_the_inventory_runs_on_the_real_code`: a legacy `details.field` 422 again - this row's own
   name check (`support_windows.clean_name`). Now `errors.field_error` (`details.fields = ["name"]`); the wrong-request test asserts the
   envelope (red first).
8. Unit lane (6655 passed, 2 failed): `unit-shell-timers` - the corner mark's 15 s local clock was not recorded (now recorded: repaint and
   hide at 0, no request); `unit-i18n-en-ratchet-2490` - a Hebrew literal in `arx/` (the language switch naming Hebrew in its own script).
9. Evidence spec, 7 failed: dialog buttons matched twice (the dialog's own close button too) - picked by their footer slot now; one
   "Fetch response has been disposed" - a route handler still serving a file when the test ended; route handlers are now removed after
   each test.
10. Pixel spec, "the installer page after the window closed" (3): the spec closed the window before the page loaded, so `/me` itself was
    refused and the shell showed the sign-in page (the product does the same: a closed window leaves no session). The spec now reaches the
    closed page the way the installer meets it - open page, the window ends, the next request says so.

Runner run 2 (at 9850c5807):

11. `unit-i18n-en-ratchet-2490` again: an `i18n-keep` mark only moves the literal to the kept count, which is capped too (876). The switch
    now reads the other language's own entry from the row's catalogue (`langSelf`, taken in that language), with a `lang` attribute; no
    literal is left in `arx/`.

Runner run 3 (at c62dbc3d6): pixel "the installer page, the state of the system" differed by 253 pixels (limit 250) at the language
switch only - the `lang` attribute of item 11 changes the switch's font choice; on purpose, so those three baselines are taken again.

Real-backend walk (PC, local backend, invented data):

12. A real fault the mocks could not show: with the live picture ticked and no video service behind it, the live player's shared
    video-service watch asked `GET /health/video` when its stream closed right after it opened. The window's list did not hold that read,
    so it was refused, written down and counted in the manager's summary as "one attempt outside the window" although the installer did
    nothing wrong. The read (cached state, no address, no credential) now joins the list under the live-picture condition, like the live
    socket; without the live picture it stays refused (`test_the_live_picture_may_ask_whether_the_video_service_is_up_and_only_with_the_live_picture`,
    red first). The mocked backend answers it the same way.
13. Walk script only (not the product): its English pass wrote the local language mirror on every load while the server's personal choice
    was Hebrew; the server's choice wins and reloads the page, the script wrote English again - a reload loop. The walk now sets the personal
    language on the server.

Also changed for the review (no failure behind them): the gate's refusal row carries the request id (the security spec asks it of every
audit row), and a caller who is not the window's installer (an administrator, another product user) is refused on the installer's routes
WITH an audit row now (`support.window.refused`, reason `not_installer`; `test_the_installers_own_routes_answer_nobody_else`).

### 15.12.2026, afternoon: the independent security review (no blocker, no high) - fixed

Each fix has a test that failed against the code before the fix (run on the PC against an untouched copy of 94dbd14d7 holding only the
new test file; result in "Results"), then passed.

| Finding | What changed | Test |
| --- | --- | --- |
| M1 (medium): the diagnostics file | One file a minute per window (429 `rate_limited`, `retry_after_s` 60, like "check again"). A try that comes too soon writes a denied `support.diagnostics.downloaded` row (reason `rate_limited`), at most one a minute, so the refusal cannot flood the log either. The probes and the file are both made inside the `unlocked` block: no other request waits for the write lock while the log is read and redacted. | `test_the_diagnostics_file_is_made_once_a_minute_and_outside_the_write_lock` |
| L1 (low): refusal rows when the area table is full | When the 60 (user, area) entries are full and none is older than 5 minutes, the row is written under the fixed area `many` (once per 5 min per user) instead of not at all. Every refusal of the gate is counted in memory per window, and the `support.window.ended` row carries `refusals_total` (since the product last started). | `test_a_refusal_is_written_down_also_when_the_area_table_is_full_and_the_end_counts_them_all` |
| L2 (low): what the diagnostics file holds | Only the health checks of the allow-list (`support_technical.CHECKS` / `CHECK_PREFIXES`, the same as the technical page). A second redaction on top of the log export's own, in this route only (`support_technical.diagnostics`, `EXTRA_RULES`): the user names and names of the people the product holds (users, ticket contacts, emergency contacts), `user=` / `name=` / `display '...'` style values, the host of a URL, `host=` style values, dotted names with a host suffix. The card says what the file holds and that a name written as free text may remain. | `test_the_diagnostics_file_holds_only_the_allowed_checks_and_no_names_or_hosts` |
| L3 (low): the end record | `close` writes the earlier of the planned end and the present moment as the window's counter knows it (monotonic since the process first saw the window, never earlier than what was seen before), so a clock set forward or back does not move it. The reason and the actor of a close that started are kept in memory: a close that failed before its commit is written by the closer as what it was (`manager`, by whom), not as `time` at the planned end. | `test_a_close_that_failed_is_written_later_with_its_own_reason_and_the_real_time`, `test_a_clock_set_forward_writes_the_real_moment_not_the_planned_end` |
| L4 (low): the live picture wording | The tick reads "every camera, with sound where the camera sends it" (Hebrew and English). A camera pick list is open question 10. | wording (no logic changed) |
| N1: the socket paths | `routers/media._principal_for_ws._touch` - every socket of the product, whatever session it came with (a product session or an app session) - calls `support_windows.enforce(..., socket=True)`, as `auth.shared_steps` does for HTTP. | `test_a_second_judgement_on_every_way_in_http_and_sockets` (the first judgement switched off on purpose: HTTP and the `/me/ws` socket are still refused with `support_window_scope`) |
| N2: going back to an older version | A release-note line (section "Release notes"). | - |
| N3: start-up | `close_stale_at_start`, the closer's first step: an open window whose `seen_at` is more than 15 minutes behind the wall clock is closed, reason `startup` (a new value in 0241's CHECK and in the wire type; the card says "Closed at start-up after a long stop"). | `test_at_start_up_a_window_not_seen_for_a_long_time_is_closed`, `test_at_start_up_a_window_seen_a_short_while_ago_stays_open_and_the_closer_asks_first` |

The note itself was corrected where it said more or less than the code: section A (who holds the permission), section 3 item 3 (one
internal role), section B (the area cap), section 5 (what the redaction does not cover).

Found, not changed (another row's file): the shared log export's URL-credentials rule ends at the first `@`, so in a general export a
password that itself contains `@` keeps the part after it. The support window's file removes that part with its own host rule on top
(covered by the L2 test); the shared rule is left for its own row.

### 15.12.2026, evening: the delta review of the fixes (all findings closed) - follow-ups

Behaviour changes have a test that failed against bb3b84b75/b8f332277 first (result in "Results"), then passed.

| Item | What changed | Test |
| --- | --- | --- |
| D1: the file's cost | One diagnostics file at a time per window (a second try while one is being made gets the same 429), and the minute is counted from the END of the last build (`support_windows.diagnostics_start` / `diagnostics_end`), so a long build never lets the next one start beside it. Known names are looked up word by word in a dict of first words (`support_technical._Names`): one pass over the text, whatever the number of names, instead of one pattern of every name. | `test_one_diagnostics_file_at_a_time_and_the_minute_counts_from_its_end`, `test_the_name_redaction_stays_fast_with_many_names` (1500 names, a full ring: at most 2 s more than with no names) |
| D4: a table made by an earlier pilot build | On a database whose 0241 predates the reason `startup` (its CHECK refuses it), the start-up close and the closer write the end with the reason `restored` instead (logged once), so the end is written and the closer does not try again every few seconds. | `test_a_database_with_the_earlier_end_reasons_still_closes_at_start_up` |
| D3: code in a traceback | Nothing directly after a '.' or directly before a '(' is replaced: a known name is matched as a whole word (`log.info` is one word), and the host-suffix rule skips a dotted name followed by '.' or '(' (`request.app.state`, `log.info(`). | `test_the_name_redaction_leaves_code_in_a_traceback_alone` |
| D2: sources of names | Four more tables that hold people's names are sources: `ha_managed_users` (user name, display name), `ticket_intake_known`, `ticket_portal_tech_requests` (display name), `incident_checklist` (contact name). A missing table is skipped, a wrong column is an error, and a test checks that every source table and column exists. Host names with a suffix not on the list and bare host names stay a stated limit (card and note). | `test_every_name_source_of_the_diagnostics_file_exists_and_is_used` |
| D5: `refusals_total` | Stays in memory; stated under the known limits (E). | - |

### Results (real runs only)

| Where, commit | Check | Result |
| --- | --- | --- |
| Runner, 3b315732f | backend, 55 files (the row's file and its neighbours: identity, rbac, backup, remote access, media, migrations, wire, i18n, error contract, routers, second factor, presence, doors) | 1470: 1465 passed, 4 skipped, 1 failed (item 7, fixed) |
| Runner, 3b315732f | tsc app / tsc specs / vite build / lazy tags / eslint src / unused exports / design ratchet / spec lint / bundle budget | all rc=0 |
| Runner, 3b315732f | evidence spec, desktop + tablet + phone | 11 passed, 7 failed (item 9, fixed) |
| Runner, 3b315732f | pixel spec with --update-snapshots | 6 passed, 3 failed (item 10, fixed) |
| Runner, 3b315732f | unit lane (the whole unit config) | 6655 passed, 34 skipped, 2 failed (item 8, fixed) |
| Runner, dist of 3b315732f | neighbouring local-users specs (evidence-access-polish-2331, evidence-confirm-dialog-2438, evidence-local-user-create-2438, evidence-local-users-guards-2520, evidence-mfa-passkey-admin-remove-2520), 3 sizes | 41 passed, 22 skipped (their own size conditions), 0 failed |
| PC, ac63c3610 | test_support_window_2670 (40 then) + test_error_contract_inventory_2490 + test_audited_refusals_sa2_04 | 60 passed |
| Runner, 9850c5807 | backend: test_support_window_2670, test_error_contract_inventory_2490, test_audited_refusals_sa2_04, test_i18n_errors_en_2520, test_wire_drift_2550 | 84 passed |
| Runner, 9850c5807 | tsc app / specs, build, lazy, eslint, unused, design, spec lint, budget | all rc=0 |
| Runner, 9850c5807 | evidence spec, 3 sizes | 18 passed |
| Runner, 9850c5807 | pixel spec --update-snapshots, then compared again | 9 passed, then 9 passed (the baselines committed in c62dbc3d6) |
| Runner, 9850c5807 | unit: unit-shell-timers, unit-i18n-en-ratchet-2490, unit-support-window-2670, unit-ui-lang, unit-lows-frontend-2550-core | 46 passed, 1 failed (item 11, fixed) |
| Runner, c62dbc3d6 | tsc app / specs, build, lazy, eslint, unused, design, spec lint, budget | all rc=0 |
| Runner, c62dbc3d6 | evidence spec, 3 sizes | 18 passed |
| Runner, c62dbc3d6 | pixel spec against the committed baselines | 6 passed, 3 failed (253 px at the language switch, on purpose: item 11) |
| Runner, c62dbc3d6 | the same five unit files | 47 passed |
| Runner, 346149017 | backend: test_support_window_2670, test_audited_refusals_sa2_04, test_error_contract_inventory_2490 (3 shards, all exit 0, no failure or skip) | 61 passed |
| Runner, 346149017 | lazy tags, eslint, unused exports, design ratchet, spec lint | all rc=0 |
| Runner, 346149017 | evidence spec, 3 sizes | 18 passed |
| Runner, 346149017 | pixel spec --update-snapshots, then compared again | 9 passed, then 9 passed (the three installer system baselines retaken after the language switch `lang` attribute) |
| PC, untouched copy of 94dbd14d7 + only the new test file | the eight review tests against the code before the fixes | 8 failed, each for its finding: file made under the write lock (`[False]`); names and hosts in the file; the fourth area not written (`['settings', 'cameras', 'events']`); end written as `time` at the planned end (failed close and clock forward); the socket greeted with `hello`; start-up check missing (two) |
| PC, bb3b84b75 | the eight review tests | 8 passed |
| PC, bb3b84b75 | test_support_window_2670 (49), test_error_contract_inventory_2490, test_audited_refusals_sa2_04, test_i18n_errors_en_2520, test_wire_drift_2550 | 93 passed, exit 0 |
| PC, bb3b84b75 | tsc app (`npx tsc --noEmit`); `scripts/gen_wire_types.py --check` | rc=0; rc=0 |
| PC, 3cc9fd1f5 | test_support_window_2670: the new video-service test (red before the fix, then green), every-route test, path tricks | 3 passed |
| PC, 3cc9fd1f5 (backend) + client built at 3cc9fd1f5 | real-backend walk (section below) | 27 of 27 checks |
| Runner, bb3b84b75 | backend, 19 files, 3 shards: test_support_window_2670, test_audited_refusals_sa2_04, test_error_contract_inventory_2490, test_i18n_errors_en_2520, test_wire_drift_2550, test_log_export_t033, test_xsecfollow_297, test_media, test_local_identity, test_remote_access, test_lows_backend_2550_security, test_lows_backend_2550_core, test_home_interface, test_authrevoke_2435, test_session_cache_2438, test_migrations, test_events, test_wall, test_rbac_camera_scope | 464 passed (174 + 81 + 209), 0 failed, 0 skipped; all shards exit 0 |
| Runner, bb3b84b75 | tsc app / tsc specs / vite build / lazy tags / eslint src / unused exports / design ratchet / spec lint / bundle budget | all rc=0 |
| Runner, bb3b84b75 | unit: unit-support-window-2670, unit-i18n-en-ratchet-2490, unit-i18n-lang-packs-2443, unit-ui-lang, unit-shell-timers, unit-lows-frontend-2550-core | 57 passed |
| Runner, bb3b84b75 | evidence spec, desktop + tablet + phone (now also: the live tick names every camera and sound; the file's contents line is shown; the dialog still fits without scrolling) | 18 passed |
| Runner, bb3b84b75 | pixel spec --update-snapshots, then compared again | 9 passed, then 9 passed; no baseline changed (byte-identical to the committed ones: the new card texts are in the opening dialog, which has no baseline) |
| PC, untouched copy of b8f332277 + only the new test file | the five delta-review tests against the code before the follow-ups | 5 failed, each for its item: a second request during a long build was answered 200; 1500 names took 21.2 s against 1.9 s without; code in a traceback was replaced; the four sources missing; the earlier table refused `startup` (CHECK constraint) |
| PC, after the follow-ups (58874ec2f) | test_support_window_2670 (54), test_singletons_registered, test_error_contract_inventory_2490, test_audited_refusals_sa2_04, test_i18n_errors_en_2520, test_wire_drift_2550, test_log_export_t033 | 126 passed |
| Runner, 58874ec2f | backend, 19 files, 3 shards (the earlier list, with test_singletons_registered and test_backup instead of test_events and test_wall) | 460 passed (290 + 58 + 112), 0 failed; all shards exit 0 |
| Runner, 58874ec2f | the client checks | red: one English card text broke its string (an apostrophe inside a quoted text); fixed in 4fc37dc85 |
| Runner, 4fc37dc85 | tsc app / tsc specs / vite build / lazy tags / eslint src / unused exports / design ratchet / spec lint / bundle budget | all rc=0 |
| Runner, 4fc37dc85 | unit: unit-support-window-2670, unit-i18n-en-ratchet-2490, unit-i18n-lang-packs-2443, unit-ui-lang | 30 passed |
| Runner, 4fc37dc85 | evidence spec, 3 sizes; pixel spec against the committed baselines | 18 passed; 9 passed |

### NOT_RUN

- The full unit lane at the final head (it ran at 3b315732f; the affected unit files ran at bb3b84b75 and 4fc37dc85).
- The 55-file backend lane at the final head (it ran at 3b315732f; at bb3b84b75 the 19 files nearest to the change ran: the row's own, the
  socket and session files touched by the second judgement, migrations, the ratchets).
- The real-backend walk at the final head (it ran at 3cc9fd1f5; the review fixes are server-side and covered by the tests above, plus two
  card texts checked by the evidence spec).
- The whole backend suite (never on the PC by rule) and a release gate (lead only).
- Windows pixel baselines (none: the spec skips an OS without a baseline).

### Real-backend walk (15.12, PC)

Local backend from this worktree (own data folder in the scratchpad, `SW_DEV_USER` as the system administrator on the local channel,
remote access on, no recorder, no video service, no Home Assistant), seeded with invented cameras; the client built from the worktree;
Chromium through Playwright; 1440x900, 1024x768 and 390x844; Hebrew and English. The script and its pictures stay in the scratchpad
(not in the repository). 27 of 27 checks passed at 3cc9fd1f5:

- Manager, Hebrew: the card (empty state: no window yet, then "the last window"), a name is required (error state in the dialog), the
  link is shown once with the user name in its fragment, the time left (1:59), the corner mark after a reload, no page errors; the
  three sizes. Manager, English: the open card, no page errors, three sizes.
- Installer: the welcome page names the user and removes the token from the address bar; the password; the sign-in page is filled; the
  support page instead of the application (loading, then ready); nothing scrolls on desktop, tablet and phone in Hebrew and in English;
  the three tabs; the live dialog (the player shows "video service unavailable", the honest state of this backend); "check again" twice
  within 10 s shows the server's 429 note (error state); the page asked nothing outside the window and saw no 401/403 (this check found
  item 12 first).
- The manager sees "signed in now", ends the window, the card shows the last window with its summary ("one sign-in, one check"); the
  installer's open page shows "the support window closed" with nothing of the system left on it; a reload is the sign-in page.
- Looked at: the dialog, the link, the cards in both languages, the installer's page on the three sizes in both languages, the closed
  page, the welcome page. The module's existing look (cards, badges, segmented tabs, pager) is kept; the phone pages its items instead
  of scrolling.

## Security model, for the independent review

Everything below is enforced on the server (`smplwise_vms/backend/smplwise/`); the screens only ask. Test names refer to
`smplwise_vms/backend/tests/test_support_window_2670.py` unless another file is named.

### A. Routes, who may call them, what is written down

The manager's routes (`routers/support_window.py`, local or remote channel). Permission: `identity.local.manage` at the installation
scope, checked by `rbac.require` (the `system_admin` role only: this permission is never delegable and never part of a custom role). With the
owner's step-up switch on, the write routes ask for the second code first (`services/step_up.USERS_PERMISSIONS`). A refusal of the
permission is `rbac.require`'s own audited 403.

| Route | Answers | Audit row (all under the caller's own name) | Refusals proven by |
| --- | --- | --- | --- |
| `GET /api/v1/support-windows` | the open window (or none), the last five, each with its summary | none for a read; a refused caller: `require`'s denied row | `test_only_a_system_administrator_opens_one` |
| `POST /api/v1/support-windows` `{name, duration: 2h\|1d\|1w, live, diagnostics}` (extra fields refused) | the window and its one-time link (answered once, only its hash is stored) | `support.window.opened` (user id, user name, name, duration, end, live, diagnostics); with the live picture also the binding's own `rbac.bind` row | `test_only_a_system_administrator_opens_one`, `test_a_wrong_request_opens_nothing` (422), `test_one_window_at_a_time` (409), `test_the_products_own_sign_in_is_never_turned_on_by_it` (409); remote access off: 409 `remote_access_off` |
| `POST /api/v1/support-windows/{id}/link` | a new one-time link; the old one dies, the end does not move | `support.window.link_issued` (purpose, channel) | `test_a_new_link_replaces_the_old_one_and_signs_the_old_sessions_out`; ended window: 409 (`test_the_manager_ends_it_at_once`) |
| `POST /api/v1/support-windows/{id}/end` | the window, ended now | `support.window.ended` reason `manager` (+ sessions ended, `refusals_total`) | `test_the_manager_ends_it_at_once` (409 when already ended), `test_only_a_system_administrator_opens_one` |

The installer's routes. No permission: the caller must BE the user of the window that is open now (`support_windows.own_row`); an
administrator or any other user is refused there (403 `support_window_only`, audited `support.window.refused` reason `not_installer`).

| Route | Answers | Audit row | Refusals proven by |
| --- | --- | --- | --- |
| `GET /api/v1/support-window/session` | name, end, seconds left, the two extras | none | `test_the_installers_own_routes_answer_nobody_else` |
| `GET /api/v1/support-window/technical` | checks (allow-list `support_technical.CHECKS`), recorders, cameras (state only); every text through the log export's redaction | `support.technical.viewed`, at most once per 10 min | `test_the_technical_data_has_no_people_addresses_or_meta`, `test_the_installers_own_routes_answer_nobody_else` |
| `POST /api/v1/support-window/technical/check` | the same after the health screen's own read-only probes | `support.technical.checked` | `test_check_again_cannot_flood_the_devices` (429 within 10 s), `test_the_installers_own_routes_answer_nobody_else` |
| `POST /api/v1/support-window/diagnostics` | the redacted log export (24 h) with the allow-listed health checks only and a second redaction on top (host, user and people's names; `support_technical.diagnostics`); one file a minute, made outside the write lock | `support.diagnostics.downloaded` (records, redactions); a try within the minute: 429 and a denied row of the same action (reason `rate_limited`), at most one a minute | `test_the_diagnostics_file_only_when_the_manager_allowed_it` (gate refusal; and the handler's own audited second refusal when the gate's list is widened on purpose), `test_the_diagnostics_file_is_made_once_a_minute_and_outside_the_write_lock`, `test_the_diagnostics_file_holds_only_the_allowed_checks_and_no_names_or_hosts` |
| `POST /api/v1/support-window/finish` | ends the window now (the one change its installer can make) | `support.window.ended` reason `installer` | `test_the_installer_may_finish_early_and_only_that` |

Shared routes the gate lets the installer reach (`support_windows.ALLOWED`, exact method + route, no prefix): `GET /me` (own data and
the window block only), `DELETE /auth/session` (sign out; does not end the window: `test_signing_out_does_not_end_the_window`), and the
three second-factor enrolment routes (only meaningful where the owner requires a second factor of everybody). With the live picture
only: the socket `/media/live/{camera}/ws` (still through the normal camera permission, `video.live` from the internal role, see C)
and `GET /health/video`, the live player's own "is the video service up?" read (cached state, no address, no credential; found
missing by the real-backend walk, `test_the_live_picture_may_ask_whether_the_video_service_is_up_and_only_with_the_live_picture`).

### B. The gate (how everything else is refused)

- Where: `services/local_identity.remote_principal` and `remote_principal_ws` - the only places a product session becomes a
  principal - call `support_windows.check` for a session whose user is a support user. The same judgement runs once more for any other
  way in (none exists: no token, passkey, device key or push registration can be made inside a window): `support_windows.enforce` in
  `auth.shared_steps` for every HTTP request, and in `routers/media._principal_for_ws` for every socket (`socket=True`), whatever kind
  of session it came with (`test_a_second_judgement_on_every_way_in_http_and_sockets`).
- What: the window's row is read on every request and socket (no cache). Ended or over: 403 `support_window_closed`. Not on the list:
  403 `support_window_scope`, audited `support.window.refused` (reason `scope`, the first path segment only, the method, the request id),
  at most once per 5 min per user and area so a script cannot flood the log. At most 60 (user, area) entries are held per process; when
  they are full and none is older than 5 minutes, the row is written under the fixed area `many` (once per 5 min per user) instead of
  being dropped. Every refusal is counted in memory per window, and the `support.window.ended` row carries the total
  (`refusals_total`, since the product last started). The list says what is allowed, so a route added later is refused until somebody
  adds it on purpose.
- Proven by: `test_every_http_route_outside_the_scope_is_refused` (every route-method of the product, more than 1400, against an
  installer holding both extras), `test_every_socket_outside_the_scope_is_refused`, `test_path_tricks_do_not_widen_the_scope`,
  `test_the_installer_cannot_extend_widen_or_make_anything_that_outlives_the_window`, `test_an_unreadable_table_refuses` (database error =
  refused), `test_everything_is_in_the_audit_log_under_the_installers_name_and_the_manager_sees_a_summary` (one row for five refusals,
  its request id and details), `test_a_refusal_is_written_down_also_when_the_area_table_is_full_and_the_end_counts_them_all`.

### C. Roles: nobody gains, the installer gains nothing else

- `rbac.INTERNAL_ROLES = {"support_window_live": ["video.live"]}` is not in `roles.json`: no picker, no custom role, and the bindings route
  refuses it (422, not a known role). `rbac._active_bindings` ends with `support_windows.only_own_bindings`: the internal role counts only for the user of
  an OPEN window that has the live picture ticked, and that user counts nothing else (a row written behind the routes' back included).
- The general users, roles and links routes refuse a support user (409 `support_window_user`); the users list and its export hide it.
- Proven by: `test_the_internal_role_is_no_role_for_anybody_else`, `test_a_role_written_for_the_installer_behind_the_routes_back_gives_nothing`,
  `test_the_general_user_screen_cannot_change_the_installers_user`, `test_the_answer_holds_a_one_time_link_and_a_user_of_its_own` (no
  binding at all without the live picture).

### D. How a window ends

- The end is fixed when it opens (`ends_at = opened_at + 2 h | 1 d | 1 w`), written once: the migration's triggers refuse a later end, a
  changed start or user, a widened extra and the reopening of an ended window (`test_the_database_itself_refuses_an_extension_or_a_reopening`).
  One open window at a time is a unique index (`test_one_window_at_a_time`).
- The time left is the smaller of "end minus the wall clock" and a counter on the monotonic clock; `seen_at` keeps the latest time seen
  (once a minute), so a clock set back gives nothing, also across a restart; a clock set forward closes the window for good
  (`test_a_clock_set_back_does_not_extend_the_window`, `test_a_clock_set_back_and_a_restart_do_not_extend_it_either`,
  `test_a_clock_set_forward_closes_it_for_good`).
- Every request, socket and running picture judges the end itself; nothing waits for the closer (`test_after_the_end_time_every_door_is_shut_without_any_worker`).
  The session and the one-time link are cut to the window's end (`test_the_session_never_lasts_longer_than_the_window`,
  `test_a_link_not_used_in_time_is_dead`); the right password after the end is refused like a wrong one.
- A running picture holds a camera lease; `support_windows.guard_lease` stops it within a second of the end from memory, also when the
  database cannot be read (`test_a_running_picture_ends_at_the_end_time_without_the_worker`, `test_a_running_picture_ends_when_the_manager_ends_the_window`,
  `test_a_running_picture_ends_although_the_database_cannot_be_read`). The `video.live.start/stop` rows feed the summary (`test_the_cameras_that_were_watched_are_in_the_summary`).
- The closer (`worker_loop`, once a second from memory, the database at start-up, when something is due and once a minute while open)
  writes the end: the user is marked deleted (its name stays for the audit log), sessions, links, codes, device tokens and push
  registrations end, bindings are revoked, the permission revision moves, sockets close, `support.window.ended` reason `time`
  (`test_the_worker_closes_it_and_leaves_nothing_behind`).
- The time written for an end is the earlier of the planned end and the present moment as the window's counter knows it, so a clock set
  forward or back does not move it. A close that started (manager, installer, sign-in off, restore) is seen closed in memory at once,
  with its reason and actor; if its transaction fails, the closer writes it later as what it was
  (`test_a_close_that_failed_is_written_later_with_its_own_reason_and_the_real_time`, `test_a_clock_set_forward_writes_the_real_moment_not_the_planned_end`).
- Other ends: the manager (`end`), the installer (`finish`), the product's own sign-in switched off (reason `sign_in_off`;
  `test_turning_the_products_sign_in_off_ends_the_window` - switching it on again opens nothing).

### E. Restart, backup and restore

- Restart: only the database survives; the counter is rebuilt from `ends_at` and `seen_at` (D). A window that ended while the product was
  down is closed by the closer's first pass and refused by the gate before that. Before that pass the closer closes every open window
  whose `seen_at` is more than 15 minutes behind the wall clock, reason `startup` (`close_stale_at_start`;
  `test_at_start_up_a_window_not_seen_for_a_long_time_is_closed`, `test_at_start_up_a_window_seen_a_short_while_ago_stays_open_and_the_closer_asks_first`).
  A clock set back reads as "seen lately" and closes nothing there; it still gives no time back (D).
- The product's backup: `support_windows` is in `NEVER_EXPORTED_TABLES`, and the window's user, its credentials, bindings and identity
  links are left out of the snapshot. A restore of users and roles (`project+access`) closes every open window (reason `restored`)
  (`test_a_support_window_never_travels_in_a_backup_and_a_restore_ends_the_open_one`).
- **Known limit (accepted, documented, narrowed):** a restore of the whole add-on from a platform backup taken while a window was open
  brings that database back as it was. If the backup is older than about 15 minutes, the start-up check above closes the window (reason
  `startup`); a backup taken within the last 15 minutes before it was restored brings the window back until its own end at the latest
  (the end itself is never later than the one set when it opened). No row can know it was restored. The manager sees it on the card and
  in the corner mark and can end it with one button.
- `refusals_total` in the end row is counted in memory: a restart during the window starts it again from zero, so it can undercount.
  The refusal rows themselves are written as described in B.
- Going back to an older version: older code does not know the table, so the window's user would stay without its end. The release note
  says to end any open window first (section "Release notes"; the migration's header says the same).

### F. The client (what the screens never do)

- The installer's browser shows `arx/arx-support.ts` instead of the application shell (`arx/boot.ts startSupport`) and asks only the
  window's own routes. The early read of the personal language in `main.ts` no longer runs on the remote channel (boot.ts reads it after
  the sign-in for everybody else), because for the installer it was a refused request that the summary counted as an attempt. Checked by
  `frontend/tests/evidence-support-window-2670.spec.ts` (the page asks nothing outside the window) and by the real-backend walk below.
- The link carries the user name in the fragment only (`#/welcome?t=...&u=...`); the fragment never reaches a server, and the welcome page
  removes the token from the address bar.

### G. What the reviewer should still look at first

- `services/support_windows.py`: `check`, `ALLOWED`, `_left`/`_counter`, `_refusal_due`, `close` (`_close_in_memory`, `_now_for`),
  `close_stale_at_start`, `worker_loop`, `own_row`, `enforce`.
- `services/local_identity.py`: `remote_principal`, `remote_principal_ws`, `create_session`, `issue_link`, `use_link`, `sign_in`,
  `second_factor_step`.
- `rbac.py`: `INTERNAL_ROLES`, `_active_bindings` -> `only_own_bindings`.
- `routers/media.py` `live_ws` with `guard_lease`, and `_principal_for_ws._touch` (the sockets' second judgement);
  `services/support_technical.py` (what leaves the system: `build` for the page, `diagnostics` and `EXTRA_RULES` for the file);
  `services/backup.py`.
- Not audited on purpose: a request refused as `support_window_closed` (the window's end has its own row; after the end the user no
  longer has a session), and the gate's repeated refusals of the same area within 5 minutes (counted in `refusals_total`).
- What the file's redaction does not cover: a name the product does not hold, written as free text without a key (`user=`, `name=` ...),
  the second word of an unquoted value (`tenant: A B` keeps `B` unless `A B` is a known name), a name inside an identifier
  (`person.a_b`), and a host name written with no scheme, no key and no listed suffix. The card says so in short. Over-redaction is
  kept small for code (D3) but not zero: a dotted name with a listed suffix at the end of a line of code still reads as a host.
- Not changed in this row (later questions, no finding above): the live picture is every camera (open question 10).

## 1. How it works today (what was read)

- Two kinds of users: the ones of the system infrastructure, and the product's own sign-in users (USR2, `services/local_identity.py`:
  remote channel only, off until an administrator turns it on, first sign-in by a one-time link, never a system administrator).
- Every authenticated HTTP request passes `auth.shared_steps`; every product socket passes `routers/media._principal_for_ws`. Both run
  the same central path gates (the required-sensors gate, the home-interface gate).
- Roles are granted by bindings; a binding has `expires_at`, and an expired one is dropped on every authorisation
  (`rbac._active_bindings`). The emergency-open role already uses this for time-limited grants.
- A live picture is held by a lease (`services/leases.py`): checked again within about a second of a revocation, and at least every 20 s.
- The audit log stores who, what, allowed or denied; 365 days. The step-up question is asked by `rbac.require` for the permissions on
  its list (off until the owner turns it on).

## 2. What is reused

| Need | Existing mechanism |
| --- | --- |
| Sign-in, session, one-time link, password, rate limits | the product's own sign-in users - no second sign-in system |
| The end time of the access | the binding's `expires_at` and the session's `expires_at` |
| Ending at once | `_end_access` (sessions, links, pending steps, tokens) + `revocation.mark` + closing the sockets |
| Ending a running picture | the camera lease |
| Refusing everything outside the scope | a central path gate, same place and same form as the home-interface gate |
| Who may open | the existing permission `identity.local.manage` (system administrators), step-up included |
| The record | the audit log, under the installer's own name |
| The technical data | the health report, recorder health, video reachability and log-export builders, with their own redaction |

## 3. What is new

1. Table `support_windows` (migration 0241, additive): one row per window - whose, who opened it, when, until when, what was ticked, how
   it ended, and the summary.
2. One temporary user per window, created with the window and closed with it. Its name is the installer's name as the manager typed it, so
   the audit rows and the summary belong to this window and to nobody else.
3. One internal role (`support_window_live`, only with the live picture: `video.live`). It is not in `roles.json`, so no picker, no
   custom role and no general grant route can hand it out, and it counts only for the user of an open window that has the live picture
   ticked. Without the live picture the user holds no binding at all.
4. The gate: for the user of a support window everything is refused except a short fixed list (its own page, its own data, signing out).
   Anything added to the product later is refused by default, because the list says what is allowed and not what is forbidden.
5. The installer's page and its data: health checks, recorders, cameras (state only), video service, storage, versions; a "check again"
   button; optionally the live picture and the diagnostics file, when the manager ticked them. No people, no recordings, no audit data, no
   settings.
6. A worker that closes a window at its end and writes the summary.

## 4. The rules

- Off until a manager opens a window. If the product's own sign-in is off on this system, the card says so; it is never turned on by itself.
- Durations: 2 hours, 1 day, 1 week. One open window at a time. No extension: the manager opens a new one.
- The end is checked on the server: on every request, on every socket, in the lease of a running picture.
- The manager ends it at once with one button. The installer can end it too (signing out does not end the window).
- The installer cannot extend, widen, create a user, a token, a link, a passkey, a registered phone or a push subscription.
- Everything is audited under the installer's name; the manager sees a short summary afterwards.

## 5. What can go wrong, and the answer

| Risk | Answer |
| --- | --- |
| The clock of the machine is set back | the time left is the smaller of "end minus clock" and a counter that does not depend on the clock; the last seen time is stored, so a restart does not help either. A clock set forward closes the window early (fail closed) |
| A route forgets to check | the gate is central and refuses by default; a test sweeps every route of the product, and fails on a new one that answers |
| A route that skips the shared steps (device tokens, action tokens) | no such token can be made inside a window; the sweep covers these routes too |
| A token or a session made inside the window outlives it | the session is capped to the end of the window, all other tokens are refused, and the user is closed with the window |
| A socket or a picture stays open after the end | the worker moves the revocation generation and closes the sockets; the lease ends the picture |
| The general users screen changes the temporary user (role, password, link) | the general routes refuse a support user |
| A backup taken while a window was open is restored later | a restore closes every open window; without an open window the user has no permission at all |
| The worker does not run | nothing depends on it for the refusal: every request reads the window itself |
| The database cannot be read | refused |
| The diagnostics file carries something private | off until the manager ticks it; the existing redacted log export with the allow-listed health checks only, plus a second redaction for host, user and people's names; one file a minute, made outside the write lock. Not covered: a name the product does not hold written as free text without a key, a host name with no scheme, key or known suffix (said on the card) |
| Two managers open at the same moment | one open window, enforced by a unique index |

## 6. Open questions (the recommendation is what gets built)

1. May the installer change settings in the window? Recommendation: no, only look and check again (first version).
2. Live picture? Recommendation: off until the manager ticks it when opening.
3. Who may open? Recommendation: system administrators only.
4. Extending an open window? Recommendation: no; open a new one.
5. More than one window at a time? Recommendation: one.
6. The diagnostics file? Recommendation: off until the manager ticks it.
7. Should a request refused because the window is already closed have its own audit row? Recommendation: no - the end has its row
   (`support.window.ended` with its reason), and after the end the user has no session left; built that way.
8. `frontend/src/main.ts` (shared) changed: the early read of the personal language now runs on the local channel only. Recommendation: keep
   it (the remote channel reads it in `arx/boot.ts` after the sign-in anyway); the lead should know because every row's remote start-up passes there.
9. Migration numbering: 0241 is used on a branch where 0240 is not yet taken. Settled on the 2.67 train: ALARM-STATS brings no migration,
   EVIDENCE-LINK's 0243 became 0240, 0241 kept its number; the contiguity checks pass there.
10. The live picture is every camera (with sound where the camera sends it); a site cannot keep one camera from the installer. A camera
    pick list when opening the window? Recommendation: not in this version - the card says it plainly now; a pick list is a product
    question for a later version.
11. The start-up check closes a window not seen for 15 minutes. Recommendation: 15 minutes (a normal restart or update takes far less; a
    longer stop or an old whole-add-on backup closes it, fail closed).

## Release notes (for the release that ships it)

- EN: Before going back to an older version, end any open support window (the "End now" button on the support window card): an older
  version does not know support windows and would keep the installer's user without its end.
- HE: לפני חזרה לגרסה קודמת יש לסיים כל חלון תמיכה פתוח (הכפתור "סיום עכשיו" בכרטיס חלון התמיכה): גרסה קודמת אינה מכירה חלונות תמיכה
  ותשאיר את משתמש המתקין בלי מועד סיום.

## 7. Tests

- Server: `smplwise_vms/backend/tests/test_support_window_2670.py` (54 tests; every refusal of the security model has its test, see the
  table above). Neighbouring files run with it on the runner (results in "State and next step").
- Front end: `frontend/tests/unit-support-window-2670.spec.ts` (unit), `frontend/tests/evidence-support-window-2670.spec.ts` (mocked backend,
  desktop / tablet / phone, pictures), `frontend/tests/pixel-support-window-2670.spec.ts` (`pixel-stable`, Linux baselines from the runner),
  shared mocks in `frontend/tests/support-window-2670-mocks.ts`.
- Real-backend walk: a scratch script against a local backend with invented data (section "Real-backend walk"); not part of the repository.
