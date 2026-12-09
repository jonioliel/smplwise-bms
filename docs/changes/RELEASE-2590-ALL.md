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
