# RELEASE-2620-ALL - 2.62.0, the combined release on top of 2.61.0

Assembled on the PC. Branch `release/2620-all`, worktree `C:\cloude\smplwise-2620all` (`frontend\node_modules` is a junction to
`C:\cloude\smplwise-2590all\frontend\node_modules`, removed only with `cmd /c rmdir`), cut from tag `v2.61.0` (`25ba15b82`). The UI
rebuild, the pixel lane and the gate ran on the runner after the lead's go (section 6). No tag, `main` untouched, no install, no
site / device contact. Eight rows (section 1), merged in the lead's order.

## 1. Contents per row

| # | row | head | base | what |
|---|---|---|---|---|
| 1 | `REVIEW-2610-LOWS` | `739e7c5f1` | `37b986ac9` | The low findings of the 2.61 general review (L1-L6) and its branch review (M1, M2, L1-L6): while the settings column chunk loads its place is held (`settingsNavSlot()`, sizes from new `--sw-settings-nav-*` tokens); a failed load offers "נסו שוב" (re-import past the module map through the chunk loader's `landed` argument) and only after a failed press "רענן את הדף"; the bridge-key notice has its own failed line; the old group's label finds the moved settings rows; the reinstall note for an unlabelled administrator download address; the service worker keys `?retry=` asset requests under the clean address; user guide (seven settings groups), `DOCS.md` / `DOCS_HE.md` and the operator Android guide (reinstall steps, assetlinks line). Frontend and docs only |
| 2 | `CR-ROUTER-SQL-2620` | `c129b64e3` | `37b986ac9` | `tests/test_router_sql_ratchet_2620.py`: no router module (routers/ and any APIRouter module) may hold more execute calls / SQL literals than its baseline; listed on `tests/gate_always_run.json`. Test only, no product code |
| 3 | `AKUVOX-OPEN-2620` | `d3b95dfaa`, follow-up `165cdf0de` | `25ba15b82` (`v2.61.0`) | The remaining Akuvox read-only open questions: once a site's WisKey offered the capabilities read, Arx door automations do not pulse a door of a station not read yet, the acceptance page offers no pulse there (`capabilities_not_read`), the profiles apply re-checks the stations at apply time, the bulk people dry run lists `skipped_stations`; the emergency OPEN at a station not read yet is unchanged and pinned. The follow-up (owner Q2 = b) removes the first commit's 409 `intercom_new_device_not_read` refusal of the add wizard's new-device relay test, its helper and its English text: that test goes through again, audited, and is pinned by `test_akuvox_open_2620.py`. No new route, migration or setting |
| 4 | `HEALTH-WARN-2620` | `89239a53a` | `25ba15b82` | Non-blocking recorder problems: `level` ok / warning / error beside every health `status` (additive wire), the recorder rule (blocking vs degraded, live-video evidence per recorder in `services/video_evidence.py`), push recorders "not in use - events by push" or an orange warning with "How do I set it up?"; the top banner only for errors unless the new setting `health.banner_warnings` (default `false`) is on; "Hide" per user (`/me/prefs` `health.banner_hidden`) until the problems change or 24 h |
| 5 | `COLOR-FLAG-2620` | `09b9a08a3` | `25ba15b82` | Provision-ISR live and playback go2rtc sources rewrite the GBR colour description to BT.709 without re-encoding; recorder option `color_fix` (`auto` default = on, `on`, `off`) |
| 6 | `NVR-PUSH-AUTOCONF-2620` | `9a8f2bae9` | `25ba15b82` | "Configure the recorder automatically": new route `POST /recorders/{id}/push-setup/apply` (system administrator, `confirm: true`, the NVR writes switch on) writes the Provision-ISR alarm server address, port, path and a 30 s heartbeat once and reads them back; audited; the push-setup read gains `writes_enabled` and `auto_configure` |
| 7 | `CAMWALL-FILL-2620` | `f388139b1` | `25ba15b82` | The computer camera wall: tiles that fill their cells (new setting `ui.wall_fill_screen`, default `true`), auto columns that keep the last row full, pages of 56 / 64, the controls' row at the start. **Default change: `media.wall_stills_above` 48 -> 64** (a wall page of more tiles than this shows stills only) |
| 8 | `XBROWSER-FIX-2620` | `ce7094038` | `25ba15b82` | Real defects of the cross-browser run of `v2.61.0` (Firefox, WebKit): the iPhone install guide and the install banner move to a new page-layer `arx-pwa-hints` (under every sheet and dialog), step aside while a modal-stack layer is open, and the page keeps `--sw-pwa-hint-room` clear for them; Firefox: the update flag (`pwa/update-flag.ts`) is raised only for a controlled page with a distinct waiting worker (no false "new version" card on the first load); WebKit: no ResizeObserver loop on the home screen. Test harness: service workers blocked in the mocked specs, the CDP touch drag skipped outside Chromium. Frontend and tests only |

Migrations: none (`release_check.py`: "migrations contiguous: 231 files, last 0231_access_grant_hold_reason.sql"; "v2.61.0 -> this
tree: 0 migration(s) added"). One new route (NVR-PUSH-AUTOCONF-2620; `scripts/api_inventory.py`: 1992 routes). New settings:
`health.banner_warnings` (`false`), `ui.wall_fill_screen` (`true`); default change `media.wall_stills_above` 48 -> 64; new user pref
`health.banner_hidden`; new Provision-ISR connection option `color_fix`.

## 2. Merge log

`git -c rerere.enabled=false merge --no-ff -F <msgfile>`, one merge commit each, message `merge: RELEASE-2620-ALL - <branch> (<sha>)`.
Each merge's second parent was checked equal to the row head.

| order | merge commit | first parent | second parent (= row head) | conflicts |
|---|---|---|---|---|
| 1 | `fae46d7dc` | `25ba15b82` (`v2.61.0`) | `739e7c5f1` (`origin/pilot/REVIEW-2610-LOWS`) | none |
| 2 | `4564316dd` | `fae46d7dc` | `c129b64e3` (`origin/pilot/CR-ROUTER-SQL-2620`) | none (`gate_always_run.json` auto-merged) |
| 3 | `a8e854190` | `4564316dd` | `d3b95dfaa` (`origin/pilot/AKUVOX-OPEN-2620`) | none |
| 4 | `faab36517` | `a618cd3d6` | `165cdf0de` (`origin/pilot/AKUVOX-OPEN-2620`, follow-up: owner Q2 = b) | none (`docs/changes/AKUVOX-OPEN-2620.md` auto-merged; the stale "Q2 pending" line from `84de70039` then corrected) |
| 5 | `d2354c1e5` | `1f0349652` | `89239a53a` (`origin/pilot/HEALTH-WARN-2620`) | none (`sw-app.ts`, en `msg/components.ts` auto-merged) |
| 6 | `62ce5b579` | `d2354c1e5` | `09b9a08a3` (`origin/pilot/COLOR-FLAG-2620`) | none (`routers/media.py`, `provision_isr.py` auto-merged; checked: HEALTH-WARN's live evidence hook and COLOR-FLAG's codec argument sit in different functions) |
| 7 | `4ff765c97` | `62ce5b579` | `9a8f2bae9` (`origin/pilot/NVR-PUSH-AUTOCONF-2620`) | **2 conflicts**, section 2.2 |
| 8 | `f589d1b99` | `3394be48b` | `f388139b1` (`origin/pilot/CAMWALL-FILL-2620`) | none (`settings_store.py`, `routers/settings.py`, `system-diagnostics.ts`, `api/media.ts`, en `msg/system-a.ts` auto-merged next to HEALTH-WARN's lines) |
| 9 | `60fed3a0e` | `13318a0d7` | `ce7094038` (`origin/pilot/XBROWSER-FIX-2620`) | none (`design/tokens.ts`, `sw-app.ts`, `evidence-camwall-one-row-2600.spec.ts` auto-merged) |

Then on the release branch:

| commit | what |
|---|---|
| `615be63ff` | Version bump 2.62.0 (the 2.61.0 pattern of `23e1d4ab1`): `smplwise_vms/config.yaml`, the Dockerfile `io.hass.version` label, backend `__version__`; `contracts/API_INVENTORY.md` regenerated; the DRAFT 2.62.0 CHANGELOG section |
| `e589814de` | Registry: `REVIEW-2610-LOWS`, `CR-ROUTER-SQL-2620`, `AKUVOX-OPEN-2620` (REVIEW, with their heads) and `RELEASE-2620-ALL` (IN_PROGRESS) in `management/tasks.json`, `requirements.json`, `test_catalog.json` (catalog records NOT_RUN); `scripts/project_status.py --write`: PASS (898 tasks, 1012 requirements); views and cards committed |
| `84de70039` | `docs/changes/AKUVOX-OPEN-2620.md` section 4: the owner answers of 10.12 (section 5 here) |
| `a618cd3d6` | This note (first version) |
| after `faab36517` | Q2 = b: the DRAFT CHANGELOG loses the add-wizard line and the `intercom_new_device_not_read` API line, the summaries say the wizard's relay test stays; the `AKUVOX-OPEN-2620` registry row (acceptance, requirement, catalog text, commit `165cdf0de`, evidence) follows; the AKUVOX-OPEN note's owner-answers line says Q2 = b; this note |
| `1f0349652` | The follow-up bookkeeping above and section 4.1 (pushed) |
| `002516403` | DRAFT CHANGELOG and registry for HEALTH-WARN-2620, COLOR-FLAG-2620, NVR-PUSH-AUTOCONF-2620 (`project_status.py --write` PASS, 901 tasks) |
| `fd8cf0932` | Merge fix: HEALTH-WARN's `BannerTone` type made file-private (`unused-exports --enforce` failed on one new file-local export; the row did not run that check) |
| `3394be48b` | Merge fix: the en `msg/api-core` table drops `'לתשומת לב'` - HEALTH-WARN renamed the health warn word in `api/health.ts`, so `unit-i18n-api-2442` ("completeness: msg/api-core") failed with an unused entry (the row ran only its own two unit specs) |
| `f727e63c5` | DRAFT CHANGELOG and registry for CAMWALL-FILL-2620 (902 tasks, 1016 requirements) |
| `13318a0d7` | This note (rows 4-7, merges 5-8, work in progress) |
| `929a49ff7` | DRAFT CHANGELOG and registry for XBROWSER-FIX-2620 (903 tasks, 1017 requirements) |
| `6af194654` | This note (XBROWSER merge, scope notes, runner steps) - the head the runner built |
| `11de1cfd3` | `release: 2.62.0 - rebuilt UI at 6af194654` (the runner's `www` / `www-public` patch applied on the PC; tree `40cb691c0` equal on both sides) |
| `35d941a06` | This note, section 4.2 |
| next commit | `test(pixel)`: the four refreshed `visual-matrix` `live-wall-ready` baselines (section 6.1) and this note |

### 2.1 Notes on the merges

- **`gate_always_run.json`.** `REVIEW-2610-LOWS` and `CR-ROUTER-SQL-2620` were cut from `37b986ac9`, before the 2.61 gate fix
  `e18c81ac5`. The router SQL ratchet line (in the `backend` block, after `test_routers_table_2440.py`) and the three Akuvox scanners of
  `e18c81ac5` (`test_akuvox_readonly_ratchet_2610.py`, `test_akuvox_readonly_round2_2610.py`, `test_akuvox_readonly_round3_2610.py`,
  at the end of the same block) are separate hunks; the merge kept all four (checked by grep and by `test_gate_always_run.py`, which
  passes on the result - section 4). The "pre-existing always-run miss" of `docs/changes/CR-ROUTER-SQL-2620.md` was the 2.61 state
  before `e18c81ac5`; it does not reproduce on this branch. `AKUVOX-OPEN-2620` adds four backend test files and no always-run entry;
  `test_gate_always_run.py` does not ask for them (they are not package scanners).
- **CHANGELOG.** None of the three rows carried a CHANGELOG section, so there was nothing to combine: the one DRAFT 2.62.0 section is
  written in `615be63ff` from the rows' change notes (Improved, API change, Install; `CR-ROUTER-SQL-2620` is test-only and has no line).
  Its heading keeps the DRAFT mark until the release; `HEALTH-WARN-2620` adds its lines when it is merged.

### 2.2 Conflicts of the NVR-PUSH-AUTOCONF-2620 merge (`4ff765c97`)

- `contracts/API_INVENTORY.md`: the version line (2.62.0 on the release branch, the row's "2.61.0 · 1992 routes"). Resolved by
  regenerating with `scripts/api_inventory.py`: "Version 2.62.0 · 1992 routes"; the diff against the row is the version only.
- `frontend/src/i18n/lang/en/i18n/msg/components.ts`: REVIEW-2610-LOWS and NVR-PUSH-AUTOCONF-2620 appended their English at the
  same place (after the ENTRY-DIET line). Both blocks kept; a key scan found no duplicate key.
- `services/recorders/provision_events.py`: changed by NVR-PUSH-AUTOCONF-2620 only (HEALTH-WARN-2620 and COLOR-FLAG-2620 do not touch
  it; `git diff v2.61.0 62ce5b579` on the file is empty), so no overlap. `provision_isr.py` auto-merged three separate hunks
  (COLOR-FLAG `color_fix`, HEALTH-WARN `reason=error_summary(exc)`, the row's push changes).

## 3. Version

`config.yaml`, Dockerfile label, backend `__init__` = 2.62.0; CHANGELOG head section `## 2.62.0 (pilot) - DRAFT (RELEASE-2620-ALL; final
text at release) - ...`. Because `release_check.py` skips a DRAFT heading, it reads the CHANGELOG head as 2.61.0, so its row "one version
everywhere" FAILS on this tree (config / Dockerfile / `__init__` / API inventory 2.62.0, CHANGELOG head 2.61.0) and so does
`test_release_check.py::test_repository_is_release_consistent`. In 2.61 the bump and the removal of the DRAFT mark were one commit
(`23e1d4ab1`), so this row never showed there. It clears when the DRAFT mark is removed at the release step.

## 4. PC results

Windows PC, Node 24.21.0, `%LOCALAPPDATA%\Programs\Python\Python312` for the scripts (`PYTHONUTF8=1`), venv
`C:\cloude\smplwisebms\.venv` for pytest (run from `smplwise_vms/backend`, `-p no:xdist`, `SW_WIRE_STRICT=1`). All at `84de70039`
(the commits after the bump are registry and docs only). Exit codes were checked per step.

| check | command | result |
|---|---|---|
| app types | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| tests types | `npx tsc --noEmit -p tsconfig.tests.json` | exit 0 |
| scripts types | `npx tsc --noEmit -p tsconfig.scripts.json` | exit 0 |
| lint | `npm run lint` | exit 0 |
| lazy tags | `node scripts/lazy-tags-check.mjs` | exit 0, OK (2101 files, eager 367, notInEntry 46) |
| unused exports | `node scripts/unused-exports.mjs --enforce` | exit 0, OK (unreferenced 46, file-local 52 = baseline) |
| design ratchet | `python scripts/design_ratchet.py` (`PYTHONUTF8=1`) | exit 0, no count above the baseline (color 1984, px 25503 < 25509, undefined-token 0, native-dialog 3, native-select 263, native-table 58, hand-switch 160, scroll-container 13); baseline not lowered |
| i18n (frontend) | `node scripts/i18n_missing_keys.mjs --ratchet` | exit 0, hard-coded 0 -> 0, gap 4, placeholder 1, kept 873; `EN_RATCHET.json` unchanged |
| i18n (backend) | `python scripts/i18n_backend_errors.py` | exit 0, without English: 0 |
| production build | `npx vite build` | exit 0 |
| **entry budget** | `node scripts/bundle-budget.mjs --dir dist --enforce` | exit 0, **entry 643,875 B gzip** (26,125 under 670,000; raw 2,213,067 B) |
| unit specs | `npx playwright test -c playwright.unit.config.ts <23 specs> --workers=2`: unit-review-2610-lows, unit-entry-diet-2610, unit-android-download, unit-akuvox-open-2620, unit-bulk-people, unit-akuvox-readonly-2610, unit-followups-2610, unit-settings-index, unit-review-2600c-fixes, unit-designtokens-297, unit-sw-lang-2520, unit-door-automation, unit-i18n-* (11 specs) | exit 0, **201 passed** |
| spec waits | `python scripts/gate/lint_spec_waits.py --new-since v2.61.0` | exit 0, 0 findings in 3 files |
| user guide | `python scripts/build_guide.py --check` | exit 0, up to date |
| pytest A: Akuvox and the touched areas | `pytest tests/test_akuvox_*.py` (12 files, incl. the 4 new `test_akuvox_open_*_2620.py`) `tests/test_bulkpeople_295.py tests/test_door_automation_295.py tests/test_wiskey_installer_*.py` (4) `tests/test_wiskey_live_validation_2390.py tests/test_wiskey_profiles.py tests/test_wiskey_profiles_char_2450.py tests/test_wa4_2580_profiles.py tests/test_wa4_2580_validation_ops.py` | exit 0, **1002 passed** |
| pytest B: ratchets, wire, migrations, version | `pytest tests/test_router_sql_ratchet_2620.py tests/test_gate_always_run.py tests/test_sql_boundary_report.py tests/test_no_ip_literals.py tests/test_wire_drift_2550.py tests/test_wire_ratchet_2480.py tests/test_wire_routers_{b_2450,c_2470,d_2470,e_2480}.py tests/test_migrations.py tests/test_migrations_263_upgrade.py tests/test_migration_downgrade_check.py tests/test_version.py tests/test_release_notes_marker.py` | exit 0, **508 passed** |
| pytest C: release consistency | `pytest tests/test_release_check.py tests/test_release_check_green_2560.py tests/test_release_build_stamp_2540.py tests/test_release_bundle_version_2520.py` | exit 1: 31 passed, 1 skipped, **1 failed** - `test_repository_is_release_consistent` on "one version everywhere" (the DRAFT CHANGELOG head, section 3) |
| release check | `python scripts/release_check.py` | exit 1, "NOT ready": FAIL "one version everywhere" (section 3) and FAIL "git tag for this version" (`v2.62.0` not yet). WARN (not FAIL, since the head is a DRAFT): "shipped UI bundle built for this version" (`www/arx-sw.js` arx-shell-2.61.0) and "built from these sources" (`www/build-stamp.json` 2.61.0) - cleared by the runner rebuild; WARN "green gate" NOT_CHECKED on the PC. Every other row ok (bridge 0.10.12 copies identical, migrations, downgrade-safe since v2.61.0, no APK / key / WisKey package tracked, design ratchet, base image, Dockerfile) |
| API inventory | `python scripts/api_inventory.py` | exit 0, 1991 routes, only the version line changed |

### 4.1 After the AKUVOX-OPEN-2620 follow-up (`165cdf0de`, merged `faab36517`; Q2 = b)

Same PC and settings, on the working tree of the follow-up bookkeeping commit (CHANGELOG, registry and notes only on top of `faab36517`).

| check | command | result |
|---|---|---|
| Akuvox suites + always-run + touched areas | `pytest tests/test_akuvox_*.py tests/test_gate_always_run.py tests/test_wiskey_installer_*.py tests/test_i18n_errors_en_2520.py tests/test_error_contract_inventory_2490.py tests/test_wire_drift_2550.py tests/test_wire_ratchet_2480.py tests/test_version.py` | exit 1: 319 passed, **1 failed** - `test_akuvox_readonly_round2_2610.py::test_h2_without_a_read_only_station_a_review_arx_does_not_hold_applies_as_on_the_base` (no `platform/config_apply` frame seen by the fake in a 42-minute run on a loaded PC) |
| that test alone | `pytest tests/test_akuvox_readonly_round2_2610.py::test_h2_without_...` | exit 0, 1 passed |
| its file | `pytest tests/test_akuvox_readonly_round2_2610.py` | exit 0, 30 passed |
| backend i18n | `python scripts/i18n_backend_errors.py` | exit 0, without English: 0 (the removed text took its English with it) |
| API inventory | `python scripts/api_inventory.py` | exit 0, 1991 routes, no change |

The one failure did not reproduce alone or with its file, passed in pytest A at `84de70039`, and the follow-up does not touch the fleet
configuration path it exercises (the follow-up changes the installer lifecycle router, `akuvox_readonly.py` and `error_text_en.json`).
Read as a timing flake under load; to be watched in the runner gate. The frontend is unchanged by the follow-up (no re-run).

Against the expectation of the brief: the release consistency failures are "one version everywhere" (from the kept DRAFT mark) and the
missing tag; the "UI built from older sources" rows are warnings while the head is a DRAFT, not failures.

### 4.2 After HEALTH-WARN, COLOR-FLAG, NVR-PUSH-AUTOCONF, CAMWALL-FILL and XBROWSER-FIX

Same PC and settings. The PC was heavily loaded by other work (pytest group H1 took 4 h 26 min for 857 tests; less than 1 GB free RAM
at times), so the frontend chain ran once per merge step, not per row.

| step / tree | check | result |
|---|---|---|
| after merges 5-7 (`002516403`) | tsc app / tests / scripts, lint, lazy-tags-check, design ratchet, `i18n_missing_keys --ratchet`, `i18n_backend_errors`, vite build, bundle budget | all exit 0 except **`unused-exports --enforce` exit 1**: one new file-local export `BannerTone` (HEALTH-WARN) - fixed `fd8cf0932`, re-run OK (tsc app and eslint on the file exit 0). Entry 644,698 B gzip |
| same | unit specs: `unit-health-warn-2620`, `unit-module-health-2610`, `unit-recorder-push-apply-2620` (its last English-string change re-run here), `unit-recorder-push-help-2600`, `unit-provision-push-setup-2590`, the 11 `unit-i18n-*` | 137 passed, **1 failed**: `unit-i18n-api-2442` "completeness: msg/api-core" (unused `'לתשומת לב'`, HEALTH-WARN) - fixed `3394be48b`; re-run of the 11 `unit-i18n-*` + `unit-health-warn-2620`: 104 passed |
| same | pytest H1 (50 files): `test_health_*`, `test_provision_*`, `test_recorder_health*`, `test_module_health_2610`, `test_notify_sources`, `test_notify_core`, `test_user_prefs`, settings (`test_settings_patch_audit_order`, `test_setting_callers_2440`, `test_setting_value_parity`, `test_docs_settings_2550`, `test_secfix_restore_settings_2520`, `test_settings_nav_pref`), `test_singletons_registered`, `test_nvr_less`, `test_installation_capabilities`, `test_onboarding_2530`, `test_ui_lang_pref`, `test_tabs_mode`, `test_nvr_push_autoconf_2620`, `test_gate_always_run` | exit 0, **857 passed** |
| same | pytest H2 (45 files): `test_wire_*`, `test_media`, `test_media_api`, `test_video_services_2431`, `test_video_transport_2400`, `test_live_socket_caps_2440`, `test_live_h265`, `test_webrtc_reach_2590`, `test_i18n_backend_2490*`, `test_i18n_runtime_errors_2520`, `test_i18n_errors_en_2520`, `test_color_flag_2620`, `test_autosync`, `test_playback_*`, `test_go2rtc_*`, `test_stream_codecs` | exit 0, **900 passed, 1 skipped** |
| same | `scripts/api_inventory.py` | 1992 routes (the one new route), version 2.62.0 |
| after CAMWALL-FILL (`f727e63c5`) | the frontend chain above | all exit 0 (unused-exports OK, px-literal 25503); entry 645,071 B gzip |
| same | unit specs (17): `unit-camwall-*` (3), `unit-wall-*` (11), `unit-kiosk-idle`, `unit-followups-2610`, `unit-recorder-push-apply-2620`, `unit-health-warn-2620` | exit 0, **292 passed** |
| same | pytest: `test_camwall_*`, `test_settings*`, `test_setting_*`, `test_docs_settings_2550`, `test_secfix_restore_settings_2520`, `test_gate_always_run`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_version`, `test_release_notes_marker`, `test_health_warn_2620`, `test_color_flag_2620`, `test_nvr_push_autoconf_2620` | exit 0, **214 passed** |
| after XBROWSER-FIX (`929a49ff7`) | the frontend chain above | all exit 0 (lazy tags: 2109 files, eager 373, notInEntry 46; unused-exports OK; px-literal 25502); entry **646,147 B gzip** (23,853 under 670,000) |
| same | unit specs (22): `unit-xbrowser-fix-2620`, `unit-modal-stack-guard-2442`, `unit-review-2610-lows`, `unit-entry-diet-2610`, `unit-health-warn-2620`, `unit-sw-lang-2520`, `unit-designtokens-297`, `unit-akuvox-open-2620`, `unit-android-download`, `unit-settings-index`, the 11 `unit-i18n-*`, `unit-pwa*` | exit 0, **183 passed** |
| runner build at `6af194654` | `npm run build:addon`, `bundle-budget --dir ../smplwise_vms/www --enforce`, `release_check.py` | rc 0; entry 646,099 B gzip; release_check FAIL only "one version everywhere" (DRAFT head) and the tag; rebuilt UI committed as `11de1cfd3` (tree `40cb691c0` equal on both sides) |

## 5. Owner answers 10.12 (AKUVOX-OPEN-2620 section 4)

- Q1 = a: an emergency OPEN / lock-secure at a station whose capabilities were not read yet keeps going through. No change; the item 3
  pins of `test_akuvox_open_2620.py` stay.
- Q3 = a: keep the bulk dry-run flag (`capabilities_not_read` rows and `skipped_stations`).
- Q2 = b (owner, 10.12, after the explanation): the add wizard's relay test of a new device (`kind=add`) goes through on every site,
  audited by the write envelope; the gap rated Low by review round 3 is accepted. Done in the row's follow-up `165cdf0de` (merged
  `faab36517`): the 409 `intercom_new_device_not_read` refusal, its helper in `services/akuvox_readonly.py` and its English text are
  removed (both files back to `v2.61.0`). The acceptance-page and door-automation refusals stay.

Recorded in `docs/changes/AKUVOX-OPEN-2620.md` section 4 and in the `AKUVOX-OPEN-2620` registry evidence.

Scope notes (lead, 10.12): "הוסף מצלמה" (add camera) is NOT in 2.62; it moves to the 2.63 redesign, under the user menu.
HEADER-ORDER-2620 is NOT in 2.62 (never merged here): the owner changed the order, and it is reworked for 2.62.1.

## 6. Runner steps (the lead's go at 22:05; the runner was off the network from about 21:10 and came back after a crash and reboot)

1. Push `release/2620-all`; on the runner `npm run build:addon` from the pushed head (rebuilt `www`, `www-public`, build stamp); apply
   the www patch on the PC as in 2.61 (`release: 2.62.0 - rebuilt UI at <sha>`).
2. Pixel lane on 127.0.0.1 (not the LAN address: secure context), then refresh only what the rows changed. Baselines the rows name:
   - HEALTH-WARN-2620: `evidence-health`, `layout-recorder-health`, `layout-camera-image-health`, `evidence-shell`
     `shell-desktop-status-error`, `evidence-status-pill`, and the settings Media tab shots (new row "הצג אזהרות לא משביתות בראש המסך");
   - CAMWALL-FILL-2620: `visual-matrix` `live-wall-ready-{light,dark}-{desktop,tablet}` (the `-mobile` pair should not move), and the
     settings Video & media card (new row "מילוי המסך באריחים", new list values);
   - XBROWSER-FIX-2620 claims NO baseline change (in Chromium the reserved room is 0 when no install card shows): to be confirmed by
     the pixel lane, not refreshed blindly;
   - NVR-PUSH-AUTOCONF-2620 and COLOR-FLAG-2620: no baseline spec covers their blocks.
3. The gate: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=6`, with the WisKey acceptance run on the runner kept running (gate priority, watch
   `free -g`, never stop either). Specs listed by XBROWSER-FIX-2620 as unstable under load - re-run them targeted before calling them
   red: `evidence-client-resilience-2540:152` (mobile), `evidence-shell:148` (mobile), `evidence-notifications:305` (desktop; also fails
   on `v2.61.0`). Also watch `test_akuvox_readonly_round2_2610::test_h2_...` (section 4.1).
4. Release step after the owner's approval: drop the DRAFT mark and date the CHANGELOG head (this also clears `release_check.py`'s
   "one version everywhere"), tag `v2.62.0`, publish.

### 6.1 Runner results (10.12 evening; runner clock UTC, local = UTC+2)

| step | result |
|---|---|
| health after the reboot | kernel 6.8.0-155, 15 GB RAM; `~/gate_clean.sh` freed 14.7 GB (disk 44% used; the 2.61 gate checkout removed); the stale `~/work/xb2610` worktree removed; failed units: only `systemd-networkd-wait-online` (harmless); the WisKey acceptance run (`run_vendor_acceptance.py`) active beside us and never touched |
| `npm run build:addon` at `6af194654` | rc 0 (section 4.2); committed as `11de1cfd3` |
| pixel lane (`-g pixel-stable`, desktop + mobile, 127.0.0.1) at `6af194654` | **572 passed, 89 skipped, 2 failed**: `[desktop] visual-matrix.spec.ts:120 vm live-wall ready light` / `dark` - the CAMWALL-FILL-2620 change (tiles fill their cells, compact controls' row), as the row said. No other failure: XBROWSER-FIX-2620's "no baseline change" is confirmed; HEALTH-WARN-2620's named specs hold no `toHaveScreenshot` (no baselines to refresh); every other `pixel-stable` shot passed |
| refresh | `--update-snapshots=changed` on `visual-matrix` `live wall ready`, desktop / tablet / mobile: 6 passed, 4 files changed: `live-wall-ready-{light,dark}-{desktop,tablet}-linux.png` (the `-mobile` pair unchanged, as the row said). Old and new desktop images compared by eye on the PC: the new wall uses the full width, the controls' row is smaller |
| verify | the whole `visual-matrix` spec on desktop / tablet / mobile without `-u`: rc 0, **75 passed** |

### 6.2 Gate run 2620r1 (full tier at `470a427d1`)

`GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=6 ~/gate2/release_gate2.sh release/2620-all --full` at `470a427d1` (the pushed head: the
refreshed baselines and this note), started **2026-12-10 20:23:49 UTC (22:23:49 local)**. Engine sync: the installed engine equals
the tree's (sha256 `36805bf96745`); backend lint lane (ruff F): 0 findings; base `v2.61.0`; time limit 17,700 s (295 min; estimate high
236 min); memory plan: 11,975 MB available, 3 shards and 6 slots need 11,100 MB. Log `~/smplwise-results/gate2_2620_run2620r1.log`,
reports `gate_release-2620-all_470a427d1.{json,md,gate2.md}`. The WisKey acceptance run kept running beside it (never touched). A
read-only memory log (`~/work/memwatch2620.sh` -> `~/smplwise-results/memwatch_2620r1.log`, one line a minute, `LOW` when available
< 3 GB; ends with the gate) records the RAM. Result: section 6.3 when the gate ends.

### 6.3 Gate run 2620r1 result: FAIL; fixes; gate run 2620r2: PASS (11.12)

- **2620r1** (full at `470a427d1`): FAIL, wall 199 min. Two hard failures: release_check "one version everywhere" (CHANGELOG head still
  DRAFT) and its baseline row. 41 test failures. The WisKey acceptance run beside it was OOM-killed (see GATE-MEM-2630).
- **Fixes**, merged as `29cbcd01b` (`fix/2620r1-backend`) and `006b32f5b` (`fix/2620r1-ui`):
  - CHANGELOG head 2.62.0 dated 2026-12-11 (DRAFT mark removed).
  - WisKey package / feed tests pin the HA version per test. The shared `ha_sync.STATE.ha_version` leaked from an earlier test, so the
    tests failed with `ha_too_old`. No product change.
  - IP-literal allowlist line for the synthetic RFC 1918 networks of `test_nvr_push_autoconf_2620`.
  - util3 time anchors are read per test.
  - The push-listener tests wait for the receiver's count.
  - **Product fix** in `db.py` / `door_run_guard.py`: the next door of a converted run takes the write lock through the gate. This was
    SQLITE_BUSY_SNAPSHOT after the first door; it existed before 2.62 and recurred in gates since 2.41.
  - 5 UI specs fixed for intended 2.62 changes and animation timing, with no product change. The other UI failures were runner load.
- **2620r2** (full at `006b32f5b`, `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=6`, nothing else on the runner): **PASS**. Wall 172 min.
  0 hard failures, 0 test failures, 27 flaky (failed once, passed alone). Report `~/smplwise-results/gate_release-2620-all_006b32f5b.gate2.md`.
  MemAvailable was below 3 GB for most of the backend phase, down to ~80 MB, with swap full and no OOM kill. The planner fix is in
  GATE-MEM-2630.
- **Release step** (owner pre-approval 10.12 23:10): tag `v2.62.0`, merge into main, refresh the addon branch. No HA restart. The owner
  installs at NMC.

## 7. NOT_RUN

- On the runner before the gate: the full backend suite and the browser evidence / layout specs of the rows on this tree (the gate
  runs them; section 6.2 when it ends).
- On the PC: the full unit lane (only the rows' and the related specs, section 4); no browser (Playwright evidence) spec was run on
  the merged tree.
- A real phone (reinstall steps, assetlinks; the iPhone install guide), Firefox / Safari behaviour (retry, the update card, the
  ResizeObserver loop), the service worker in an installed PWA.
- Anything on a device, the lab, a site, a recorder (the push apply, the colour fix) or WisKey.

## 8. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`); no migration. Reverting HEALTH-WARN-2620 or CAMWALL-FILL-2620 leaves
their stored setting keys unread; reverting CAMWALL-FILL-2620 restores the old default of `media.wall_stills_above` (48) for
installations that never saved it. The merge fixes `fd8cf0932` and `3394be48b` go with
HEALTH-WARN-2620. The version bump reverts with `615be63ff`.
