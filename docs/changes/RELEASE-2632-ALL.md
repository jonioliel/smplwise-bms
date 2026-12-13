# RELEASE-2632-ALL - 2.63.2, the release on top of 2.63.1

Assembled on the PC on 2026-12-12. Branch `release/2632-all`, worktree `C:\cloude\smplwise-2632all` (`frontend\node_modules` is a
junction to `C:\cloude\smplwisebms\frontend\node_modules`, removed only with `cmd /c rmdir`), cut from `origin/release/2631-all` at
`185d9b2f6` (the 2.63.1 train while its gate 2631r2 ran at `685410be4`; not tagged yet). Its later docs-only head `f24f3183e` (gate
2631r2 PASS, RELEASE-2631-ALL section 6.7) is merged in. One row: `NMC-VIDEO-2632`. No row changes `frontend/package.json` or the
lock file, no row adds a migration, no row changes the bridge integration. The UI rebuild (`smplwise_vms/www`, `www-public`) and the
gate run on the runner in phase B (section 6), run by the lead. No tag, `main` untouched, no install, no site / device contact, the
runner not used in phase A. **2.63.2 publishing is NOT approved**: the train stops at a green gate.

**Run 2 (13.12, section 9).** Gate 2632r1 passed, but the 2.63.2 code review held the release (a watched go2rtc stream was re-created
at every live open and stream sync). Two fix rows were merged for a second gate: `FIX-2632-REVIEW` (the review's findings; it also
changes the frontend) and `COLORFIX-FRAME-2633` (backend only). The UI was rebuilt on the PC for run 2 (the runner was kept free for
the gate), with the same recipe; the gate 2632r2 is the lead's.

## 1. Contents

| # | row | head | base | what |
|---|---|---|---|---|
| 1 | `NMC-VIDEO-2632` | `e488bcd0b` (code `4747cea52` + its change note) | `0878d3e2f` (an older point of `release/2631-all`) | Live video at NMC (change note `docs/changes/NMC-VIDEO-2632.md`): the WebRTC connect clock (the ICE bound and the first-frame cap start at go2rtc's answer; the answer wait has its own bound, new installation setting `media.webrtc_answer_s`, 3..30 s, default 10, select in הגדרות › וידאו ומדיה; reason `answer_timeout`, audited on the MSE socket, never an ICE miss, never the tab's "WebRTC unreachable" memory); the go2rtc stream sync goes past a failing recorder (`failed_recorders`, one health warning item per failing recorder and a `stream_sync` report line); no needless go2rtc rewrites (`services/go2rtc_applied.py`: the applied source per `smplwise_` stream as keyed HMAC-SHA256 digests in `<data>/go2rtc/applied_sources.json`, key in `<data>/keys/go2rtc_applied.key`, never in a backup). The optional dark-green first-frame guard is NOT done (proposed for 2.64) |
| 2 | `FIX-2632-REVIEW` (run 2) | `42821c010` (code `bce8e0a05` + its note's check results) | `2d186436f` (this train) | The 2.63.2 code review's findings (change note `docs/changes/FIX-2632-REVIEW.md`): a WATCHED stream is compared by what go2rtc 1.10.0 lists for a connected producer (`compare_connected`, the ffmpeg command it runs) and the durable record decides, so it is no longer re-created at every live open and every 10-minute sync; a background sync writes its audit row only on a change; a playback generation is never recorded; `POST /media/streams/sync?force=true` and the button "כתיבה מחדש של כל הזרמים" in הגדרות › וידאו ומדיה (confirm dialog); the manual sync, its toast and the media tab line, and the setup wizard name the recorders that were not built (`failed_recorder_details`, `streams_partial`, `streams_not_built`); health says "N of M" |
| 3 | `COLORFIX-FRAME-2633` (run 2) | `8a36e1359` | `2d186436f` (this train) | The colour fix no longer drops a picture after each keyframe (change note `docs/changes/COLORFIX-FRAME-2633.md`): `filter_units` before `h264_metadata` / `hevc_metadata` in the go2rtc source and the export remux (only slices and parameter sets reach the metadata filter); NMC's dark-green tiles on nvr-2. Backend only. Its note said "Target 2.63.3"; changed to 2.63.2 (the lead) |

Routes: none added or removed (`scripts/api_inventory.py`: 2002 routes, as 2.63.1; only the version line changed). Migrations: none
added (233 files, last `0233_system_note_keys.sql`). Bridge: unchanged (0.10.12). Wire: no response model changed (`gen_wire_types.py`
and the wire ratchet unchanged). New runtime files on an installation: `go2rtc/applied_sources.json` and `keys/go2rtc_applied.key`
(section 8). Run 2: still 2002 routes (the sync route gained the optional `force` query parameter), no migration, no wire
model change, no bridge change.

## 2. Merge log

`git -c rerere.enabled=false merge --no-ff --no-commit`, then one merge commit each.

| order | merge commit | first parent | second parent | conflicts |
|---|---|---|---|---|
| 1 | `0b72d9cc9` | `185d9b2f6` (`release/2631-all`) | `e488bcd0b` (`pilot/NMC-VIDEO-2632`) | registry + generated views only (`management/tasks.json`, `requirements.json`, `test_catalog.json`, `STATUS.md`, `TRACEABILITY.md`, `PROJECT_BOARD.html`); every code, i18n, settings and test file auto-merged |
| 2 | `8f5fec2c6` | `d2a689358` | `f24f3183e` (`release/2631-all`, gate 2631r2 PASS note) | none (docs only) |

The registry conflict (both sides appended at the end of the three JSON files): resolved by a three-way merge by `id` from the stage-1 /
2 / 3 files - every row of both sides kept, no row changed by both sides, nothing dropped (931 tasks, 1045 requirements, 1062 catalog
rows after the merge). The generated views were not hand-merged: regenerated by `scripts/project_status.py --write` (PASS), then
converted back to LF (the script writes CRLF on this PC).

Then on the release branch:

| commit | what |
|---|---|
| `d2a689358` | Version bump 2.63.2 (the 2.63.1 pattern of `cef19de01`): `smplwise_vms/config.yaml`, the Dockerfile `io.hass.version` label, backend `__version__`; `contracts/API_INVENTORY.md` regenerated (2002 routes, only the version line); the 2.63.2 CHANGELOG section (section 3) |
| `c3af1dcf8` | Registry: `NMC-VIDEO-2632` keeps REVIEW with `commit` = its head `e488bcd0b` and an evidence line naming its merge; new IN_PROGRESS row `RELEASE-2632-ALL` with `R-RELEASE-2632-ALL-1` / `AT-RELEASE-2632-ALL-1` (catalog NOT_RUN); `project_status.py --write` PASS (932 tasks, 1046 requirements), LF |
| (this note) | `docs/changes/RELEASE-2632-ALL.md` |

No merge fix was needed: the row's code, settings, i18n and tests auto-merged, and every check in section 4 passed on the merged tree.

## 3. Version and CHANGELOG

`config.yaml`, Dockerfile label, backend `__init__`, API inventory = 2.63.2; CHANGELOG head `## 2.63.2 (pilot) - 2026-12-12 - ...`
written from NMC-VIDEO-2632's change note (the row had no draft line): Improved - the answer-wait setting, the per-recorder health
warning; Fixed - the WebRTC connect clock, the per-recorder stream sync, no needless go2rtc rewrites; API change - the settings key,
`transport_fallback=answer_timeout`, the health summary item / report line and `failed_recorders`; Install - no migration, no bridge
update, the applied-source digests and their key (not in a backup), the first start after the upgrade (a watched stream without a
record is deferred until nobody watches), rollback to 2.63.1. **No DRAFT mark** (a DRAFT head fails `release_check`'s "one version
everywhere"). The release step may re-date it.

## 4. PC results

Windows PC (shared with other agents), Node 24.21.0, `py -3.12` for the scripts that do not import the app (`PYTHONUTF8=1`), venv
`C:\cloude\smplwisebms\.venv` for pytest and the scripts that import the app (`SW_WIRE_STRICT=1`; pytest from `smplwise_vms/backend`
with `-p no:xdist -o addopts=""`). At most 2 Playwright workers. All checks at `c3af1dcf8` (the merged row, the version bump, the docs-only merge `8f5fec2c6` and the
registry), run one after another.

| check | command | result |
|---|---|---|
| app types | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| tests types | `npx tsc --noEmit -p tsconfig.tests.json` | exit 0 |
| scripts types | `npx tsc --noEmit -p tsconfig.scripts.json` | exit 0 |
| lint | `npm run lint` (`eslint src --pass-on-unpruned-suppressions`) | exit 0 |
| unused exports | `node scripts/unused-exports.mjs --enforce` | exit 0, OK (unreferenced 46, file-local 52 = baseline) |
| lazy tags | `node scripts/lazy-tags-check.mjs` | exit 0, OK (2124 files, eager 379, notInEntry 46) |
| i18n (frontend) | `node scripts/i18n_missing_keys.mjs --ratchet` (repo root) | exit 0: 164 catalogues, 33,923 keys (+4 vs 2.63.1: the row's player message and settings row); missing 20, identical 3, gap 4, placeholder 1, hard-coded 0 -> 0, kept 873; `EN_RATCHET.json` unchanged |
| design ratchet | `py -3.12 scripts/design_ratchet.py` | exit 0, no count above the baseline (color 1984, px 25478, undefined-token 0, native-dialog 3, native-select 262, native-table 58, hand-switch 160, scroll-container 13); the row's new select sits in `sw-field` |
| wire types | `scripts/gen_wire_types.py --check` (venv) | exit 0, up to date |
| wire ratchet | `scripts/wire_ratchet.py` (venv) | exit 0, 897 unmodelled JSON routes in 118 router modules = baseline |
| error contract | `scripts/error_contract_inventory.py --check` (venv) | exit 0, 0 legacy 422 sites |
| request strict | `scripts/request_strict_ratchet.py --check` (venv) | exit 0, 144 tolerant web-UI models (holds) |
| backend i18n | `py -3.12 scripts/i18n_backend_errors.py --check` | exit 0: without English 0 (2373 distinct constant texts, 238 run-time templates), run-time Hebrew f-strings 0 |
| system notes | `py -3.12 scripts/i18n_system_notes.py` | 4 sites in 4 modules = baseline (the row's health texts are catalogue pairs in `health_report_text.py`) |
| ruff F / backend lint | `py -3.12 -m ruff check --select F smplwise`; `py -3.12 scripts/gate/lint_backend.py --root ../.. --strict` (from `smplwise_vms/backend`) | All checks passed; 0 findings (ruff 0.17.5; the venv has no ruff - its run reported NOT_RUN, so both were run with `py -3.12`) |
| API inventory | `scripts/api_inventory.py` (venv) | exit 0, 2002 routes, version 2.63.2; no diff after the bump commit |
| WisKey slot | `py -3.12 scripts/wiskey_bundle.py check` | `slot: none`, OK |
| registry | `py -3.12 scripts/project_status.py --write` | PASS, 932 tasks, 1046 requirements |
| release check | `scripts/release_check.py` (venv) | exit 1, "NOT ready": FAIL only the two UI-bundle rows (`www/arx-sw.js` arx-shell-2.63.1, `www/build-stamp.json` 2.63.1 - cleared by the runner rebuild, section 6) and "git tag for this version" (v2.63.2); WARN green gate NOT_CHECKED (no `~/smplwise-results` on the PC). Every other row ok, incl. one version everywhere (config / Dockerfile / `__init__` / CHANGELOG head / API inventory = 2.63.2), Dockerfile label = config.yaml, 11 COPY sources tracked |
| frontend unit (36 files) | `npx playwright test -c playwright.unit.config.ts <36 specs> --workers=2`: `unit-nmc-video-2632`, `unit-webrtc-reach-2590`, every `unit-video-*` (8), `unit-player-*` (2), `unit-camwall-*` (5), `unit-live-*` (4), `unit-fix-video*` (2), every `unit-i18n-*` (11, incl. `unit-i18n-en-ratchet-2490`), `unit-cx-player-command-offered-2480`, `unit-wiskey-live-validation-2390` | exit 0, **381 passed** (2.1 min) |
| backend pytest (59 files) | `python -m pytest -p no:xdist -o addopts="" -q <59 files>` (venv, `SW_WIRE_STRICT=1`): `test_nmc_video_2632`; go2rtc / autosync (`test_go2rtc_big_media`, `_owned_streams`, `_stream_sync_2436`, `test_autosync`); health (`test_health_go2rtc_2430`, `_pollers_2440`, `_process_stats`, `_report`, `_report_char_2450`, `_summary`, `_warn_2620`, `test_module_health_2610`, `test_recorder_health`, `_nn6`); video / WebRTC / live (`test_webrtc_reach_2590`, `test_video_secfix_2520`, `_services_2431`, `_sub_fallback_2402`, `_timing_t074`, `_transport_2400`, `test_fix_video_2570`, `test_fix_video2_2570`, `test_fix_video3_2571`, `test_lows_backend_2550_video`, `test_live_h265`, `test_live_socket_caps_2440`, `test_live_review_fixes`, `test_stream_codecs`, `test_soak_edges_2450`, `test_soak_edges2_2450`, `test_color_followup_2621`, `test_color_flag_2620`, `test_camera_sources_2410`, `test_ha_camera_live`, `test_intercom_media`, `test_bridge_stream_source`, `test_frigate_api`, `test_frigate_restream`); recorders (`test_multi_nvr`, `test_multi_nvr_live`, `test_nvr_connection`, `test_provision_live_source_cache`, `test_provision_isr_live_shape`, `test_provision_backchannel`, `test_provision_wiring`); settings (`test_ui_settings`, `test_settings_patch_audit_order`, `test_secfix_restore_settings_2520`, `test_docs_settings_2550`, `test_setting_callers_2440`, `test_setting_value_parity`, `test_playback_stall_settings`, `test_nvr_cameras_settings`); `test_singletons_registered`, `test_wire_ratchet_2480`, `test_wire_drift_2550`, `test_version`, `test_release_notes_marker`, `test_migrations` | exit 0, **1174 passed**, 0 failed (16.7 min) |
| dist build | `npx vite build`; `node scripts/bundle-budget.mjs --enforce` (into `frontend/dist`, gitignored; NOT the committed `www`) | exit 0; budget OK (entry gzip 652,168 B of 670,000) |
| evidence, the row's specs | `npx playwright test tests/evidence-nmc-video-2632.spec.ts tests/evidence-webrtc-first.spec.ts --workers=2` (all three projects, preview of the built dist started by Playwright on 127.0.0.1:4173) | exit 0, **13 passed**, 26 skipped (both specs run on the desktop project only) |
| evidence, player neighbours | `npx playwright test <9 specs> --project=desktop --workers=2`: `evidence-camgear-2631` (CAMGEAR touched `live-camera.ts`, which hosts the player), `evidence-camwall-scale-2590`, `evidence-player-ha2612-2590`, `evidence-remote-video`, `evidence-video-conn-test`, `evidence-video-sub-fallback-2402`, `evidence-video-transport-2400`, `evidence-wall-live-cap`, `evidence-webrtc-only` | exit 0, **88 passed**, 24 skipped (the specs' own project / codec skips), 0 failed (6.2 min) |

The `[WebServer] ws proxy error: connect ECONNREFUSED 127.0.0.1:8099` lines in the evidence runs are the preview's proxy to a backend
that the fixture specs do not use (no backend runs on the PC); every test routes its API itself.

## 5. Registry rows added by this train

- `RELEASE-2632-ALL` (IN_PROGRESS): this train.
- `NMC-VIDEO-2632` stays REVIEW (`commit` `e488bcd0b`); it closes after the 2.63.2 gate and a check at NMC (WebRTC fallbacks, go2rtc
  rewrites and stream-sync aborts per day against the 12.12 diagnosis).

## 6. Phase B plan (the lead; the runner only after the lead's explicit go)

The runner was busy during phase A (the 2.63.1 gate, then a WisKey acceptance run) and was not used by this train.

1. If `origin/release/2631-all` moves again (e.g. the 2.63.1 release commit or tag), merge it into `release/2632-all` before the build;
   push.
2. **UI rebuild on the runner** (NMC-VIDEO-2632 changes `sw-live-player.ts`, `video-policy.ts`, `media.ts`, `system-diagnostics.ts` and
   two English catalogues, so the committed `www` / `www-public` are stale until then - `release_check.py` fails exactly the two UI-bundle
   rows): the 2.63.1 recipe (RELEASE-2631-ALL section 6.2 step 2 / 6.3) - `runner_queue.py run --kind build` with a `r2632b.sh <sha>` copy of
   `~/work/r2631b.sh` at the pushed head: `npm run build:addon` + `bundle-budget --dir ../smplwise_vms/www --enforce`; the patch copied to the
   PC (compare sha256), `git apply`, one commit `release: 2.63.2 - rebuilt UI at <sha>`, then `release_check.py` (only the tag may fail);
   push.
3. Pixel lane: optional. The row adds one select row to the Video and media settings card (`data-set-webrtc-answer-row`); if any
   settings / system-diagnostics pixel baseline shows that card, run `-g pixel-stable` on the built dist and refresh only those
   baselines, each looked at by eye. No player look changed.
4. Evidence on Linux, all three projects: `evidence-nmc-video-2632`, `evidence-webrtc-first` and the player specs the row names
   (camwall-scale, player-ha2612, remote-video, video-conn-test, video-sub-fallback, video-transport, wall-live-cap, webrtc-only,
   camera-card - the last needs the real backend on the control port, which the gate's lanes provide).
5. Quarantine: the runner's `~/gate2/gate2_quarantine.json` replaced by the committed `scripts/gate/gate2_quarantine.json` (back it up
   first; `gate_quarantine.py --file ~/gate2/gate2_quarantine.json check`); `engine_sync.py check --ref origin/release/2632-all` (the train
   changes no gate engine file).
6. Gate: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2632-all --full` under `setsid nohup`, with a read-only
   memwatch log; the queue lock respected, no `ALLOW_BUSY`, no WisKey acceptance beside it, the nightly and other gates untouched.
7. On FAIL: test-only / stale-spec fixes on `fix/2632r1` merged into the train, then a re-run; a real product regression goes to the
   lead with a repro. On green: no tag, no publish - report.

### 6.1 Phase B (12.12; runner clock UTC, local = UTC+2)

| step | result |
|---|---|
| 1. `origin/release/2631-all` | still `f24f3183e` (= `v2.63.1`, annotated tag `2d7cc4bff`), already merged (`8f5fec2c6`): nothing to merge |
| 2. UI rebuild | `~/work/r2632b.sh 2e9a44598` (a copy of `r2631b.sh`) through `runner_queue.py run --kind build --wait 10800`, queued at 19:20 UTC behind WisKey's acceptance run `wkha-akcand263c-outer` (ended ~19:32), ran 19:32:29 - 19:33:52 UTC: `npm run build:addon` rc 0, package-lock identical, 403 source maps archived (none shipped), build stamp 2253 inputs, version 2.63.2; entry **652,668 B gzip** (`bundle-budget --enforce` OK); `release_check.py` on the runner: "ready for the owner's approval" (only the tag fails). Patch 12,390,735 B, sha256 `ac865d32dd66` (equal on both sides), `git apply` on the PC: www `7c82e8f5d4da`, www-public `f2ad708f558a` (unchanged from 2.63.1), full tree `d160eee42d5a` = the runner's; 374 files: **`b13e646bc`** `release: 2.63.2 - rebuilt UI at 2e9a44598` |
| `release_check.py` on the PC (venv, at `b13e646bc`) | **ready for the owner's approval** (exit 0): FAIL only "git tag for this version" (v2.63.2); WARN green gate NOT_CHECKED (no `~/smplwise-results` on the PC); every other row ok, incl. one version everywhere, the shell cache `arx-shell-2.63.2`, the build stamp = this checkout's inputs (2253 files, `7840f858c08e`), no source map shipped, downgrade-safe since `v2.63.1` (0 migrations) |
| 3. pixel lane | skipped: no pixel baseline shows the Video and media tab (`visual-matrix` `settings-diagnostics` is `?tab=health`; `pixel-sw-field` / `pixel-sw-segmented` draw specimen overlays over the General tab; the other diagnostics pixel specs open `access-control`, `backup`, `support`, `access-voice`). The gate's pixel lane compares every baseline |
| 4. evidence on Linux | covered by the gate (its preview / dev / fixture lanes run every evidence spec on all three projects, with the real backend for `evidence-camera-card`) |
| 5. quarantine | `~/gate2/gate2_quarantine.json` backed up (`.bak-20261212d`) and replaced by the committed `scripts/gate/gate2_quarantine.json` (sha256 `a7db4dd602d6` both - already identical); `gate_quarantine.py --file ~/gate2/gate2_quarantine.json check`: 0 active, 0 expired, 0 invalid |
| 5. engine sync | `engine_sync.py check --ref origin/release/2632-all` at `2e9a44598` and again at `b13e646bc`: installed gate tooling matches (engine sha256 `8764ba10a025`), rc 0 |
| 6. gate run 2632r1 | at the commit that carries this note (the pushed head): `~/work/r2632g.sh` (a copy of `r2631g2.sh` with a preflight that refuses to start beside an active `wkha-*` unit, a running release gate or Playwright job, or with MemAvailable <= 10 GB) starts `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2632-all --full` under `setsid nohup`, then the read-only `~/work/memwatch2632r1.sh`. Log `~/smplwise-results/gate2_2632_run2632r1.log`; start record (time, pid) `~/work/r2632g_start.txt`; gate checkout `~/work/gate-release-2632-all`; report `~/smplwise-results/gate_release-2632-all_<sha9>.{md,json,gate2.md}`; memory log `~/smplwise-results/memwatch_2632r1.log`. Expected wall about 165 min (2.63.1's full gates: 164-165 min) |

**Gate run 2632r1 started** at **19:37:11 UTC (21:37:11 local)**, pid 1252311, at **`4c5caa777`** (`b13e646bc` + the note above; base
`v2.63.1`): preflight 0 active `wkha-*` units, 0 release-gate / Playwright processes, MemAvailable 14,765 MB; the queue free and the
tests lock free at once; backend lint 0 findings; limit 14,550 s (242 min); memory plan 14,677 MB available, 3 shards x 2,984 MB, room for
2 of 10 Playwright slots at first. Report `~/smplwise-results/gate_release-2632-all_4c5caa777.{md,json,gate2.md}`. Expected end about
22:25 UTC (00:25 local, 13.12); hard limit about 23:40 UTC (01:40 local). This start record is a docs-only commit after the gate's head.
On PASS: no tag, no publish - report to the lead.

## 7. NOT_RUN (phase A)

- On the PC: the full backend suite (only section 4's 59 files), the full unit lane (only section 4's 36 files), the tablet / mobile
  projects of the player neighbour specs, `evidence-camera-card` (needs the real backend on the control port), every other evidence /
  layout spec, every pixel comparison (Linux baselines), the committed `www` / `www-public` rebuild, `docker build`.
- The release gate and anything on the runner (busy: the 2.63.1 gate, then a WisKey acceptance run).
- Anything on NMC, the lab, a site, a recorder, go2rtc or a real Home Assistant: the real go2rtc answer / ICE timing, the stream sync
  against a real `nvr_not_supported` recorder and the go2rtc rewrite count are proven against fakes only (NMC-VIDEO-2632's note,
  "Limits").

## 8. Rollback

NMC-VIDEO-2632 reverts with its merge commit (`git revert -m 1 0b72d9cc9`) (no merge fix goes with it); the version bump and the registry commits are
reverted by hand if the whole train is dropped. No migration was added. The row writes two new runtime files on an installation:
`<data>/go2rtc/applied_sources.json` (digests only) and `<data>/keys/go2rtc_applied.key`; 2.63.1 ignores both (a stale file left
behind is harmless; a later 2.63.2 start reads it again, and a damaged file or a missing key starts empty). The setting
`media.webrtc_answer_s` stays in the settings table after a rollback and is unread by 2.63.1. An installation goes back to 2.63.1 by
restoring the "auto-pre-upgrade" backup "before upgrade 2.63.1 -> 2.63.2".

## 9. Run 2 preparation (13.12; clock UTC, local = UTC+2)

### 9.1 Gate 2632r1 result and the hold

As reported by the lead (not re-read on the runner by the run-2 agent): gate 2632r1 **PASSED** at `4c5caa777` (finished 12.12
22:18 UTC): backend 48,936 passed / 0 failed (+3 flaky), preview 28,788 / 0, dev 1,189 / 0, fixture 324 / 0, visual 72 / 0, pixel
526 / 0. The release was **held** by a finding of the 2.63.2 code review: a WATCHED go2rtc stream was re-created at every live open
and every stream sync (FIX-2632-REVIEW finding 1). Nothing tagged or published. Run 2 adds the review's fixes and the colour-fix fix
(COLORFIX-FRAME-2633) and goes through a second full gate (2632r2, the lead's). The runner was not used by run 2's preparation.

### 9.2 Merges and commits

`git fetch origin`; `git -c rerere.enabled=false merge --no-ff --no-commit`, one merge commit each. Both branches start at this
train's `2d186436f`.

| order | merge commit | first parent | second parent | conflicts |
|---|---|---|---|---|
| 3 | `954ff4841` | `2d186436f` | `42821c010` (`origin/fix/2632-review`) | none |
| 4 | `401734d36` | `954ff4841` | `8a36e1359` (`origin/fix/COLORFIX-FRAME-2633`) | registry + generated views only (`management/tasks.json`, `requirements.json`, `test_catalog.json`, `STATUS.md`, `TRACEABILITY.md`, `PROJECT_BOARD.html`); the code, the tests and the CHANGELOG auto-merged (the two rows share no other file) |

The registry conflict (each side appended one row to each of the three JSON files): a three-way merge by `id` from the index stages 1 /
2 / 3 (each stage first checked to round-trip byte for byte with the files' own JSON format) - every row of both sides kept, no row
changed by both sides, nothing dropped: 934 tasks, 1048 requirements, 1065 catalog rows. The generated views were regenerated by
`py -3.12 scripts/project_status.py --write` (PASS), then converted back to LF (the script writes CRLF on this PC, the task cards
included; after the conversion the untouched cards show no change).

Then on the release branch:

| commit | what |
|---|---|
| `e2a2b36ec` | Merge test `smplwise_vms/backend/tests/test_release_2632_fixes_together.py` (section 9.3) |
| `84d38a59b` | CHANGELOG 2.63.2 (section 9.4) |
| `0c3c10c08` | Registry: `FIX-2632-REVIEW` stays REVIEW (`commit` `42821c010`, an evidence line naming its merge); `COLORFIX-FRAME-2633` stays REVIEW (`commit` `8a36e1359`, target 2.63.3 -> 2.63.2 in the task, requirement and catalog rows, the go2rtc 1.10.0 verification and its merge as evidence); `RELEASE-2632-ALL`'s title names the three rows; `docs/changes/COLORFIX-FRAME-2633.md`: target 2.63.2, a new section "Verification through a real go2rtc 1.10.0" (from `private/planning/colorfix_go2rtc_verify_2026-12-13.md`), the effect of the merge on a watched stream; `project_status.py --write` PASS, LF |
| **`55758d660`** | `release: 2.63.2 - rebuilt UI at 0c3c10c08` (section 9.5) |
| (this note) | `docs/changes/RELEASE-2632-ALL.md` |

No code merge fix was needed.

### 9.3 The two rows together (merge test)

COLORFIX-FRAME-2633 changes the chain of every colour-fixed go2rtc source; FIX-2632-REVIEW compares a watched stream by its
connection, which matches both the old and the new source, plus the ffmpeg command go2rtc 1.10.0 lists for the running producer. Each
branch was tested on its own, so the upgrade path existed on neither: a watched Provision stream that still runs the 2.62 bare
`h264_metadata` / `hevc_metadata` filter, with nothing recorded (the durable record is new in 2.63.2). Read in the merged code: the
running command lacks the new chain's `#raw=` value, so `_command_carries` is false, `compare_connected` answers DIFFERENT and the stream
is written once, viewers or not; with the new chain running the answer is SAME_IF_HIDDEN and the record decides. Pinned by
`tests/test_release_2632_fixes_together.py` (5 tests, H.264 and H.265; the real `vendor_io.go2rtc_source()` and FIX-2632-REVIEW's
go2rtc 1.10.0 stand-in): the old chain reads as a change and the new one as the same; the upgrade writes the watched stream once
(`DELETE` + `PUT`) and then leaves it alone across four live opens / syncs and an add-on restart; the limit is recorded too (a go2rtc that
lists no command defers such a stream until nobody watches it, then writes it). PC: 5 passed; with `_command_carries` replaced by a
stand-in that always answers true, 4 of the 5 fail (the limit test passes, as it should). `ruff check` clean.

### 9.4 CHANGELOG

The 2.63.2 section (still dated 2026-12-12; the release step may re-date it) in the bilingual format. Fixed, in plain user wording:
the colour fix no longer drops a picture after each keyframe (dark-green tiles on some recorders; each colour-fixed stream is written
once after the update, an export with the colour fix keeps every picture); a watched stream is no longer rewritten every 10 minutes or at
every further open of the camera; the manual sync and the setup wizard name the recorders that were not updated (how many streams of
how many, the reason; a step with no stream built is failed; a background sync is in the activity log only on a change); the new
"כתיבה מחדש של כל הזרמים" button (after the video server was restored or replaced; asks first). FIX-2632-REVIEW's own Improved line
(sync failures + the button) moved into those Fixed lines, as the lead listed them; the health line says "how many of how many"; the
title line, both summaries and the install note follow (a watched colour-fixed stream is written once on the first start, unlike other
watched streams without a fingerprint). The API line of FIX-2632-REVIEW (`force=true`, `failed_recorder_details`, audit on change,
the wizard's `streams_partial` / `streams_not_built`) is kept as merged. No DRAFT mark.

### 9.5 Phase B: the UI rebuild on the PC

The runner was kept free for the gate, so the recipe of RELEASE-2631-ALL section 6.2 step 2 / `r2631b.sh` (and run 1's `r2632b.sh`) ran
on the PC, step for step, through the PC limiter (script `pcb.sh` in the session scratch folder): a clean detached worktree at the
commit, `frontend\node_modules` a junction to `C:\cloude\smplwisebms\frontend\node_modules` (removed with `cmd /c rmdir` before the
worktree), `package-lock.json` identical to that checkout's, untracked files 0; `npm run build:addon` (`tsc --noEmit`, the two Vite
builds, `sourcemaps-archive.mjs` - the maps go to the worktree's gitignored `frontend/.sourcemaps`, none shipped - and
`build-stamp.mjs`); `bundle-budget.mjs --dir ../smplwise_vms/www --enforce`; `release_check.py`; `git add -A smplwise_vms/www
smplwise_vms/www-public`; `git diff --cached --binary` as the patch (sha256), trees; the patch applied to this worktree with `git apply`
and committed. Node 24.21.0, npm 11.19.0.

**Reproducibility check first.** The same recipe on the PC at `2d186436f`, whose build inputs are those of `2e9a44598` (the commit run
1's runner build was made from; only docs changed after it): **1 file differs from the committed run-1 bundle, `www/build-stamp.json`,
only in `source_commit` and `built_at`** (patch 539 B, sha256 `def81bdf4bdc`). Every other file of `www` is byte-identical (entry
`assets/index-DD6VPovn.js`, gzip 652,668 B, as on the runner), the `www-public` tree is identical (`f2ad708f558a`), the stamp digest is
identical (`7840f858c08e`, 2253 inputs), 403 maps archived, 0 shipped, `release_check.py` "ready" (only the tag fails). So a PC build from
this lock file with Node 24.21.0 equals the runner's.

**The run-2 build** at `0c3c10c08` (the merges, the merge test, the CHANGELOG and the registry; worktree `C:\cloude\wt-r2632pc-build`),
in the lead's release priority slot of the PC limiter (13.12, 00:57-01:20 UTC): `package-lock.json` identical, untracked 0; `npm run
build:addon` rc 0 (its `tsc --noEmit` included), 403 maps archived, 0 shipped, build stamp 2253 inputs, digest `6738b748d8dc`, version
2.63.2; entry `assets/index-DRqFTyB8.js` **652,869 B gzip** (+201 B vs run 1: the review's button, its confirm text and the sync
message), `bundle-budget --dir ../smplwise_vms/www --enforce` OK (limit 670,000); `release_check.py` in the build worktree: "ready for
the owner's approval" (only the tag fails, the gate WARN NOT_CHECKED). 374 files changed. Patch 12,213,899 B, sha256 **`7e3da7be277f`**
(the same file applied: `git apply --check`, then `git apply`; one "trailing whitespace" warning inside a minified chunk, as in every
build), `www` `c344c0e2a91e`, `www-public` `f2ad708f558a` (unchanged since 2.63.1), full tree `d48880d166e3` = the build worktree's:
**`55758d660`** `release: 2.63.2 - rebuilt UI at 0c3c10c08`.

### 9.6 PC results

Windows PC shared with other agents (heavy jobs through the PC limiter, at most 2 PC-wide), Node 24.21.0, `py -3.12` for the scripts
that do not import the app (`PYTHONUTF8=1`), venv `C:\cloude\smplwisebms\.venv` for pytest and the scripts that import the app
(`SW_WIRE_STRICT=1`; pytest from `smplwise_vms/backend` with `-p no:xdist -o addopts=""`). Sources checked at `0c3c10c08` (the rebuild
commit changes only `www` / `www-public`).

| check | command | result |
|---|---|---|
| app types | `tsc --noEmit` (the first step of `npm run build:addon`, section 9.5) | exit 0 |
| tests types | `npx tsc --noEmit -p tsconfig.tests.json` | exit 0 (11.5 min under load) |
| scripts types | `npx tsc --noEmit -p tsconfig.scripts.json` | exit 0 |
| lint | `npm run lint` (`eslint src --pass-on-unpruned-suppressions`) | exit 0 |
| unused exports | `node scripts/unused-exports.mjs --enforce` | exit 0, OK (unreferenced 46, file-local 52 = baseline; FIX-2632-REVIEW's two result types are file-local) |
| lazy tags | `node scripts/lazy-tags-check.mjs` | exit 0, OK (2124 files, eager 379, notInEntry 46) |
| i18n (frontend) | `node scripts/i18n_missing_keys.mjs --ratchet` (repo root) | exit 0: 164 catalogues, 33,931 keys (+8 vs run 1: FIX-2632-REVIEW's sync / button texts); missing 20, identical 3, gap 4, placeholder 1, hard-coded 0 -> 0, kept 873; `EN_RATCHET.json` unchanged |
| design ratchet | `py -3.12 scripts/design_ratchet.py` | exit 0, no count above the baseline (color 1984, px 25478, undefined-token 0, native-dialog 3 - the new question uses the system's confirm dialog, native-select 262, native-table 58, hand-switch 160, scroll-container 13) |
| wire types | `scripts/gen_wire_types.py --check` (venv) | exit 0, up to date |
| wire ratchet | `scripts/wire_ratchet.py` (venv) | exit 0, 897 unmodelled JSON routes in 118 router modules = baseline |
| error contract | `scripts/error_contract_inventory.py --check` (venv) | exit 0, 0 legacy 422 sites |
| request strict | `scripts/request_strict_ratchet.py --check` (venv) | exit 0, 144 tolerant web-UI models (holds) |
| backend i18n | `py -3.12 scripts/i18n_backend_errors.py --check` | exit 0: without English 0 (2373 distinct constant texts, 238 run-time templates), run-time Hebrew f-strings 0 |
| system notes | `py -3.12 scripts/i18n_system_notes.py` | 4 sites in 4 modules = baseline |
| ruff F / backend lint | `py -3.12 -m ruff check --select F smplwise`; `py -3.12 scripts/gate/lint_backend.py --root ../.. --strict` | All checks passed; 0 findings (ruff 0.17.5) |
| API inventory | `scripts/api_inventory.py` (venv) | exit 0, 2002 routes, `contracts/API_INVENTORY.md` unchanged |
| WisKey slot | `py -3.12 scripts/wiskey_bundle.py check` | `slot: none`, OK |
| migrations | `py -3.12 scripts/migration_downgrade_check.py --from v2.63.1` | PASS, no migration added |
| registry | `py -3.12 scripts/project_status.py --write` | PASS, 934 tasks, 1048 requirements |
| backend pytest (20 files) | `python -m pytest -p no:xdist -o addopts="" -q <20 files>` (venv, `SW_WIRE_STRICT=1`, ffmpeg 9.0.1 on the PATH so the colour-fix clips ran): `test_fix_2632_review`, `test_colorfix_frame_2633`, `test_release_2632_fixes_together`, `test_nmc_video_2632`, `test_go2rtc_big_media`, `test_go2rtc_owned_streams`, `test_go2rtc_stream_sync_2436`, `test_autosync`, `test_health_go2rtc_2430`, `test_color_flag_2620`, `test_color_followup_2621`, `test_provision_wiring`, `test_setup_wizard`, `test_health_report`, `test_health_report_char_2450`, `test_health_summary`, `test_health_warn_2620`, `test_media`, `test_exports`, `test_singletons_registered` | exit 0, **376 passed**, 0 failed, 0 skipped (12.4 min) |
| frontend unit (36 files) | `npx playwright test -c playwright.unit.config.ts <43 named specs> --workers=2` (the specs that import `api/media.ts`, `system-diagnostics.ts` or the two changed English catalogues, `unit-fix-2632-review`, `unit-nmc-video-2632`, `unit-webrtc-reach-2590`, every `unit-i18n-*`; 7 of the 43 are page specs, left out of the node-only run by the config) | 306 tests: **305 passed, 1 failed** (4.0 min): `unit-i18n-lang-packs-2443:164` "Test timeout of 30000ms exceeded" (it bundles three entries with esbuild; the PC had 133 MB free RAM then). That file alone, at once after: **10 passed**, 0 failed (54.8 s). A load timeout in a file the rows do not touch, not a defect |
| release check | `scripts/release_check.py` (venv) at `55758d660` | exit 0, **ready for the owner's approval**: FAIL only "git tag for this version" (v2.63.2); WARN green gate NOT_CHECKED (no `~/smplwise-results` on the PC); every other row ok, incl. one version everywhere (2.63.2 x5), the shell cache `arx-shell-2.63.2`, the build stamp = this checkout's inputs (2253 files, `6738b748d8dc`), no source map shipped, downgrade-safe since `v2.63.1` (0 migrations), 11 COPY sources tracked |

### 9.7 Pixel baselines

**No pixel baseline shows the Video and media tab or the sync toast**, so none needs a refresh for run 2. Checked in the 76
`*-snapshots` folders and every spec with `toHaveScreenshot`: the specs that open the diagnostics screen open other tabs -
`visual-matrix` `settings-diagnostics` is `?tab=health`, `pixel-sw-field` / `pixel-sw-segmented` draw specimen overlays over the
General tab, `pixel-access-s12` / `evidence-wiskey-live-validation-2390` / `layout-audit30h2-wiskey` the access tab,
`pixel-legacy-import-2550` / `pixel-onboarding-2530` backup and support, `pixel-settings-intercom-cards-2401` access-voice, `pixel-skin-qa-followup-2404`
the WisKey pairing card; no screenshot spec opens `tab=media`, clicks "וידאו ומדיה" or calls `streams/sync`. The new button and the
media-tab failure line are drawn only with the API and an editor (the demo build shows "נתוני הדגמה." in that card), and the toast follows
a sync, which no pixel spec runs. The setup-wizard screen (`#/system/setup`, in `pixel-frigate-f2b-2405`, `pixel-physical-confirm-2540`,
`pixel-wiskey-r8-2520`) has no frontend change in run 2 (FIX-2632-REVIEW changes the wizard's backend answer only). COLORFIX-FRAME-2633
changes no UI. The gate's pixel lane still compares every baseline.

### 9.8 NOT_RUN (run 2)

- **Before the push, by the lead's timing (the runner was free only until 02:00 UTC):** the evidence specs of the media tab and the setup
  wizard, `vite build` + `bundle-budget` on `dist` (the `www` budget of the rebuild is section 9.5) and the broader backend groups were
  left for after the push; their results follow in a later docs-only commit (section 9.10) - the gate runs them all anyway.
- On the PC: the full backend suite (only section 9.6's files), the full unit lane (only the specs touched by the two rows and the
  i18n units), the tablet / mobile projects, every layout spec, every pixel comparison (Linux baselines), `docker build`.
- The release gate (2632r2, the lead's) and anything on the runner.
- Anything on NMC, the lab, a site, a recorder, go2rtc or a real Home Assistant. FIX-2632-REVIEW's listing shapes come from go2rtc
  1.10.0's source and the lead's real go2rtc 1.10.0 run; its NMC confirmation (a watched stream's listed source and no rewrite line at
  the next sync) is open. COLORFIX-FRAME-2633 ran through a real go2rtc 1.10.0 with synthetic clips only: the image NMC runs, the
  recorder's real unit and a browser / hardware decoder are not proven; nvr-2 stays on `off` until the change note's on-site steps.

### 9.10 PC results after the push (docs only; the code is `55758d660`, pushed with `17f7a0e14`)

Run on the PC after the push (13.12, 01:37-03:16 UTC), at `17f7a0e14` (same code as `55758d660`); the backend groups in the PC
limiter, the build and the evidence specs in the lead's release slot.

| check | command | result |
|---|---|---|
| `dist` build + budget | `npx vite build`; `node scripts/bundle-budget.mjs --enforce` | rc 0 (02:53-02:57); entry `assets/index-DRqFTyB8.js` gzip **652,869 B** = the shipped `www` entry (same name, same size), budget OK |
| backend, 93 files | `python -m pytest -p no:xdist -o addopts="" -q <93 files>` (venv, `SW_WIRE_STRICT=1`): the 20 of section 9.6 plus health (`health_pollers_2440`, `health_process_stats`, `module_health_2610`, `recorder_health`, `recorder_health_nn6`, `recorder_alert_link_2630`), video and live (`webrtc_reach_2590`, `video_secfix_2520`, `video_services_2431`, `video_sub_fallback_2402`, `video_timing_t074`, `playback_timing_t074`, `video_transport_2400`, `fix_video_2570`, `fix_video2_2570`, `fix_video3_2571`, `fix_vd4_2572`, `lows_backend_2550_video`, `live_h265`, `live_socket_caps_2440`, `live_review_fixes`, `stream_codecs`, `soak_edges_2450`, `soak_edges2_2450`, `camera_sources_2410`, `ha_camera_live`, `intercom_media`, `bridge_stream_source`, `frigate_api`, `frigate_restream`), exports (`export_scheduling`, `exports_housekeeping_2440`), recorders (`multi_nvr`, `multi_nvr_live`, `nvr_connection`, `nvr_less`), Provision (`auth_downgrade`, `backchannel`, `disabled`, `encoding_write`, `export_credentials`, `isr`, `isr_live_shape`, `isr_p2`, `live_source_cache`, `nvr_write_script`, `p3_wiring`, `playback`, `push_addon`, `push_only_2590`, `push_probe`, `push_token`, `sec2590`, `test_clarity_2590`, `time`, `tls_pin`, `v2_2590`, `vendor_guard`), settings (`ui_settings`, `settings_patch_audit_order`, `secfix_restore_settings_2520`, `docs_settings_2550`, `setting_callers_2440`, `setting_value_parity`, `playback_stall_settings`, `nvr_cameras_settings`), i18n (`i18n_errors_en_2520`, `i18n_backend_2490`), `wire_ratchet_2480`, `wire_drift_2550`, `version`, `release_notes_marker`, `migrations` | 1771 tests: **1770 passed, 1 failed** (51 min under load). The failure: `test_multi_nvr_live::test_disabling_a_recorder_applies_at_once_and_enabling_brings_it_back_without_a_restart` line 115 - `two.hits` holds one `GET /ISAPI/Event/notification/alertStream` of the disabled recorder (its event-listener thread, started just before the disable, connects after the test clears the hits): the load-sensitive flake recorded in CR-RESPONSE-MODELS-D-2470, NVR-PUSH-AUTOCONF-2620 and COLOR-FOLLOWUP-2621. Alone at this head: 2 runs, 2 failed the same way (79 s / 59 s a run on the loaded PC). Alone at the pre-merge train head `2d186436f` (a sparse backend-only scratch worktree, removed afterwards): 2 runs, 1 passed, 1 failed the same way (line 115) - **pre-existing, not caused by run 2**: run 2 changes neither `events_ingest.py` nor the test nor its fixtures (its backend change: `routers/media.py`, `autosync.py`, `exports.py`, `go2rtc.py`, `health_report.py` / `_text.py`, `vendor_io.py`, `setup_wizard.py` / `_text.py`; one new fixture, the go2rtc 1.10.0 listing). The gate's backend lane decides |
| release tests | `pytest ... test_release_check test_release_bundle_version_2520 test_release_build_stamp_2540 test_release_check_green_2560` (after the rebuild) | **32 passed**, 1 skipped, 0 failed |
| evidence specs | `SW_BASE_URL=http://127.0.0.1:4796/ npx playwright test <13 specs> --project=desktop --workers=2`: `evidence-diagnostics-defects`, `-multi-nvr`, `-nmc-video-2632`, `-nvr-less`, `-plan-skins`, `-playback-display`, `-security-r1`, `-timeline-colors`, `-webrtc-first`, `-webrtc-reach-2590`, `-wiskey-embed`, `-setup-wizard`, `layout-setup-wizard` | 113 tests: **70 passed, 42 skipped, 1 failed** (9.8 min). Skipped: the live-backend parts (`SW_LIVE=1` with a running backend, or the WisKey fixture) of six specs. The failure: `evidence-setup-wizard:214` - after the hint's link the wizard tab was selected but `system-wizard [data-wizard]` was not drawn within 5 s (the page snapshot shows the tab bar only). That file alone at once after (1 worker): **8 passed, 2 skipped, 0 failed** (1.7 min). Run 2 changes no wizard frontend (its frontend change: `api/media.ts`, `screens/system-diagnostics.ts`, two English catalogues, one unit spec); a load timeout. The run rewrote 8 tracked evidence PNGs (Windows renders); restored with `git checkout --`, none committed |

With these, every PC check the lead listed for run 2 has run. Still NOT_RUN on the PC: the full backend suite and unit lane, the
tablet / mobile projects, every other layout spec, the pixel comparisons, `docker build` (section 9.8).

### 9.11 Gate run 2632r2 result: PASS (at `17f7a0e14`)

The lead's run on the runner at `17f7a0e14` (code `55758d660` plus docs): `~/work/r2632g2.sh` (preflight 0 active `wkha-*` units, 0
release-gate / Playwright processes, MemAvailable 14,766 MB; queue and tests lock free) started `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10
~/gate2/release_gate2.sh release/2632-all --full` at 01:38:36 UTC (03:38 local, 13.12); finished 04:16:01 UTC (06:16 local), 157 min 25 s,
tier L, schedule v2. Engine verdict pass ("עבר"; 0 likely real failures, 0 run faults, 0 unclear), gate-2 verdict **PASS** (0 hard
failures, 0 test failures, 0 recovered shards). Report `~/smplwise-results/gate_release-2632-all_17f7a0e14.{md,json,gate2.md}`; log
`~/smplwise-results/gate2_2632_run2632r2.log`; memory log `~/smplwise-results/memwatch_2632r2.log`.

| lane | passed / failed | flaky | skipped |
|---|---|---|---|
| backend | 48,991 / 0 | 1 | 33 |
| preview | 28,796 / 0 | 1 | 10,797 |
| dev | 1,188 / 0 | 1 | 186 |
| fixture | 324 / 0 | 0 | 173 |
| visual | 72 / 0 (0 different, against `origin/main`) | 0 | 0 |
| pixel | 526 / 0 | 0 | 89 |
| tsc, build, fe_static (bundle-budget, unused-exports, eslint), release_check, addon_build (Supervisor-like image build from both base images: import, create_app, `/healthz`, tools, `run.sh`) | PASS | - | - |

Every lane at 100% of its baseline (2632r1 `4c5caa777` for the test lanes); backend lint lane (ruff F) 0 findings; peak load1 45.5,
lowest MemAvailable 956 MB, no shard killed.

Flaky (failed once in the full run, passed alone), 3:

- [dev] `unit-mfa-reset-channel-ui-2520.spec.ts:104` [desktop] (`route.fulfill: Fetch response has been disposed`; the MFA step-up
  family of GATE-FLAKES-2640 section 4);
- [preview] `unit-ha-token-rotation-2631.spec.ts:230` [tablet] (a deep-equality `expect`);
- [backend] `tests/test_route_cache.py::test_the_product_app_answers_the_same_with_and_without_the_cache` (shard run only).

Quarantine: the gate-2 managed list is empty (active 0, expired 0, invalid 0), so no failure was explained away by it. The engine's
streak list names one test, the same `tests/test_route_cache.py::test_the_product_app_answers_the_same_with_and_without_the_cache`
[backend]: it failed on the first run in two consecutive gates (2632r1 `4c5caa777`, 2632r2 `17f7a0e14`; before them 2620r1
`006b32f5b`), always ran and passed alone. The report carries no ticket id for it; its record is GATE-FLAKES-2640 (table row 9, section
4: not reproduced, not fixed).

The release check inside the gate: "ready for the owner's approval"; the only FAIL is the expected one, tag `v2.63.2` not yet created;
the green-gate row found 2632r1 (`4c5caa777`) as the green ancestor.

Publishing: 2.63.2 is covered by the owner's standing approval of 12.12 (every version that passes a green release gate may be
published). The tag `v2.63.2` goes on the commit that carries this section; then `main`, the `addon` branch, the WisKey INBOX line and the
release notes. No install on any site and no home-system restart.

### 9.9 Rollback (run 2)

FIX-2632-REVIEW reverts with its merge (`git revert -m 1 954ff4841`), COLORFIX-FRAME-2633 with its merge (`git revert -m 1 401734d36`);
the merge test `e2a2b36ec` goes with either revert; the CHANGELOG and registry commits are reverted by hand; either revert needs a UI
rebuild only for FIX-2632-REVIEW (its frontend change). Neither adds a migration or stored data (FIX-2632-REVIEW writes fewer
applied-source records; the colour-fix chain is a go2rtc source string). After a revert of COLORFIX-FRAME-2633 every colour-fixed stream
is written once more with the 2.62 source at its next open or sync. An installation goes back to 2.63.1 as in section 8.
