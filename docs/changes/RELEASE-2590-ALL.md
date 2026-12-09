# RELEASE-2590-ALL - 2.59.0, the combined release (2.58.1 train + 2.59 train + LOGO + WEBRTC), one gate

Owner decision (08.12 night): no more waiting on the test server between small releases. Everything that is ready goes out together
in ONE release with ONE gate: **2.59.0**. Branch `release/2590-all`, worktree `C:\cloude\smplwise-2590all`, cut from
`origin/release/2590-train`. Both trains are cut from `release/2580-train` @ `5f38a480f` (the 2.58.0 gate head). Assembled on the PC
only (no runner job, Playwright `--workers=1`). No version bump, no tag, `main` untouched, no install, no site / device contact.

## 1. Contents per row

| # | row | from | what |
|---|---|---|---|
| 1 | `PROVISION-V2-2590` | 2.58.1 train | Push-only Provision-ISR NVRs: alarm reads the NVR does not list are never polled; the "יעד דחיפת התראות" panel shows the push target (add-on port 18091, path, heartbeat) |
| 2 | `PROVISION-TEST-CLARITY-2590` | 2.58.1 train | The NVR connection test names why it failed and the next step (typed reasons, TLS compatibility level) |
| 3 | `CAMWALL-SCALE-2590` (via `STICKY-BAR-2582`) | 2.58.1 train | Camera wall at scale (120+ cameras): paging, per-page live budget, filter by recorder / area / name, kiosk saved views, four Settings > Video & media rows; WebRTC connect bound for wall / kiosk tiles and the "WebRTC worked lately" guard |
| 4 | `STICKY-BAR-2582` | 2.58.1 train | The dropdown list follows its chip on scroll (`components/anchor-follow.ts`) |
| 5 | `GATE-OOM-2590` | 2.58.1 train | Gate engine only: a shard killed by the OOM killer is re-run alone, memory-aware slots |
| 6 | `TOKENS-LASTUSED-2590` | 2.59 train | Last-used time and masked address of access tokens / keys; migration `0230_key_last_used_addr.sql` |
| 7 | `AUTOMATION-HA2612-2590` | 2.59 train | Automations on HA 2026.12: multi-select, bulk delete, restore-all; bridge **0.10.11 -> 0.10.12** |
| 8 | `PLAYER-HA2612-2590` | 2.59 train | Player upgrades: zoom, picture-in-picture, keep-screen-on, the "how the video arrives" badge and panel |
| 9 | `SHADES-HOME-2590` | 2.59 train | Home shades: drawing per kind, slider, tilt, up to 4 shared favourite positions (setting `home.shade_positions`) |
| 10 | `WISKEY-PKG-2590` | 2.59 train | WisKey signed package install through Arx (verify, backup, atomic swap, rollback; pinned key `wiskey-2026-12`; Arx never restarts HA) |
| 11 | 2.58.0 gate run 3 fixes | both trains (`fe68f97db`, `1d13955b8`) | Capability-map provenance of `ha_bridge.py`; step-up ratchet listing for `PUT /infra/temperature/settings` + its test |
| 12 | `LOGO-INSTALLER-2590` | `origin/pilot/LOGO-INSTALLER-2590` @ `6d0d15dc1` | The installer logo's own placement (`brand.wl.placement`: with_company / with_product) and screens (`brand.wl.screens`: all / signin_home); defaults = behaviour before 2.59 |
| 13 | `WEBRTC-REACH-2590` | `origin/pilot/WEBRTC-REACH-2590` @ `5c91d6205` | "WebRTC מחוץ לאתר" diagnosis (`GET /system/video-services/webrtc-reach`), an ICE bound for every `auto` remote plan, the tab memory of an ICE miss, MSE-first walk, the `transport_fallback` audit reason |

Source heads: `release/2581-train` @ `8702a14e2` (first merged at `14150cfcf`, then its gate-fix merge), `release/2590-train` @
`31b519b15` (base `7442c2259`, then its gate-fix merge). Migrations: only `0230_key_last_used_addr.sql` is new; LOGO and WEBRTC add
none, the 2.58.1 train adds none. Numbers stay unique and in order (`0229` -> `0230`); nothing renumbered.

## 2. Merge log

`--no-ff`, one merge commit each, message `merge: RELEASE-2590-ALL - <what> (...)`.

| # | merged | merge commit | conflicts |
|---|---|---|---|
| a | `origin/release/2581-train` @ `14150cfcf` | `a078b4334` | 4 files, see 3.1 |
| b | `origin/pilot/LOGO-INSTALLER-2590` @ `6d0d15dc1` | `d0a82fba4` | none |
| c | `origin/pilot/WEBRTC-REACH-2590` @ `5c91d6205` | `ef67fc9af` | `sw-live-player.ts`, see 3.2 |
| d | `origin/release/2581-train` @ `8702a14e2` (gate run 3 fixes) | `5366d5bde` | none (test files only) |
| e | `origin/release/2590-train` @ `31b519b15` (the same fixes) | `832a27290` | none (no file change) |

Assembly fixes, each its own commit:

| commit | fix |
|---|---|
| `8cf95f44b` | Wire ratchet 898 > 897 (`video_services` 3 -> 4): WEBRTC-REACH's new route had no response model. New `wire/video_services.py` (`VideoServicesWebrtcReach`, the exact shape of `webrtc_reach.report`: classes, counts, port, never an address), `**wire(...)` on the route, the 3 older routes in `UNMODELLED`, family `VideoServices` in `gen_wire_types.py`, generated `wire-video-services.ts`. Baseline not raised |
| `3b9232020` | `contracts/API_INVENTORY.md` regenerated: 1969 -> 1979 routes (the 2.59 train had not regenerated it: WisKey package x6, automations x2, shade favourites x1; the WEBRTC route was already in) |
| `da9956f0d` | Design ratchet, see section 5: LOGO +3 colours / +19 px, WEBRTC +15 px moved onto the tokens. Baseline not raised |
| `df4ad69e5` | Typecheck TS2339: a comment of `da9956f0d` quoted a selector in backticks inside the `css` template literal |
| `be600e007` | Step-up ratchet flagged `PUT /home/shades/{entity_id}/favourites` (SHADES-HOME-2590), see 3.3; listed in `ALLOWED_ROUTES` + behaviour test |
| `d9abbf6ff` | `test_wire_routers_b_2450::test_no_raw_sql_came_back_into_the_router[cameras]`: CAMWALL-SCALE put the area-filter SELECT into `routers/cameras.py`; moved to `services/cameras_store.camera_floor_anchors` (same SQL, same fallback). This one also fails on `release/2581-train` by itself |
| `f59e10fa7` | `unit-webrtc-reach-2590` "the memory is the tab memory…" failed after `unit-camwall-scale-2590` in the same worker (module-level `webrtcWorkedAt` left at 10000); the test clears it with `noteWebrtcWorked(0)` first. Product code unchanged |

## 3. Conflicts and resolutions

### 3.1 The 2.58.1 train into the 2.59 train

- `frontend/src/components/sw-camera-tile.ts` - one `<sw-live-player>` line: kept CAMWALL's `.fastFallback` and PLAYER's `arrival=` attribute.
- `frontend/src/i18n/lang/en/i18n/msg/components.ts`, `msg/live.ts`, `smplwise_vms/backend/smplwise/error_text_en.json` - append-at-end
  packs: both blocks kept (2.59 first, then 2.58.1; the JSON junction got its comma). No duplicate key in any of the three.
- `scripts/design_ratchet_baseline.json` - no conflict; the tree carries the 2581 values (native-select 263 owner-approved, px-literal 25509).
- `settings_store.py` / `routers/settings.py` - only the 2.58.1 train changed them; auto-merged, every key kept.
- Generators re-run instead of hand edits: `node scripts/i18n-split-langs.mjs` (nothing to move), `gen_wire_types.py` (see `8cf95f44b`),
  `api_inventory.py` (see `3b9232020`).

### 3.2 WEBRTC-REACH-2590 against CAMWALL-SCALE-2590 in `sw-live-player.ts` (both sides kept)

- Imports: WEBRTC's names plus CAMWALL's `noteWebrtcWorked`.
- Fields: PLAYER's arrival / PiP state and WEBRTC's `planWebrtcDown`, `iceMissed`, `transportWhy`.
- `steps()`: MSE first when `wallMseFirst` (CAMWALL) or `planWebrtcDown` (WEBRTC); both only with `memory` true, so `planExhausted()` reads
  the plan as the server built it.
- Connect bound: a wall / kiosk tile keeps `WEBRTC_CONNECT_WALL_REMOTE_MS`; every other player takes `webrtcConnectBound()` (also 8 s on
  the remote plan, the LAN bound outside it).
- ICE miss: WEBRTC's `iceMissed = true` + `if (this.laddered) noteWebrtcUnreachable()` - a superset of CAMWALL's wall-only mark.
- The `WEBRTC_WORKED_MS` guard lives inside `noteWebrtcUnreachable` (`api/video-policy.ts`, auto-merged), so it wraps every unreachable
  mark in the player (all six call sites go through it; nothing writes `WEBRTC_DOWN_KEY` directly); `onPlaying()` still calls
  `noteWebrtcWorked()`.

### 3.3 Step-up ratchet: `PUT /home/shades/{entity_id}/favourites`

The scan reaches `door.unlock` / `access.doors.open` through `services.door_authority` (`check`, `UnlockScope.__init__`,
`_unlock_decisions`) because the route calls `build_overview()` to find the shade and its `can_control` in the caller's own home
overview; the door tiles of that overview carry those permissions as view flags. The route writes only the shade's favourite positions
and an audit row. Listed in `ALLOWED_ROUTES` (route-scoped) rather than `ALLOWED_REFERENCES`: the flagged references are
`door_authority`'s own functions, which the real door-opening routes also reach, so allowing them by reference would silence the
ratchet for every door route. New `test_shade_favourites_are_not_gated_and_open_nothing`: a stale enrolled owner saves favourites (200,
no `auth.step_up.required`, no `call_service`, no door / unlock audit row, one allowed `home_interface.shade_positions.set`), and the same
stale session is still refused the gated temperature system key (403 `step_up_required`).

## 4. PC results (Windows PC, Python 3.12 `.venv`, Node 24.21.0; real runs; backend counts from `--junitxml`)

Final head of the checks: `f59e10fa7` (the code head; this note is docs only).

| check | where | result |
|---|---|---|
| `npm run typecheck` (tsconfig.tests + tsconfig.scripts) | `f59e10fa7` | exit 0 |
| `tsc --noEmit -p tsconfig.json` (app) | `f59e10fa7` | exit 0 |
| `tsc --noEmit -p tsconfig.tests.json` | `f59e10fa7` | exit 0 |
| `npm run lint` | `f59e10fa7` | exit 0 |
| `scripts/gen_wire_types.py --check` | `f59e10fa7` | exit 0 |
| `scripts/wire_ratchet.py` | `f59e10fa7` | 897 unmodelled = baseline 897 (was 898 before `8cf95f44b`) |
| ruff F lane, `scripts/gate/lint_backend.py --gate` (system Python 3.12; the `.venv` has no ruff) | `d9abbf6ff` | 0 findings |
| `scripts/i18n_backend_errors.py` | `f59e10fa7` | exit 0, 0 without English |
| `scripts/api_inventory.py` | `3b9232020` | 1979 routes (committed) |
| `node scripts/i18n-split-langs.mjs` | `ef67fc9af` | nothing to move |
| `scripts/design_ratchet.py` | `f59e10fa7` | exit 0, section 5 |
| pytest A - every `test_provision_*` (incl. push_only / v2 / test_clarity), `test_nvr_connection`, `test_cr022_security_review`, `test_camwall_scale_2590` | `be600e007` | 542 passed |
| pytest B - `test_tokens_lastused_2590`, `test_mfa_devicekey_2490`, `test_automation_ha2612_2590`, `test_bridge_080`, `test_bridge_runnable`, `test_lovelace_card`, `test_bridge_config_drift`, `test_home_shades_2590`, `test_home_interface`, `test_wiskey_pkg_2590` | `be600e007` | 294: 293 passed, 1 skipped |
| pytest C - `test_logo_installer_2590`, `test_white_label_097`, `test_webrtc_reach_2590` | `be600e007` | 72 passed |
| pytest D - `test_migrations`, `test_migration_downgrade_check`, `test_migrations_263_upgrade`, every `test_wire*`, `test_singletons_registered`, `test_error_contract_inventory_2490`, `test_i18n_errors_en_2520`, `test_wiskey_nofallback_2_2530` | `be600e007` | 541: 540 passed, 1 failed (`test_wire_routers_b_2450[cameras]`, fixed in `d9abbf6ff`) |
| pytest - `test_wire_routers_b_2450` + `test_camwall_scale_2590` after the fix | `d9abbf6ff` | 75 passed |
| pytest - the whole `test_mfa_stepup_gates_2490.py` + `test_capmap_295.py` | `f59e10fa7` | 86 passed |
| node unit specs (`playwright.unit.config.ts`, `--workers=1`): `unit-automation-ha2612-2590`, `unit-brand-logo`, `unit-camwall-scale-2590`, `unit-logo-installer-2590`, `unit-player-ha2612-2590`, `unit-provision-push-setup-2590`, `unit-provision-test-clarity-2590`, `unit-shades-home-2590`, `unit-webrtc-reach-2590`, `unit-white-label`, `unit-i18n-lang-packs-2443`, `unit-i18n-en-ratchet-2490` | `f59e10fa7` | 132 passed (first run: 131 + 1 failed, fixed in `f59e10fa7`) |

All pytest runs with `SW_WIRE_STRICT=1`, one process per group.

## 5. Design ratchet (`scripts/design_ratchet.py`, baseline = the 2581 values, not raised)

Per-ref counts of the files that moved (base `5f38a480f` / 2581 / 2590 / LOGO / WEBRTC / combined before the fix):

| file | metric | base | 2581 | 2590 | LOGO | WEBRTC | combined |
|---|---|---|---|---|---|---|---|
| `screens/system-brand-installer.ts` | color-literal | 4 | 4 | 4 | 7 | 4 | 7 |
| `screens/system-brand-installer.ts` | px-literal | 60 | 60 | 60 | 79 | 60 | 79 |
| `components/sw-webrtc-reach.ts` | px-literal | 0 | 0 | 0 | 0 | 15 | 15 |
| `screens/system-security-wiskey-package.ts` | px-literal | 0 | 0 | 1 | 0 | 0 | 1 |
| `screens/live-wall.ts` | px-literal | 75 | 74 | 75 | 75 | 75 | 74 |

Combined after the merges: color-literal 1987, px-literal 25543 (UP). After `da9956f0d`: every metric at or below the baseline -
color-literal **1984**, px-literal **25509**, undefined-token 0, native-dialog 3, native-select **263**, native-table 58, hand-switch 160,
scroll-container 13 (exit 0). The fix keeps pixel values: `--sw-s-*` / `--sw-fs-2xs` for the same sizes, media queries in em
(599px = 37.4375em, 899px = 56.1875em), `thin` hairlines; the installer preview's light surface shares the existing `.tile.light` rule,
its ink is written once (`--bi-light-ink`), and the stub grey is that ink at 55% (`color-mix`) instead of a new `#8a93a6` literal - a
near-identical grey on the white bar, to be confirmed by the pixel refresh of that screen.

## 6. Runner plan (lead, on an idle runner; nothing was started from here)

1. **Gate engine first** - install the `GATE-OOM-2590` engine from this tree exactly as `RELEASE-2581-TRAIN.md` "Runner install of the
   gate engine" says (worktree of `origin/release/2590-all`, `engine_sync.py install` dry run, `--apply --suffix .bak_2590`, the three
   selftests, `engine_sync.py check --ref origin/release/2590-all`). The gate refuses an installed engine that differs from the tree.
2. **Pixel baseline refresh, for every changed screen, on this branch, before the gate** (`--update-snapshots` for the new specs, a
   re-check of the existing pixel specs of the same screens, before/after compare shots light + dark, desktop + phone):
   - camera wall and kiosk (CAMWALL: paging toolbar, filters, full wall; PLAYER: tile arrival badge) - `pixel-skin-qa-2403`, `pixel-medium-rest-2540`;
   - live camera screen (PLAYER: zoom group, arrival badge / panel, PiP);
   - Settings > Video & media (CAMWALL's four rows; WEBRTC's "WebRTC מחוץ לאתר" section in the video-service card);
   - NVR connection form, connection test result and the push-setup panel (PROVISION x2);
   - home / home-simple shades screen (SHADES; `pixel-shades-home-2590` skips without a Linux baseline);
   - automations list / cards / bulk dialogs / recycle bin (AUTOMATION);
   - the four key lists with the masked address line (TOKENS);
   - Settings > Security > WisKey, the "גרסת WisKey" card (WISKEY-PKG);
   - Settings > General > System appearance > Installer branding, the new "מיקום" tab and preview, plus the shell top row with installer
     branding on (LOGO; also confirms the `color-mix` stub grey of `da9956f0d`);
   - dropdown chip screens (STICKY-BAR; expected unchanged).
3. **The rows' page specs** (preview server): `evidence-camwall-scale-2590`, `sticky-bar-2582`, `wall-live-count`, `evidence-wall-hide`,
   `evidence-provision-connection`, `evidence-provision-test-clarity-2590`, `evidence-tokens-lastused-2590`, `evidence-automation-ha2612-2590`,
   `evidence-player-ha2612-2590`, `evidence-remote-video`, `evidence-frigate-settings`, `shades-home-2590`, `home-simple-2420`,
   `evidence-wiskey-package-2590`, `evidence-logo-installer-2590`, `evidence-webrtc-reach-2590`. The WISKEY-PKG runner jobs
   (`p2590_wp_be.sh`, `p2590_wp_fe.sh`) are covered by the full gate below.
4. **One FULL gate** (`--full`, GATE-OOM engine installed): full backend suite in shards, evidence / layout / pixel suites, page-unit lane
   (`SW_UNIT_PAGES=1`), full node unit lane, unused-exports `--enforce`, bundle budget, production build, release check. At release
   preparation the shipped UI is rebuilt (`npm run build:addon`) so the build-stamp check passes; then the version bump to 2.59.0 and the tag.

## 7. Install note

- **Bridge 0.10.12** (AUTOMATION-HA2612-2590) needs **one Home Assistant restart** after the add-on install, to load the bridge. The owner
  approved that one restart at the **NMC** site. Until the restart the backend refuses the new automation press words with
  `bridge_too_old` (by design); everything else works.
- The add-on's `18091/tcp` port mapping (Provision push) is an add-on configuration change done by the owner (section 8), and needs an
  add-on restart, not an HA restart.
- WisKey packages are installed only through Arx (WISKEY-PKG-2590); Arx never restarts Home Assistant itself.

## 8. The owner's steps at NMC (after the install)

Provision push (port 18091 and the NVR alarm server):
1. Add-on > Configuration > Network: give `18091/tcp` a host port (18091 is fine), save, restart the add-on.
2. Arx, per NVR: Settings > NVR connection > edit > "אירועים" = "דחיפה מהמכשיר", save (restart when asked).
3. "יעד דחיפת התראות" > "הצג": no warning note should remain; copy the values.
4. On each NVR's web page, alarm server settings: switch ON; server address = the IPv4 address shown; port = the port shown; URL = the
   path shown (starts with `/`, ends with `/SendAlarmStatus`); heartbeat ON, 30 s (5 to 30 works). Save.
5. Verify (read-only): one add-on log line per NVR "GetSupportedAPIs lists no alarm-status read; alarms arrive only by push", no more
   `provision events (...): source_error ... HTTP 400`; the panel shows "התקבלו N הודעות מה־NVR" with N growing within a minute; a motion
   event on a camera you walk past; the NVR health card says "קבלת התראות: בדחיפה בלבד".

Camera wall (62 cameras on three recorders):
1. Settings > Video & media: wall profile "משני"; cameras per page 16 (4x4); page maximum 48 (default); `media.max_live_sessions` about
   48 + 10% for three screens; remote streams per entry 9-16.
2. Open the wall: one slim toolbar row, paging by arrows / swipe / keys; pages above 16 tiles play the sub stream; tiles over the page
   budget show refreshing stills, not "מתחבר…".
3. Filter by recorder, by area (cameras placed on maps) and by name.
4. Kiosk: save a view, open it from the kiosk button (`#/kiosk/all?view=<id>`), page rotation every 20 s on an unattended screen.
5. Remote viewer: a tile that cannot reach WebRTC moves to MSE within about 8 s, and the next tiles start on MSE. Settings > Video & media
   > "WebRTC מחוץ לאתר" > check: the verdict and the next steps (forward the WebRTC port or add a candidate; MSE works meanwhile).
6. Scroll the infrastructure and security pages with a dropdown open: the list follows its chip.
   NVR / go2rtc stream settings and bandwidth numbers: `docs/changes/CAMWALL-SCALE-2590.md`.

Logo placement:
1. Settings > General > System appearance > Installer branding > "מיקום": choose "ליד לוגו היזם" and "כניסה ומסך הבית" (the owner's NMC
   choice; the row does not apply it), save.
2. Check: the installer logo beside the developer logo on the sign-in page and the home screen; inner screens show no installer logo and no
   gap.

## 9. NOT_RUN

(At writing; section 10 records what the runner prep ran since.) Everything on the runner (section 6), any Playwright page / evidence / pixel spec, the full backend suite, `selftest_gate.py` (POSIX
only), the production build, and any live site, NVR, Home Assistant or WisKey contact.

## 10. Runner prep (pixel + page specs)

Done on the runner before the full gate (section 6 items 2 and 3, plus the coordinator's freeze exceptions), on preview servers at
`127.0.0.1` (the vite dev server at `localhost` for the specs that import `/src`), Playwright workers 1-2, never beside another job. Raw
outputs on the runner: `~/work/r2590px_c1_out` ... `~/work/r2590px_c6_out`, `~/work/r2590px_bisect_out`. Before/after shots (not in
git): `private-evidence/release-2590-pixel/` of the main tree.

### 10.1 Late merges (content freeze; `--no-ff`, `merge: RELEASE-2590-ALL - late fixes from <row>`)

| merged | merge commit | note |
|---|---|---|
| `AUTOMATION-HA2612-2590` @ `18341fd9d` | `c6d5615ae` | none |
| `TOKENS-LASTUSED-2590` @ `13660bbb1` | `171323f78` | none |
| `PLAYER-HA2612-2590` @ `a6cf410e6` | `fe6a8d609` | none |
| `SHADES-HOME-2590` @ `f83fc3b65` | `75b9f1b07` | none |
| `TOKENS-LASTUSED-2590` @ `922a88a86` | `7a35ac8ed` | none |
| `PLAYER-HA2612-2600` @ `42f641581` (phone wall tile baselines) | `f25fb2da9` | none |
| `PROVISION-TEST-CLARITY-2590` @ `52f385e2f` | `a74539b12` | `nvr-connection-form.ts` `.alertbox`: the head's version kept (`calc(var(--sw-s-1) * 2.5)` / `* 1.5`, the same 10 px / 6 px), design ratchet at baseline |
| `SHADES-HOME-2600` @ `9e66baff1` (Linux baselines of `pixel-shades-home-2590`) | `51fa614d0` | they match the `f83fc3b65` look: 8/8 pass at the head |
| `AREA-CAMS-128-2590` @ `b36b11779` (owner 09.12) | `43fc4c183` | none |

### 10.2 Fixes on the release branch

| commit | fix |
|---|---|
| `2e923b210` | unused-exports `--enforce`: six row exports made file-local or removed (nothing imported them) |
| `17aafee93` | `evidence-logo-installer-2590`: the shell checks read the shell's own `sw-brand` (`:not([decorative])` - Settings > General has 4 decorative previews); `evidence-wiskey-package-2590`: the request recorder writes `null` for a request without a body |
| `57e78183e` | `evidence-player-ha2612-2590`: the mini-map press 8 px inside its corner (3 px fell outside the 12 px rounded clip and hit the video); `evidence-webrtc-only`: runs with `media.wall_mse_fallback` off (CAMWALL's default-on wall fallback turns an explicit WebRTC choice into `auto` on wall / kiosk tiles - **behaviour change, see 10.5**) |
| `00910c610` | Linux baselines, see 10.3 |
| `1851c0cdb` | `evidence-camwall-scale-2590` "only the page shown streams": a phone streams only the tiles on its screen (16 do not fit 390x844; 14 on the runner). Fails on `release/2581-train` alone too (bisected) |
| `e9e978277` | `unit-camera-card-definition`: reads `relayWsUrl(this.livePath, this.transportWhy)` (WEBRTC-REACH) |
| `235eacc04` | `unit-i18n-api-2442` msg/api-video: the "WebRTC מחוץ לאתר" section reads its words from the components table (4 unused keys out of api-video, 3 added to components) |
| `3cc16a08a` | product: `sw-zoom-surface.ts` - the mini-map and the zoom hint no longer fade text in (entrance moves only / appears at once; both still fade out; reduced motion still); `api/webrtc-reach.ts` imports `wire-video-services` and declares its `WireContract` |
| `609ee9536` | six source guards of the node unit lane read the merged rows: settings chunk budget 540,000 -> 575,000 B (546,728 measured, no new module; LOGO +6.5 kB, CAMWALL/WEBRTC +6.1 kB); `wire-automations` off the not-imported baseline; the shade panel ON_STACK via sw-home, `sw-player-pop` allow-listed with its reason (stack follow-up for 2.60); the still flash listed as in-page; two local clocks recorded; the kiosk tile pattern allows `>=` |

### 10.3 Baselines that moved (`00910c610`, plus the two merged baseline sets)

| baseline | why |
|---|---|
| `visual-matrix` `live-wall-ready-{light,dark}-{desktop,tablet}` (4) | CAMWALL-SCALE-2590: the slim paging toolbar of the wall (intended) |
| `pixel-skin-qa-2403` `wall-icons-domus-light-390-mobile` | CAMWALL-SCALE-2590 wall toolbar on the phone (intended; bisected to the 2.58.1 train line) |
| `pixel-skin-qa-followup-2404` `chip-3col-classic-light-390-mobile` | PLAYER-HA2612-2590 tile arrival badge; regenerated on the head (the 2600 file differed by 145 px of anti-aliasing) |
| `pixel-skin-qa-followup-2404` phone wall tiles (from `42f641581`) | PLAYER-HA2612-2590 arrival badge (row baselines, pass at the head) |
| `pixel-shades-home-2590` (from `9e66baff1`) | new spec, SHADES-HOME-2590 (row baselines, 8/8 at the head) |

Not refreshed: `pixel-wiskey-station-media`, `pixel-wiskey-talk-dial-2382` pass against their existing baselines at the head (c2, c3,
c4; the row's 19 diffs were not reproduced on `127.0.0.1`). `pixel-physical-confirm-2540` mobile light failed twice only inside
full-sweep runs at workers 2 (a ~58 px green dot) and passes on every line and alone 12/12 (workers 1 and 2, x3) and in c3 / c4: a
flake, no baseline change. The four account "Security" shots of `pixel-home-account-2530` pass 8/8 on `127.0.0.1` (c1, c2, c3); they
differ only when the UI is served on the network address.

### 10.4 Results

| run | head | result |
|---|---|---|
| c4 | `1851c0cdb` | 74 pixel spec files (`-g pixel-stable`, desktop + mobile, workers 1): 859 passed, 156 skipped, 0 failed. Visual matrix `--touched`: 72/72 pass. All 16 page specs of 6.3 + `evidence-webrtc-only`: green (`evidence-camwall-scale-2590` 27 passed at workers 2 and at workers 1). `evidence-remote-video` with the fixture backend (`setup_fake_devices.py`): 16 passed |
| c5 | `235eacc04` | node unit lane (all, workers 1): 5936 passed, 34 skipped, **7 failed** (fixed in `3cc16a08a` / `609ee9536`). Page-unit lane on the preview (workers 2): 157 passed, 28 skipped, 16 failed - all 16 in the four `unit-mfa-*` specs that import `/src` and run on the vite dev server at `localhost` (the gate runs them there; re-run in c6). `evidence-webrtc-reach-2590` 12 passed; `evidence-frigate-settings` 16 passed; `evidence-camera-card` needs its fake HA backend (re-run in c6). Visual `--touched` 72/72. Backend (camera card, device layouts, envelope family 3, tokens): 86 passed |
| c6 | `609ee9536` | node unit lane (all, workers 1): 5943 passed, 34 skipped, 0 failed. The four `unit-mfa-*` page-unit specs on the vite dev server at `localhost`: 19 passed, 7 skipped. `evidence-player-ha2612-2590` 18 passed (16 skipped by design); `evidence-webrtc-reach-2590` 12 passed; `pixel-skin-qa-2403` + `pixel-skin-qa-followup-2404` 10 passed (10 skipped); visual `--touched` 72/72; `evidence-camera-card` with its fake HA backend (`devices_fake_ha.py`, c7 on the same commit): 15 passed, 1 skipped. Backend lint lane as the gate runs it (`scripts/gate/lint_backend.py --gate`): 0 findings |

PC (Windows) at `609ee9536`: `tsc` app 0, `typecheck` 0, eslint 0 on the changed files, unused-exports `--enforce` OK, design ratchet at
baseline (color-literal 1984, px-literal 25509, native-select 263), the seven changed / touched unit specs 57 + 11 passed.

### 10.5 What the gate reader should know

- **WebRTC on the wall:** with CAMWALL's `media.wall_mse_fallback` on (the default), a wall / kiosk tile set to WebRTC is played as
  `auto` (MSE when WebRTC does not connect). The owner's 2026-10-01 rule "an explicit WebRTC choice never opens MSE" holds on wall and
  kiosk only with "קיר: מעבר אוטומטי ל־MSE" off. `evidence-webrtc-only` now runs with it off.
- **Shades panel (look, not fixed - content freeze):** in `pixel-shades-home-2590`'s panel shots the drawing tile's hint "אפשר גם לגרור
  את הציור" sits on a dark band and is hard to read in light; in dark the tile is barely set off and the band is black. For 2.60.
- **Player:** the mini-map's finger-sized `::before` area is clipped by its own `overflow: hidden` (minor); `sw-player-pop` is not on
  the modal stack (no Tab trap on the phone sheet) - 2.60 follow-up.
- `ruff` over the row test `tests/test_tokens_lastused_2590.py` reports 8 F811 (pytest fixtures imported and used as parameters); the
  gate's lint lane covers `smplwise/` only.
- No file under `scripts/gate/` changed.

### 10.6 NOT_RUN

The full backend suite, `selftest_gate.py`, the full gate (section 6 item 4), the production add-on build (`build:addon`), and any live
site, NVR, Home Assistant or WisKey contact.

## 11. Gate run 1 stop and fixes

Gate run 1 (`--full` on `bde2d21a3`, 09.12 03:14 UTC) stopped after 5 minutes (early layout stage, fail-fast). Report:
`~/smplwise-results/gate_release-2590-all_bde2d21a3.{md,gate2.md,early.md,json}` on the runner.

### 11.1 The gate's hard failures, one by one

| # | failure | kind | fix |
|---|---|---|---|
| 1-6 | `[lint]` spec lint (`scripts/gate/lint_spec_waits.py`, spec files added since the base): a geometry read after a click with no animation wait - `evidence-automation-ha2612-2590.spec.ts:42` and `:98`, `evidence-camwall-scale-2590.spec.ts:235` and `:322`, `evidence-logo-installer-2590.spec.ts:93`, `evidence-player-ha2612-2590.spec.ts:257` | real (new specs of the 2.59 rows) | `settle(page)` (`tests/helpers/settle.ts`) before each read; `:42` was the `pick()` helper - the settle now ends `pick()` (the bulk bar slides in). `lint_spec_waits.py --new-since v2.58.0`: 0 findings in 19 files |
| 7 | `[fe_static]` entry-chunk budget: gzip 679,615 B (budget 670,000), raw 2,339,485 B (budget 2,316,000) | real | 11.2 - code moved off the entry, budget not changed |
| 8 | `[release_check]` "shipped UI bundle built from these sources (www/build-stamp.json)": stamp of `c2904346c` (2.58.0) | real (no rebuild since 2.58.0) | 11.3 - `build:addon` at the fix head |
| 9 | `[preview]` `evidence-mobile-wall-kiosk.spec.ts:252` [mobile] deep equality (failed again alone) | stale expectation | 11.4 |
| - | `[gate] early layout stage failed` | follow-on (the stop itself, counted as a run fault) | none needed |

Not failures (checked in the logs): backend shards s1-s4 were cut off by the stop with no failed or errored test in their progress
logs (s1 38 %, s2 3 %, s3 17 %, s4 34 %); s5 / s6 / s7 (the single-file shards) passed 11 / 7 / 28. Ruff F lane 0 findings; tsc and
the production build passed; unused-exports `--enforce` passed; the add-on image build passed (both base images, import / create_app /
healthz / tools / run.sh); requirements check ok. `fe_static_eslint.log` is empty: ESLint did not finish before the stop (NOT_RUN in
the gate; run here, see 11.6).

### 11.2 Entry chunk (`perf(entry)` commit)

Per-module attribution from the entry's source map, `v2.58.0` vs `bde2d21a3` (runner vite builds): +50.8 KB raw, almost all
PLAYER-HA2612-2590 - new in the entry `sw-zoom-surface` 11.0 KB, `sw-player-pop` 6.4 KB, `sw-arrival-panel` 4.9 KB, `player-arrival`
2.2 KB, `player-zoom` 1.8 KB, `anchor-follow` 1.4 KB (STICKY-BAR), `player-pip` 0.6 KB; growth of `sw-live-player` +12.2 KB and
`sw-camera-tile` +6.7 KB (badge, still countdown, CSS).

Moved off the entry (no behaviour change intended):
- `components/player-lazy.ts` (new): the live player and the camera tile no longer import the zoom (`sw-zoom-surface` + `player-zoom`)
  and the explanation (`sw-player-pop` + `sw-arrival-panel`). The zoom loads when the element is `zoomable` (only the camera's own
  screen, `screens/live-camera.ts`, which imports it itself and is a lazy route screen); the explanation loads as soon as a badge with
  its closed panel is drawn, and again on the press. Before the chunk lands the closed panel has no light children and draws nothing;
  the definition upgrades it in place with the properties the template set. Zoom calls go through `zoomReady` (a no-op instead of a
  TypeError before the definition).
- `api/ice-servers.ts` (new): the player imported `LIVE_ICE_SERVERS` from `api/video-conn-test.ts`; Rollup therefore kept the whole
  connection test (14.5 KB raw, used only by its settings page) in the entry.
- `api/system-restart.ts` (new): the video service picker imported `restartArx` from `api/system-update-runs.ts`, which kept that
  module (6.1 KB raw) in the entry. `restarts-card.ts` imports it from the new module too.
- `scripts/lazy-tags-check.mjs`: the five modules on `NOT_IN_ENTRY` (the unit lane runs the check).

| entry (runner vite build) | raw | gzip |
|---|---|---|
| `v2.58.0` | 2,288,730 | - |
| `bde2d21a3` (gate run 1) | 2,339,485 | 679,615 |
| after the fix (`8d09d27ac`) | 2,293,879 | 665,850 (budget 670,000: 4,150 B left; raw 22,121 B left) |

`scripts/gates-baseline.json` is not changed. Margin is small: the next row that adds to the entry should move something too.

### 11.3 The shipped UI and the build stamp (`build(www)` commit)

The check needs `www/build-stamp.json` to hash to the frontend sources of the tree, at the `config.yaml` version. Earlier releases:
2.54-2.58 bumped the version first (`release: X version bump`), then rebuilt (`release: X - rebuilt UI at <sha>`), then ran the gate on
the rebuild commit (2.58.0: `295cfbcc9` bump -> `d73c27276` rebuild -> gate run 1 on `d73c27276`). Section 6 item 4 of this note
put the rebuild before the bump; this run follows the lead's instruction (no bump on this branch) and rebuilt at **2.58.0**:
`npm run build:addon` on the runner at `8d09d27ac` (0 untracked stamp inputs, package-lock identical to the linked node_modules),
`SW_SOURCEMAP_ARCHIVE` pointed at a scratch folder - with the default the archive of the released 2.58.0 maps
(`~/smplwise-results/sourcemaps/2.58.0`) would have been replaced. Result: arx-shell-2.58.0, 0 `.map` files, stamp 2192 files,
`inputs_sha256` f9f42072f112..., `source_commit` 8d09d27ac; `release_check.py` (runner and PC): both shipped-UI checks ok, RESULT ready.

**Consequence:** the version bump to 2.59.0 changes the version the stamp and `arx-sw.js` must carry, so the bump needs one more
`npm run build:addon` + commit (with the scratch `SW_SOURCEMAP_ARCHIVE` not needed then: the 2.59.0 folder is new). If the bump
comes after the green gate, that rebuild ships a bundle the gate did not run on (same sources, only the version string differs); the
2.54-2.58 order (bump, rebuild, then gate) avoids that.

### 11.4 `evidence-mobile-wall-kiosk.spec.ts:252` [mobile]

The test opens the kiosk at 1280 x 800 and pins the desktop layout list to `2x2 ... 6x4`. CAMWALL-SCALE-2590 (owner 08.12) added
`6x5`, `7x5`, `8x5`, `8x6` to `kiosk-wall.ts` `LAYOUTS` on purpose ("up to 8 x 6 (48 tiles) on a large TV",
`docs/changes/CAMWALL-SCALE-2590.md`). A stale expectation, not a product bug: the list in the test now ends at `8x6`. The spec is
phone-only (`hasTouch`), which is why only [mobile] failed and why the row's desktop runs did not see it.

### 11.5 Three more stale specs from the same row (found while checking, not reached by gate run 1)

CAMWALL-SCALE-2590's `media.wall_mse_fallback` (default on) plays a wall / kiosk tile set to WebRTC as `auto` (section 10.5). Three
wall specs that pin the explicit-WebRTC behaviour failed the same way on the unmodified `bde2d21a3` build (base run on the runner) and
now run with the setting off, as `evidence-webrtc-only` already does (`57e78183e`):
`evidence-wall-pano.spec.ts` (4 tests), `evidence-video-sub-fallback-2402.spec.ts:95`, `evidence-video-transport-2400.spec.ts:142`.
The full gate would have reported them in its preview stage.

### 11.6 Results (real runs)

Runner (`~/work/fix2590g_1` = `bde2d21a3` + the fix commits as a patch; `~/work/fix2590g_3` at `8d09d27ac` for the rebuild),
preview servers on `127.0.0.1`, Playwright `--retries=0`:

| check | result |
|---|---|
| `tsc --noEmit -p tsconfig.json`, `npm run typecheck`, `npm run lint` | exit 0 / 0 / 0 |
| `npm run build` + `bundle-budget.mjs --dir dist --enforce` | OK, gzip 665,850 / raw 2,293,879 |
| `lazy-tags-check.mjs`, `unused-exports.mjs --enforce` | OK / OK |
| `scripts/release_check.py` after the rebuild (runner and PC) | RESULT ready (PC: the TR-03 nightly check is NOT_CHECKED, no results folder there) |
| `evidence-mobile-wall-kiosk` desktop + tablet + mobile | 8 passed, 16 skipped (phone-only spec; :252 passed on mobile) |
| wall / kiosk specs, desktop + mobile: `evidence-kiosk`, `-kiosk-polish`, `-kiosk-principal`, `evidence-camwall-scale-2590`, `wall-live-count`, `evidence-wall`, `-wall-hide`, `-wall-live-cap`, `-wall-phone`, `-wall-alerts`, `-wall-answers-2400`, `-wall-followups-2390`, `-wall-plan`, `evidence-webrtc-first`, `layout-dropdown-fit`, `evidence-fe-promises-2442` | all exit 0 (8 + 27 + 10 + 22 + 3 + 25 + 10 + 10 + 11 + 20 + 16 + 10 + 2 + 2 passed; `evidence-kiosk`, `-kiosk-principal` skip on these projects) |
| `evidence-wall-pano` before / after 11.5 | 4 failed (also on `bde2d21a3` unmodified) / 4 passed |
| `evidence-video-sub-fallback-2402`, `evidence-video-transport-2400` before / after 11.5 | 1 + 1 failed (also on `bde2d21a3` unmodified) / 6 + 9 passed |
| player / video specs touched by 11.2: `evidence-player-ha2612-2590`, `evidence-webrtc-only`, `evidence-player-error-text-2530`, `evidence-video-conn-test`, `evidence-video-services-2431`, `evidence-system-update-apply`, `evidence-webrtc-reach-2590` | 18 / 13 / 7 / 9 / 6 / 116 / 12 passed |
| specs of 11.1 lint fixes: `evidence-automation-ha2612-2590`, `evidence-logo-installer-2590` (+ camwall, player above) | 8 / 6 passed |
| pixel: `pixel-skin-qa-2403`, `-followup-2404`, `pixel-wall-followups-2390`, `pixel-wall-plan`, `pixel-player-error-text-2530`, `pixel-audit30g-video` | 5 / 5 / 5 / 8 / 4 / 16 passed |
| node unit lane, all (`playwright.unit.config.ts --workers=3`) | 5946 passed, 32 skipped, 0 failed |
| `lint_spec_waits.py --new-since v2.58.0` (PC) | 0 findings in 19 files |

PC (Windows, Node 24.21.0, Python 3.12): `tsc --noEmit -p tsconfig.json` 0, `npm run typecheck` 0, `npm run lint` 0,
`unused-exports.mjs --enforce` OK, `lazy-tags-check.mjs` OK, `scripts/design_ratchet.py` exit 0 (every metric at the baseline:
color-literal 1984, px-literal 25509, native-select 263), `release_check.py` RESULT ready.

No file under `scripts/gate/` changed. Commits: `294408d56` (entry), `8d09d27ac` (kiosk + spec lint), `5e5c64366` (www rebuild),
`474d55c11` (11.5 specs) and this note (tests / docs only: not build-stamp inputs, the stamp stays valid).

### 11.7 NOT_RUN

The full gate (the lead starts it), the full backend suite, the remaining preview / pixel specs outside 11.6, `selftest_gate.py`, any
live site, NVR, Home Assistant or WisKey contact.

### 11.8 Version bump and the release rebuild (the 2.54-2.58 order, lead's decision)

| commit | what |
|---|---|
| `8a719c91f` | version 2.59.0 (`config.yaml`, Dockerfile label, `smplwise/__init__.py`), new bilingual CHANGELOG head 2.59.0, `contracts/API_INVENTORY.md` regenerated (1979 routes); PC: `test_version` + `test_release_notes_marker` 9 passed |
| `1186d8fc2` | the shipped UI rebuilt on the runner at `8a719c91f` with the default source-map archive (`~/smplwise-results/sourcemaps/2.59.0`, 380 maps): arx-shell-2.59.0, stamp 2192 files, `inputs_sha256` f9f42072f112... (the same sources as `5e5c64366`), 0 `.map` shipped; `release_check.py` on the runner and the PC: RESULT ready (only the `v2.59.0` tag missing) |

The 2.58.0-stamped build of `5e5c64366` is replaced; its scratch map archive is deleted. Commits after `1186d8fc2`: this note only (no
stamp input). No tag.

## 12. Gate run 2 failures and fixes

Gate run 2 (`--full`, `ea875e9db`, 192 min) failed with 32 test failures, 0 hard failures. Reports on the runner:
`~/smplwise-results/gate_release-2590-all_ea875e9db.{gate2.md,md,json}`, logs in `gate_release-2590-all_ea875e9db.logs/`, unit log
`gate2_2580_run2590r2.log`. All 32 are stale tests or unrecorded test-side lists; **no product file changed** (`frontend/src`,
`smplwise_vms/backend/smplwise` untouched), so the shipped UI of `1186d8fc2` stays valid and was not rebuilt.

### 12.1 The failures, one by one

| failure | cause | fix |
|---|---|---|
| `layout-skin-qa-2403.spec.ts:458` [desktop] x12 ("desktop wall - the tag sits top-start"; crystal light as a timeout) | Stale test. CAMWALL-SCALE-2590's `media.wall_mse_fallback` (default on, section 10.5) plays a WebRTC wall tile as `auto`; an `auto` tile whose sub stream is remembered dead (c1 and c2 of `helpers/skin-qa-wall.ts`) opens **main over MSE first** (`planSteps` + `mainFirst`, VIDEO-SUB-FALLBACK-2402). The drawn fake media never plays MSE, so the player stayed "connecting" and `tagFacts`' 20 s wait for "playing" ran out. Reproduced on the runner at `ca1146887` before the change. | `2c664d8b5`: the helper's settings mock sets `media.wall_mse_fallback: 'false'`, as `evidence-webrtc-only` (`57e78183e`) and the three specs of `474d55c11` already do. The tag, its place and its look are unchanged. |
| `layout-skin-qa-2403.spec.ts:335` [mobile] x12 (phone toolbar, 180 s timeout) | The same helper: the second `tagFacts` (labels bar, three columns) waited on a tile that never played and the test hit its 180 s cap (runner base run: timeout at line 410). | The same helper change. |
| `evidence-multi-nvr.spec.ts:127` [desktop, tablet, mobile] | Stale test. The wall page has no subheading since CAMWALL-SCALE-2590's slim toolbar (owner 08.12; `live-wall.ts`: "no subheading (the count is in the pager and the footer)"); the spec still read `subheading` = `/^3 מצלמות/`. | `2c664d8b5`: the recorder filter is proven by the tiles - three, all `w-cam-*` of the second recorder. |
| `layout-skin-qa-followup-2404.spec.ts:101` [mobile] | The helper again: the remote half (ladder of the remote channel) passed; the local three-column half waited on an `auto` tile opening main over MSE. | The same helper change. |
| `test_audited_refusals_sa2_04.py::test_ratchet_services_unaudited_403s_only_go_down` | WISKEY-PKG-2590's `ha_client.call_service` guard. | Already fixed by `ca1146887` (baseline entry with its reason); confirmed passing (12.3). |
| `test_gate_always_run.py::test_every_package_scanner_is_listed_or_reviewed` | `test_wiskey_pkg_2590.py` walks the bridge source trees (`rglob("*.py")` over the integration and its add-on mirror) and was on neither list. | `4987093fb`: listed in `gate_always_run.json` `backend` with its reason (it then runs in every gate). |
| `test_no_ip_literals.py::test_no_unlisted_private_ip_literals` | Private literals in four new 2.59 test files. | `4987093fb`: `test_provision_test_clarity_2590.py` (2 lines) and `unit-provision-test-clarity-2590.spec.ts` (1 line) only need an address inside a free-text error - now RFC 5737 `192.0.2.x`; `test_webrtc_reach_2590.py` (the ICE candidate classifier needs RFC 1918 / CGNAT candidates) and `test_wiskey_pkg_2590.py` (the verifier must refuse a file carrying a private LAN address) added to `ip_literal_allowlist.txt` with their reasons. |
| `test_remote_access.py::test_every_route_needs_a_remote_session` | `GET /api/v1/system/video-services/webrtc-reach` (WEBRTC-REACH-2590) answers the uniform 404 on the remote channel by design - it sits under `remote_channel`'s local-only `/api/v1/system/video-services` prefix (its own remote 404 is in `test_webrtc_reach_2590.py`) - but was missing from the test's `BLOCKED_ON_REMOTE`. | `4987093fb`: added to the list with that reason. |

The 27 flaky entries of the report (failed once, passed alone) were not touched.

### 12.2 Commits

| commit | what |
|---|---|
| `4987093fb` | `fix(test)`: the three backend repository guards (always-run list, IP literals, remote-route list) |
| `2c664d8b5` | `fix(test)`: `helpers/skin-qa-wall.ts` wall fallback off; `evidence-multi-nvr` wall filter by tiles |
| this note | section 12 |

### 12.3 Results (real runs)

Runner, `~/work/fix2590h_1` (`ca1146887` + the fixes as a patch, then checked out at `2c664d8b5`), preview server on `127.0.0.1`,
Playwright `--retries=0`, 3 workers:

| check | result |
|---|---|
| base run before the change (`ca1146887`): `layout-skin-qa-2403` :458 classic + crystal light, :335 classic light, `evidence-multi-nvr:127` desktop, `layout-skin-qa-followup-2404:101` mobile | all 5 failed as in the gate (reproduced) |
| `layout-skin-qa-2403.spec.ts`, desktop + tablet + mobile | 74 passed, 148 skipped (project guards) |
| `evidence-multi-nvr.spec.ts`, desktop + tablet + mobile | 18 passed |
| `layout-skin-qa-followup-2404.spec.ts`, desktop + tablet + mobile | 25 passed, 50 skipped |
| `pixel-skin-qa-followup-2404` / `pixel-skin-qa-2403`, all three projects | 5 passed / 5 passed |
| `layout-multi-nvr.spec.ts`, all three projects (at `2c664d8b5`) | 4 passed, 8 skipped |
| wall / kiosk, desktop + mobile: `evidence-mobile-wall-kiosk` 8, `evidence-kiosk-polish` 8, `evidence-camwall-scale-2590` 27, `wall-live-count` 10, `evidence-wall` 22, `evidence-wall-hide` 3, `evidence-wall-live-cap` 25, `evidence-wall-phone` 10, `evidence-wall-pano` 4, `evidence-wall-alerts` 10, `evidence-wall-answers-2400` 11, `evidence-wall-followups-2390` 20, `evidence-wall-plan` 16, `evidence-webrtc-only` 13, `evidence-video-sub-fallback-2402` 6, `evidence-video-transport-2400` 9, `pixel-wall-followups-2390` 5, `pixel-wall-plan` 8 | all passed, 0 failed |
| `evidence-kiosk`, `evidence-kiosk-principal` | 2 / 4 skipped (live-only specs) - NOT_RUN |
| node unit `unit-provision-test-clarity-2590.spec.ts` | 10 passed |
| backend: `test_audited_refusals_sa2_04`, `test_gate_always_run`, `test_no_ip_literals`, `test_remote_access`, `test_webrtc_reach_2590`, `test_provision_test_clarity_2590`, `test_wiskey_pkg_2590` (`.venv`, Python 3.12) | 247 passed |
| at `2c664d8b5`: `npm run build` (tsc + vite), `bundle-budget.mjs --dir dist --enforce` | OK; entry gzip 665,848 / raw 2,293,879 (within 670,000 / 2,316,000) |
| `lazy-tags-check.mjs`, `npm run typecheck`, `npm run lint` | OK / exit 0 / exit 0 |
| `release_check.py` | shipped UI arx-shell-2.59.0 = config 2.59.0; build stamp = this checkout's inputs (2192 files, `f9f42072f112...`); RESULT: ready for the owner's approval (only the `v2.59.0` tag missing) |
| `engine_sync.py check --ref origin/release/2590-all` | installed gate tooling matches the tree (exit 0) |

PC (Windows, Python 3.12 `.venv`, Node 24.21.0): the six backend files above without `test_wiskey_pkg_2590` exit 0; `tsc --noEmit`
exit 0; `npm run typecheck` exit 0.

### 12.4 Next step and NOT_RUN

Next: `~/gate2/release_gate2.sh release/2590-all --after /home/sw/smplwise-results/gate_release-2590-all_ea875e9db.json` (the lead
starts it). NOT_RUN: the gate itself, the full backend suite, the full node unit lane, every preview / pixel spec outside 12.3, any live
site, NVR, Home Assistant or WisKey contact. No version bump, no tag.
