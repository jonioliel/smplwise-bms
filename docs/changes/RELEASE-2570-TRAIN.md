# RELEASE-2570-TRAIN - the 2.57.0 train

**Status (29.11, frozen at 14:00): 44 rows merged (the 20 rows of 2.57, the third / fourth / fifth review rows, GATE-RUN1-FIX), UI rebuilt at `5f1f8388c`, `release_check.py` "ready for the owner's approval" (only the tag missing). Train ready for the gate (the lead's).**

Branch `release/2570-train`, worktree `C:\cloude\smplwise-2570train`, at `v2.56.0` (`6ea807b2e` = `origin/main`). Coordinator: the 2.57
train agent (merges, train fixes, version bump, draft changelog, registry, PC checks, runner checks, the UI rebuild at the end). The
release gate, the tag, `main` and the `addon` branch are the lead's; nothing was installed, no lab / Home Assistant / device / WisKey
contact. Rows join only when the lead names them.

## 1. Merge log

`git log --all --grep <ROW>` was checked first for each row: no row was merged anywhere else. `--no-ff`, in the lead's order; the newest
pushed head of each branch was fetched and taken (all equal to the heads the lead listed).

| # | row | head | merge commit | conflicts | notes |
|---|---|---|---|---|---|
| 1 | `pilot/FIX-WISKEY-2570` | `56a044e00` | `db08ae675` | none | WA-02, WA-03, SCR-51 (part); regenerated wire type |
| 2 | `pilot/FIX-COMMS-2570` | `f7f91d216` | `4cb3985b9` | none (`error_text_en.json` auto-merged, JSON valid, both new lines kept) | CU-01..CU-04 |
| 3 | `pilot/FIX-FE-2570` | `0c10305a3` | `a754be9bf` | none | FE-02, FE-05, FE2-17 guard; frontend only |
| 4 | `pilot/FIX-HOME-MAPS-2570` | `feaf0ba5f` | `2754db344` | none | MH-02..MH-04 |
| 5 | `pilot/FIX-CORE-DATA-2570` | `da32ee97c` | `72969b780` | none (`error_text_en.json` auto-merged, JSON valid) | CD-05, CD-02 second path, health-report counters, TR-08 part (`scripts/gate/nightly_tests.sh`: install step, section 5) |
| 6 | `pilot/FIX-FE2-2570` | `ac155879e` | `d6c7a0799` | none (`screens/devices-automations.ts` auto-merged with FIX-FE-2570's `decodeSegment`) | FE2-01..FE2-16, VD2-05; `api/run-confirm.ts`; additive `time_zone`, `bridge.integration_version`; regenerated wire types |
| 7 | `pilot/FIX-VIDEO-2570` | `5a73eb616` | `62e1ed6d7` | none (`devices-schedules.ts` and `error_text_en.json` auto-merged; FIX-FE-2570's `decodeSegment` at line 339 and FIX-VIDEO's `pageView()` both present; JSON valid) | VD-02 rest, VD-03 rest, SCR-29, SCR-54, alarm `expires_too_far`; its evidence spec ran on an earlier commit - re-run on the train (3.2) |
| 8 | `pilot/FIX-TICKETS2-2570` | `be7dce69a` | `20744741d` | none | TK2-01..TK2-04; the whole `test_tickets_costs.py` re-run on the train (3.2) |
| 9 | `pilot/FIX-AUTOMATION-2570` | `0a95b58dd` | `a6f7d290d` | none (`routers/ha.py`, `error_text_en.json` auto-merged; JSON valid) | backend only; contract check with FIX-FE2-2570: section 2.1 |
| 10 | `pilot/FIX-WISKEY2-2570` | `9e5eb8f97` | `24cf3d2e9` | none | backend only: emergency release by the releaser, managed install restart, write lineage |
| 11 | `pilot/FIX-CORE2-2570` | `4bee4fbbf` | `077b7b87e` | none (`Dockerfile` auto-merged: the 2.57.0 label and the multi-arch default both present) | e-mail, monthly reports, access digest DST, legacy aliases, multi-arch `BUILD_FROM` default + `release_check.py` base-image rule, 0215 comment-only rollback note |
| 12 | `pilot/FIX-MAPS2-2570` | `f65f94aa5` | `3875ea848` | none (auto-merged: `routers/ha.py`, `wire/ha.py`, generated `wire-ha.ts`, `api/ha.ts`, `home/home-recordings.ts` (FE-05 `decodeSegment` and MH2-08 `flip` both kept), en `msg/screens.ts`, `error_text_en.json`); `gen_wire_types --check` 0 on the PC after the merge | MH2-01..MH2-09; based on FIX-HOME-MAPS-2570. Follow-up head `da5562f3f` (change note only: its backend tests re-ran at `f65f94aa5`, 124 passed) merged `7ad615768` |
| 13 | `pilot/FIX-VIDEO2-2570` | `164279e7d` | `768d0447b` | none (`routers/nvr_write.py` auto-merged: FIX-VIDEO-2570's settings-write outcome and FIX-VIDEO2's `set_smart` / `smart_partial_error` both present); `gen_wire_types --check` 0 on the PC after the merge | VD2-02, VD2-04, VD2-06..VD2-11 |
| 14 | `pilot/FIX-PHONEKEY-2570` | `39175f51b` | `d6b9d7920` | none | SA2-01, SA2-02: web + Android shell source (app 2.1.0, versionCode 4). The user guide pages changed, so `GUIDE_ALL_HE.html` was rebuilt (`build_guide.py`, next commit). **No Android build or Android unit test is possible on the PC or the runner (no JDK / SDK): the APK 2.1.0 and `DeviceKeyPolicyTest` are NOT_RUN; nothing tested on a real phone**. Final head `ce3b99821` merged `c6f22e6b0` (against `39175f51b` only the change note differs) |
| 15 | `pilot/FIX-UTIL-B-2570` | `d929465c4` | `b3fa11ddd` | none (`services/insights_delivery.py` and `tests/test_insight215_slice3.py` auto-merged with FIX-CORE2-2570: CD2-15 `_still_wanted` and CU2-19 `_claim` both present, read through); `error_text_en.json` / `error_text_tpl_en.json` valid | CU2-09..CU2-11, CU2-19, CU2-21, CU2-33; edits `test_emergency_readiness_295.py`, which FIX-UTIL-A-2570 may also edit (keep both) |
| 16 | `pilot/FIX-CALENDAR-2570` | `90db3dec0` (includes the test fix `0241dcb3f`) | `f2475b293` | none (`error_text_en.json` auto-merged, valid); `gen_wire_types --check` 0 on the PC after the merge | CU2-01..03, CU2-12, CU2-13, CU2-30, SA2-06; based on FIX-COMMS-2570 |
| 17 | `pilot/FIX-GATE-2570` | `23720c40a` | `2bfaac195` | none (the row had merged the train at `4ed4f8d7f` for `nightly_tests.sh`: FIX-CORE-DATA's coverage lane and FIX-GATE's arm64 line both present; `bash -n` OK). `scripts/release_check.py` not touched by it (FIX-CORE2's base-image rule unaffected) | CD2-01, CD2-03, CD2-09, CD2-10, SA2-05 a; gate engine files (section 5) |
| 18 | `pilot/FIX-AUTOMATION2-2570` | `0e9ff768c` | `f3b51a1a9` | none (auto-merged: `automation_scope.py` (the train's `ascope.scene_members_unknown` sentence kept and reused by the closure rule), `routers/ha.py`, `automations-logic.ts` / `devices-automations.ts` (FIX-FE-2570's `decodeSegment` kept), `automation-drawer.ts` (FIX-FE2-2570's run note kept), `automations-mock.ts`, en `msg/automation.ts`) | nested sensitive checks + step-up for runs, "turn on now"; based on FIX-AUTOMATION-2570 |
| 19 | `pilot/FIX-SECURITY2-2570` | `ddcefa6c0` | `b363903d1` | none | SA2-03, SA2-04 (`rbac.audited_refusal`, ratchet 56 -> 35), SA2-05 b / c; the refusals it left in other rows' files: train fix (section 2) |
| 20 | `pilot/FIX-UTIL-A-2570` | `014cd75b3` | `76c1b8c85` | **`tests/test_emergency_readiness_295.py`** (CU2-33, also edited by FIX-UTIL-B-2570): both kept - the verdict is `not_ready` with nothing bound (UTIL-A) AND equals `em.verdict(items)` (UTIL-B); the file 22 passed on the PC. `error_text_en.json` auto-merged, valid. No overlap with FIX-SECURITY2's refusals (the ratchet still counts 26) | CU2-04..08, CU2-14..18, CU2-22..28, CU2-33; based on FIX-COMMS-2570 |
| 21 | `pilot/FIX-CORE3-2571` | `3fe49352c` | `740601ab0` | none | third review CD3-11..CD3-18 (joins for the gate's `--after` run; the full gate runs on `831da0898`) |
| 22 | `pilot/FIX-TK3-2571` | `c7fd9799e` | `6b323a19d` | none (auto-merged with the SA2-04 train fix: TK3-04 deliberately keeps the two AUTOMATIC reads - the RFQ question badge poll and the readiness strip - un-audited (same 403) and lists them in the ratchet `BASELINE` (26 -> 28, each with its reason); every person-started read and write of both files keeps the audited refusal) | TK3-01..TK3-05 + two FIX-TICKETS2 residuals |
| 23 | `pilot/FIX-FE3-2571` | `74c6a634e` (base `efd6909e6`) | `0e0837193` | none (auto-merged with FIX-TK3-2571 around the tickets files); `gen_wire_types --check` 0 on the PC after the merge | FE3-01..FE3-16 (not 09 / 11), RFQ badge gated by `tickets.view`; additive water `time_zone`. FE3-07 shows the server's `scene_members_unknown` sentence (the train's text) |
| 24 | `pilot/FIX-CD4-2572` | `f39157d46` | `12236cc2d` | **the row's commit would have reverted FIX-FE3-2571**: `f39157d46` is a child of `b536ce6f4`, but its tree is `ddefc0543` + its own four files (47 files of FE3 and its registry undone). A first local merge (`1c1489451`, never pushed) was reset; the merge keeps the train tree and takes only `ddefc0543..f39157d46` (`docs/changes/FIX-CD4-2572.md`, `services/ha_sync.py`, `services/notify_email.py`, `tests/test_fix_cd4_2572.py`; both services identical at `ddefc0543` and `b536ce6f4`). FE3 checked present after the merge | fourth review CD4-01 (every vetted SMTP address; fixes the CD3-14 regression), CD4-06, CD4-07 |
| 25 | `pilot/FIX-GATE3-2571` | `3859a68d1` (base `831da0898`) | `eabf4e9b4` | none (18 files: `scripts/gate` + tests); `bash -n` on the four shell scripts and `py_compile` of `scripts/gate/*.py` OK; pushed at once for the lead's engine install before gate run 2 | third review CD3-01..CD3-10 (gate engine) |
| 26 | `pilot/FIX-SA4-2572` | `d2e6d4aeb` (base `ddefc0543`) | `eaeb753a0` | none (`error_text_en.json` auto-merged, valid). Five existing tests changed on purpose (SA4-01 / SA4-05, listed in its note). `pilot/FIX-SA4-2572-screen`: its own commit cherry-picked after FIX-SA3-2571 (row 39) | fourth review SA4-01, 02, 05, 06, SA3-06 server, SA4-07 items 5-7 |
| 27 | `pilot/FIX-VIDEO3-2571` | `93318e219` (base `831da0898`) | `6ba4e24ec` | none (`error_text_en.json` auto-merged, valid); its 12 files only - no later row reverted | VD3-05, 06, 08, 09 |
| 28 | `pilot/FIX-TK4-2572` | `5185e531d` (base `ddefc0543`) | `cc68433a4` | none; its 27 files only - FE3, CD4, GATE3, SA4, VIDEO3 checked present after the merge | TK4-01..TK4-07; regenerated `wire-tickets-costs.ts` |
| 29 | `pilot/FIX-UTIL3-2571` | `8fe6158fe` (base `831da0898`) | `481769aa2` | **3 conflicts**: `error_text_en.json` (both sides' new lines kept); `screens/water/page-accounts.ts` and `page-settings.ts` - FE3-12 (`waterToday()`, the water status `time_zone`) and CU3-35 / CU4-17 (`todayInZone(siteZone())`, the `time.zone` setting) fixed the same UTC "today": FE3's `waterToday()` kept (every water screen uses it), UTIL3's duplicate loader `water/site-zone.ts` (no other user) dropped with its two calls; FE3-10 `periodChange` kept. 58 files; later rows checked present | CU3-03..CU3-37, CU4-10..12, CU4-17 |
| 30 | `pilot/FIX-MH4-2572` | `d67ecc4dd` (base `57e454601`) | `46dd60ec3` | none (`sw-home.ts` auto-merged: the train's scene-button fix kept); 45 files | MH4-02, 03, 05..10 |
| 31 | `pilot/FIX-MH3-2571` | `70ed20405` (base `831da0898`) | `5a2384331` | none (auto-merged `sw-home.ts`, `explore-plan-editor.ts`, en `home.ts` / `components.ts`; the train's `runHomeScene` and its texts, FE3, MH4 and UTIL3's `home-alarm.ts` checked present) | MH3-01..08, FE3-09, MH4-01, MH4-04, optional `CommandState.unknown` |
| 32 | `pilot/FIX-CAL3-2571` | `b61a6cd70` (base `831da0898`) | `cfbfa71fb` | none; 9 files (new `services/calendar_sync/windows_zones.py`); FIX-CALENDAR-2570 and UTIL3 checked present | CU3-01, 02, 05, 11..13 + more (its note) |
| 33 | `pilot/GATE-RUN1-FIX-2571` | `6db3cc840` (rebased on `ec260ba93`) | `089f63429` | none; its 11 files only | the 15 failures of gate run 1 at `831da0898` + a hidden `test_service_identity` failure in the OOM-killed shard 5 |
| - | `pilot/GATE-RUN1-FIX-2571` follow-up | `2d9c96b52` | (merge after `9688a783b`) | none | change note only |
| 34 | `pilot/FIX-CD5-2573` | `60cd88ba6` (code `8f2f744f2`, base `4a0548a07`) | `a15f24bb6` | none; its 8 files only | fifth review CD5-02 (regression of CD4-01), CD5-03..06 |
| 35 | `pilot/FIX-FE4-2572` | `0602db089` (merged the train up to `a15f24bb6` itself) | `9e9fd870c` | none; its 33 files only. Its alarm "lost reply" part completes with FIX-VD4-2572 (to come) | FE4-01..FE4-08 |
| 36 | `pilot/FIX-WA3-2572` | `650ee1e67` (rebased on `5922794a9`) | `09224a383` | none; its 30 files only. **Migration 0228** (`door_emergency_doors.attempt_by`, additive) - the first migration of 2.57 | WA3-01..13, 15, 16 (14 open; 09 partly) |
| 37 | `pilot/FIX-VD4-2572` | `9bb75ad1a` (code `d00cb7865`, rebased on `5922794a9`) | `edb29fdaf` | none (`error_text_en.json` auto-merged, valid; its duplicate `שנה` dropped by the row, one key on the train) | VD4-10..13; completes FE4's alarm lost-reply part |
| 38 | `pilot/FIX-SA3-2571` | `520e16e1a` (rebased on `5922794a9`; includes the admin-screens half) | `57de1c7e5` | none (`en/msg/system-b.ts` auto-merged). **Web and server part only** (lead 29.11): every file under `mobile/android-shell/` kept at the train version in the merge (10 files: AppLock.kt, BridgeScript.kt, DeviceKey.kt, ServersActivity.kt, ShellPolicies.kt, WebActivity.kt, strings.xml, DeviceKeyPolicyTest.kt, ShellPoliciesTest.kt, gradle.properties) - Android waits for 2.58 on the branch. Note: the page now names app `2.1.1` (`PHONE_KEY_APP_VERSION`) while the train's Android source stays 2.1.0 (neither is built) | SA3-01..12, SA4-03 / 04 (Android parts held) |
| 39 | `pilot/FIX-SA4-2572-screen` | `20c254a68` | `718b327b8` (cherry-pick -x of its own commit only; the branch sits on the old `0cf40af84`) | none | SA4-07 item 1, the client part |
| 40 | `pilot/FIX-AUTOMATION3-2571` | `45ff364f5` (rebased on `58432934e`) | `a67c076f5` | none; 21 files; no file under `custom_components/smplwise_bridge` or `smplwise_vms/integration/smplwise_bridge` changed. It tightens other rows' tests (`test_automation_blueprints_80`, `test_mfa_stepup_gates_2490`, the parse characterisation fixture) and adds `test_sched_nested_2580.py` | third review automation / schedule findings + review 6 R6AD-03/04/08/09, R6RA-02/06/08. Release note: blueprint-based items need full installation-wide grants to run / turn on / edit (turn off: manage only) |
| 41 | `pilot/FIX-SA5-2573` | `341f16706` (its own 7 commits rebuilt on `c6fa4d444`) | `029e31350` | none; `git diff 803f69303..029e31350` = exactly the row's 37 files; `services/wiskey_emergency_direct.py` not touched (WA3's code intact) | fifth review SA5-01..SA5-07 |
| 42 | `pilot/FIX-TK5-2573` | `476a78609` (merged `c6fa4d444` itself) | `3627d1dc4` | none; its 33 files only. Its `tsc` at the final head was NOT_RUN by the row: run on the train (run 12) | TK5-01 (regression of TK4-01) .. TK5-11, R6MT-01 (decision a), R6MT-06 |
| 43 | `pilot/FIX-CU5-2573` | `a872f90bc` (rebased on `c6fa4d444`) | `fb18710c3` | none; its 23 files only | CU5-01 (high: double charge) .. CU5-13, R6MT-02 |
| 44 | `pilot/FIX-MH5-2573` | `9f7449395` (merged the train at `ec260ba93` itself; `pilot/FIX-MH5-2573-siteoff` is inside it) | `0cee40fd5` | none (`error_text_en.json` auto-merged, valid); its 48 files only. **Last row: the train is frozen (lead, 29.11 14:00)** | MH5-01 (high: cross-building control through a circuit switch) .. MH5-11, MH4-01 remainder, R6SM-02 |
| - | train fixes | - | `d8cf27b59`, next commit | - | section 2 |
| - | version bump / draft changelog / API inventory | - | `83927b8d2` | - | 2.57.0 in `config.yaml`, `Dockerfile` label, `smplwise/__init__.py`; CHANGELOG 2.57.0 section on top, DRAFT in an HTML comment (heading clean, as on the earlier trains), English with a Hebrew summary placeholder (the lead writes the bilingual text); `contracts/API_INVENTORY.md` version line |
| - | registry | - | `d832d0166` | - | section 4 |

## 2. Train fixes

- `d8cf27b59`: FIX-HOME-MAPS-2570's last commit (`feaf0ba5f`) also committed `m5.txt` at the repository root - the text of its own
  commit message (a leftover of `git commit -F`). Removed; nothing refers to it.
- unused-exports ratchet (runner, at `9a7540f68`): FIX-HOME-MAPS-2570 added three exports used only in their own file -
  `doorJammed` (`home/home-logic.ts`), `TargetSend` / `TargetZone` (`home/home-target.ts`). The `export` keyword dropped (file-local), as
  on the 2.56 train; no caller outside the file, none in the tests.
- `1b29221ef` (FIX-AUTOMATION-2570 VD2-01): 403 `forbidden` / `scene_members_unknown` reused the generic sentence of
  `ascope.unknown_effects` ("the item has actions not known in advance ..."). New key `ascope.scene_members_unknown` (Hebrew + English,
  `services/automation_scope_text.py`): "לא ידוע אילו מכשירים הסצנה מפעילה (ההגדרה שלה אינה קריאה). הפעלתה דורשת הרשאה לשלוט במכשירים,
  לפתוח דלתות ולנטרל את האזעקה בכל ההתקנה." / "It is not known which devices this scene sets (its definition cannot be read). Running it
  needs the permissions to control devices, open doors and disarm the alarm in the whole installation." `unknown_scene_reasons` uses
  it; `test_vd2_01_...` asserts it (one added line).
- unused-exports ratchet (runner run 2 at `553194542`): two more file-local exports - `RunConfirmed` (`api/run-confirm.ts`, FIX-FE2-2570)
  and `CursorPage` (`tickets/late-answer.ts`, FIX-TICKETS2-2570); `export` dropped (types used only inside their file).
- unused-exports (runner run 5 at `8f5eeb3e5`): `GONE_PROBE_MS`, `GONE_PROBE_MAX_MS` (`notice-tv/tv-logic.ts`, FIX-UTIL-B-2570) - file-local.
- `tests/gate_always_run.json` (runner run 7 at `7334850f2`: `test_gate_always_run::test_every_package_scanner_is_listed_or_reviewed`
  failed): FIX-WISKEY2-2570's `test_fix_wiskey2_2570.py` walks the package (WA2-05 guard: `(BACKEND / "smplwise").rglob("*.py")`, no
  product module may build the service-write journal client). Listed under `backend` (it then runs in every gate selection), as the
  2.52 train listed its package walks. `test_gate_always_run.py` on the PC afterwards: 19 passed.
- SA2-04 in the other rows' files (lead, 28.11, owner rule a): the hand-written refusals FIX-SECURITY2-2570 left now raise through
  `rbac.audited_refusal` - same status, code, text and details, plus the `denied` audit row: `routers/playback.py _owned` (another
  user's playback session: `video.playback`, `playback_session`, `not_owner`), `routers/views.py` (`_check_cameras`: `video.live` on the
  camera; edit and delete of another user's view: `views.edit`, `not_owner`), `routers/ha.py get_action` (another user's action poll:
  `ha.action`, `ha_action`, `not_owner`), `routers/presence.py device_caller` (the device token's remote refusal `remote_not_allowed`:
  `remote.access` on the user, reason = the remote policy's reason; written in its own short write transaction - the token lookup is a
  read connection - which the ApiError commits), `routers/tickets_budgets.py budget_check` (`tickets.costs` on the ticket),
  `routers/tickets_contacts.py get_readiness` (`ticket.readiness`), `routers/tickets_rfq.py _need_view` (`tickets.view`). Lines
  re-located on the merged train (playback 88, views 85 / 127 / 167, ha 583, presence 109, tickets 178 / 85 / 78). Ratchet baseline
  35 -> **26** (those files' entries removed, `ha.py` 2 -> 1: `identity_unmapped` stays). New test
  `test_another_users_playback_session_is_an_audited_403` (the 403 of before + one `denied` row). `test_audited_refusals_sa2_04.py`
  walks every router module, so it is listed in `gate_always_run.json` too. PC: the file 11 passed (10 + the new one).
- Runner run 8 at `39135709a`: (a) unused-exports - `TariffForm`, `TariffEditPlan` (`electricity/tariff-edit.ts`, FIX-UTIL-A-2570) made
  file-local; (b) `test_saved_views.py` (FIX-VIDEO2-2570's audit-order assertion) listed every `views.%` audit row and now also met
  the `denied` rows the SA2-04 train fix writes (`views.edit`, `not_owner`): the assertion keeps the same allowed sequence and checks
  that the refusals are audited (PC: 1 passed).
- `host_refused` (FIX-CORE3-2571 CD3-14, the mail test's new failure class): the row added the Hebrew sentence to the server's
  `EMAIL_TEST_MESSAGES` (that table is Hebrew-only for every class; the screens never show it - they show their own label of `detail`).
  The two client label tables had no entry, so the screens fell back to "the test failed (host_refused)": `host_refused` added to
  `components/notify-logic.ts MAIL_TEST_DETAIL` and `api/notifications.ts EMAIL_TEST_DETAIL_LABEL`, Hebrew + English
  (`en/i18n/msg/components.ts`, `api-notify.ts`; these modules have no ar / ru tables).
- `wire/health.py` (lead 28.11, owner rec a; `test_multi_nvr` 2 of 18 failed on the PC): `GET /health` answered 500 -
  `ResponseValidationError` on `db.write_lock.max_wait_by = None` - before any write-lock wait was measured (`db.LOCK_STATS` starts with
  `None`; a fast machine measures none). `max_wait_by` and `max_hold_by` (the same start value) are `str | None = None`; the generated
  `frontend/src/api/generated/wire-health.ts` follows (`string | null`; no frontend reader). PC: `test_multi_nvr` 18 passed.
- `frontend/tests/home-simple-2420.spec.ts` ("the scene just run is shown as on, with its toast"): it still expected the old toast
  "סצנת ערב הופעלה"; the train's scene-button fix (FE2-04 rule) says "הבקשה להפעלת ערב נשלחה" (FIX-MH3-2571 saw it fail on the base
  too). Expectation updated.
- English for two refusal texts of FIX-MH4-2572 (`test_i18n_errors_en_2520` failed on the PC after the merge): 409 `draft_pending`
  (`services/geometry_store.py`) and 409 `request_in_progress` (`services/recent_requests.py`) added to `error_text_en.json`. PC: the
  file 9 passed, `i18n_backend_errors` 0 without English.
- unused-exports at `94cd0e151` (PC, `node scripts/unused-exports.mjs --enforce`: FAIL, 4 new file-local exports after the review-3 / 4
  merges): `TRANSIT_RETRY_MAX_MS` (`notice-tv/transit-logic.ts`, FIX-UTIL3-2571), `RunNote` (`screens/run-note.ts`, FIX-FE3-2571),
  `InstalmentOffers` (`tickets/rfq-terms-model.ts`, FIX-TK4-2572), `WATER_DEFAULT_ZONE` (`water/access.ts`, FIX-FE3-2571) - `export`
  dropped (used only inside their files). Afterwards: unused-exports OK; eslint on the four files 0.
- Design ratchet at `9688a783b` (PC; GATE-RUN1-FIX reported it red at `ec260ba93`): px-literal 25513 -> 25517 - FIX-UTIL3-2571's
  "not current" note and tag in `screens/security-alarm.ts` (`gap: 8px`, `padding: 8px 12px`, `margin-inline-start: 8px`): written with
  the spacing tokens of the same values (`--sw-s-2` = 8px, `--sw-s-3` = 12px); native-dialog 3 -> 4 - FIX-MH4-2572's
  `screens/geometry-rollback.ts`: the dependency interface's method signature `confirm(o: ...)` after a line ending in `;` reads as a
  bare native confirm to the ratchet (a false match, no native dialog is used - the editor passes `confirmDialog`): written as a
  property `confirm: (o: ...) => Promise<boolean>` (same type, callers and test unchanged). Ratchet back to the baseline (px-literal
  25513, native-dialog 3). PC: eslint on both files 0; `unit-fix-mh4-2572` 16 passed.
- English "שנה" = "Change" in `en/i18n/msg/system-b.ts` (FIX-SA4-2572's "building permission by" confirmation button;
  `unit-i18n-en-ratchet-2490` failed on the train). PC: the spec 6 passed.
- Three page specs that failed on the train itself (FIX-FE4-2572 found them at `17560e5f2`): `electricity-meters.spec.ts` "replace the
  counter adds a counter life" (desktop + mobile) - FIX-UTIL3-2571's first press now shows the preview (and an outlier needs the explicit
  check); the spec makes the second press (and the check when the preview asks for it). `home-alarm-follow-2520.spec.ts` "a failed read
  is unavailable" - FIX-UTIL3-2571 CU4-12: one miss after a good read keeps the state usable, the second miss in a row says "not
  current"; the spec reads twice. Runner confirmation: run 11.
- FIX-AUTOMATION3-2571 against FIX-SA3-2571 (both new on the train; PC after the merge): (a) `test_i18n_errors_en_2520` - the run-now
  "not known whether the previous run was carried out" text of `services/schedule_ops.py` had no English: added to `error_text_en.json`;
  (b) `test_audited_refusals_sa2_04` - SA3's services ratchet counted 13 un-audited 403s in `schedule_ops.py` (baseline 11): AUTOMATION3
  added two branches to `reason_error` (an unreadable scheduled item; a grant a scheduled script / scene reaches) - the same rights ->
  error mapping as its other branches, raised to the caller that audits; baseline 11 -> 13 with that reason. Both files pass afterwards.
- `frontend/tests/electricity-mocks.ts` (runner run 11 at `5922794a9`: "replace the counter" still failed on desktop - the preview never
  appeared): the mock answered `meters/{id}/replace/preview` as the replacement itself (its pattern matched `replace` first). It now
  has the preview route (nothing changes, `needs_confirm: false`), as the demo adapter has.
- Design ratchet at the frozen head `a548c19df` (PC): px-literal 25513 -> 25523 - FIX-MH5-2573's stills "not available" pill
  (`map/sw-plan-stills.ts .live-off`: 8 / 8 / 4 / 10 / 999 / 1 / 12 px) and the cross-section widget's "more" icon
  (`xsection/xs-mini-widget.ts`: 12 / 12 / -2 px): written on the token scale with the same values (`--sw-s-1/2/3`, `--sw-r-pill`,
  `calc()` of `--sw-s-1`); no look change; ratchet back to 25513.
- Design ratchet (PC at `553194542`): px-literal 25513 -> 25516 - FIX-FE2-2570's `.scene-note` (`margin-block-start: 6px`,
  `screens/area-quick-sheet-css.ts`) and FIX-CORE-DATA-2570's counters list (`margin:6px ...;padding-inline-start:18px`,
  `screens/system-diagnostics.ts`). Written on the spacing scale with the same values (`calc(var(--sw-s-1) * 1.5)` = 6px,
  `calc(var(--sw-s-3) * 1.5)` = 18px): no look change, ratchet back to 25513 without a baseline raise. (Run with `PYTHONUTF8=1` on the PC:
  without it the ratchet's per-file lines read the base files as cp1255 and print wrong "0 -> n" counts; the total is right either way.)
- Home screen scene buttons (lead, 28.11; after FIX-MAPS2-2570): new pure helper `home/home-scene-run.ts runHomeScene` = FIX-FE2-2570's
  `api/run-confirm.ts runConfirmed` + `api/physical-outcome.ts` (a lost answer - no answer, 504 `config_timeout` with
  `details.outcome = unknown`, a 5xx - is `unknown`, never "did not run", never re-sent; a refusal carries the server's sentence).
  `home-actions.ts applyScene(s, ask)` uses it (it used to send `confirm` only for a scene the list marked sensitive, with no answer to a
  409); `HScene.unknownEffects` (from the list's `unknown_effects`) is asked about first like `sensitive`. `sw-home.ts a_scene`: the home's
  own question overlay is the `ask` (asked before the press for a sensitive / unknown-effects scene; for a 409 `confirmation_required` the
  overlay opens and "close" answers no - the `ask` overlay gained an optional `no`); after a run the toast says "הבקשה להפעלת {name}
  נשלחה" (was "סצנת {name} הופעלה"; the English entry replaced), an unknown outcome an amber toast "לא ידוע אם הסצנה הופעלה · בדקו
  במקום" (`toast(text, undo, 'warn')` -> `.toast2[data-tone="warn"]`, an em outline of the home's warning colour; no px literal). The
  resting look is unchanged (no baseline refresh). Test: `frontend/tests/unit-release-2570-home-scene.spec.ts` (node: ask / 409 /
  unknown / refusal paths, one send each, and the wiring in the two files).

### 2.1 The scene / script contract, FIX-AUTOMATION-2570 (server) against FIX-FE2-2570 (client), read on the merged train

| server answer | client (scenes panel, launcher, area quick sheet; scripts panel) |
|---|---|
| request field `confirm: true`, same `client_request_id` | `api/run-confirm.ts runConfirmed`: asks first for a `sensitive` / `unknown_effects` item; otherwise sends once and, on 409 `confirmation_required`, asks and sends ONE more time with `confirm: true` and the same id; "no" sends nothing |
| 403 `grant_required` (`details.grant`, `entity_id`, `path`) | `mapAutomationError` (`api/automations.ts`) reads `grant` / `path`; red refusal with the server's sentence (`physicalOutcome` = refused) |
| 403 `step_up_required` | the global step-up dialog of `api/client.ts` / `shell/step-up.ts` (FE2-03: a late confirmation answers "press again", nothing re-sent) |
| 403 `forbidden`, `details.reason = scene_members_unknown` | red refusal with the server's `user_message` - now its own sentence (train fix above), Hebrew / English by the request language |
| 504 `config_timeout`, `details.outcome = unknown` | `physicalOutcome` -> `unknown` (the structured outcome wins): amber "לא ידוע אם הסצנה הופעלה · בדקו במקום" (scenes), `.l-note.warn` (launcher), `qcSceneUnknown` (quick sheet); `runConfirmed` never re-sends it |

The simple home screen's own scene buttons follow the same rule since the train fix in section 2.

## 3. Checks

### 3.1 PC (Windows 11, venv of the main checkout, one process at a time)

Batch 1 (rows 1-4, at `d832d0166`):

| check | exit | result |
|---|---|---|
| `gen_wire_types --check` / `error_contract_inventory --check` / `i18n_backend_errors` / `wire_ratchet` / `request_strict_ratchet --check` | 0 each | match / 0 legacy 422 sites / 2332 texts, 0 without English / 897 = baseline / 144 tolerant models |
| `sync_integration --check` / `build_guide --check` / `design_ratchet` / `migration_downgrade_check --from origin/release/2570-train` | 0 each | up to date / up to date / no count above baseline / PASS (no migration added) |

tsc, typecheck, eslint, unused-exports, vite build, ruff and all tests: on the runner (3.2), not on the PC (memory).

### 3.2 Runner (`~/work/p2570_train_check.sh <ref>`, then `p2570_train_check2.sh`, slot B)

Run 1 at `9a7540f68` (rows 1-5): `tsc` app 0 errors, `npm run typecheck` 0, `npm run lint` 0, `vite build` 0; **unused-exports FAILED**
(3 new file-local exports of FIX-HOME-MAPS-2570 - fixed in the train, section 2); the Node unit specs did NOT run (the job used
`playwright.config.ts`, which waits for its web server - a harness fault of the job, corrected in `p2570_train_check2.sh`:
`-c playwright.unit.config.ts`); page specs `fix-fe-2570` + `ha-feed-counters-2570` (desktop, vite preview): 6 passed. Backend, one
process per file, all exit 0: `test_fix_wiskey_2570` 7, `test_calendar_far_series_fail_closed_2570` 3, `test_comms_utilities_fix_2570` 6,
`test_i18n_errors_en_2520` 9, `test_i18n_runtime_errors_2520` 8, `test_area_honest_count_2540` 35, `test_area_row` 34,
`test_wiskey_schedule_execution_2530` 21, `test_wiskey_visit_filters_2560` 6, `test_fix_core_data_2570` 14,
`test_nightly_coverage_lane_2570` 3, `test_legacy_import_2550` 18, `test_ha_state_reconcile_2550` 10, `test_core10_eventloop_2560` 11,
`test_singletons_registered` 4, `test_version` 1, `test_release_notes_marker` 8 passed. `ruff check smplwise`: all checks passed.

Run 2 at `553194542` (rows 1-12 + train fixes; `p2570_train_check2.sh`, `DOCKERCHECK=1`): `tsc` app 0, `typecheck` 0, `lint` 0,
`vite build` 0; **unused-exports FAILED** (`RunConfirmed`, `CursorPage` - fixed, section 2). Node unit (`-c playwright.unit.config.ts`,
27 files: the rows' new specs, FIX-FE2's `-ui` spec, the i18n home / en ratchet / api specs, `unit-release-2570-home-scene`): 281 passed,
4 skipped (screenshot-only). Page specs (desktop, vite preview of the head; `fix-fe-2570`, `ha-feed-counters-2570`,
`evidence-fix-video-2570`, `evidence-honest-states-2540`, `evidence-schedules-list`, `evidence-automations-list`, `evidence-bv1-tiles`,
`evidence-fix-maps2-2570`): 102 passed, 13 skipped. Backend, one process per file, all exit 0 except one: `test_fix_wiskey_2570` 7,
`far_series` 3, `comms_utilities` 6, `i18n_errors_en` 9, `i18n_runtime_errors` 8, `area_honest_count` 35, `fix_core_data` 14,
`legacy_import` 18, `ha_state_reconcile` 10, `core10_eventloop` 11, `singletons_registered` 4, `fix_fe2` 2, `area_presence_line` 12, `ha` 5,
`fix_video` 16, `camera_reboot` 9, `nvr_system` 8, `nvr_write` 5, `alarm` 38, **`tickets_costs` 35 (whole file)**, `fix_automation` 26
(incl. the train's sentence check), `automations_scope` 13, `mfa_stepup_gates` 19, `fix_wiskey2` 18, `intercom_capture_lease` 15,
`notify_email` 55, `insight215_slice3` 36, `access_digest_dst` 2, `migrate_legacy` 7, `migration_downgrade_check` 29, `migrations` 4,
`supervisor_build_check` 20, `gate_addon_build` 12, `release_check_green_2560` 14, `fix_maps2` 5, `wall` 15, `wall_alerts` 8, `plan_skins` 30,
`plan_wizard_api` 5, `version` 1, `release_notes_marker` 8 passed; `test_release_check` 1 failed / 2 passed - `test_repository_is_release_consistent`,
the not-rebuilt UI bundle and the missing tag (expected before the rebuild, as on the 2.56 train). `ruff check smplwise`: all checks passed.
`docker buildx build --check smplwise_vms` with no build args (what a Supervisor that passes no `BUILD_FROM` does): linux/arm64 and
linux/amd64 "Check complete, no warnings found".

PC at `553194542`: the ten consistency checks exit 0 except `design_ratchet` (px-literal +3, fixed, section 2) and `release_check.py` (the
tag and TR-03 NOT_CHECKED, as expected); `api_inventory.py`: 1962 routes, no diff; `migration_downgrade_check --from v2.56.0` PASS
(FIX-CORE2's 0215 change is a comment only). After FIX-MAPS2 and FIX-VIDEO2: `gen_wire_types --check` 0 each.

Run 3 at `ae9b986c0` (FIX-VIDEO2 + the ratchet fixes): `tsc` 0, `typecheck` 0, `lint` 0, **unused-exports OK**, `vite build` 0; Node unit
(`unit-fix-video2-2570`, `unit-frigate`, `unit-fix-fe2-2570`, `unit-fix-fe2-2570-ui`, `unit-tickets-late-answer-2570`, `unit-tickets-rfq`,
`unit-release-2570-home-scene`) 82 passed, 4 skipped; page `ha-feed-counters-2570` (desktop; the counters list on the spacing scale) 4
passed. Backend: `test_fix_video2_2570` 9, `saved_views` 1, `wire_consumption_2450` 13, `recordings` 6, `exports` 5, `nvr_schedule` 3,
`recorded_days` 28, `playback_timing_t074` 4, `kav079_api` 8, `nvr_write_guard_2438` 10, `fix_video_2570` 16, `automations_extra` 8,
`i18n_errors_en` 9, `singletons_registered` 4 passed. ruff clean.

Run 4 at `6d06bb17d` (FIX-PHONEKEY): `tsc`, `typecheck`, `lint`, unused-exports, `vite build` all 0 / OK; Node unit
`unit-fix-phonekey-2570`, `unit-push-approval-fix-2560`, `unit-android-app`: 21 passed; page (desktop) `evidence-fix-phonekey-2570`,
`evidence-mfa-screens-2510`, `unit-mfa-t095-rest-2530`, `pixel-mfa-screens-2510` (existing baselines): 31 passed, 5 skipped. The mobile
project of these specs: NOT_RUN on the train (the row ran it). Android `testDebugUnitTest` and the 2.1.0 APK: NOT_RUN (no JDK / SDK).

Run 5 at `8f5eeb3e5` (FIX-UTIL-B): `tsc`, `typecheck`, `lint`, `vite build` 0; **unused-exports FAILED** (`GONE_PROBE_MS`,
`GONE_PROBE_MAX_MS` - fixed in `af82523a7`); Node `unit-notice-tv-logic` 17 passed; page (desktop, vite preview of the head - a fresh
build of the tree, so the row's two specs did not have to wait for the www rebuild) `notice-tv-gone-recovers-2570` +
`evidence-presence-settings`: 6 passed. Backend: `test_presence` 21, `presence_settings_atomic_2570` 4, `i18n_errors_en` 9,
`i18n_runtime_errors` 8, `error_envelope_family2_2500` 7, `insight215_slice3` 38, `maintenance_215b` 20, `water_alerts_s2` 16,
`emergency_readiness_295` 22, `notify_email` 55 passed. ruff clean.

Run 6 at `b231efe8b` (FIX-CALENDAR): `tsc`, `typecheck`, `lint`, unused-exports, `vite build` 0 / OK; Node unit
(`unit-calendar-step-saves-2570`, `unit-calendars-attendees-2343`, `unit-calendars-feed-remote-2351`, `unit-calendars-ui-2310`,
`unit-fix-fe-2570-b`, `unit-notice-tv-logic`) 53 passed. Backend: `test_calendar_sync_fix_2570` 19, `calendar_sync_2300` 38,
`calendar_connect_2330` 30, `calendar_attendees_2343` 20, `calendar_feed_review_2351` 16, `wire_calendar_2470` 3, `calendar_engine_2300` 45,
`calendar_far_series_fail_closed_2570` 3, `comms_utilities_fix_2570` 6, `error_contract_inventory_2490` 7, `i18n_errors_en` 9 passed. ruff clean.

Run 7 at `7334850f2` (FIX-GATE): `tsc`, `typecheck`, `lint`, unused-exports, `vite build` 0 / OK. Backend: `test_gate_trust_2570` 23,
**`test_offbox_sftp` 6 (they run: paramiko is installed)**, `gate2_select` 17, `gate_speed` 19, `select_tests` 20, `gate_hygiene` 169,
`gate_addon_build` 12, `gate_tablet_allowlist` 4, `gate_visual_block_t074` 14, `fixture_job` 16, `coverage_lane_2550` 4,
`nightly_lightening_2560` 2, `nightly_local_hour_2550` 7, `nightly_coverage_lane_2570` 3, `wire_route_coverage_2460` 5,
`release_check_green_2560` 14, `supervisor_build_check` 20 passed; **`test_gate_always_run` 1 failed** / 18 passed (the new package walk
of FIX-WISKEY2 - fixed, section 2). ruff clean. Gate selftests (repo copies, `p2570_train_selftest.sh`): `selftest_gate`,
`selftest_gate_trust`, `selftest_gate_speed_2550`, `selftest_engine_sync`, `selftest_entry_check`, `selftest_fe_static`,
`selftest_gate_fast`: all PASSED / OK.

Run 8 at `39135709a` (all rows in; FIX-AUTOMATION2, FIX-SECURITY2, FIX-UTIL-A + the specs the rows could not run): `tsc`, `typecheck`,
`lint`, `vite build` 0; **unused-exports FAILED** (`TariffForm`, `TariffEditPlan` - fixed, section 2); Node unit (11 files incl.
`unit-fix-automation2-2570`, `unit-tariff-edit-2570`, the i18n home / en / cal-elec specs) 157 passed, 4 skipped. Page specs against the
vite PREVIEW (desktop): 116 passed, 6 skipped, 30 failed - all 30 in `electricity-accounts.spec.ts` (waits for its harness page
`/tests/electricity-harness/`, which only the Vite DEV server serves) and the two passkey page-unit specs (`unit-mfa-ha-passkey-2520`,
`unit-mfa-reset-channel-ui-2520`: `SW_UNIT_PAGES=1` specs for the dev server) - wrong server for those specs, re-run on the dev server
below; the rest passed: `evidence-fix-automation2-2570`, `evidence-automations-list`, `unit-brand-load-2570`,
**`notice-tv-gone-recovers-2570`, `evidence-presence-settings`, `evidence-fix-video-2570`**, `evidence-honest-states-2540`,
`evidence-schedules-list`, `fix-fe-2570`, `ha-feed-counters-2570`. Backend, all exit 0 except one: `test_fix_automation2_2570` 14,
`fix_automation_2570` 26, `automations_access` 6, `automations_api` 7, `automations_scope` 13, `ha` 5, `devices` 64, `mfa_stepup_gates` 19,
`audited_refusals_sa2_04` 11, `rbac` 7, `fixture_job` 16, `door_automation_295` 93, `calendar_feed_review_2351` 16, `wall` 15, `presence` 21,
`tickets_budgets` 11, `tickets_rfq` 43, `tickets_costs` 35, `playback_sync` 1, `exports` 5, `util_a_electricity` 3, `util_a_emergency` 7,
`util_a_temperature` 6, `util_a_water` 10, `emergency_readiness_295` 22, `readiness_96` 21, `infra_temperature` 59, `water_meters_s1` 19,
`water_alerts_s2` 16, `water_billing_s3` 20, `energy_billing_api` 37, `energy_tou_billing` 21, `energy_manual_readings` 14, `i18n_errors_en` 9,
`i18n_runtime_errors` 8, `singletons_registered` 4, `gate_always_run` 19, `janitor` 12, `version` 1, `release_notes_marker` 8 passed;
**`test_saved_views` 1 failed** (the SA2-04 audit rows - fixed, section 2). ruff clean.

Dev-server lane at `d6c42e829` (`~/work/p2570_train_dev.sh`: Vite dev on 127.0.0.1, desktop): `electricity-accounts.spec.ts` (with
FIX-UTIL-A's tariff dialog) **20 passed**; `SW_UNIT_PAGES=1` page-unit specs `unit-mfa-ha-passkey-2520`, `unit-mfa-reset-channel-ui-2520`,
`unit-brand-load-2570`: **12 passed, 6 skipped** (the six `shots:` tests, they need `SW_SHOTS_DIR`; the passkey ceremonies RAN and passed).

Run 9 at `d6c42e829`: `tsc`, `typecheck`, `lint`, **unused-exports OK**, `vite build` 0; `unit-tariff-edit-2570` 5 passed; `test_saved_views` 1,
`test_audited_refusals_sa2_04` 11 passed; ruff clean.

PC at `39135709a` (one process at a time, `PYTHONUTF8=1`): `gen_wire_types --check`, `error_contract_inventory --check` (0 legacy 422),
`i18n_backend_errors` (2335 texts, 0 without English), `wire_ratchet` (897 = baseline), `request_strict_ratchet --check` (144),
`sync_integration --check`, `build_guide --check`, `design_ratchet` (no count above the baseline; px-literal 25513),
`migration_downgrade_check --from v2.56.0` (PASS, no migration added), `lint_spec_waits --new-since v2.56.0` (0 findings in 25 files): exit 0
each. `api_inventory.py`: 1962 routes, two descriptions changed (committed `9e6ba5902`).

#### 3.2b Third-review rows (PC while the gate holds the runner; one process at a time, `PYTHONUTF8=1`)

FIX-CORE3-2571 at the merge + the `host_refused` labels: `test_notify_email.py` (whole file) 55 passed, `test_fix_core3_2571.py` 14 passed;
`i18n_backend_errors` 0 texts without English; `ruff check smplwise` (ruff 0.17.5 of `py -3.12`; the venv has no ruff) clean.

FIX-TK3-2571 at `6b323a19d`: `test_tickets_tk3_2571` 5, `audited_refusals_sa2_04` 11 (ratchet with the two TK3-04 entries), `tickets_costs`
34 + 1 skipped (on the PC; 35 on the runner in run 2), `tickets_budgets` 11, `tickets_mgrdash_payments` 12, `tickets_rfq_instalments` 19,
`tickets_claim_instalments` 6, `tickets_rfq_terms` 46, `tickets_rfq` 43 passed.

FIX-FE3-2571 at `0e0837193` (free RAM checked first; `frontend/node_modules` junctioned, same lock file): `gen_wire_types --check` 0;
`test_water_meters_s1` 19 passed; Node unit `unit-fix-fe3-2571` + `unit-tickets-tk3-2571` (one process, 1 worker) 14 passed. `tsc`, the
full unit lane, the page-unit lane, the evidence specs with changed words and pixels: on the runner after the gate.

FIX-CD4-2572 at `12236cc2d`: `test_fix_cd4_2572` 6, `fix_core3_2571` 14, `ha_state_reconcile_2550` 10, `notify_email` (whole file) 55 passed;
`ruff check smplwise` clean.

FIX-SA4-2572 at `eaeb753a0`: `test_fix_sa4_2572` 14, `partner_api_113` 126, `plan_wizard_api_2434` 5, `rbac_matrix` 2,
`security_review_wxd_fixes` 23, `shared_spaces` 37, `audited_refusals_sa2_04` 11, `i18n_errors_en` 9 passed.

FIX-VIDEO3-2571 + FIX-TK4-2572 + the health train fix (at `4a0548a07` + the fix): `test_multi_nvr` 18, `fix_video3_2571` 16, `janitor` 12,
`tickets_tk4_2572` 11, `tickets_tk3_2571` 5, `tickets_costs` 34 + 1 skipped, `tickets_budgets` 11, `tickets_rfq_instalments` 19,
`tickets_mgrdash_payments` 12, `tickets_claim_instalments` 6 passed; `gen_wire_types --check` 0, `i18n_backend_errors` 0 without English,
`ruff check smplwise` clean.

FIX-UTIL3-2571 at `481769aa2` (PC): `gen_wire_types --check` 0; `test_util3_billing_2571` 1, `util3_delivery` 2, `util3_power` 2,
`util3_replace` 11, `util3_report` 4, `water_meters_s1` 19, `water_billing_s3` 20, `energy_billing_api` 37, `energy_manual_readings` 14,
`emergency_readiness_295` 22, `readiness_96` 21, `insight215_slice3` 38, `util_a_water` 10, `util_a_electricity` 3, `comms_utilities_fix` 6
passed; `i18n_errors_en` failed once after the MH4 merge (two texts, fixed above) and then 9 passed; ruff clean.
FIX-MH4-2572 + FIX-MH3-2571: `test_fix_mh4_2572` 8 passed, `gen_wire_types --check` 0 (MH4's additive `time_zone` of `GET /home/overview`). Their
unit / evidence specs: on the runner after the gate.

GATE-RUN1-FIX-2571 at `089f63429` (PC): `test_get_routes_read_conn` 744, `fake_doorwin_closed_rule_sr1` 5, `service_identity_extended` 89,
`service_identity` 47, `wkr5_295_writer` 11, `audited_refusals_sa2_04` 11, `fix_automation_2570` 26 passed.

FIX-CD5-2573 at `a15f24bb6` (PC): `test_fix_cd5_2573` 22, `fake_doorwin_closed_rule_sr1` 5 (incl. `test_ha_lock_service_sites_are_pinned`),
`fix_cd4_2572` 6, `fix_core3_2571` 14, `notify_email` 55, `ha_state_reconcile_2550` 10, `audited_refusals_sa2_04` 11 passed; ruff clean.

FIX-WA3-2572 at `09224a383` (PC): `gen_wire_types --check` 0; `migration_downgrade_check --from v2.56.0` PASS (0228 compatible, rollback
note "leave it"); `i18n_backend_errors` 0 without English; `test_migrations_263_upgrade` 2, `fix_wa3_2572` 27, `intercom_capture_lease` 15,
`wiskey_managed_install_2382` 73, `fix_wiskey2_2570` 18, `migrations` 4, `migration_downgrade_check` 29, `i18n_errors_en` 9 passed; ruff clean.

FIX-VD4-2572 at `edb29fdaf` (PC): `gen_wire_types --check` 0; `test_fix_vd4_2572` 19, `media_review_fixes` 17 (the volume rate-limit
case passed), `alarm` 38, `fix_video3_2571` 16, `fix_video_2570` 16, `exports` 5, `media_bulk` 16, `nvr_write_guard_2438` 10, `i18n_errors_en`
9 passed; ruff clean.

FIX-SA3-2571 (web / server) + the FIX-SA4-2572 screen commit at `718b327b8` (PC): `gen_wire_types --check` 0; `test_audited_refusals_sa2_04`
13 (the ratchet with SA3's additions), `fix_sa3_2571` 8, `mfa_devicekey_2490` 19, `fix_sa4_2572` 14, `wiskey_live_validation_2390` 58,
`i18n_errors_en` 9, `gate_always_run` 19 passed; ruff clean. Node unit `unit-fix-phonekey-2570`, `unit-step-up-queue-2540`, `unit-fix-sa4-2572`,
`unit-i18n-en-ratchet-2490`: 30 passed; unused-exports OK. Page specs (SA3 / SA4, incl. `evidence-wiskey-live-validation-2390`): on the runner.

FIX-AUTOMATION3-2571 at `a67c076f5` (PC, one file per process): `gen_wire_types --check` 0; `test_fix_automation3_2571` 38,
`automation_blueprints_80` 47, `sched_nested_2580` 15, `mfa_stepup_gates_2490` 19, `fix_automation_2570` 26, `fix_automation2_2570` 14,
`automations_access` 6, `_api` 7, `_draft` 10, `_extra` 8, `_mirror` 13, `_notify` 8, `_preview` 8, `_probe` 13, `_scope` 13, `_writes` 37,
`schedules_api` 31, `_conditions` 13, `_followup` 13, `_mirror` 20, `_model` 64, `_more_actions` 25, `_p0` 15, `_review` 22, `_review2` 10,
`_scope` 17, `_settings` 5, `_state` 8, `_trash_runs` 15, `door_automation_295` 93, `alarm` 38, `devices` 64, `ha` 5, `service_identity` 47,
`_extended` 89, `_remote_kill` 13, `_runnable` 24, `gate_always_run` 19 passed; `audited_refusals_sa2_04` and `i18n_errors_en` failed once
(train fix above) and then 13 / 9 passed; ruff clean.

FIX-SA5-2573 at `029e31350` (PC; TK5 / CU5 merged meanwhile): `gen_wire_types --check` 0 at `cfee40178`; `test_fix_sa5_2573` 19,
`fix_wa3_2572` 27, `door_emergency` 26, `door_emergency_retry_open_295` 6, `door_emergency_roles_emrole_295` 22, `doorwin_api` 21,
`cast_access_lost_2540` 8, `cast_sessions` 35, `cast_relay` 40, `partner_api_113` 126, `tickets_public_app` 54, `infra_temperature` 59,
`audited_refusals_sa2_04` 13, `i18n_errors_en` 9 passed; ruff clean.

Runner run 11 at `5922794a9` (FE4 + the three spec fixes): `tsc` 0, `typecheck` 0, `lint` 0, unused-exports OK, `vite build` 0; Node unit
(18 files) 165 passed, 12 skipped; page specs 193 passed, 16 skipped, 1 failed (`electricity-meters` "replace the counter", desktop: the
test mock answered the preview as the replacement - fixed in `cfee40178`); `home-alarm-follow-2520` passed. Backend: `calendar_sync_fix_2571`
24, `calendar_sync_fix_2570` 19, `calendar_sync_2300` 38, `calendar_connect_2330` 30, `calendar_engine_2300` 45, **`gate_trust_2570` 23 and
`gate_trust_2571` 35 (Linux: the three PC-only failures confirmed as Windows-only)**, `fix_fe4_2572` 4, `fix_fe4_2572_water` 2,
`water_meters_s1` 19 passed.

FIX-MH5-2573 at `a548c19df` (PC): `gen_wire_types --check` 0; `i18n_backend_errors` 0 without English; `test_fix_mh5_2573` 10,
`home_v3_p2` 42, `audited_refusals_sa2_04` 13, `i18n_errors_en` 9 passed; ruff clean; design ratchet UP (fixed above).

FIX-GATE3-2571 at `eabf4e9b4` (PC, Windows): `test_gate_trust_2571` 30 passed, 5 skipped; `gate2_select` 17; `gate_addon_build` 6 passed,
7 skipped; `gate_always_run` 19 passed. `test_gate_trust_2570`: 18 passed, 2 skipped, **3 failed on the PC only** - the three
requirements-check cases call the engine's `run()`, whose time-out path uses `os.killpg` (Linux only: `AttributeError: module 'os' has no
attribute 'killpg'` on Windows). The engine runs on the Linux runner only, where the same file passed (23 in run 7); to be confirmed there
at this head after the gate (NOT_RUN on the runner so far).

Runner run 12 at `cfee40178` (TK5's final head included): `tsc` 0, `typecheck` 0, `lint` 0, unused-exports OK, `vite build` 0; Node unit
(12 files: CU5, SA5, TK5, TK4, AUTOMATION3, phone key, step-up queue, VD4, physical confirm, release-again, i18n) 88 passed; page specs
(11 files incl. `electricity-meters` with the preview mock, SA5, access s12, media screens, WisKey live validation, release again, phone key,
intercom ops, readiness, tickets s2, automations list) 187 passed, 1 skipped; backend 25 files all exit 0 (`fix_cu5_2573`, the 12 electricity
billing / TOU / opening-reading / store / counter / API files, the 2 bill-ledger files, 4 backup / restore files, water s1-s3,
`tickets_tk5_2573`, `tickets_tk4_2572`, `tickets_costs`); ruff clean.

Runner run 13 at `a548c19df` (MH5, the frozen code minus the CSS-only ratchet fix): `tsc` 0, `typecheck` 0, `lint` 0, unused-exports OK,
`vite build` 0; Node unit (`unit-fix-mh5-2573`, `-siteoff`, `unit-i18n-home`, `unit-menu-lint`, MH3 / MH4, i18n en) 72 passed; page specs
(`evidence-fix-mh5-2573`, `home-v3-fb-2431`, MH3 / MH4 evidence) 28 passed, 16 skipped; backend 8 files all exit 0 (`fix_mh5_2573`,
`home_v3_p2`, `fix_mh4_2572`, `fix_sa4_2572`, `plan_wizard_api_2434`, `audited_refusals_sa2_04`, `i18n_errors_en`, `gate_always_run`); ruff clean.

### 3.3 The shipped UI (the 2.56 way)

**Final build (the frozen train, 29.11):** `npm run build:addon` on the runner (`~/work/p2570_train_buildui.sh 5f1f8388c`, slot B, the
main checkout's `node_modules` linked, 0 untracked files under the stamp inputs); `tar` of `www` / `www-public` copied to the PC as base64,
sha256 `0aaf80191c2d...bc28` verified equal on both sides, both directories emptied, archive extracted (`c7abf4953`). rc 0; arx-shell-2.57.0;
0 `.map` files and 0 `sourceMappingURL` (374 maps archived under `~/smplwise-results/sourcemaps/2.57.0`); `www/build-stamp.json`: version
2.57.0, 2158 input files, inputs_sha256 `d6f6eb8c11ce...`, source_commit `5f1f8388c`. Commits after it (the MH5 change note `8a322664f`,
this note) touch no stamp input. `scripts/release_check.py` on the PC after the extract: **"ready for the owner's approval"** - only the
v2.57.0 tag missing (TR-03 NOT_CHECKED on the PC: no results directory). The earlier builds (`d6c42e829`; the `39135709a` attempt) are
replaced. Any later change under the stamp inputs needs a new build.

## 4. Registry

`management/tasks.json`, `requirements.json`, `test_catalog.json`: the rows as REVIEW (R-<id>-1 PLANNED, AT-<id>-1 NOT_RUN) with row
head and merge commit; RELEASE-2570-TRAIN IN_PROGRESS. `py -3.12 scripts/project_status.py --write`: PASS (784 tasks, 898 requirements after row 5);
regenerated views committed.

## 5. Install steps (the lead, before the gate / the next nightly)

1. FIX-CORE-DATA-2570 changed `scripts/gate/nightly_tests.sh` (the report-only coverage lane, TR-08 part): refresh the runner's
   installed copy `~/nightly_tests.sh` from the repository (the row did not install it). Until then the nightly runs without the lane.
2. FIX-CORE2-2570 changed `scripts/release_check.py` (base-image rule: the Dockerfile default must be the multi-arch
   `base-python:<build.yaml tag>`) - an engine file of the gate; install it with the gate engine as on the 2.56 train.
3. FIX-GATE-2570 gate engine (its change note has the commands): `scripts/gate/release_gate.py` -> `~/release_gate.py`, `~/gate2/`,
   `~/nightly-gate/`; `gate2_select.py`, `gate_entry.py`, `selftest_gate_trust.py` -> `~/gate2/`; `nightly_tests.sh` -> `~/nightly_tests.sh`
   (this one version carries both FIX-CORE-DATA's coverage lane and FIX-GATE's arm64 line - step 1 and this step are one install);
   `fixture_lane.sh` (header only). Install `release_gate.py` and `gate2_select.py` together.
   Since FIX-GATE3-2571 (`eabf4e9b4`): install the whole engine from the train's `scripts/gate` at that head or later (its change note lists
   the files: `release_gate.py`, `release_gate2.sh`, `gate2_select.py`, `gate_entry.py`, `engine_sync.py`, `fixture_lane.sh`, `gate2_verdict.py`,
   `gate_quarantine.py`, `select_tests.py`, `nightly_tests.sh`, `selftest_gate.py`, `addon_build_check.sh`).
4. Before the gate: the pinned install in the runner venv (`~/smplwisebms/.venv/bin/pip install -r smplwise_vms/backend/requirements.txt
   -c smplwise_vms/backend/constraints.txt`) - FIX-GATE's requirements check fails the gate on every version that differs from a pin
   (15 on 28.11). Train runner jobs before that install may show these differences; expected.

## 6. Open points

1. All rows are in. Frozen at 29.11 14:00 (lead): 2.57 rows + review 3 / 4 / 5 rows + GATE-RUN1-FIX; everything open goes to 2.58.
2. UI rebuilt (section 3.3); the gate is the lead's (install steps in section 5 first).
3. RELEASE-2560-TRAIN closed (DONE, v2.56.0 = 6ea807b2e) at the lead's answer (Q1 a); management only.
