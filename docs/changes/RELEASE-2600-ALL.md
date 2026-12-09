# RELEASE-2600-ALL - 2.60.0, the combined release on top of 2.59.0, one gate

Assembled on the PC so that 2.60.0 is ready the moment 2.59.0 ships. Branch `release/2600-all`, worktree `C:\cloude\smplwise-2600all`
(`frontend\node_modules` is a junction to `C:\cloude\smplwise-2590all\frontend\node_modules`), cut from `origin/release/2590-all` @
`65412ec02` (the 2.59.0 assembly with its change note). No runner job (the runner is busy with the 2.59 preparation), Playwright
`--workers=1`, pytest one file group at a time. No version bump, no tag, `main` untouched, no install, no site / device contact.

release/2590-all was merged in four more times while the train was assembled (`21fc4a7dc` @ `9ebf90742`, the 2.59 runner prep;
`dc3e5bf85` @ `5d20ee2a4`, AREA-CAMS-LIMITS-2590; `72117b22a` @ `bde2d21a3`, SEC-2590-FIXES; `3269ca0da` @ `ccd5a953c`, 2.59 gate run 1
fixes; `4e6a6c360` @ `ea875e9db`, the 2.59.0 version bump; `921b58940` @ `ca1146887`, the services 403 baseline line, no content
change here), so this branch holds 2.59.0 as released (tag `v2.59.0` exists) and reads version 2.59.0 (no 2.60 bump here).
The assembly status at a glance (merged rows with SHAs, pending rows, the owner's decisions, the DRAFT changelog) is section 11. `smplwise_vms/www` is 2.59.0's shipped build (rebuilt at `8a719c91f`):
the 2.60 UI is rebuilt at release preparation (section 6, step 4). If release/2590-all moves again before the gate, merge it
once more (rerere off).

## 1. Contents per row

| # | row | head | what |
|---|---|---|---|
| 1 | `EVENTS-NONHIK-2600` | `60da8ae25` | Camera event entities of any maker (`event.*`: line, field, tamper, person, vehicle, motion) become timeline events; the camera of a Home Assistant event is named by the Hikvision names, then by device, then by area (`details.camera_link`); start-up backfill; the event page reads "אירוע מצלמה" and how the camera was named |
| 2 | `RECDB-CARD-2600` | `8b1136365` | Storage screen: a database card (size, unused space, breakdown by table / data folder, "what takes the most", "חשב מחדש") and yesterday's recording storage per camera from the Hikvision recorders' own file lists (held total only as an estimate). Three routes under `/storage`, read only |
| 3 | `GATE-PLAN-MEM-2600` | `acd671c4b` | Gate tooling only: the planner, the derived time limit and the pool's start order see GATE-OOM-2590's memory slot cap over time; new self-test `selftest_gate_plan_mem_2600.py` |
| 4 | `RTL-CHEVRON-2600` | `3565d841f` | `sw-icon` chevrons mirror in RTL on Safari and Firefox too (`:host([data-rtl])` fallback where `:host-context` is missing; Chromium unchanged) |
| 5 | `STATION-CAPS-2600` | `b137df22f` | Per-station capabilities from WisKey (`stations/capabilities`, read once, cached) gate the door / talk / video / write actions; `GET /access-control/station-capabilities`; with today's WisKey (command not listed) everything stays as before ("not reported") |
| 6 | `WISKEY-FEED-2600` | `1dfd2524d` | Arx can download signed WisKey packages from an updates source (signed index, pinned key, license per site, automatic download, automatic install OFF by default). Owner update 08.12: GitHub hosting, no license yet, so the feed ships unconfigured and idle; packages still reach a site by the 2.59 manual signed upload |
| 7 | `MODULE-HEALTH-2610` | `d80cba501` | Settings > Health and jobs: health per module ("active since", workers), start-up phase times kept (`health.boot_history`, last 10), the Home Assistant components Arx depends on (read only). `GET /health/modules` |
| 8 | `LIVE-LOGS-2610` | `f40ecc038` | Settings > Live log (`#/system/logs`), system administrators only, every line redacted like the export; level / component / search filters, counts per component, saved searches (`logs.searches` preference). `GET /health/logs/live` |
| 9 | `UNMAPPED-2610` | `c2bb55f10` | Settings > Found, not mapped (`#/system/unmapped`): meters, water meters, generator, intercom doors, home devices, temperature in one list with "add as..." and "ignore" (`setup.unmapped_ignored`); counter on the getting-started list. `GET /setup/unmapped`, `PUT /setup/unmapped/ignored` |
| 10 | `PLAYER-HA2612-2600` (follow-up) | `42f641581` | 2.59 PLAYER runner round 1 fixes (wake lock after leaving, panel note, registries, compare settle) + phone wall tile Linux baselines of `pixel-skin-qa-followup-2404` |
| 11 | `SHADES-HOME-2600` (follow-up) | `9e66baff1` | 2.59 SHADES runner fixes (phone card controls at home touch size, spec reads `arguments`, file-local types) + the 8 Linux baselines of `pixel-shades-home-2590` |
| 12 | `TOKENS-LASTUSED-2600` (follow-up) | `9428d6226` | 2.59 TOKENS fixes: the masked network left to right in every key list (`<bdi dir="ltr">`), unused import; change note with the real results |
| 13 | `PROVISION-TEST-CLARITY-2600` (follow-up) | `a6e9527f8` | 2.59 PROVISION-TEST-CLARITY runner fixes (alert box on spacing tokens, unit spec slices only the box, evidence shots in the dark theme) |
| 14 | `PROVISION-CATALOG-I18N-2600` | `47af772da` | The NVR connection form's field labels and choices (49 texts) in Hebrew and English through a client catalogue `i18n/nvr-fields`; frontend only |
| 15 | `PLAYER-MINIMAP-2600` | `3eba33143` | Camera player: the mini-map is an unclipped square press area with the rounded map drawn inside it (`.face`), so a press in its corners and the finger margin of `::before` reach it; the demo PTZ screen's dead mode chips and their texts removed |
| 16 | `SHADES-CARDS-2600` | `4312b985a` | A shade in the home and room favourites is the shades screen's card (drawing by kind, name, state, slider with the favourite marks, panel), the same state machine and actions; the pre-2.59 shade card removed. Frontend only, no new text |
| 17 | `AREA-CAMS-PAGING-2600` | `20a9b8f0f` | Up to 128 camera cards in one area: the editor adds many at once (multi picker), the view pages the cards and mounts one page, only the cards in view stream; the phone camera page shrinks until nothing scrolls. Server limits (body 256 KiB, rows to 9000, 128 cards) come from 2.59 (AREA-CAMS-128-2590, AREA-CAMS-LIMITS-2590) |
| 18 | `ACCOUNT-DARK-2600` | `bcdc7d180` | "My account" passkey list in the dark scheme: tests only (mocks, a unit page spec, the tokens evidence spec) |
| 19 | `OPERATOR-GUIDE-2600` | `8e7d1ca23` | Operator / installer guide by job, brought up to 2.59 (T071 part); documents only plus one line of `scripts/build_guide.py` |
| 20 | `SEC-2600-LOW` | `acfa81428` | 2.59 security review findings 7-9 (LOW): the WisKey folder swap is crash-safe; an optional per-key `min_version` floor and the zip directory size checked before `ZipFile()`; one viewer's ICE time-outs count once per 10 min in the "WebRTC from outside" verdict |
| 21 | `I18N-NAMES-KEYWORDS-2600` | `505b76e20` | Re-check of the 2.49 default-names / settings-keywords rows: two default names the server stores since 2.49 are made in the creating user's language; the palette editor's "(copy)" suffix in English |
| 22 | `UI-SMALL-2600` | `6fb66c8e2` | Change note only: GEN-UNITS-FIELD-2490, HAND-SWITCH-HOME-PERSONAL-2490 and a third small row re-checked at 2.59 - already delivered; one runner check left (section 6) |
| 23 | `STATION-CAPS-SETTING-2600` | `b545fc72d` | Settings > Access control > Entrance screen switches > "Stations screen display": a switch for STATION-CAPS-FIX's `access.station_caps_only_when_read` (system administrators only, saved at once, key alone; the switch is ON when the key is `off` = strict). Frontend and docs only; `unit-settings-index` now expects the two 2.60 system rows (19) |
| 24 | `REVIEW-2600B-FIXES` | `584d8e522` | Findings 4-6 of the second 2.60 review (`review_2600b_fable.md`): the "WebRTC from outside" verdict says failing only when two different viewers missed (one viewer: `outside_ok` + `notes: ["single_viewer_ice_timeout"]`, new wire fields `notes`, `ice_timeout_viewers`); Tab reaches every button of the player's phone explanation sheet (`focusWithin` across shadow roots in `sw-player-pop` / `sw-sheet`); a camera name becomes a card title cut to 60 characters, controls removed (`layoutTitle`), so "add many" no longer builds a layout the server refuses |

Migrations: none of the rows adds one. The highest number stays `0230_key_last_used_addr.sql` (2.59); nothing renumbered.
New stored keys (no schema change): settings `health.boot_history`, `setup.unmapped_ignored`, `wiskey.package.feed.*` (license sealed),
`access.station_caps_only_when_read` (STATION-CAPS-FIX, default on, in the backup);
user preference `logs.searches`; state file `<data>/wiskey/feed.json`.

## 2. Merge log

`--no-ff`, one merge commit each, message `merge: RELEASE-2600-ALL - <row>`, all from `origin/pilot/<row>`.

| # | merged | merge commit | conflicts |
|---|---|---|---|
| a | `EVENTS-NONHIK-2600` @ `60da8ae25` | `10037d9d0` | none |
| b | `RECDB-CARD-2600` @ `8b1136365` | `e18228928` | none |
| c | `GATE-PLAN-MEM-2600` @ `acd671c4b` | `a24654866` | none |
| d | `RTL-CHEVRON-2600` @ `3565d841f` | `0da2f8948` | none |
| e | `STATION-CAPS-2600` @ `b137df22f` | `569d26a87` | `contracts/API_INVENTORY.md`, see 3.1 |
| f | `WISKEY-FEED-2600` @ `1dfd2524d` | `1f2b7610a` | `error_text_en.json`, see 3.2 |
| g | `MODULE-HEALTH-2610` @ `d80cba501` | `ea3b3e58d` | `i18n/lang/en.ts`, see 3.3 |
| h | `LIVE-LOGS-2610` @ `f40ecc038` | `9eb6bbd64` | `routers/health.py`, `wire/health.py`, `generated/wire-health.ts`, `en.ts`, see 3.3 / 3.4 |
| i | `UNMAPPED-2610` @ `c2bb55f10` | `50c4f4d81` | seven shell / i18n files, see 3.3 / 3.5 |
| j | `PLAYER-HA2612-2600` @ `42f641581` | `dc11c832a` | none |
| k | `SHADES-HOME-2600` @ `9e66baff1` | `f97d81e64` | none |
| l | `TOKENS-LASTUSED-2600` @ `9428d6226` | `cff6c19a8` | none |
| m | `PROVISION-TEST-CLARITY-2600` @ `a6e9527f8` | `e12b7acac` | `nvr-connection-form.ts`, see 3.6 |
| n | `PROVISION-CATALOG-I18N-2600` @ `47af772da` | `e69cb148a` | `en.ts`, see 3.3 |
| o | `PLAYER-MINIMAP-2600` @ `53cf2ece2` | `c44c5e4d4` | none (`live-camera.ts` checked hunk by hunk) |
| p | `EVENTS-NONHIK-FIX-2600` @ `f713f9f56` | `ef119abdd` | none |
| q | `SHADES-CARDS-2600` @ `4312b985a` | `bfead97fa` | none |
| r | `AREA-CAMS-PAGING-2600` @ `a08ca58b5` | `075145efc` | none |
| s | `ACCOUNT-DARK-2600` @ `bcdc7d180` | `6edc94bb2` | none |
| t | `PLAYER-MINIMAP-2600` @ `3eba33143` (final head) | `9aa5a62e0` | none (`live-camera.ts` checked) |
| u | `LIVE-LOGS-FIX-2610` @ `7a1327259` | `2b7d4b550` | `error_text_en.json`: both sides added the same line, markers removed, no content change |
| v | `WISKEY-FEED-FIX-2600` @ `39b512da8` | `7b0436a59` | none |
| w | `OPERATOR-GUIDE-2600` @ `8e7d1ca23` | `9324ac09b` | none |
| x | `LIVE-LOGS-FIX-2610` @ `b77a3edd2` (per-user audit rule) | `db0e71cf8` | none |
| y | `MODULE-HEALTH-FIX-2610` @ `ec07320a9` | `ef71695b0` | none |
| z | `origin/release/2590-all` @ `9ebf90742` | `21fc4a7dc` | none textual; `i18n/wiskey-package.ts` lost `WP_KEYS` / `WP_TABLES` (fixed in `3ce679dcb`); `sw-zoom-surface.ts` auto-merged with both intents (see 3.7) |
| aa | `AREA-CAMS-PAGING-2600` @ `20a9b8f0f` | `a78dc890f` | none |
| ab | `SEC-2600-LOW` @ `acfa81428` | `cfd103aed` | none |
| ac | `I18N-NAMES-KEYWORDS-2600` @ `505b76e20` | `5902266f7` | `msg/system-b.ts`: both appended, both kept (3.8) |
| ad | `UI-SMALL-2600` @ `6fb66c8e2` | `fb4cbe581` | none |
| ae | `STATION-CAPS-FIX-2600` @ `e6114fb51` | `b9e3a94a9` | `error_text_en.json`: both appended, both kept (3.9) |
| af | `RECDB-CARD-FIX-2600` @ `d8486d5e3` | `16ba5de9b` | `msg/system-b.ts`: both appended, both kept (3.8) |
| ag | `UNMAPPED-FIX-2610` @ `3b8c95877` | `6d78cf6e5` | none |
| ah | `origin/release/2590-all` @ `5d20ee2a4` | `dc3e5bf85` | `routers/device_layouts.py`, `screens/devices-layout.ts`: comments only (3.10) |
| ai | `origin/release/2590-all` @ `bde2d21a3` (SEC-2590-FIXES) | `72117b22a` | `error_text_en.json`: both appended, both kept (3.11) |
| aj | `origin/release/2590-all` @ `ccd5a953c` (2.59 gate run 1 fixes; shipped UI rebuilt for 2.59) | `3269ca0da` | none (`live-camera.ts` not touched) |
| ak | `origin/release/2590-all` @ `ea875e9db` (the 2.59.0 version bump and release rebuild) | `4e6a6c360` | `contracts/API_INVENTORY.md` (generated): ours taken, `api_inventory.py` re-run on the merged tree - 1991 routes, header now "Version 2.59.0" |
| al | `STATION-CAPS-SETTING-2600` @ `b545fc72d` | `3eaa4efe9` | none |
| am | `origin/release/2590-all` @ `ca1146887` (the services 403 baseline line, the same as `f556ea5e2` here) | `921b58940` | none; empty tree diff against its first parent |
| an | `REVIEW-2600B-FIXES` @ `584d8e522` (merged by the coordinator) | `8ce54db2e` | none |

From the coordinator's instruction on, every merge ran with `git -c rerere.enabled=false merge` (no recorded resolution re-applied;
`.git/rr-cache` untouched). `frontend/src/screens/live-camera.ts` was checked after each merge: only PLAYER-MINIMAP-2600 changes it.

Assembly fixes, each its own commit:

| commit | fix |
|---|---|
| `86afde96c` | `scripts/i18n_backend_errors.py`: 1 constant Hebrew refusal without English after the merges - LIVE-LOGS-2610's 403 text "רק מנהל מערכת יכול לצפות ביומן החי." (`GET /health/logs/live`). English appended to `error_text_en.json`; back to 0 without English (`test_i18n_errors_en_2520` reads it). Also finding 17 of the deep review |
| `b26d9510c` | `contracts/API_INVENTORY.md` regenerated by `scripts/api_inventory.py`: 1979 -> 1991 routes (WISKEY-FEED x4, STATION-CAPS x1, LIVE-LOGS x1, MODULE-HEALTH x1, UNMAPPED x2, RECDB-CARD x3) |
| `c9248c6c8` | `unused-exports.mjs --enforce`: 15 exports outside the baseline -> 0, see section 5. Baseline not updated |
| `63bebeeb8` | `unused-exports.mjs --enforce` after PROVISION-CATALOG-I18N: `i18n/nvr-fields.ts` `NvrFieldKey` removed, `nft` file-local |
| `114e7ecfd` | Design ratchet after AREA-CAMS-PAGING-2600 (color 1986 -> 1984, scroll-container 14 -> 13): see section 5 |
| `8328bf5c9` | Cherry-pick (`-x`) of 2590-all `235eacc04`: `sw-webrtc-reach.ts` reads its words from the components table (unit-i18n-api-2442 failed on msg/api-video) |
| `3ce679dcb` | After the 2590-all merge: `WP_KEYS` / `WP_TABLES` exported again from `i18n/wiskey-package.ts` (WISKEY-FEED-2600's unit spec imports them; 2590-all's `2e923b210` deleted them as unreferenced there). `WpKey` stays removed |
| `99d78ffbc` | Follow-up 1 of the 2.59 runner prep: `sw-player-pop` joins the shared modal stack (Escape only while top layer; the phone sheet traps Tab; the wide-screen card stays non-modal, `NO_TRAP`); `unit-modal-stack-guard-2442` moves it from ALLOWED to ON_STACK |
| `adc378cdf` | Follow-up 3: the shade panel's "אפשר גם לגרור את הציור" hint used class `cap`, which sw-home's shared stylesheet styles as the photo caption (dark `--hs-scrim` band, white ink) - a dark band in every scheme. Own class `shd-cap`, `--hs-text-2` on the drawing's surface; module look kept, tokens only |
| `f556ea5e2` | `test_ratchet_services_unaudited_403s_only_go_down`: `services/ha_client.py` 1 unaudited 403 (WISKEY-PKG-2590's `DENIED_SERVICES` guard in `call_service`, also failing on release/2590-all). Not a user permission refusal (no principal or connection in the HA client), so recorded in `SERVICES_BASELINE` with the reason, as the ratchet's rule says; the guard stays pinned by `test_wiskey_pkg_2590.py` |
| `a1a9dbcbf` | `contracts/API_INVENTORY.md` regenerated after STATION-CAPS-FIX-2600 (still 1991 routes; the station-capabilities summary lists the new `fallback` field) |
| `e254156c9` | `unit-i18n-api-2442` after RECDB-CARD-FIX-2600: `api/storage-usage.ts` imported `tr` from `msg/system-b`; an api file takes it from an api table. Import -> `msg/api-system`, its 19 English entries moved from `lang/en/.../msg/system-b.ts` to `msg/api-system.ts` (no other system-b importer uses them); no text changed, `i18n_missing_keys` counts unchanged |
| `ba19454d3` | `GUIDE_ALL_HE.html` rebuilt (`scripts/build_guide.py`): STATION-CAPS-FIX-2600 added a settings line to `80-settings_HE.md`; `--check` up to date afterwards |

Follow-up 2 of the 2.59 runner prep (the mini-map `::before` finger area clipped by its own overflow) is already fixed by
PLAYER-MINIMAP-2600 (the clip moved to `.face`); the 2590-all merge kept it (3.7).

## 3. Conflicts and resolutions

### 3.1 `contracts/API_INVENTORY.md` (STATION-CAPS-2600)
STATION-CAPS hand-added its one route to a file that 2.59 had regenerated. The 2.59 file was kept in the merge and the file was
regenerated from the merged tree afterwards (`b26d9510c`), so it lists every row's routes, not only that one.

### 3.2 `smplwise_vms/backend/smplwise/error_text_en.json` (WISKEY-FEED-2600 vs 2.59's PROVISION texts)
Both append at the end: both blocks kept (2.59 first, then the feed's 7 texts), the JSON junction got its comma. Parsed after the
merge: 2428 keys, no duplicate key.

### 3.3 `frontend/src/i18n/lang/en.ts` (STATION-CAPS, MODULE-HEALTH, LIVE-LOGS, UNMAPPED, PROVISION-CATALOG-I18N)
A generated file (`scripts/i18n-split-langs.mjs`: one import per file under `lang/en/`, sorted, numbered `t0..`). STATION-CAPS and
PROVISION-CATALOG-I18N ran the generator (renumbering every later import); the three 2610 rows hand-appended `t158` / `t159` / `t160`
at the end. Never resolved by hand: each time the 2.59-side file was taken and `node scripts/i18n-split-langs.mjs` re-run on the merged
tree (it moved no table, it only regenerated the pack). The final pack has 163 imports = the 163 files under `lang/en/`, including
`i18n/module-health`, `i18n/live-logs`, `i18n/unmapped`, `i18n/station-caps`, `i18n/nvr-fields`.

### 3.4 MODULE-HEALTH-2610 vs LIVE-LOGS-2610 in the health API
- `routers/health.py`: both new routes kept, `GET /health/modules` then `GET /health/logs/live`, each untouched; the imports
  (`Literal`, `Query`, `Response`, `log_live`, `require_system_admin`) auto-merged.
- `wire/health.py`: both model blocks kept (`HealthModules*`, then `HealthLogsLive*`).
- `frontend/src/api/generated/wire-health.ts`: generated - the 2.59-side file taken, then `scripts/gen_wire_types.py` re-run;
  `gen_wire_types.py --check` exit 0 on the result. `scripts/gen_wire_types.py` itself (STATION-CAPS and UNMAPPED each add a family)
  auto-merged; both families are in.

### 3.5 LIVE-LOGS-2610 vs UNMAPPED-2610 in the shell (both settings tabs kept)
Both rows add a settings tab at the same spot (last in the row). Kept both, LIVE-LOGS first:
- `shell/nav.ts`: `LIVE_LOGS_HREF` and `UNMAPPED_SETTINGS_HREF`; the tabs `logs` then `unmapped`; both `system.configure` entries in the
  permission table; `INSTALLATION_ONLY_HREFS` lists `LIVE_LOGS_HREF, UNMAPPED_SETTINGS_HREF` (one line, both names).
- `shell/lazy-screens.ts`: `system-live-logs` and `system-unmapped`.
- `shell/sw-app.ts`: the two routes `logs` and `unmapped`.
- `screens/system-index.ts`: both imports (`llt`, `umt`) and both search entries.
- `i18n/lang/en/i18n/msg/shell.ts`, `msg/system-b.ts`: both English labels ('Live log', 'Found, not mapped').

### 3.6 `frontend/src/components/nvr-connection-form.ts` (PROVISION-TEST-CLARITY-2600)
The row's late fix (`1e25d1658`) put the alert box on spacing tokens; 2.59's `87070af14` (RELEASE-2581-TRAIN) had already done the same
with exact pixel values (`calc(var(--sw-s-1) * 2.5)` = 10 px, `calc(var(--sw-s-1) * 1.5)` = 6 px). Kept 2.59's version (no pixel
change, and the same resolution as release/2590-all's own merge `a74539b12`, so the later 2590-all merge is clean). git rerere
re-applied that recorded resolution (before the rerere-off rule; checked: identical to `a74539b12`).

### 3.7 `frontend/src/components/sw-zoom-surface.ts` (release/2590-all `3cc16a08a` vs PLAYER-MINIMAP-2600)
Auto-merged, both intents kept and checked by reading: PLAYER-MINIMAP's unclipped `.minimap` press area with `.face` holding the
rounded clip and the `::before` finger margin; 2.59's entrance that only moves (`.minimap.show` transition is `transform`), the hint
that appears at once (`.zhint.show` no transition), and `.minimap.show` in the reduced-motion block. `unit-overlay-fade-2520` in the
results.

### 3.8 `frontend/src/i18n/lang/en/i18n/msg/system-b.ts` (I18N-NAMES-KEYWORDS-2600, RECDB-CARD-FIX-2600)
Both rows append English entries at the end of the same table: both blocks kept (ours first), no key twice (tsc on the merged tree).

### 3.9 `smplwise_vms/backend/smplwise/error_text_en.json` (STATION-CAPS-FIX-2600)
Both append at the end: kept LIVE-LOGS' and the feed texts, then STATION-CAPS-FIX's one text, comma added; 2430 keys, no duplicate.

### 3.10 `routers/device_layouts.py`, `screens/devices-layout.ts` (release/2590-all AREA-CAMS-LIMITS-2590 vs AREA-CAMS-PAGING-2600)
The same limits on both sides (`MAX_BODY = 256 * 1024`, `MAX_ROW = 9000`, `MAX_CAMERA_CARDS = 128`); only the comments differed. Took the
2.59 comments (the row that ships them), noting the 2.60 twin test as well. Both tests are in the results.

### 3.11 `smplwise_vms/backend/smplwise/error_text_en.json` (release/2590-all SEC-2590-FIXES)
Both append at the end: this branch's texts kept, then 2.59's two (recorder busy with pictures; push target for system administrators);
2432 keys, no duplicate, `i18n_backend_errors.py` 0 without English.

## 4. PC results (Windows PC, Python 3.12 `C:\cloude\smplwisebms\.venv`, Node 24.21.0; real runs; backend counts from `--junitxml`)

Final head of the checks: `72117b22a` (the last merge; after it only this note is committed). Each line says where it ran.

| check | head | result |
|---|---|---|
| pytest A (row files: events, correlation, recdb, storage, gate plan) | `e69cb148a` | 148 passed |
| pytest B (station caps, wiskey feed / pkg, settings audit order, webrtc reach, ...) | `e69cb148a` | 363: 354 passed, 9 skipped |
| pytest C (module health, live logs, unmapped, log export, health, step-up `test_mfa_stepup_gates_2490`, capmap `test_capmap_295`, audited refusals, i18n errors, wire ratchet / coverage / drift, routers table, singletons, migrations) | `e69cb148a` | 615 passed |
| pytest D `test_get_routes_read_conn.py` | `e69cb148a` | 756 passed |
| gate self-tests `selftest_gate_plan_mem_2600.py`, `selftest_gate_oom_2590.py` | `e69cb148a` | 62 OK PASSED, 71 OK PASSED |
| pytest E (events, correlation, live logs, log export, module health, warm-up, wiskey feed / pkg, webrtc reach, area cams paging, device layouts + cards, default names 2490 / 2600, camera discovery, scroll allow, audited refusals, step-up, capmap, i18n errors, wire x3, error contract, singletons, routers table, migrations) | `fb4cbe581` | 536: 535 passed, **1 failed** - the services 403 ratchet (`ha_client.py`), fixed in `f556ea5e2` |
| pytest F `test_audited_refusals_sa2_04.py` | `f556ea5e2` | passed (rc 0) |
| pytest G (station caps + settings audit order, recdb + storage, unmapped, area cams limits / paging, device layouts, audited refusals, refusal throttle, step-up, capmap, docs settings, backup keys, i18n backend x3 + errors + runtime, wire x4, error contract, singletons, routers table, wiskey pkg / feed, webrtc reach, live h265, sub fallback, ingest lock) | `dc3e5bf85` | 639 passed |
| pytest H (`test_get_routes_read_conn`, live logs, module health, events non-hik) | `e254156c9` | 835 passed |
| pytest I (SEC-2590-FIXES: provision sec2590, camwall snapshot sec2590, camwall scale, provision push add-on; audited refusals, step-up, capmap, i18n errors, wire x3, routers table, singletons, error contract) | `72117b22a` | 195 passed |
| `gen_wire_types.py --check` | `72117b22a` | exit 0 |
| `wire_ratchet.py` | `72117b22a` | 897 = baseline |
| `design_ratchet.py` | `72117b22a` | no count above the baseline (color 1984, px 25504, native-select 263, hand-switch 160, scroll-container 13) |
| `i18n_backend_errors.py` | `72117b22a` | 0 without English |
| `api_inventory.py` | `72117b22a` | 1991 routes, no diff (after `a1a9dbcbf`) |
| ruff F lane (`lint_backend.py --gate`) | `72117b22a` | 0 findings |
| `build_guide.py --check` | `72117b22a` | up to date (after `ba19454d3`) |
| `i18n-split-langs.mjs --dry` | `ba19454d3` | moved 0 |
| `i18n_missing_keys.mjs --ratchet` (after I18N-NAMES-KEYWORDS) | `fb4cbe581` | hard-coded 0 -> 0, gap 4, placeholder 1 (no change) |
| `unused-exports.mjs --enforce` | `72117b22a` | OK, no export outside the baseline |
| `npm run typecheck`, `tsc -p tsconfig.json`, `tsc -p tsconfig.tests.json` | `72117b22a` | exit 0, 0, 0 |
| `npm run lint` (whole `src`) | `ba19454d3` | exit 0 |
| ESLint on the files changed after that (SEC-2590-FIXES' three, `storage-usage.ts`, `sw-player-pop.ts`, `home-shades.ts`, `wiskey-package.ts`) | `72117b22a` | exit 0 |
| node unit lane 1 (28 spec files of the first rows + the i18n specs) | `e69cb148a` | 255: 254 passed, 1 failed (`unit-i18n-api-2442`, msg/api-video; fixed by `8328bf5c9`) |
| node unit lane 2 (46 spec files: every row's unit spec, the i18n specs, modal stack + guard, overlay fade, player, shades, home favourites / screen, camera card, area cams paging, default names copy, hand-switch personal, settings search, webrtc reach, video, sockets) | `dc3e5bf85` | 399: 398 passed, **1 failed** (`unit-i18n-api-2442`, `storage-usage.ts`), fixed in `e254156c9` |
| unit re-run after that fix (`unit-i18n-api-2442`, `unit-recdb-card-2600`, i18n en ratchet, lang packs, core) | `e254156c9` | 59 passed |
| node unit lane 3 (provision push setup, i18n api, en ratchet, modal stack + guard, overlay fade, player, shades home, recdb, station caps, unmapped, wiskey feed) | `72117b22a` | 130 passed |
| after merge aj: `lazy-tags-check.mjs`, `unused-exports.mjs --enforce`, tsc app + tests, ESLint on the 9 changed `src` files | `3269ca0da` | OK, OK, 0 / 0, 0 |
| after merge aj: unit player, overlay fade, modal stack guard, i18n api, live camera switch, video, webrtc reach, camera card | `3269ca0da` | 84 passed |
| after merge ak: `test_release_check.py`, `test_release_notes_marker.py`, `test_docs_settings_2550.py` | `4e6a6c360` | 1 failed, the rest passed: `test_repository_is_release_consistent` - two required checks, both expected before the 2.60 release step: "shipped UI bundle built from these sources" (www is 2.59.0's build from `8a719c91f`; this tree has the 2.60 sources) and "git tag for this version" (v2.59.0 not yet). Both clear at release preparation (rebuild + bump to 2.60.0 + tag) |

| after the DRAFT 2.60.0 CHANGELOG section (section 11.4): `test_release_check.py`, `test_release_notes_marker.py`, `test_release_bundle_version_2520.py`, `test_release_build_stamp_2540.py`; `release_check.py` | `921b58940` + the CHANGELOG edit | 1 failed, the rest passed: `test_repository_is_release_consistent`, now only "shipped UI bundle built from these sources" (expected until the 2.60 rebuild). "One version everywhere" ok (CHANGELOG head still 2.59.0: the DRAFT section is skipped), "git tag for this version" ok (`v2.59.0` exists) |

All pytest runs with `SW_WIRE_STRICT=1`, one process per group, run from `smplwise_vms/backend`.

## 5. Ratchets, per file

- **Wire ratchet** (`scripts/wire_ratchet.py`): 897 unmodelled = baseline 897. Every new route of the rows answers a model.
- **`gen_wire_types.py --check`**: exit 0 (after regenerating `wire-health.ts`, 3.4).
- **API inventory**: regenerated, 1991 routes (`b26d9510c`).
- **Design ratchet** (`scripts/design_ratchet.py`): no count above the baseline after the merges, no fix needed - color-literal 1984,
  px-literal 25509, undefined-token 0, native-dialog 3, native-select 263, native-table 58, hand-switch 160, scroll-container 13.
- **Design ratchet after AREA-CAMS-PAGING-2600** (`114e7ecfd`): color-literal 1986 -> 1984 (`devices-camera-picker.ts`: two
  `var(--sw-on-accent, #fff)` -> `var(--sw-text-inverse)`, the app's ink on the accent), scroll-container 14 -> 13 (the multi picker's
  capped list inside the editor's dialog is a reviewed `picker` entry in `scripts/design_ratchet_scroll_allow.json` with its reason;
  `test_scroll_allow_2480.py` checks the list). No baseline changed.
- **i18n**: backend errors 0 without English after `86afde96c`; `i18n-split-langs.mjs` moved nothing (only regenerated the pack).
- **Unused exports** (`unused-exports.mjs --enforce`, baseline unreferenced 46 / file-local 52), `c9248c6c8`:
  - 2.59 rows, the same edits release/2590-all made in its own unpushed late fixes `2e923b210` / `f4e8bdc12`: `api/automations.ts`
    `BulkDeleteRow`, `RestoreAllRow`; `components/anchor-follow.ts` `clippingAncestors`, `anchorInView`; `components/nvr-push-setup-logic.ts`
    `PushSetupNote` - file-local.
  - `i18n/wiskey-package.ts` `WpKey` removed (referenced nowhere). Unlike 2590-all's `2e923b210`, `WP_KEYS` / `WP_TABLES` stay
    exported: WISKEY-FEED-2600's unit spec imports them (after the 2590-all merge took 2.59's deletion: `3ce679dcb`).
  - MODULE-HEALTH: `api/module-health.ts` `BootPhase`, `ModuleStatus`, `DurUnits`; `i18n/module-health.ts` `ModuleHealthKey`.
  - RECDB-CARD: `api/storage-usage.ts` `UsageBar`, `CameraUsage`.
  - UNMAPPED: `api/unmapped.ts` `AddWay`; `i18n/unmapped.ts` `UnmappedKey`.
  - WISKEY-FEED: `api/wiskey-package.ts` `FeedChanges`.
- **Step-up ratchet** (`test_mfa_stepup_gates_2490.py`): 21 passed at `dc3e5bf85` and again at `72117b22a` (also in C and E). It does not fail on this branch: the failures the fix branches reported (`PUT /home/shades/{entity_id}/favourites`, `PUT /infra/temperature/settings`) are on their older base `7442c2259`; on the assembled tree 2.59's step-up gating of those routes is in. No exception added.
- **Capability-map provenance** (`test_capmap_295.py`): 65 passed at `dc3e5bf85` and at `72117b22a` (also in C and E), including STATION-CAPS-FIX's new setting `access.station_caps_only_when_read`.
- **Services 403 ratchet** (`test_ratchet_services_unaudited_403s_only_go_down`): failed on this branch and on release/2590-all
  (`ha_client.py` 1 > 0, WISKEY-PKG-2590's guard); `f556ea5e2` records it in `SERVICES_BASELINE` with the reason (section 2).
  release/2590-all got the same one-line baseline entry in `ca1146887` (merged here as `921b58940`, no content change).
- **Migrations**: no new file (highest `0230`); `test_migrations` passed in E.
- **ruff F lane** (`scripts/gate/lint_backend.py --gate`, system Python 3.12, ruff 0.17.5; the `.venv` has no ruff): 0 findings.

## 6. Runner plan (lead, on an idle runner; nothing was started from here)

1. **Gate engine first**: GATE-PLAN-MEM-2600 changes `scripts/gate/release_gate.py` and `gate2_select.py` on top of GATE-OOM-2590.
   Install from this tree as `docs/changes/GATE-OOM-2590.md` "Install on the runner" says, plus the new self-test
   (`engine_sync.py install ... --files gate_summary.py,selftest_gate_oom_2590.py,selftest_gate_plan_mem_2600.py`), then
   `python3 selftest_gate_plan_mem_2600.py` and `selftest_gate_oom_2590.py` on the runner, `engine_sync.py check --ref
   origin/release/2600-all`. The first gate shows `memory plan: pool cap ...` in its log and `pool.memory.pool_plan` in its report.
2. **Pixel baseline refresh, for every changed screen, on this branch, before the gate** (re-check the existing pixel specs of the same
   screens, before / after shots light + dark, desktop + phone):
   - **every Settings screen's tab row**: two new tabs, "יומן חי" (`logs`) and "נמצא ולא ממופה" (`unmapped`), at the end of the
     installation's settings tab row - any pixel spec of a Settings screen that shows the full tab row may move;
   - Settings > Storage (`#/system/storage`): the database card and the per-camera recording card (RECDB);
   - Settings > Health and jobs: the three new cards under the health report (MODULE-HEALTH);
   - Settings > Live log (new screen) and the "Live log" link on the redacted export card (LIVE-LOGS);
   - Settings > Found, not mapped (new screen) and the getting-started list's new counter line (UNMAPPED);
   - Settings > Security > WisKey, the "גרסת WisKey" card's new "מקור עדכונים" part (WISKEY-FEED) - `evidence-wiskey-package-2590` and
     any pixel spec of that card;
   - the event page (`investigate-event-detail`) for a Home Assistant event entity (EVENTS-NONHIK; no baseline expected to move);
   - WisKey stations (cards, rows, table, drawer), entry center, incoming-call banner, person editor (STATION-CAPS; with today's WisKey
     nothing is drawn, baselines expected unchanged - to confirm); also PLAYER's open item: `pixel-wiskey-station-media` /
     `pixel-wiskey-talk-dial-2382` differed (19 shots) in the 2.59 runner round - compare against the base before refreshing;
   - NVR connection form in English (PROVISION-CATALOG-I18N; Hebrew unchanged by design);
   - camera player (PLAYER-MINIMAP): the demo PTZ camera screen (mode chips gone) and every zoomed demo screen with the mini-map
     (`evidence-player-ha2612-2590`, `evidence-audit30g-video` and the player pixel specs); the `sw-player-pop` panels (now on the
     modal stack; no visual change expected);
   - home favourites with a shade (SHADES-CARDS): `pixel-home-auditfix-2437` and any home / room favourites shot that holds a shade;
     the new page spec `shades-cards-2600`; the shade panel's drag hint (`adc378cdf`: no dark band any more) in `pixel-shades-home-2590`;
   - area screen editor and camera picker (AREA-CAMS-PAGING): the editor, the multi picker ("add cameras") and the paged view, desktop
     and phone; the new page spec `evidence-area-cams-paging-2600`; `evidence-area-card-library` (its device-picker test failed on the
     row's PC run - recheck on the runner);
   - "My account" passkey list, dark (ACCOUNT-DARK): page spec `unit-account-dark-2600` (`SW_UNIT_PAGES=1`) and `evidence-tokens-lastused-2590`;
   - WisKey stations / incoming-call popup / entry center / person editor (STATION-CAPS-FIX): the new "capabilities could not be read"
     note appears only with a failed read; baselines with today's WisKey expected unchanged;
   - Settings > Storage (RECDB-CARD-FIX: a camera without a name reads "ערוץ N" / "Channel N" on the client) and Settings > Found, not
     mapped (UNMAPPED-FIX: a "cut" note per kind past 200 items);
   - RTL chevrons: Chromium rendering unchanged by design (no baseline should move).
   - Settings > Access control > Entrance screen switches, card "Stations screen display" (STATION-CAPS-SETTING-2600): a new last row
     (the switch) for a system administrator, in all three layouts of the tab (cards, two tabs, one list) - every pixel / layout spec
     of that tab may move; PC evidence shots in `docs/design/evidence/station-caps-setting-2600/` (mocked, light only).
   - The pending rows (section 11.2), once merged: the area screen on the phone with the cameras first and the new order setting
     (AREA-PHONE-CAMS-FIRST-2600: area view phone shots, desktop unchanged by design, the setting's screen, and its area paging
     review fixes); the "no events" alert and the recorder
     settings with the in-app push setup steps (RECORDER-PUSH-HELP-2600).
   - REVIEW-2600B-FIXES (merged): the "WebRTC from outside the site" section of Settings > Video & media with the one-viewer note
     (`evidence-webrtc-reach-2590`, NOT_RUN in the row: needs a preview server); the player's phone explanation sheet (focus only, no
     pixel change expected); area editor cards with a long camera name (title cut to 60). Also re-run `unit-fix-fe2-2570` "FE2-14":
     it failed in the row's PC run because `wire-health` / `wire-storage` (the 2.60 rows' generated types) are imported now but still
     on its NOT_IMPORTED baseline - an assembly item, not the row's; the baseline line needs the two families removed.
3. **The rows' node unit specs** (full unit lane at the gate) and **page specs** (preview server, `--workers` as the gate sets):
   `unit-rtl-chevron-page-2600` (page spec, `SW_UNIT_PAGES=1`; also once with `--browser=webkit` and `--browser=firefox` after
   `npx playwright install webkit firefox` - a download of about 300 MB, approved by the owner on 09.12 for after 2.59 is published),
   `unit-account-dark-2600` (page spec), `unit-station-caps-setting-2600` and `unit-settings-index` (19 system rows; on the PC in the
   row's own run: 18 passed, 2 screenshot tests skipped), `evidence-mfa-reset-channel-ui-2520` (`systemAdminOf` moved; NOT_RUN in the row),
   `shades-cards-2600`, `evidence-area-cams-paging-2600`, `evidence-area-card-library`, `evidence-home-screen --grep personal` with the
   devices fixture backend (`SW_LIVE=1 SW_DEVICES_FIXTURE=1`; closes HAND-SWITCH-HOME-PERSONAL-2490), `evidence-provision-connection` (the new English
   form test), `evidence-player-ha2612-2590`, `evidence-webrtc-only`, `evidence-tokens-lastused-2590`, `evidence-provision-test-clarity-2590`,
   `shades-home-2590`, `pixel-shades-home-2590`, `pixel-skin-qa-followup-2404`, `evidence-wiskey-package-2590`, plus the neighbours of
   each new settings screen (`unit-nav-labels-2436` page run, `unit-onboarding-2530`, layout no-scroll specs of Settings). The 2.60 rows
   wrote no evidence spec of their own for the new screens (live log, found-not-mapped, module health, storage cards, feed panel) - the
   gate's layout / a11y / no-scroll sweeps are their first browser run.
4. **One FULL gate** (`--full`, the new engine installed): full backend suite in shards, evidence / layout / pixel suites, page-unit lane,
   full node unit lane, unused-exports `--enforce`, bundle budget, production build, release check. At release preparation the shipped
   UI is rebuilt (`npm run build:addon`); then the version bump to 2.60.0 and the tag.

### 6.1 Runner results, 09.12 (pre-gate checks; no gate was started)

Runner worktrees `~/work/r2600_<n>` (removed; logs kept in `~/work/r2600_logs/`). Branch head after this round: `6d81c6e41`.
The round was cut short at 10:33 UTC on the owner's request (the WisKey HA test run goes first): every Playwright run of this
round was stopped then, and the full preview-lane sweep is skipped by decision (the gate catches stale specs; targeted re-runs after).

**Merges taken in this round**: `c0fd9413d` (release/2590-all @ 34fcb7918, the 2.59 gate run 2 test fixes), and the coordinator's
`8ce54db2e` (REVIEW-2600B-FIXES), `14c7b8652` (AREA-PHONE-CAMS-FIRST-2600), `f561d8b9e` (RECORDER-PUSH-HELP-2600).

**Pixel lane** (`-g pixel-stable`, desktop + mobile, 615 tests, workers 4, at the head before the last three merges): 510 passed,
89 skipped, 16 failed - all on screens the 2.60 rows changed on purpose. Refreshed on the runner (`--update-snapshots=changed`, then a
run without `-u`: green), each image checked against the row's intent (before / after shots in `private-evidence/release-2600-pixel/`,
not in git), commit `6379136cb`:
- `audit30-f-calendars` a30f-settings-{classic,domus}-1440, `evidence-audit30c-tickets` audit30c-settings-{light,dark}-1440,
  `evidence-intercom-ops` intercom-ops-overview-1440 / -390-mobile, `pixel-onboarding-2530` onboarding-{light,dark}-1440,
  onboarding-row-1440, support-light-1440: the settings side tree gained "יומן חי" and "נמצא ולא ממופה" (LIVE-LOGS, UNMAPPED) and the
  getting-started list its unmapped counter line;
- `pixel-home-auditfix-2437` auditfix-room-{light,dark}-768: the shade card of SHADES-CARDS-2600;
- `pixel-shades-home-2590` home-shades-panel-{light,dark}-{1440,390}: the drag hint without the dark band (`adc378cdf`).
NOT re-run after AREA-PHONE-CAMS-FIRST / RECORDER-PUSH-HELP / this round's lazy chunks (stopped for the WisKey run); the wall pixel
baselines wait for CAMWALL-ONE-ROW-2600 anyway. Both go into one targeted pixel run after that merge.

**Specs fixed (stale, with causes)**:
- `evidence-area-card-library` (`0daa8020d`): the desktop area pages its cards by height (NOSCROLL-1366-2437); the sensors card of the
  saved layout is on page 1 / 3 no more - the test turns the pages until it is shown. Fixture run: 5 passed, 5 skipped.
- `pixel-onboarding-2530` + `onboarding-mocks.ts`: the checklist has the `unmapped` item (UNMAPPED-2610); the mock answers
  `setup/unmapped`, the id lists and the readiness-failure ids read it. 15 passed, 1 skipped.
- `pixel-physical-confirm-2540` pulse-output: on the phone the shell's floating status button covered the row; the row is scrolled to
  the centre first. 4 / 4 against the existing baselines.
- `unit-fix-fe2-2570` FE2-14: `wire-health` / `wire-storage` are imported now (api/module-health, live-logs, storage-usage) - off the
  NOT_IMPORTED baseline. `unit-g1-home-area-2440` PERF-6: the dirty key carries the grids' `away` lists (AREA-CAMS-PAGING-2600) and
  `camsFirst` (AREA-PHONE-CAMS-FIRST-2600) (`77536d535`). `unit-camera-card-definition`: the picker is lazy (below).
- Backend `test_no_ip_literals`: `tests/test_default_names_i18n_2600.py` names the cameras of the shared fake ONVIF network by their
  private addresses - listed in `ip_literal_allowlist.txt` with the reason, next to `test_onvif_client_2500.py` (`6d81c6e41`).

**Product fixes (small and clear)** (`7c602e350`, `77536d535`): `devices-camera-picker` radius literal -> `var(--sw-r-2xs)`
(unit-token-lint); `system-live-logs` / `system-unmapped` state panels name their icon first (unit-empty-state-icons);
`system-security-wiskey-feed` draft-form helper renamed `patch` -> `editForm` (FE2-17's guard read it as a save call); RECORDER-PUSH-HELP's
two Hebrew setup steps used the forward U+203A path separator - now the shared left-pointing one (U+2039) in the Hebrew text and its
en-pack keys, ">" in the English values (unit-uxfix-rtl).

**Entry-chunk budget** (`3eaeff09d`): 2.60 grew the entry from 665,848 B gzip (v2.59.0) to 674,540 B (budget 670,000). Per-module
attribution from the entry's source map: the camera picker +5.1 KB raw (12.4 KB in all), station-caps logic + dictionary + api +4.9 KB,
wall-paging / wall-count / area-cam-pages +4.7 KB, the live-log and unmapped dictionaries +4.3 KB, dir-context +1.2 KB. Moved off the
entry: `<devices-camera-picker>` (new `screens/camera-picker-lazy.ts`, asked for by a connected camera card and by the layout editor's
camera dialog), `<notify-detail>` (asked for when the notification center opens), and the two settings-index rows carry their Hebrew
search words inline like the other rows (kept-Hebrew ratchet 870 -> 872 with `--allow-raise`, reason in `77536d535`). Both moved files
are on `lazy-tags-check` NOT_IN_ENTRY. At `f561d8b9e` + this change, `bundle-budget.mjs --dir dist --enforce` on the runner: raw
2,291,965 B, gzip 667,625 B -> within budget (gzip -2,375, raw -24,035). Budget unchanged. Re-measure after CAMWALL-ONE-ROW-2600.

**Node unit lane** (PC, `playwright.unit.config.ts`, workers 3, at `f561d8b9e` + `3eaeff09d`): 6056 passed, 36 skipped, 3 failed; the
3 fixed in `77536d535` and re-run: 49 passed. PC static: tsc (app, tests) 0, eslint 0, unused-exports `--enforce` OK, lazy-tags-check OK.

**Preview lane** (runner, workers 4, at `8ce54db2e`, stopped at 10:33): main group 16,026 passed, 4,986 skipped, 37 failed
(1.6 h); desktop-only group 74 passed; the workers-1 group stopped after about 1,790 of its 4,316 tests (1,490 passed, 2 failed, the rest skipped); the mobile-only
groups and the whole dev lane (94 files) NOT_RUN. Of the 39 failures, 23 are fixed above or by the merged 2.59 run-2 fixes
(`layout-skin-qa-2403`:458 desktop wall tag x12 and `evidence-multi-nvr`:127 - `helpers/skin-qa-wall.ts`; the unit source guards x10);
NOT yet re-run on the new head (stopped): `layout-skin-qa-2403`:335 mobile phone toolbar x12 (likely the same wall helper; CAMWALL-ONE-ROW
changes the wall anyway), `layout-skin-qa-followup-2404`:101 mobile, `evidence-wiskey-people-native`:100 desktop (5 s empty-state wait
under load), `evidence-wiskey-stations`:732 desktop (hygiene), `layout-settings-nav-fit-402`:31 1440x900 (the settings side column
with two more rows - a probable real no-scroll finding of LIVE-LOGS / UNMAPPED, to check first).

**Fixture specs** (devices fixture backend, `SW_LIVE=1 SW_DEVICES_FIXTURE=1`): `evidence-home-screen --grep personal` 2 passed,
2 skipped (closes HAND-SWITCH-HOME-PERSONAL-2490); `evidence-area-cams-paging-2600` 3 passed, 3 skipped; `evidence-area-card-library`
5 passed, 5 skipped (after the fix). Not re-run after the last merges.

**Backend suite** (runner, 2 shards like the gate, /dev/shm basetemp, at `8ce54db2e`): 48,017 passed, 32 skipped, 3 xfailed, 17 failed
(1 h 20 min). The 9 failing files re-run at `77536d535`: 171 passed, 4 failed, then the IP-literal fix above. Remaining:
- `test_security::test_no_route_fetches_a_caller_supplied_url...`: WISKEY-FEED-2600's `PUT /api/v1/wiskey/package/feed` takes a `url`
  the server fetches. Admin + `system.configure` only, https only, no redirects, a signed index, closed-code answers - but no
  private / loopback refusal like the partner webhook's `services/partner/ssrf.py`. A security decision, not a test fix: either an
  exact reviewed allowance with that reason, or the partner SSRF guard on the feed address. OPEN.
- `test_release_check::test_repository_is_release_consistent`: the shipped UI is not the build of this source - expected until
  `npm run build:addon` at release preparation.
- `test_camwall_snapshot_sec2590::test_128_parallel_snapshots...`: `/me` 2.4-2.6 s (limit 1.0) also alone on a quiet runner, and the
  same at v2.59.0 with the runner's base venv - not a 2.60 regression; an environment difference of `~/smplwisebms/.venv` (starlette
  test-client deprecation warning) against the gate's venv. To confirm in the gate.

**NOT_RUN**: the rest of the preview lane (workers-1 groups, mobile-only groups), the dev lane, the re-runs on the new head, the pixel
lane after the last merges, `unit-rtl-chevron-page-2600` on webkit / firefox (needs the approved browser download), the visual matrix
`--touched`, `build:addon`, the full gate, any live site.

## 7. Install notes

- **No Home Assistant restart** is needed for 2.60.0 and **no bridge version bump**: no row touches the bridge
  (`custom_components/`), the Lovelace card or the add-on configuration. (2.59.0's bridge 0.10.12 restart at NMC still applies if it has
  not been done when 2.60.0 is installed.)
- No migration; the add-on restart of the install is enough.
- WisKey updates source: ships unconfigured and idle (no address, no license) per the owner's 08.12 update; nothing is fetched until an
  administrator sets an address and a license. Automatic installation is OFF by default.
- Station capabilities: with a WisKey that does not list `stations/capabilities` (every WisKey today) nothing changes on screen.
- The live log reads the add-on's in-memory ring only (last 2000 lines, empty after a restart).
- Station capabilities after STATION-CAPS-FIX: a failed read keeps today's door / talk / video behaviour (with a note) while
  `access.station_caps_only_when_read` is on (the default); a verified copy is always enforced.
- WisKey package key floors (SEC-2600-LOW): the shipped key has no `min_version`; nothing changes at install.
- Camera wall MSE fallback (`media.wall_mse_fallback`, CAMWALL-SCALE-2590): **stays ON by default** in 2.60 (owner's decision of
  09.12, option b). No row of this train changes the default and no default flip is planned for 2.60.
- Station capabilities switch (STATION-CAPS-SETTING-2600): off by default (= key `on`, today's buttons with a note on a failed read).

## 8. Open questions (collected from the row notes; the review findings are in section 9)

STATION-CAPS-2600 (each has a recommendation in `docs/changes/STATION-CAPS-2600.md` section 4):
1. WisKey lists the command but the read fails before anything was verified (`unavailable`): offer no capability-bound action (door
   buttons included) until a read succeeds (recommended, the contract) or fall back to today's behaviour? (The deep review's finding 2
   argues for the fallback, at least in the incoming-call popup; a fix branch is announced.)
2. The browser cannot reach the new route (older backend during an upgrade): read as "not reported" (recommended).
3. Door technical writes gated as one block by `writes_schedules` until WisKey reports a separate capability (recommended).
4. Until the first capabilities answer, show today's behaviour (recommended) or hide capability-bound actions until it arrives?

WISKEY-FEED-2600 (owner decisions; 1 = GitHub, 2 = no license now, 3 = WisKey's publisher signs with `wiskey-2026-12` were answered 08.12):
5. The license step itself (a small proxy or our own service; GitHub tokens never at a customer site) - decided when it is picked up.
6. Lab channel: automatic for the lab site, or only when the administrator picks it (now: by hand, only at a site marked as the lab)?
7. Automatic installation: may it be switched on per site at all, or remove the switch? (Default OFF either way.)

UNMAPPED-2610:
8. Recorded decision: the wall, elevator and camera-scan pick lists are links on a side card, not merged into the list ("add as camera"
   = the camera-scan link). Revisit if the owner wants them merged.

PLAYER-HA2612-2590 (Open in its note):
9. The WisKey station drawer pixel differences (19 shots) to be compared against the base before a baseline refresh.

STATION-CAPS-FIX-2600:
13. New administrator switch `access.station_caps_only_when_read` (default ON: a failed read keeps today's door behaviour and shows a
    note; OFF = the strict rule). No screen yet (PATCH /settings only, system administrators, audited) - does the owner want it in a
    settings screen? This also answers question 1 above (the fallback is now the default). **Answered:** the screen is
    STATION-CAPS-SETTING-2600 (merged, `3eaa4efe9`).

AREA-CAMS-PAGING-2600:
14. `evidence-area-card-library`'s "device picker" test failed on the row's PC run (`[data-sensors-more]` not visible) - runner decides
    whether it is the row or the loaded PC.

UI-SMALL-2600:
15. HAND-SWITCH-HOME-PERSONAL-2490 stays in REVIEW until `evidence-home-screen --grep personal` runs with the devices fixture backend
    (`SW_LIVE=1 SW_DEVICES_FIXTURE=1`) on the runner (section 6).

SEC-2600-LOW:
16. Setting a `min_version` floor on the real WisKey key `wiskey-2026-12` is a reviewed key-file commit with the owner's approval (not done;
    the shipped key has no floor).

The next row on the same gates: `pilot/AKUVOX-READONLY-2610` is cut from STATION-CAPS-2600 at `b137df22f` (before STATION-CAPS-FIX) and
touches the same capability gates - expect overlap with `e6114fb51` when it is merged here.

Lab checks (read only; no lab now - NMC is the test site):
10. EVENTS-NONHIK: which camera event entities the site's Home Assistant has and their `event_type` strings (the word table is from
    documentation, not captures).
11. RECDB-CARD: that the Hikvision recorder puts `size=` into every playback address of the search, and that the add-on image's SQLite
    has `dbstat` (else the card shows row counts).
12. RTL-CHEVRON: a real Safari (iPad kiosk) check.

## 9. The deep review of the 2.60 rows and the fix branches

`private/planning/review_2600_fable.md` (Fable, 09.12) found defects in several rows; they are fixed on separate branches cut from each
row's head, to be merged into this branch.

All seven fix branches are merged:

| fix branch | head | findings | merge |
|---|---|---|---|
| `EVENTS-NONHIK-FIX-2600` | `f713f9f56` | 1 (HIGH), 7, 14 | `ef119abdd` |
| `STATION-CAPS-FIX-2600` | `e6114fb51` | 2, 9 | `b9e3a94a9` |
| `WISKEY-FEED-FIX-2600` | `39b512da8` | 3, 8, 11, 12, 13 | `7b0436a59` |
| `LIVE-LOGS-FIX-2610` | `7a1327259`, then `b77a3edd2` (per-user audit rule) | 4, 5, 6, 17 (403 text) | `2b7d4b550`, `db0e71cf8` |
| `RECDB-CARD-FIX-2600` | `d8486d5e3` | 10, 17 (RECDB part) | `16ba5de9b` |
| `UNMAPPED-FIX-2610` | `3b8c95877` | 15 | `6d78cf6e5` |
| `MODULE-HEALTH-FIX-2610` | `ec07320a9` | 16 | `ef71695b0` |

Finding 18 (train-merge note): followed - `en.ts` and the wire types were regenerated, never resolved by hand (3.3, 3.4).
The two ratchets the fix branches reported failing on their bases were checked here: the services 403 ratchet (`ha_client.py`) is fixed
in `f556ea5e2`; the step-up ratchet (`PUT /home/shades/{entity_id}/favourites`, `PUT /infra/temperature/settings`) does not fail on this
branch (it fails only on the rows' older base `7442c2259`; 2.59's own step-up work is in), see section 5.

Part b (`private/planning/review_2600b_fable.md`, 09.12, read at `921b58940`: no critical / high, 3 medium, 4 low): findings 4, 5, 6
fixed in `REVIEW-2600B-FIXES` (`584d8e522`, merged `8ce54db2e`); findings 1, 2, 3 and 7 (AREA-CAMS-PAGING-2600) go with the pending
`AREA-PHONE-CAMS-FIRST-2600` (section 11.2).

## 10. NOT_RUN

Everything on the runner (section 6): every Playwright page / evidence / layout / pixel spec (including the page specs
`unit-rtl-chevron-page-2600`, `unit-account-dark-2600`, `shades-cards-2600`, `evidence-area-cams-paging-2600`, `evidence-home-screen
--grep personal`, and the WebKit / Firefox runs), the full backend suite, the full node unit lane (only the 46 + 12 files above ran),
`npm run lint` on the whole tree at the final head (ran at `ba19454d3`; the later files by ESLint one by one), `selftest_gate.py` (POSIX
only), `npm run build` / `build:addon`, the bundle budget, the release check, and any live site, NVR, Home Assistant or WisKey contact.

## 11. Assembly status, 09.12 (merged rows, pending rows, owner decisions, DRAFT changelog)

Branch head before this note: `8ce54db2e`. Every merge commit below was checked: its second parent is the row head named.

### 11.1 Merged rows with SHAs

| # | row | final head merged | merge commit(s) | review fix branch: head -> merge |
|---|---|---|---|---|
| 1 | `EVENTS-NONHIK-2600` | `60da8ae25` | `10037d9d0` | `EVENTS-NONHIK-FIX-2600`: `f713f9f56` -> `ef119abdd` |
| 2 | `RECDB-CARD-2600` | `8b1136365` | `e18228928` | `RECDB-CARD-FIX-2600`: `d8486d5e3` -> `16ba5de9b` |
| 3 | `GATE-PLAN-MEM-2600` | `acd671c4b` | `a24654866` | - |
| 4 | `RTL-CHEVRON-2600` | `3565d841f` | `0da2f8948` | - |
| 5 | `STATION-CAPS-2600` | `b137df22f` | `569d26a87` | `STATION-CAPS-FIX-2600`: `e6114fb51` -> `b9e3a94a9` |
| 6 | `WISKEY-FEED-2600` | `1dfd2524d` | `1f2b7610a` | `WISKEY-FEED-FIX-2600`: `39b512da8` -> `7b0436a59` |
| 7 | `MODULE-HEALTH-2610` | `d80cba501` | `ea3b3e58d` | `MODULE-HEALTH-FIX-2610`: `ec07320a9` -> `ef71695b0` |
| 8 | `LIVE-LOGS-2610` | `f40ecc038` | `9eb6bbd64` | `LIVE-LOGS-FIX-2610`: `7a1327259` -> `2b7d4b550`, `b77a3edd2` -> `db0e71cf8` |
| 9 | `UNMAPPED-2610` | `c2bb55f10` | `50c4f4d81` | `UNMAPPED-FIX-2610`: `3b8c95877` -> `6d78cf6e5` |
| 10 | `PLAYER-HA2612-2600` (2.59 follow-up) | `42f641581` | `dc11c832a` | - |
| 11 | `SHADES-HOME-2600` (2.59 follow-up) | `9e66baff1` | `f97d81e64` | - |
| 12 | `TOKENS-LASTUSED-2600` (2.59 follow-up) | `9428d6226` | `cff6c19a8` | - |
| 13 | `PROVISION-TEST-CLARITY-2600` (2.59 follow-up) | `a6e9527f8` | `e12b7acac` | - |
| 14 | `PROVISION-CATALOG-I18N-2600` | `47af772da` | `e69cb148a` | - |
| 15 | `PLAYER-MINIMAP-2600` | `3eba33143` | `c44c5e4d4` (@ `53cf2ece2`), `9aa5a62e0` | - |
| 16 | `SHADES-CARDS-2600` | `4312b985a` | `bfead97fa` | - |
| 17 | `AREA-CAMS-PAGING-2600` | `20a9b8f0f` | `075145efc` (@ `a08ca58b5`), `a78dc890f` | - |
| 18 | `ACCOUNT-DARK-2600` | `bcdc7d180` | `6edc94bb2` | - |
| 19 | `OPERATOR-GUIDE-2600` | `8e7d1ca23` | `9324ac09b` | - |
| 20 | `SEC-2600-LOW` | `acfa81428` | `cfd103aed` | - |
| 21 | `I18N-NAMES-KEYWORDS-2600` | `505b76e20` | `5902266f7` | - |
| 22 | `UI-SMALL-2600` | `6fb66c8e2` | `fb4cbe581` | - |
| 23 | `STATION-CAPS-SETTING-2600` | `b545fc72d` | `3eaa4efe9` | - |
| 24 | `REVIEW-2600B-FIXES` (review part b, findings 4-6) | `584d8e522` | `8ce54db2e` | - |

`release/2590-all` merged six times: `21fc4a7dc` (@ `9ebf90742`), `dc3e5bf85` (@ `5d20ee2a4`), `72117b22a` (@ `bde2d21a3`), `3269ca0da`
(@ `ccd5a953c`), `4e6a6c360` (@ `ea875e9db`, the 2.59.0 version), `921b58940` (@ `ca1146887`). Assembly fixes: section 2.
Every `origin/pilot/*-2600` / `*-2610` row above is fully contained in this branch (`git merge-base --is-ancestor`, 09.12).

### 11.2 Pending rows (announced for 2.60, not merged yet)

REVIEW-2600B-FIXES was announced here and is merged since (`8ce54db2e`, row 24). Two rows are still pending:

| row | what | branch on origin (09.12) |
|---|---|---|
| `AREA-PHONE-CAMS-FIRST-2600` | On the phone the area's cameras come before the other cards, and the order is a setting (owner 09.12, answer 6); plus the AREA-CAMS-PAGING review fixes (`private/planning/review_2600b_fable.md` findings 1-3 and 7: the touch-slider swipe, a card hidden for everyone, the camera page that shrinks and never grows back, a batch under a very low card past the row limit; finding 6 is done in REVIEW-2600B-FIXES) | not pushed yet |
| `RECORDER-PUSH-HELP-2600` | The recorder event-push setup steps inside Arx (port 18091, the events mode, the alarm-server address), next to the "no events" alert and in the recorder settings (owner 09.12, answer 5b) | not pushed yet |

Each one adds its own lines to section 1 / 2 and the runner list of section 6 when it is merged; the DRAFT changelog lists both
under "still to come before the release" (11.4) - move each line into its group when the row lands.

Other branches on origin with a 2.60 / 2.61 name that are **not** part of this train unless the lead says so:
`pilot/AKUVOX-READONLY-2610` (`44c93bd16`, cut from STATION-CAPS-2600 before the FIX - overlaps `e6114fb51`, section 8),
`pilot/RUNNER-DISK-2600` (`1d21cfdcd`, runner tooling), `pilot/WISKEY-HA-ACCEPT-2600` (`2341b330f`, the WisKey acceptance harness).

### 11.3 Owner decisions recorded here

- **09.12, wall MSE fallback:** after the explanation the owner chose option b - `media.wall_mse_fallback` (CAMWALL-SCALE-2590, the wall /
  kiosk tile that plays a WebRTC choice as `auto`) **stays ON by default**. No default flip is planned for 2.60; none of the 2.60
  notes (this file, the DRAFT changelog, the owner's release notes) describes one. The three wall specs keep running with it off
  explicitly (`474d55c11`, 2.59).
- 09.12, answer 6: phone cameras first, with a setting -> AREA-PHONE-CAMS-FIRST-2600 (11.2).
- 09.12, answer 5b: in-app push setup steps -> RECORDER-PUSH-HELP-2600 (11.2).
- 09.12, answer 7: the WebKit / Firefox test browsers (about 300 MB) may be downloaded after 2.59 is published (section 6, step 3).

### 11.4 Changelog and release notes

- `smplwise_vms/CHANGELOG.md`: a section `## 2.60.0 (pilot) - DRAFT (RELEASE-2600-ALL; final text at release) - ...` above 2.59.0, in
  the 2.59.0 style (Hebrew / English summary; Improved, Fixed, API change, Install) plus a draft-only group "still to come before the
  release" for the two pending rows. `release_check.changelog_head()` skips a heading marked DRAFT, so the head stays 2.59.0 and
  "one version everywhere" holds (section 4). At release preparation: drop the DRAFT mark and the draft-only group together with the
  version bump, and re-count the routes.
- Owner release notes (Hebrew first, then English; no internal codes in the Hebrew part): `private/planning/release_notes_2600_draft_HE_EN.md`
  in the main checkout (gitignored).

### 11.5 Registry

`management/tasks.json` has no 2.60 / 2.61 row (nor the 2.59 rows): the 2.60 rows were never registered, so there is no status to
update. Registering them (tasks, requirements, test catalogue, task cards, as `a81269282` did for 2.58) is left to the lead, best after
the last release/2590-all merge so the two trains do not append to the same end of `tasks.json` at once.

## 12. Gate run 2600r1 (`gate2580-run2600r1`, 09.12)

### 12.1 Pre-gate work (`506281bf5`..`65b490569`)

| commit | what |
|---|---|
| `506281bf5` | Pixel refresh: 42 Linux baselines (43 files incl. the visual-matrix live-wall shot). A targeted pixel run at `34f43b0fc` failed 31 tests, all 1440x900 Settings shots whose changed pixels sit only in the settings side column: FEED-SSRF-NAVFIT-2600 made a side-column row 26 px (was 28) and a sub-row 24 px (was 26) in the short-desktop band. Refreshed with `--update-snapshots=changed` on the failing tests only; visual-matrix settings-diagnostics (light / dark desktop: the same 2 px rows plus LIVE-LOGS / UNMAPPED / MODULE-HEALTH) and live-wall dark tablet (CAMWALL-ONE-ROW-2600's toolbar). After: 574 passed, 89 skipped, 0 failed; visual --touched 72 / 72 |
| `716c5296f` | Stale test: evidence-wiskey-stations hygiene allows the typed `GET access-control/station-capabilities` read (STATION-CAPS-2600) |
| `ddddc7432` | Version 2.60.0: config.yaml, Dockerfile label, backend `__version__`; CHANGELOG head 2.60.0 (DRAFT mark and the "still to come" group dropped); `contracts/API_INVENTORY.md` regenerated (1979 -> 1991 routes) |
| `65b490569` | Shipped UI rebuilt on the runner at `ddddc7432` (`npm run build:addon`, arx-shell-2.60.0, build stamp 2224 files; entry 669,049 B gzip, budget 670,000); `release_check.py`: ready for the owner's approval |

### 12.2 Verdict

Full tier on `release/2600-all` @ `65b490569` (the `--after` report @ `34fcb7918` was partial, so no targeted anchor), 14:13-17:36 UTC,
202 min. **FAIL: 8 test failures, 0 hard failures, 0 quarantined, 81 flaky** (failed once, passed alone). Backend ruff lane ok (0
findings); tsc, build, fe_static, release_check, fixture, visual, addon_build green; preview 27444 passed / 6 failed, dev 1160 / 2,
pixel 525 / 0 (1 flaky).

Environment: the runner was under heavy memory pressure - swap full, load up to 166, and the kernel OOM-killed one
`chrome-headless` at 15:47 UTC. Mobile tests ran 5-6x slower than on desktop (evidence-tickets-conversation History 37.9 s mobile vs
6.6 s desktop), and evidence-tickets-drawer :142 [mobile] took 37.4 min in the main run. Most of the 81 flaky are this load.

### 12.3 The 8 failures

| # | test | cause | fix |
|---|---|---|---|
| 1-3 | `unit-designtokens-297.spec.ts:203` [desktop, tablet, mobile] | Real (source rule): `shell/sw-app.ts:1489` read `var(--sw-dd-chip-h)` without a fallback; CAMWALL-ONE-ROW-2600 sets that property from script only, so no stylesheet declares it | `a1bec5a50` (0px fallback). PC: 3 / 3 projects pass |
| 4 | `unit-review-2600b-fixes.spec.ts:87` [mobile] (player explanation panel as a phone sheet) | Stale test, not a product bug. The spec's own stub page had no `<meta name="viewport">`; the mobile project is a Pixel 7 emulation (isMobile), so Chromium laid it out 980 px wide, `innerWidth` 980 > `SHEET_MAX` 599 and the panel opened as the desktop popover. The app's `index.html` has `width=device-width`, so a real phone gets the sheet. Reproduced on the PC (mobile only) | `c3d721701`: the stub carries the app's viewport meta. PC: the spec on desktop / tablet / mobile 9 / 9 (sibling :113 too) |
| 5 | `evidence-tickets-create-assign.spec.ts:43` [mobile] | Environment (memory pressure): the click on the submit button timed out at 60 s, the retry too, in the OOM window | none. PC preview, `--workers=1`, mobile: passed twice (8.3 s) |
| 6 | `evidence-tickets-drawer.spec.ts:142` [mobile] | Environment: 37.4 min in the main run, the retry's tab assertion missed its 5 s window | none. PC preview, `--workers=1`, mobile: passed twice (3.2 s); whole file 8 passed, 1 skipped |
| 7-8 | `evidence-wiskey-package-2590.spec.ts:118` [dev, desktop + mobile] | Stale test after **WISKEY-FEED-2600** (not FEED-SSRF-NAVFIT / FIX-2600, not REVIEW-2600C): the updates-source panel under the packages reads `GET /wiskey/package/feed`; the spec's catch-all `**/api/v1/wiskey/package**` mock answered it with the package view (no `entries`), so `offeredRows()` threw `reading 'filter'` as a page error and `expect(errors).toEqual([])` failed. The wire FeedView always has `entries` | `5c9086933`: the mock answers `/feed*` with a wire-shaped not-configured FeedView. PC Vite dev, `--workers=1`, desktop + mobile: 12 passed, 8 skipped (compare shots, `WP_SHOTS` unset) |

PC checks after the fixes (`C:\cloude\smplwise-2600all`, Node 24.21.0, preview of a local `vite build` into `dist`, not build:addon):
`npm run typecheck` (tests + scripts) exit 0, `npm run typecheck:app` exit 0, `npm run lint` (src) exit 0 (the two specs are outside the lint scope). The tickets evidence specs
rewrite `docs/design/evidence/tickets-ui1/*-mobile-*.png` when run; the PC copies were discarded (not committed).

### 12.4 Merged after `65b490569`

| commit | what |
|---|---|
| `fec365f0d` -> `98a015731` | `pilot/REVIEW-2600C-FIXES`: the 2.60 review part c, M1-M4 and L1, L2, L5, L6, L7 (area camera-page trim reset per area; chunk-load failure states for the push help, the notification detail and the camera picker; 44 px hit boxes on the wall keys; ResizeObserver work on rAF; forced-colors focus) |
| `a1bec5a50` | Token fix: `--sw-dd-chip-h` gets a 0px fallback (failure 1-3) |
| `5c9086933` | Gate fix: evidence-wiskey-package-2590 answers `/feed` (failures 7-8) |
| `c3d721701` | Gate fix: unit-review-2600b-fixes stub page with the viewport meta (failure 4) |

The shipped UI (`smplwise_vms/www`) is still the `65b490569` build: REVIEW-2600C-FIXES and `a1bec5a50` change `frontend/src`, so the
lead rebuilds it on the runner (`build:addon`) before the `--after` re-run:
`~/gate2/release_gate2.sh release/2600-all --after /home/sw/smplwise-results/gate_release-2600-all_65b490569.json`.

## 13. Rebuild and gate run 2600r2 (`gate2580-run2600r2`, 09.12), release

- `1ff517684` is "release: 2.60.0 - rebuilt UI at fe94199fc". `build:addon` ran on the runner: build stamp 2226 files, inputs sha256 6ddf6ed829e2. There are no `.map` files in www, and the 392 source maps are archived on the runner. The entry bundle is 669,814 B gzip against a 670,000 budget.
- Pixel lane at fe94199fc: 574 passed, 0 failed. No baseline was refreshed. visual `--touched`: 72/72.
- Gate 2600r2: targeted (`--after gate_release-2600-all_65b490569.json`), shards 3, slots 6, 104 min. It started at 11.8 GB available memory, and there was no OOM.
  - **Tests: 0 failures** (preview 14931, dev 800, fixture 323, pixel 439, visual 72, backend 4264 passed). 2 flaky tests passed when re-run alone: `evidence-fix-video-2570:173` and `evidence-access-events:120`.
  - **2 static hard failures:**
    - `lint_spec_waits`: `evidence-review-2600c-fixes.spec.ts:115` read the scroll height after a key press without `settle(page)`.
    - `unused-exports --enforce`: the type `ChunkLoader` in `components/chunk-loader.ts` became file-local in REVIEW-2600C.
- `4f5fd31b0` fixes both: it adds the settle, and it puts `ChunkLoader` in the fileLocal baseline. Neither file is a build-stamp input, so the shipped UI stays the `1ff517684` build. 2.61 drops the `export` keyword instead.
  - Verified on the PC: `lint_spec_waits` 0 findings, `unused-exports --enforce` OK, and `release_check.py` "ready for the owner's approval". The build stamp matches; the only FAIL is the tag, which does not exist yet.
- No further gate run. The test lanes of 2600r2 were green, and the fix touches only a spec wait and a lint baseline. Owner standing rule: speed first, and 2.60 publishing pre-approved.
- NOT_RUN: a re-run of the two static lanes inside the gate engine (they ran on the PC with the same scripts); WebKit and Firefox.
