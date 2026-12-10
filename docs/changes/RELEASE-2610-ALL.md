# RELEASE-2610-ALL - 2.61.0, the combined release on top of 2.60.0

Assembled on the PC. Branch `release/2610-all`, worktree `C:\cloude\smplwise-2610all` (`frontend\node_modules` is a junction to
`C:\cloude\smplwise-2590all\frontend\node_modules`, removed only with `cmd /c rmdir`), cut from `origin/release/2600-all` @ `fe94199fc`
(the 2.60.0 line; `v2.60.0` is tagged from it, not yet at assembly time). No runner job (the runner is busy with the WisKey runs),
Playwright `--workers=1`, pytest one file group at a time. No version bump (the tree reads 2.60.0), no tag, `main` untouched, no install,
no site / device contact, no APK committed. If `release/2600-all` moves again before the 2.61 gate, merge it once more (rerere off).

## 1. Contents per row

| # | row | head | what |
|---|---|---|---|
| 1 | `ENTRY-DIET-2610` | `ff93ee1d8` | The settings chrome (navigation column with its index and search, the bridge-key notice line) and the ticket dictionaries leave the entry chunk: `shell/settings-chrome.ts` is one on-demand chunk loaded by `shell/settings-chrome-lazy.ts` with a failed state ("רענן את הדף"); `tickets/ticket-id.ts` split out of `tickets/model.ts`; `lazy-tags-check.mjs` NOT_IN_ENTRY guards. About 28 KB gzip off the entry |
| 2 | `SETTINGS-NAV-ROOM-2610` | `996ebb7df` | The 19-row "מערכת ותשתית" settings group is split: a new group "תחזוקה ואבחון" (`id: 'maintenance'`, icon `wrench`) with health and jobs, live log, health reporting, backup and restore, updates, setup wizard, installation readiness, support, all screens; "ערוץ ההודעות" moves to "התראות ואוטומציה". Same rows and addresses; the longest group is 9 rows; `layout-settings-nav-fit-402` gains a headroom test |
| 3 | `ANDROID-STAGE-2610` (with `ANDROID-211` @ `e840e540e`) | `737bee3c4` | The Android app 2.1.1 source (`mobile/android-shell/`: the phone key kept until the server confirms the new one, versionCode bump, new release key) and the sign-in page note for 2.1.1 and later: "חתימה חדשה: בטלפון עם האפליקציה הישנה יש להסיר אותה לפני ההתקנה." (`android-download.ts`, `needsReinstallNote`). The APK is staged by `scripts/stage_apk.py` at release time; `.gitignore` covers `*.apk`, `*.jks`, `*.keystore`, `smplwise_vms/downloads/*` |
| 4 | `AKUVOX-READONLY-2610` | `b1b13e708` | An installed Akuvox station is read only at every write / physical chokepoint (door, call, talk / listen, announcements, people, cards, PIN, schedules, bulk, grants), refused 409 `intercom_station_read_only` and audited; the grant worker re-checks stations before it sends anything (`go` / `wait` / `deny`, fails closed); the event catalog v1 r2 mapping; the system administrator's switch `access.akuvox_writes_allowed` (default `off`, never exported, `off` after every restore, cached with invalidation); review rounds 1-3 included |
| 5 | `REGISTRY-2590-2610` | `d17f6020b` | Registry rows: the 2.59 rows (released), the 2.60 train rows, the 2.61 / tooling rows; gate evidence for the 2.59 rows; `management/tasks.json`, `requirements.json`, `test_catalog.json`, task cards and views |

Migrations: one, `0231_access_grant_hold_reason.sql` (AKUVOX-READONLY-2610: `access_grants.hold_reason`, `access_grants.held_since`).
It is the only 0231 on the result (no other row or branch in the train adds a migration; `release_check.py` "migrations contiguous: 231
files, last 0231_access_grant_hold_reason.sql", "downgrade-safe since v2.59.0: 1 added, 1 backward-compatible"). The file's
"PROVISIONAL number" note stays true; no renumbering was needed.

New stored keys: settings `access.akuvox_writes_allowed`, `access.station_providers_known`, `access.station_caps_offered`. No new route
(`scripts/api_inventory.py` on the merged tree: 1991 routes, `contracts/API_INVENTORY.md` unchanged).

## 2. Merge log

`git -c rerere.enabled=false merge --no-ff -F <msgfile>`, one merge commit each, message
`merge: RELEASE-2610-ALL - <branch> (<sha>)`. Each merge's second parent checked equal to the row head.

| # | merged | merge commit | conflicts |
|---|---|---|---|
| 1 | `origin/pilot/ENTRY-DIET-2610` @ `ff93ee1d8` | `d7532952e` | none (`shell/sw-app.ts` auto-merged) |
| 2 | `origin/pilot/SETTINGS-NAV-ROOM-2610` @ `996ebb7df` | `28ee2b020` | none, see 3.1 |
| 3 | `origin/pilot/ANDROID-STAGE-2610` @ `737bee3c4` | `0c05c2698` | none |
| 4 | `origin/pilot/AKUVOX-READONLY-2610` @ `b1b13e708` | `a12ba6421` | none |
| 5 | `origin/chore/REGISTRY-2590-2610` @ `d17f6020b` | `50d6bb587` | none (`tasks.json` merged cleanly; every row of both sides kept, 886 tasks) |

Registry commits after the merges:

| commit | what |
|---|---|
| `fd8aace2e` | `python scripts/project_status.py --write` after the registry merge (PASS, 886 tasks, 1000 requirements; only the `Generated:` line of `STATUS.md` changed) |
| `70d8a56bb` | 2.61 rows: new task + requirement + catalog test (NOT_RUN) for `ENTRY-DIET-2610`, `SETTINGS-NAV-ROOM-2610`, `ANDROID-STAGE-2610`, `RELEASE-2610-ALL`. `AKUVOX-READONLY-2610` and `ANDROID-211` were already registered by REGISTRY-2590-2610: commit and evidence now name the merged heads (`b1b13e708`, `e840e540e`); `ANDROID-211` BLOCKED -> REVIEW (its blocker "waiting for the new release signing key" is resolved: `docs/changes/ANDROID-211.md` records the signed 2.1.1 release APK). Regenerated: PASS, 890 tasks, 1004 requirements |

## 3. Conflicts and resolutions

No textual conflict in any of the five merges.

### 3.1 ENTRY-DIET-2610 x SETTINGS-NAV-ROOM-2610 (semantic check)

ENTRY-DIET moved the settings navigation into the lazy chunk `shell/settings-chrome.ts` (`import '../screens/system-nav'`), loaded only by
`shell/settings-chrome-lazy.ts`; SETTINGS-NAV-ROOM changed `screens/system-index.ts` (the new group) and a comment in
`screens/system-nav.ts`. The files do not overlap, so git merged them without a conflict; both hold on the result:
- the nav is still lazy: `system-index.ts` is imported only by `system-nav.ts`, which is imported only by `settings-chrome.ts`;
  `lazy-tags-check.mjs` (NOT_IN_ENTRY lists `shell/settings-chrome.ts`, `screens/system-nav.ts`, `screens/system-index.ts`) and
  `unit-entry-diet-2610` pass on the merged tree (section 4);
- the new grouping is in the chunk: `unit-settings-index` and `layout-settings-nav-fit-402` (fit + headroom) pass (section 4).

## 4. PC results

Windows PC, Python 3.12 (`C:\cloude\smplwisebms\.venv` for pytest, `%LOCALAPPDATA%\Programs\Python\Python312` for the scripts),
Node 24.21.0. All real runs at `70d8a56bb` (the merged tree with the registry rows; the CHANGELOG / this note change no code). Exit codes
were checked per step. pytest with `SW_WIRE_STRICT=1`, run from `smplwise_vms/backend`, one process per group (counts from the
progress line and `--collect-only`; `addopts = -q` plus `-q` prints no summary line).

| check | command | result |
|---|---|---|
| pytest A: Akuvox + station caps | `pytest tests/test_akuvox_readonly*.py tests/test_station_caps*.py` (9 files) | exit 0, 203 passed |
| pytest B: security, app download, settings audit order, backup | `pytest tests/test_security.py tests/test_app_download.py tests/test_settings_patch_audit_order.py tests/test_backup*.py` | exit 0, 134 passed, 2 skipped |
| pytest C: i18n errors, no IP literals, singletons, migrations | `pytest tests/test_i18n_errors_en_2520.py tests/test_no_ip_literals.py tests/test_singletons_registered.py tests/test_migrations*.py` | exit 0, 21 passed |
| release check tests (after the DRAFT changelog) | `pytest tests/test_release_check.py tests/test_release_notes_marker.py` | exit 1: 10 passed, 1 failed - `test_repository_is_release_consistent`, the two expected required checks below |
| release check | `python scripts/release_check.py` | exit 1, expected before the 2.61 release step: FAIL "shipped UI bundle built from these sources" (www is 2.60.0's build from `ddddc7432`) and FAIL "git tag for this version" (`v2.60.0` not yet). ok: one version everywhere (CHANGELOG head 2.60.0, the DRAFT skipped), migrations contiguous (last 0231), downgrade-safe since v2.59.0, no APK / signing key tracked, design ratchet |
| API inventory | `scripts/api_inventory.py` (venv python) | 1991 routes, no diff |
| app types | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| tests + scripts types | `npm run typecheck` | exit 0 |
| lint | `npm run lint` | exit 0 |
| lazy tags | `node scripts/lazy-tags-check.mjs` | OK (eager 367, NOT_IN_ENTRY 46) |
| unused exports | `node scripts/unused-exports.mjs --enforce` | OK (unreferenced 46, file-local 52 = baseline) |
| design ratchet | `python scripts/design_ratchet.py` | exit 0, no count above the baseline (color 1984, px 25508 < 25509, undefined-token 0, native-dialog 3, native-select 263, native-table 58, hand-switch 160, scroll-container 13); baseline not lowered |
| i18n (frontend) | `node scripts/i18n_missing_keys.mjs --ratchet` | exit 0, hard-coded 0 -> 0, gap 4, placeholder 1, kept 873 (`EN_RATCHET.json` rewritten byte-identical) |
| i18n (backend) | `python scripts/i18n_backend_errors.py` | exit 0, 0 without English |
| production build | `npx vite build` | exit 0 |
| **entry budget** | `node scripts/bundle-budget.mjs --dir dist --enforce` | **OK: entry 642,527 B gzip** (27,473 under 670,000; raw 2,207,988 B). ENTRY-DIET-2610 alone measured 641,918 B; the merged rows add about 0.6 KB |
| unit + i18n specs | `npx playwright test -c playwright.unit.config.ts <17 specs> --workers=1`: unit-settings-index, unit-entry-diet-2610, unit-akuvox-readonly-2610, unit-station-caps-2600, unit-station-caps-setting-2600, unit-android-download, unit-i18n-* (11 specs: api-2442, arru-completeness-2550, cal-elec-completeness, cal-elec-lint, core, en-ratchet-2490, home, lang-packs-2443, locale, map-wizard-2441, plan-view-2443) | exit 0, 163 passed, 2 skipped (the two "shots" tests of unit-station-caps-setting-2600: `SW_SHOTS_DIR` not set) |
| layout + evidence (preview build of this tree, own port) | `SW_BASE_URL=http://127.0.0.1:4296/ npx playwright test tests/layout-settings-nav-fit-402.spec.ts tests/evidence-entry-diet-2610.spec.ts --workers=1` | exit 0, 13 passed, 14 skipped: evidence-entry-diet-2610 2 x desktop / tablet / mobile = 6 passed; layout-settings-nav-fit-402 7 passed on desktop (fit + headroom at 1440x900, 1366x768, 1280x800; group header button), 14 skipped on tablet / mobile by the spec's own `test.skip` (a desktop-width behaviour). The preview's `/api` proxy errors (no backend on :8099) are the usual demo-mode noise |

## 5. NOT_RUN

- The runner: the release gate, the full backend suite, the full Playwright suite, pixel baselines (the runner is busy with the WisKey
  runs; nothing was started there).
- The full node unit lane (only the specs listed in section 4), the full layout / evidence suites, and the row evidence specs
  `evidence-akuvox-readonly-2610.spec.ts` and `evidence-android-download.spec.ts`.
- The page-mode unit specs (`SW_UNIT_PAGES=1`); none of the listed unit specs is a page spec.
- The Android Gradle build and unit tests on this branch (the row notes record them on `pilot/ANDROID-211`); a real phone (download,
  uninstall the old app, install 2.1.1, register a phone key).
- No device, WisKey, Akuvox station, lab or site contact; nothing installed.
- Release preparation: version bump to 2.61.0, DRAFT mark removed, UI rebuild into `smplwise_vms/www`, APK staging, tag - all for the
  release step after the owner's approval.

## 6. DRAFT changelog

`smplwise_vms/CHANGELOG.md` has a "2.61.0 (pilot) - DRAFT (RELEASE-2610-ALL; final text at release)" section above 2.60.0 in the 2.60.0
style (bilingual summary, Improved, API change, Install): the Akuvox read-only safety and its switch, the Android 2.1.1 app with its new
signature, the settings column regrouping, the faster first load. `release_check.py` skips a DRAFT heading, so the head stays 2.60.0.
At release preparation: bump to 2.61.0, remove the DRAFT mark, rebuild the UI, stage the 2.1.1 APK (`scripts/stage_apk.py`), regenerate
the API inventory.

## 7. 2.60 merge and version (PC, 09-10.12)

Rows merged after section 1 (already on the branch before this step): `ANDROID-DEFAULT-URL-2610` @ `1f71b3c42` (with `ANDROID-212` @
`6a9df2ff7`), merge `14a6288db`; `FOLLOWUPS-2610` @ `58a4f1537`, merge `24d0db566`.

| commit | what |
|---|---|
| `e0a4d4554` | merge of `v2.60.0` (`dbb0bdb34`: `1ff517684` rebuilt www, `4f5fd31b0` spec settle + ChunkLoader baseline entry, `dbb0bdb34` docs). **No conflict** (www, CHANGELOG and `gates-baseline.json` merged cleanly; CHANGELOG keeps 2.61.0 above 2.60.0). www is still the 2.60.0 build until the runner rebuild |
| `87236a0be` | `ChunkLoader` was already file-private on this branch (`interface ChunkLoader`, ENTRY-DIET-2610), so only the stale `src/components/chunk-loader.ts#ChunkLoader` fileLocal entry goes; `unused-exports --enforce` OK (file-local 52 = baseline 52) |
| `23e1d4ab1` | version 2.61.0: `config.yaml`, Dockerfile label, `__version__`; `contracts/API_INVENTORY.md` regenerated (1991 routes, version line only); CHANGELOG: DRAFT mark removed, heading dated 2026-12-10, FOLLOWUPS-2610 lines added (Improved, a new Fixed group, API change) |
| `1fcb98283` | registry: `ANDROID-212`, `ANDROID-DEFAULT-URL-2610`, `FOLLOWUPS-2610` registered (REVIEW; acceptance tests NOT_RUN as catalog records); `RELEASE-2600-ALL` DONE at `dbb0bdb34` (AT PASS from gate 2600r2); views regenerated |
| `3254fcb1f` | i18n fix: FOLLOWUPS-2610's scene-card line `פותח מנעול של עמדה בקריאה בלבד – לא יופעל` is read through `msg/automation` (`screens/scenes-panel.ts`) but its English was only in `msg/api-automation`; `unit-i18n-en-ratchet-2490` failed on the merged tree. The en pack of `msg/automation` gets the same English |
| `7bbb70cd8` | merge of `origin/pilot/ANDROID-OFFER-SWITCH-2610` @ `82441db68` (switch `app.android_offer`, owner decision 09.12). **No conflict** (CHANGELOG auto-merged into the 2.61.0 Improved group) |
| `b72030bf2` | CHANGELOG API change lines for the switch (`{"android": null}`, bundled route 404, `android_download.source` `off`, stored key `app.android_offer`) |
| `aafd075e0` | registry: `ANDROID-OFFER-SWITCH-2610` registered (REVIEW); views regenerated (894 tasks, 1008 requirements) |

### 7.1 PC results (Node 24.21.0, venv `C:\cloude\smplwisebms\.venv`, `SW_WIRE_STRICT=1` for pytest)

Run twice: at `3254fcb1f`-equivalent (before the offer switch; the i18n spec failure there led to `3254fcb1f`) and after the offer-switch
merge at `aafd075e0`. The table gives the final run.

| check | result |
|---|---|
| `tsc --noEmit` app / tests / scripts | exit 0 each |
| `npm run lint` | exit 0 |
| `lazy-tags-check.mjs` | OK (2101 files, notInEntry 46) |
| `unused-exports.mjs --enforce` | OK, no export outside the baseline |
| `gen_wire_types.py --check` | exit 0 |
| `design_ratchet.py` | no count above the baseline (px-literal 25508 vs 25509; baseline not lowered) |
| `i18n_missing_keys.mjs --ratchet` | exit 0, `EN_RATCHET.json` unchanged (gap keys 4) |
| `i18n_backend_errors.py` | without English: 0 |
| node unit (`playwright.unit.config.ts`): unit-android-offer-switch-2610, unit-android-download, unit-i18n-en-ratchet-2490, unit-i18n-arru-completeness-2550, unit-i18n-lang-packs-2443, unit-i18n-core, unit-followups-2610, unit-settings-index | 77 passed, exit 0 |
| `vite build` + `bundle-budget.mjs --dir dist --enforce` | OK: **entry 642,907 B gzip** (limit 670,000) |
| pytest first run (Akuvox x8, station caps, app_download, stage_apk, followups_2610, settings x4, wire drift + ratchet, no_ip_literals, migrations x8, i18n errors x2, version, release notes) | 421 passed, 2 skipped, exit 0 |
| pytest after the offer switch (app_download, stage_apk, settings x4, wire drift + ratchet, no_ip_literals, i18n errors x2, version, release notes, followups_2610, akuvox review) | 201 passed, 2 skipped, exit 0 |
| release-consistency tests (release_check, release_check_green_2560, build_stamp_2540, bundle_version_2520) | 31 passed, 2 failed (exit 1), both the expected "shipped UI is the 2.60.0 build" rows: `test_repository_is_release_consistent` (`release_check.py`: [FAIL] only on `www/arx-sw.js` arx-shell-2.60.0 and `www/build-stamp.json` 2.60.0, plus the tag not created yet) and `test_run_checks_reports_the_bundle_row_on_this_tree`. Cleared by the runner rebuild |
| `wire_ratchet.py` | 897 = baseline |
| `lint_spec_waits.py --new-since v2.60.0` | 0 findings in 6 files (5 before the offer switch); `--all`: 109 old findings, **0** in the 14 specs changed since v2.60.0 |

NOT_RUN on the PC: the runner (build:addon, pixel lane, the gate), the full backend suite, Playwright evidence / layout / pixel suites.

## 8. Runner: rebuild, pixel baselines, gate (10.12)

- `~/gate_clean.sh` first (skipped after the 2.60 gate): removed `gate-release-2600-all`, 3.2 GB freed, 110 GB free.
- **Rebuild** (`~/work/r2610b.sh`, detached worktree of `aafd075e0`): `npm run build:addon` rc 0, 398 source maps archived to
  `~/smplwise-results/sourcemaps/2.61.0` (none shipped), build stamp 2230 input files (sha256 e6837723bde1, version 2.61.0); entry
  642,859 B gzip (www, `--enforce` OK); `release_check.py` "ready for the owner's approval", the only FAIL the v2.61.0 tag. The www
  patch (18,796,556 B, sha256 b493aa617b42) applied on the PC: `056dcc89d` "release: 2.61.0 - rebuilt UI at aafd075e0". Trees
  equal: www `dfb6affc660c`, www-public `f2ad708f558a`, and after the push `origin/release/2610-all^{tree}` = `0411d02eb` on both
  sides. PC `release_check.py` at `056dcc89d`: ready (build stamp matches the PC sources), only the tag pending.
- **Pixel lane** (`-g pixel-stable`, desktop + mobile, workers 3, dist of `aafd075e0`):
  - first run on the runner's LAN address by mistake (2.60 used 127.0.0.1): not a secure context, so no WebAuthn and no
    microphone - 50 failed, among them false ones (`pixel-home-account-2530` "this browser does not support passkeys",
    `pixel-wiskey-station-media` / `pixel-wiskey-talk-dial-2382` "microphone only on a secure connection", 4 talk-state attribute
    failures). Not refreshed.
  - re-run on 127.0.0.1 (`~/work/r2610p.sh`): 663 tests, 542 passed, 89 skipped, **32 failed** - every one a desktop settings shot
    whose diff lies inside the settings column (x 1061-1316 of 1366 / 1440): the new group row "תחזוקה ואבחון", and with a group
    open the system group's rows moving into it (calendars behaviour tab, audit30c settings, onboarding row, Support).
  - refresh (`~/work/r2610u.sh`, `--update-snapshots=changed`, the 14 spec files only): 45 baselines (the 32 failing tests and
    the later shots of the same tests). Each old / new pair compared on the PC: all differences inside the column except
    `accordion-display-1366` (anti-aliasing at two card corners next to the new row) and `wkstatus-classic-refused` (a scrolled shot;
    the taller column shifts). Re-run without `-u`: 112 passed, 10 skipped. Committed as `37b986ac9`; the 45 blobs equal the
    runner's files. Diffs kept in `private-evidence/release-2610-pixel/`.
  - The Akuvox switch row, the settings Android "older version" line and the acceptance read-only line appear in no pixel shot of
    these fixtures (`lv-empty` / `lv-run-all` changed only in the column); nothing else moved.
- **Gate**: the `--after gate_release-2600-all_1ff517684.json` dry-run refused the anchor ("no full run and no green nightly behind
  the head within 20 commits / 36 h / 40 product files"), so the FULL tier: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=6
  ~/gate2/release_gate2.sh release/2610-all --full` at `37b986ac9`, started 23:03 runner time, limit 300 min, estimate 164-194 min.
  Log `~/smplwise-results/gate2_2610_run2610r1.log`, reports `gate_release-2610-all_37b986ac9.{json,md,gate2.md}`.

## 9. Gate run 2610r1 (full tier at `37b986ac9`) and its fix (10.12)

**Verdict: FAIL** (engine `fail`, tier L, 160 min 57 s, 23:02-01:43 runner time; report
`~/smplwise-results/gate_release-2610-all_37b986ac9.{md,json,gate2.md}`). Hard failures 0; frontend, pixel (526 passed), visual (72
passed), dev, fixture and preview lanes: 0 failures. **5 backend tests failed twice** (in the run and again alone). **Flaky: 47**
(failed once, passed alone): 39 backend (`test_wiskey_pkg_2590` 21, `test_wiskey_feed_2600` 10, `test_util3_replace_2571` 2, `test_wiskey_feed_ssrf_2600` 2, one each in `test_tickets_public_server`, `test_tickets_monitor`, `test_provision_sec2590`, `test_gate_speed`) and 8 preview specs. Backend 48,272 passed.

All five come from AKUVOX-READONLY-2610 (row 4). None is a product defect: the code keeps every safety property the old tests pinned;
four tests pinned an object identity the approved read-only design deliberately changed, and one list missed the row's new scanners.

| # | test | cause | decision and fix |
|---|---|---|---|
| 1 | `test_door_engine_live_2310::test_install_makes_the_live_engine_the_process_engine_and_uninstall_restores` | `door_windows_engine.emergency_engine()` now hands every emergency engine out inside `ReadOnlyEmergency` (review finding 5: the per-door send refuses a read-only station). `emergency_engine(None) is eng` compared the guard with the live engine | **Test updated, intent kept.** The installed engine is asserted to be the one INSIDE the guard (`_inner is eng`, the guard asserted present); installing twice keeps the one engine; added: with no read-only station known the guard passes `apply` / `release` through unchanged to the live engine (fake join, the v2 engine receives both calls) and passes `simulated`, `lock_supported`, `open_supported`, `new_request_per_attempt` through (`door_emergency.v2_new_attempts` still true); after `uninstall` the factory **is** the original `_emergency_engine` again (stronger than before) and the engine inside the guard is `WiskeyEmergencyEngine` |
| 2 | `test_door_engine_live_2310::test_nothing_is_installed_when_the_emergency_flag_is_off_or_the_permit_is_missing` | Same wrapper. The safety assertions held (`install()` returned None with the flag off and with the permit missing); only the final `isinstance(emergency_engine(None), WiskeyEmergencyEngine)` met the guard | **Test updated, intent kept.** Both `install() is None` assertions unchanged; added: `_INSTALLED` stays None and the factory is still the original (nothing was replaced); the engine inside the guard is `WiskeyEmergencyEngine` |
| 3 | `test_wkcap_295::test_the_door_emergency_dispatcher_and_its_constants_are_not_changed_by_this_branch` | Same wrapper: `emergency_engine(None) is eng` after `wiskey_emergency_direct.install(eng)`. The constants line passed (`DW09_OPEN_RETRY_AFTER_UNKNOWN is False`, `LIVE_ENGINE_BUILT is False`) - neither constant changed | **Test updated, intent kept.** The constants assertion is unchanged; the installed Direct engine is the one inside `ReadOnlyEmergency`; added: an OPEN through the guard reaches the Direct engine unchanged (its own `refused relay_map_missing`, nothing sent, no intent row) |
| 4 | `test_wiskey_owner26_callers_297::test_the_live_program_engine_delegates_to_the_native_commands_through_the_installed_join` | `window_engine()` wraps every engine that may send in `ReadOnlyWindows` (only the tier-D `PreparedEngine` is handed out bare) | **Test updated, intent kept.** The program engine inside the guard is `WiskeyProgramEngine` (`tier` "program" passes through); added: a read through the guard reaches the same native `technical_program_list` command over the installed join. The permit refusal above it is unchanged |
| 5 | `test_gate_always_run::test_every_package_scanner_is_listed_or_reviewed` | AKUVOX-READONLY-2610 added three tests that walk `services/` / `routers/` (AST ratchets): `test_akuvox_readonly_ratchet_2610.py`, `test_akuvox_readonly_round2_2610.py` (M4), `test_akuvox_readonly_round3_2610.py` (L4 / L6). Not FOLLOWUPS-2610 | **List updated** (`tests/gate_always_run.json`, `backend`): all three really walk the package, so they run in every gate from now on |

No product code changed: `door_windows_engine.py`, `door_engine_live.py`, `door_emergency.py`, `wiskey_emergency_direct.py` and
`akuvox_readonly.py` are as reviewed. The guard's refusals themselves (an Akuvox station refused `station_read_only`, nothing sent; a
hold-open release allowed as a removal; a lock-secure release refused) stay covered by `test_akuvox_readonly_review_2610` and the round
2 / 3 suites.

Why the row's own checks missed them: AKUVOX-READONLY-2610 ran its Akuvox groups and a named list of emergency / door-window suites
(its section 7: `test_door_emergency`, `test_capemergency*`, `test_wkr5_295_emergency`, ...), but not the older suites that pin the
engine factories' identity (`test_door_engine_live_2310`, `test_wkcap_295`, `test_wiskey_owner26_callers_297`), and not
`test_gate_always_run`. The PC sweep below is grep-driven instead of hand-picked.

### 9.1 PC results (venv `C:\cloude\smplwisebms\.venv`, `SW_WIRE_STRICT=1`)

| run | command | result |
|---|---|---|
| the 5 failures, before the fix | `pytest tests/test_door_engine_live_2310.py tests/test_wkcap_295.py::<constants test> tests/test_wiskey_owner26_callers_297.py::<program engine test> tests/test_gate_always_run.py` | exit 1: the same 5 failed (reproduced on the PC) |
| the four changed files, after | `pytest tests/test_door_engine_live_2310.py tests/test_wkcap_295.py tests/test_wiskey_owner26_callers_297.py tests/test_gate_always_run.py` | exit 0, 104 passed |
| grep-driven sweep: every backend test naming `door_windows_engine`, `door_engine_live`, `emergency_engine`, `WiskeyProgramEngine`, `door_dispatch` or `akuvox` (42 files) + `test_gate_always_run.py` | three pytest processes, 15 / 14 / 14 files | 912 passed, 3 xfailed, **1 failed**: `test_owner30_doors.py::test_absolute_budget_clamps_rpc_and_removes_sync_margin` (asserts every RPC of a 0.12 s budget scope gets a remaining time > 0) |
| that one again, alone | same test, 3 runs | 1 passed, 2 failed (11 s per run: the scope's 0.12 s is spent before the first call on this PC). Not caused by this change or by 2.61: neither the test, `wiskey_capture_direct.py` nor `wiskey_call_budget.py` changed since before 2.60, and it passed in gate run 2610r1 on the runner. Recorded as a PC timing sensitivity, not fixed here |
| Hikvision regression probes of the Akuvox review round 3 (`test_r3_c*`, C1-C10 with their parametrisations) | `private/planning/akuvox_2610_probes/test_review_akx_round3.py -k test_r3_c` on a `git archive` copy of `36ea26d3f` (the probe file is never committed) | exit 0, **26 passed** |

The sweep files: test_akuvox_readonly_2610, _grants_worker_2610, _ratchet_2610, _review_2610, _round2_2610, _round3_2610,
_round3_handoff_2610, _writes_2610, test_audited_refusals_sa2_04, test_capemergency2_295, test_capemergency_295, test_door_emergency,
test_door_emergency_retry_open_295, test_door_emergency_roles_emrole_295, test_door_engine_live_2310, test_doorwin2_review2,
test_doorwin_api, test_doorwin_watch, test_doorwrite_297, test_f3a_doorwin_dw03_295, test_f3a_doorwin_dw05_295,
test_fake_doorwin_closed_rule_sr1, test_fix_wa3_2572, test_fix_wiskey2_2570, test_followups_2610, test_owner30_doors,
test_settings_patch_audit_order, test_smallfix_safety_2580, test_smallfixa_wiskey_switches_295, test_splitswitch2_297,
test_splitswitch_297, test_t06_admission_295, test_t06_work_states_297, test_wiskey_join_live_2382, test_wiskey_nofallback_2520,
test_wiskey_owner26_callers_297, test_wiskey_pkg_2590, test_wiskey_rc4_deadline_2310, test_wkcap_295, test_wkr5_295_bdg,
test_wkr5_295_emergency, test_wxd10_door_jobs, test_gate_always_run.

NOT_RUN on the PC: the full backend suite, every frontend lane (nothing frontend changed).

### 9.2 Gate run 2610r2 (targeted re-run at `e18c81ac5`)

`~/gate_clean.sh` first (18.9 GB freed). Dry run: the coverage anchor was accepted (`gate_release-2610-all_37b986ac9.json`, full run,
verdict fail, 2 commits and 8 h behind, 0 product source files changed since; nightly safety net `gate_main_439be5cf5.json` pass);
estimate 47-54 min. Run: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=6 ~/gate2/release_gate2.sh release/2610-all --after
/home/sw/smplwise-results/gate_release-2610-all_37b986ac9.json`, 09:25:45-09:35:58 UTC.

**Verdict: PASS** (engine pass, wall 10 min 13 s): hard failures 0, test failures 0, flaky 0. Backend 4,424 passed / 9 skipped (166 of
1,270 files), preview 936 passed, dev 18, fixture 1, tsc / build / fe_static / release_check / addon_build green; pixel and visual not
selected (no frontend source change). The five tests of section 9 ran and passed in it (`test_door_engine_live_2310` 23,
`test_wkcap_295` 42, `test_wiskey_owner26_callers_297` 20, `test_gate_always_run` 19 test cases), as did the three newly listed
Akuvox scanners (ratchet 4, round2 30, round3 29). Reports: `~/smplwise-results/gate_release-2610-all_e18c81ac5.{md,json,gate2.md}`,
log `~/smplwise-results/gate2_2610_run2610r2.log`.
