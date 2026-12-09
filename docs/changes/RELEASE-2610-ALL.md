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
