# GATE-RUN1-FIX-2571 - the failures of the 2.57 full gate, run 1

Gate: `release/2570-train @ 831da0898` (full tier, FAIL: 17 test items = 15 real failures + 2 more rows of the same causes).
Base: the newest `origin/release/2570-train` (started at `36e627aa4`, rebased onto `ec260ba93`). Branch `pilot/GATE-RUN1-FIX-2571`.
Physical guards: none loosened. The door / alarm / lock rules are unchanged; one check became stricter in a test (VD2-01 asserted).

## Failures, causes, changes

| # | failure | cause | change |
|---|---------|-------|--------|
| 1 | `home-simple-2420.spec.ts:253` scene toast | the train's scene run (RELEASE-2570-TRAIN, FIX-FE2-2570 rule) says "the request was sent" (202 = accepted, the devices' outcome not read back); the spec still expected "סצנת ערב הופעלה" | the train fixed the spec itself meanwhile (RELEASE-2570-TRAIN); on the rebase this branch keeps the train's version (product unchanged) |
| 2 | `unit-i18n-api-2442.spec.ts:181` (3 projects) | `api/device-key-prompt.ts` (FIX-PHONEKEY-2570) took `tr` from `msg/mfa`, not from an api table | it reads `msg/api-system`; its 10 own words moved there from `msg/mfa`, the 6 action words shared with the step-up / push dialogs are in both tables (same English) |
| 3 | `unit-uxfix-rtl.spec.ts:60` (3 projects) | two new Hebrew texts (phone keys: `sw-device-keys`, `sw-factor-policy-admin`, and their keys in the English table) used the forward U+203A separator | the approved left-pointing U+2039 (`CRUMB_SEP`); the English values keep their own separator |
| 4 | `evidence-nvr-cameras-batch.spec.ts:627` row >= 44 px | not an overflow: the row was measured while the dialog was still landing from `scale(0.96)` (`sw-dialog` `@starting-style`): 42.24 = 0.96 x 44 | the spec waits for the landing (`tests/helpers/settle.ts`, as GATE-FIX-2270 for the dropdown) before the 44 px check; the check itself is unchanged |
| 5 | backend shard 5: no pytest summary | see "Shard 5" below | see below |
| 6 | `test_get_routes_read_conn.py` x5 wall GET routes | SA2-04 (FIX-SECURITY2-2570) audits the wall refusal (`routers/wall._wall_user` -> `rbac.audited_refusal` -> `audit.audit`); on the read connection that row already goes through `db.write_aside`. The fixture's bootstrap administrator holds no `wall.view`, so each route writes that one row aside, which waits for the held lock by design | the five routes join `WRITES_ASIDE_HERE` with the reason (checked without a held lock; still no write request connection). Every other `audited_refusal` of a GET route goes through the same `audit()` path; presence's device-token refusal opens its own short labelled write transaction (not a request connection) |
| 7 | `test_fake_doorwin_closed_rule_sr1.py::test_ha_lock_service_sites_are_pinned` | CD2-02 (FIX-AUTOMATION-2570) `automation_ops.SCENE_STEP_UP` names `lock.unlock` as a key of the step-up guard table | pinned with its reason (reviewed: a guard key that adds a check, never a call) |
| 8 | `test_service_identity_extended.py::test_doors_and_scripts_through_device_control_need_the_switch_and_the_users_permission` | VD2-01 (FIX-AUTOMATION-2570): the fixture's `scene.evening` has no readable members, so it is now refused fail-closed for the operator before the service-identity rules are reached | the test first asserts that refusal (403, `scene_members_unknown`, nothing sent), then gives the scene a known everyday member (the lobby light) and checks the switch + permission rules exactly as before |
| 9 | `test_wkr5_295_writer.py::test_window_1_crash_before_the_send_...` | the test's `Crash` was an `Exception`; WA2-04 (FIX-WISKEY2-2570) now settles an unexpected Exception at the send marker as `not_sent` in-process, so the stand-in no longer "died" | `Crash` is a `BaseException`, as a dying process is; the outcome asserted is unchanged: not sent, nothing left, recovered by the next process |

## Shard 5

- Cause: not a test. At 23:27:42 UTC the kernel's OOM killer killed the shard 5 pytest process (anon RSS 2.4 GB). It was the largest
  of the six shards at that moment (2.40 / 1.79 / 1.77 / 1.43 / 1.25 / 1.16 GB, about 9.8 GB together on a 15 GB runner), and the
  runner had been out of memory since 23:15 (63 OOM kills during the gate, mostly Playwright's chrome; the gate's own minimum was
  546 MB available). The log stops mid-line, at about 67 % of the file list.
- Replay: the shard's 199 files in the gate's order, in one process with the gate's flags, alone on the runner, at 06f98b8dd: it ran
  to the end in 56:59 with a maximum RSS of 2.76 GB. The resident memory at each file start shows the high-water steps:
  `test_error_contract_inventory_2490.py` +825 MB, `test_request_strict_f123_2520.py` +505 MB, `test_doorwin2_calendar.py` +493 MB,
  `test_accessreq_293.py` +222 MB, `test_alarm.py` +211 MB. None of these files changed in 2.57, and none of them caches anything
  between tests. The growth is the process's high-water mark, not a leak this row can fix.
- The replay found one real failure that the crash had hidden (the file is in shard 5):
  `test_service_identity.py::test_local_user_cannot_run_a_script_or_a_scene_through_device_control`. It has the same VD2-01 cause
  as failure 8 and gets the same treatment.
- The replay's other reds: 16 errors and 1 failure because the runner's disk filled for a moment ("database or disk is full",
  "could not create numbered dir"), plus `test_release_check.py::test_repository_is_release_consistent`. All of them run again
  alone in run 2.
- Recommendation for the gate (not this row's files): put the three heaviest files in a process of their own, or cap the
  shards' RSS with fewer shards or Playwright slots, and admit no slot-B job while a full gate runs.

## Tests (runner, one file per process, Playwright --workers=2)

Run 1 (`~/work/p2571_g1_job.sh`). BEFORE at the train head `36e627aa4`, where every failure reproduces:
- backend: `test_get_routes_read_conn -k wall` 5 failed / 10 passed; `test_fake_doorwin_closed_rule_sr1` 1 failed / 4 passed;
  `test_service_identity_extended -k test_doors_and_scripts...` 1 failed; `test_wkr5_295_writer -k window_1` 1 failed
- frontend (vite build, preview + dev): `unit-i18n-api-2442` + `unit-uxfix-rtl` (the two tests, desktop / tablet / mobile) 6 failed;
  `home-simple-2420 -g "scene just run"` 1 failed; `evidence-nvr-cameras-batch -g "every dialog fits"` 1 failed

AFTER at `06f98b8dd` (the first fix commit):
- backend: test_get_routes_read_conn 744 passed; test_fake_doorwin_closed_rule_sr1 5 passed; test_service_identity_extended 89 passed;
  test_service_identity_remote_kill 13 passed; test_wkr5_295_writer 11 passed; test_fix_wiskey2_2570 18 passed;
  test_audited_refusals_sa2_04 11 passed; test_fix_automation_2570 26 passed; test_fix_automation2_2570 14 passed;
  test_service_identity 1 failed / 46 passed (the hidden shard 5 failure, fixed in the second commit)
- tsc app 0 errors; typecheck (tests + scripts) 0 errors; eslint on the changed files 0 errors (2 "file ignored" warnings for spec files)
- Playwright: unit-i18n-api-2442 + unit-uxfix-rtl + unit-fix-phonekey-2570 + unit-release-2570-home-scene (3 projects) 171 passed;
  home-simple-2420 (desktop) 22 passed; evidence-nvr-cameras-batch (desktop) 22 passed; evidence-fix-phonekey-2570 (desktop + mobile)
  14 passed, 2 skipped
- shard 5 replay: see above

Run 2 (`~/work/p2571_g1_rerun.sh`) at the rebased head `6db3cc840` (train `ec260ba93`):
- backend: test_service_identity 47 passed (failed before, in the shard 5 replay at 06f98b8dd); test_service_identity_extended 89 passed;
  test_fake_doorwin_closed_rule_sr1 5 passed; test_wkr5_295_writer 11 passed; test_audited_refusals_sa2_04 11 passed;
  test_get_routes_read_conn 744 passed. The files the replay lost to the full disk, each alone: test_secfix_restore_fk_2520 8,
  test_secfix_restore_validate_2520 9, test_secfix_daily_backup_2520 6, test_offline_field_295 23, test_passkey_only 10,
  test_plan_package 19 passed
- Playwright: unit-i18n-api-2442 + unit-uxfix-rtl + unit-fix-phonekey-2570 (3 projects) 156 passed; home-simple-2420 (desktop) 22 passed;
  evidence-nvr-cameras-batch (desktop) 22 passed
- `test_release_check.py::test_repository_is_release_consistent`: 1 failed on the TRAIN HEAD `ec260ba93` too, with the same three
  reds of `scripts/release_check.py`. None of them is from this row: (1) www/build-stamp.json does not match the sources (the train
  rebuilds www); (2) the design ratchet is up in screens/security-alarm.ts (+4 px literals) and screens/geometry-rollback.ts (+1 native
  dialog), files of other rows; (3) there is no v2.57.0 tag yet (expected until the owner approves).

NOT_RUN: the full backend suite and the full Playwright suite (the gate's --after run covers them); pixel baselines (no look changed).
