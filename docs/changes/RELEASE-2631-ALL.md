# RELEASE-2631-ALL - 2.63.1, the combined release on top of 2.63.0

Assembled on the PC on 2026-12-12. Branch `release/2631-all`, worktree `C:\cloude\smplwise-2631all` (`frontend\node_modules` is a
junction to `C:\cloude\smplwisebms\frontend\node_modules`, removed only with `cmd /c rmdir`), cut from `origin/release/2630-all` at
`e17838031` (the 2.63.0 train while its final gate 2630r4 runs; not tagged yet). No row changes `frontend/package.json` or the lock file,
no row adds a migration, no row changes the bridge integration. The UI rebuild (`smplwise_vms/www`, `www-public`), the pixel lane and the
gate run on the runner in phase B (section 6), after `v2.63.0` exists and the final `release/2630-all` is merged in. No tag, `main`
untouched, no install, no site / device contact, the runner not used in phase A. **2.63.1 publishing is NOT approved**: the train stops
at a green gate. Eleven rows (section 1): seven merged in the lead's order (lowest conflict risk first), then `BULK-REBOOT-2631`, handed
over by the lead during phase A, then - with the lead's go for phase B (12.12 ~13:20 local) - `CAMGEAR-2631` (the owner's 2.63.0 bug),
`GATE-FLAKES-2640` and `AKUVOX-CONTRACT-2631`, in that order, before the runner build. Every row head equals the sha the lead named (fetched 12.12 ~09:00 local,
BULK-REBOOT ~11:20; none had moved).

## 1. Contents per row

| # | row | head | base | what |
|---|---|---|---|---|
| 1 | `HA-TOKEN-ROTATION-2631` | `ef58b772f` | `0c348b87f` | Frontend only (`arx/auth.ts`, `arx/hass-tokens.ts`, `arx-login.ts`): the remote channel stores the `refresh_token` a refresh returns (HA 2027.1, core#195110), single-flight across tabs (Web Lock), adopts a rotated token from another tab or the WisKey frame, keeps the session when a storage write fails (new sign-out reason `unsaved`). No backend change |
| 2 | `I18N-SYSNOTES-2631` | `75fa5d07c` | `4f964ee0a` | The remaining system notes as catalogue notes in the reader's language: the door answer (`intercom_sync.RELEASE_NOTES`, the tile's "sent"), the bill notes (energy, water, PDF; `notes[].text_i18n` beside `text_he` in the sealed snapshot, `notes` outside it on the bill answers), notes computed per request (correlation, route, events facets, storage). Ratchet 46 -> 15. Wire `EnergyNote` / `EnergyBill.notes` / `WaterBill.notes`. No migration |
| 3 | `I18N-FOLLOWUP-2632` | `837a2ef3d` | `75fa5d07c` (carries row 2) | The bell's own words (`bell` family), the two work-mobile notices (`mobile`, through the tickets display-name layer), the correlation / route labels, notes and policy; `place_name` of the notification centre in the reader's language. Ratchet 15 -> 4. No migration, no wire shape change |
| 4 | `SMALL-FIXES-2631` | `29bf26a01` | `0c348b87f` | The automation / schedule device test marks a door step by the shared door level (`received` neutral, unknown amber, never done); demo mode seeds the cameras' rooms (`services/demo_mode.py`, demo file only); GATE-MEM-2630 runbook step 3 |
| 5 | `CAMWALL-FOLLOWUP-2631` | `127801101` | `4f964ee0a` | Frontend only: the camera's room in its settings drawer (`GET` / `PUT` / `DELETE /cameras/{id}/room`, optimistic with rollback), the kiosk's room address (`resolveArea`, "האזור לא נמצא"), demo rooms on the wall, dead CSS out of the camera screen's sheet, the phone sheet's bottom-nav reserve |
| 6 | `REVIEW-FIXES-2631` | `2a6ef64a9` | `0c348b87f` | The 2.63.0 senior review: M1 `relay_not_restored` (amber, "check that the door is locked", on every door surface; the phone toast wraps), M2 the colour guard's "no answer" counts only from the viewer's stream request, M4 0232 / 0233 self-healing (pilot numbering), L1 relay hold until decided, L2 / L3 / L4 door honesty, L5 linear system-note matcher, L6 add camera needs `sources.configure` too, a removed camera forgets its room. Wire `AccessControlDoorReleaseAccepted.signed` |
| 7 | `WISKEY-BUNDLE-2631` | `8b311fe21` | `4f964ee0a` (+ `fix/2630-onbytes` `eee136442`) | The signed WisKey package ships inside the add-on: tracked slot `smplwise_vms/wiskey_bundled/` (today `NOTICE.txt` only - no signed stable package delivered yet), one verifier, `bundle` on the WisKey version card's answers, "WisKey <version> כלולה בגרסה - התקן", `PUT /wiskey/package/bundle` (`wiskey.package.bundle.auto_install`, default off), `scripts/wiskey_bundle.py`, release-check rows (bundle slot, every Dockerfile COPY source tracked), review 2630 M3 / L7 / L8 |
| 8 | `BULK-REBOOT-2631` | `fa7b7ef1b` (code `491aebf23` + its change note) | `0c348b87f` | Reboot every camera of a recorder (Hikvision, through the NVR's InputProxy reboot, a server-side job: up to 4 in flight, 3 s apart, stop, an honest result per camera) and restart the recorder (Hikvision `PUT /ISAPI/System/reboot`; Provision-ISR `POST /Reboot`, vendor guide, not tested on a real recorder); Provision camera reboot unsupported (no vendor command). Five new routes (`/recorders/{id}/reboot*`), wire family `RecorderReboot`, a bounded "rebooting" window that holds the offline / recorder alerts, the panel in Settings > connections > "מערכת ה־NVR". No migration, no setting |
| 9 | `CAMGEAR-2631` (`fix/2631-camgear`) | `22b53f16e` | `0878d3e2f` (this train) | **The owner's bug in 2.63.0 (NMC):** the single-camera screen of a Provision-ISR recorder camera froze - the recording search's zone is the recorder's own clock label (`device:<POSIX TZ>`), stored as the screen's zone, so every render threw "Invalid time zone": the gear never drew the drawer, "עוד" (quality) never opened, the day timeline kept "reading". `knownZone()` (`api/recordings.ts`) and `loadDay()` keep only a zone Intl accepts. Frontend only; new `evidence-camgear-2631`. The branch carried no registry row: the train registered `CAMGEAR-2631` |
| 10 | `GATE-FLAKES-2640` | `ef80786ed` | `1c3ab802e` | Test only: five repeat flakes fixed at the cause (presence env leak, gate_speed memory budget, tempreport id scrub, notice-board Ink / Sign turn wait, the notice-board pixel specs pinned to `?look=performance:full` - the PIXEL-NOTICE-DARK-2631 cause); 12 Linux baselines to refresh (its section 6) |
| 11 | `AKUVOX-CONTRACT-2631` | `abbc57972` | `3905906fe` | The Akuvox door-release answer read by WisKey's written contract of 12.12: green `completed` only with both relay samples known and equal; anything short of that the existing neutral `received`; the four shared pre-send refusals on an Akuvox station get plain words (status, code, outcome kept). No wire, route or migration change |

Routes: six new (`PUT /wiskey/package/bundle`; BULK-REBOOT's five `/recorders/{id}/reboot*`; `scripts/api_inventory.py`: 2002 routes,
was 1996 at 2.63.0). Migrations: none added
(233 files, last `0233_system_note_keys.sql`). Bridge: unchanged (0.10.12). Image: the Dockerfile copies `wiskey_bundled/`
(`NOTICE.txt` tracked, so the COPY always has a source).

## 2. Merge log

`git -c rerere.enabled=false merge --no-ff --no-commit`, then one merge commit each, message `merge: RELEASE-2631-ALL - <branch> (<sha>)`.
Each merge's second parent is the row head.

| order | merge commit | first parent | second parent (= row head) | conflicts |
|---|---|---|---|---|
| 1 | `0a5d1a610` | `e17838031` (`release/2630-all`) | `ef58b772f` (`pilot/HA-TOKEN-ROTATION-2631`) | none |
| 2 | `8a90bbb33` | `0a5d1a610` | `75fa5d07c` (`pilot/I18N-SYSNOTES-2631`) | generated views only (`PROJECT_BOARD.html`, `management/STATUS.md`) |
| 3 | `abbcf0e9c` | `8a90bbb33` | `837a2ef3d` (`pilot/I18N-FOLLOWUP-2632`) | generated views only (merge base `75fa5d07c`: row 2 already in) |
| 4 | `1e2aa2536` | `abbcf0e9c` | `29bf26a01` (`pilot/SMALL-FIXES-2631`) | registry + generated views |
| 5 | `49cb7a5ae` | `1e2aa2536` | `127801101` (`pilot/CAMWALL-FOLLOWUP-2631`) | registry + generated views |
| 6 | `5c8c08550` | `49cb7a5ae` | `2a6ef64a9` (`pilot/REVIEW-FIXES-2631`) | **3 code files** (section 2.1) + registry + generated views; `sysnote.py`, `test_akuvox_unlock_2621.py`, `test_i18n_sysnotes_2630.py`, `door-result.ts` auto-merged |
| 7 | `1c3ab802e` | `d528703ee` | `8b311fe21` (`pilot/WISKEY-BUNDLE-2631`) | registry + generated views (its `fix/2630-onbytes` merge was already in the train) |
| 8 | `4be8e0be4` | `3905906fe` | `fa7b7ef1b` (`pilot/BULK-REBOOT-2631`) | `contracts/API_INVENTORY.md` (regenerated: 2002 routes) + registry + generated views; `error_text_en.json` (2466 keys, no duplicate - checked with a duplicate-key hook) and `services/notify_sources.py` (the row's reboot-window guards beside I18N-FOLLOWUP's bell notes; no Hebrew literal added) auto-merged |
| 9 | `9699507d8` | `0878d3e2f` | `22b53f16e` (`fix/2631-camgear`) | none |
| 10 | `8dbe2a62a` | `9699507d8` | `ef80786ed` (`pilot/GATE-FLAKES-2640`) | registry + generated views (merged by id, no row changed by either side; 928 tasks) |
| 11 | `55e323879` | `8dbe2a62a` | `abbc57972` (`pilot/AKUVOX-CONTRACT-2631`) | registry + generated views (929 tasks); `error_text_en.json` auto-merged (2470 keys, no duplicate) |

Then on the release branch:

| commit | what |
|---|---|
| `d528703ee` | Merge fix after merge 6 (section 4.1): the relay-not-at-rest door note follows I18N-SYSNOTES' door-note rule |
| `cef19de01` | Version bump 2.63.1 (the 2.63.0 pattern of `2dd0622fe`): `smplwise_vms/config.yaml`, the Dockerfile `io.hass.version` label, backend `__version__`; `contracts/API_INVENTORY.md` regenerated (1997 routes; the version line and REVIEW-FIXES' add-camera docstring); the 2.63.1 CHANGELOG section (section 3) |
| `f2566c724` | Registry: the seven merged rows keep REVIEW with `commit` = their head and an evidence line naming their merge; new IN_PROGRESS rows `RELEASE-2631-ALL`, `HEADER-ORDER-WARMUP-2631`, `PIXEL-NOTICE-DARK-2631` (section 5); catalog records NOT_RUN; `project_status.py --write` PASS (926 tasks, 1040 requirements), LF |
| `3905906fe` | Merge fix (section 4.1): the device test reads a relay not back at rest as the amber step |
| `b0dab415f` | BULK-REBOOT-2631's CHANGELOG lines (its draft: Improved after the WisKey line, API change; the heading and both summaries name it); registry: BULK-REBOOT-2631 stays REVIEW with `commit` `fa7b7ef1b` and its merge's evidence line; `project_status.py --write` PASS (927 tasks, 1041 requirements), LF |
| `754e9d59e` | `HEADER-ORDER-WARMUP-2631`: its quarantine entry removed (`gate_quarantine.py remove`, kept in history with the reason; check: 1 active, 0 expired, 0 invalid; LF) after the final 2.63.0 gate 2630r4 passed with the M3 wall case not red; the quarantine-reading tests (`test_gate_trust_2571`, `test_gate_visual_block_t074`, `test_gate2_select`) 61 passed, 5 skipped; evidence line, `project_status.py --write` PASS, LF |
| `699c785be` | Merge of the final `release/2630-all` = `v2.63.0` (annotated tag `ec2ba1b28` -> `5b5a2ca9e`): three docs-only commits on top of the gated `e17838031` (RELEASE-2630-ALL 6.8 / 6.9 and its gate_clean note); no conflict |
| `e4ef65644` | CHANGELOG (Fixed: CAMGEAR first, the heading names it; AKUVOX-CONTRACT's draft line after the door line; API change: the release route's level / note for Akuvox answers and the four shared refusals' text; GATE-FLAKES none - test only); registry: GATE-FLAKES-2640 and AKUVOX-CONTRACT-2631 keep REVIEW with commit = head and their merge's evidence line, `CAMGEAR-2631` registered (REVIEW, `22b53f16e`, R- / AT- records NOT_RUN), PIXEL-NOTICE-DARK-2631's cause; `project_status.py --write` PASS (930 tasks, 1044 requirements), LF |
| `748568b4d` | 16 Linux baselines refreshed on the runner, each reviewed by eye (section 6.1) |
| `e85e916c0` | `PIXEL-NOTICE-DARK-2631`: its quarantine entry removed (kept in history; check: 0 active, 0 expired, 0 invalid; LF); evidence line |

### 2.1 The registry and the generated views

Every row appended its own task / requirement / acceptance rows at the end of `management/tasks.json`, `requirements.json` and
`test_catalog.json`, so from merge 4 on both sides had appended at the same place. Resolved by a three-way merge by `id` (the stage-1 /
2 / 3 files): every row of both sides kept, a row changed only by one side takes that side; checked per merge that no row head changed
an EXISTING row (none did) and that nothing was dropped. The generated views (`PROJECT_BOARD.html`, `management/STATUS.md`,
`management/TRACEABILITY.md`, `management/tasks/*.md`) were never hand-merged: regenerated by `scripts/project_status.py --write` after
each merge (PASS every time: 918 / 919 / 920 / 921 / 922 / 923 / 927 tasks), then converted back to LF (the script writes CRLF on this PC).

### 2.2 The three code conflicts of REVIEW-FIXES-2631 (`5c8c08550`)

REVIEW-FIXES-2631 was cut from `0c348b87f`, before I18N-SYSNOTES-2631 turned the door release notes into catalogue notes. Both intents
kept:

- **`services/intercom_sync.py`.** I18N-SYSNOTES: `RELEASE_NOTES: dict[str, Msg]` of `note("door.release_received" / _accepted /
  _completed)`; REVIEW-FIXES (M1): the old Hebrew literals plus `"relay_not_restored": _sysnote("door.relay_not_restored")` (an alias
  import). Resolved: I18N-SYSNOTES' catalogue notes plus `note("door.relay_not_restored")`; the `_sysnote` alias dropped (no other use);
  one merged comment (L3: one note rule for both transports; M1; the catalogue). `release_note()` keeps I18N-SYSNOTES' `-> Msg`.
- **`sysnote_text.py`.** Both rows added door notes at the end of `NOTES`. REVIEW-FIXES' `door.relay_not_restored` now sits in
  I18N-SYSNOTES' door section after `door.release_completed`.
- **`routers/access_control_door.py` `release`.** I18N-SYSNOTES: interim transport -> `release_note(...)`, signed transport ->
  `RELEASE_NOTES["received"]`, rendered with `localize_for`; REVIEW-FIXES (L3): one rule for both transports (the signed answer is marked
  `release.signed` and reads `received`). Resolved: REVIEW-FIXES' single `release_note(reply.get("release"))`, rendered with
  I18N-SYSNOTES' `localize_for(conn, principal, ...)`.

`frontend/src/api/door-result.ts`: SMALL-FIXES (merged 4th) and REVIEW-FIXES both touch the door-result consumers; it auto-merged, as
REVIEW-FIXES' note (section 2, "Compatibility with SMALL-FIXES-2631") says: one added level, a `signed` reading, the tile `http_*` rule,
no export renamed or removed.

## 3. Version and CHANGELOG

`config.yaml`, Dockerfile label, backend `__init__`, API inventory = 2.63.1; CHANGELOG head `## 2.63.1 (pilot) - 2026-12-12 - ...`
written from the rows' draft lines (Improved: WISKEY-BUNDLE, BULK-REBOOT (added with its merge, `b0dab415f`), CAMWALL-FOLLOWUP with SMALL-FIXES' demo-mode rooms, HA-TOKEN-ROTATION,
I18N-SYSNOTES-2631, I18N-FOLLOWUP-2632; Fixed: CAMGEAR-2631 (first; written from its change note, which had no draft line), REVIEW-FIXES'
five lines with AKUVOX-CONTRACT-2631's draft line after the door line, SMALL-FIXES' device test door mark; API change: the WisKey bundle
(written from WISKEY-BUNDLE section 2.3, the row's draft had no API line), BULK-REBOOT, REVIEW-FIXES, I18N-SYSNOTES, I18N-FOLLOWUP; Install: no
migration, no bridge update, the 0232 / 0233 self-healing, rollback to 2.63.0). **No DRAFT mark** - the lesson of RELEASE-2630-ALL
section 3 (a DRAFT head fails `release_check`'s "one version everywhere" and the gate with it). The release step may re-date it.

## 4. PC results

Windows PC (shared with other agents), Node 24.21.0, `py -3.12` for the scripts that do not import the app (`PYTHONUTF8=1`), venv
`C:\cloude\smplwisebms\.venv` for pytest and the scripts that import the app (run from `smplwise_vms/backend`, `-p no:xdist -o
addopts=""`, `SW_WIRE_STRICT=1`). Static checks at `f2566c724` unless named; the merge fix `3905906fe` (section 4.1) was re-checked by
the named commands after it.

| check | command | result |
|---|---|---|
| app types | `npx tsc --noEmit -p tsconfig.json` | exit 0 (at `f2566c724` and at `3905906fe`) |
| tests types | `npx tsc --noEmit -p tsconfig.tests.json` | **exit 2 at `f2566c724`: 1 error** - `unit-small-fixes-2631.spec.ts(25,9)`, `relay_not_restored` missing in `Record<DoorOutcome, DeviceOutcome>` (a row interaction, fixed `3905906fe`, section 4.1); exit 0 at `3905906fe` |
| scripts types | `npx tsc --noEmit -p tsconfig.scripts.json` | exit 0 |
| lint | `npm run lint` (`eslint src --pass-on-unpruned-suppressions`) | exit 0; `eslint src/screens/automation-device-test-logic.ts` after `3905906fe`: exit 0 |
| unused exports | `node scripts/unused-exports.mjs --enforce` | exit 0, OK (unreferenced 46, file-local 52 = baseline) |
| lazy tags | `node scripts/lazy-tags-check.mjs` | exit 0, OK (2120 files, eager 379, notInEntry 46) |
| i18n (frontend) | `node scripts/i18n_missing_keys.mjs --ratchet` (repo root) | exit 0: 164 catalogues, 33,863 keys; hard-coded 0 -> 0, missing 20, identical 3, gap 4, placeholder 1, kept 873; `EN_RATCHET.json` unchanged |
| design ratchet | `scripts/design_ratchet.py` | exit 0, no count above the baseline (color 1984, px 25478, undefined-token 0, native-dialog 3, native-select 262, native-table 58, hand-switch 160, scroll-container 13) |
| wire types | `scripts/gen_wire_types.py --check` (venv) | exit 0, up to date (REVIEW-FIXES' `signed`, I18N-SYSNOTES' bill notes already generated by the rows) |
| wire ratchet | `scripts/wire_ratchet.py` (venv) | exit 0, every count equals its baseline (897 unmodelled JSON routes in 118 router modules) |
| error contract | `scripts/error_contract_inventory.py --check` (venv) | exit 0, 0 legacy 422 sites |
| request strict | `scripts/request_strict_ratchet.py --check` (venv) | exit 0, 144 tolerant web-UI models (holds) |
| backend i18n | `scripts/i18n_backend_errors.py --check` | exit 0: without English 0 (2366 distinct constant texts, 238 run-time templates), run-time Hebrew f-strings 0 |
| system notes | `scripts/i18n_system_notes.py` | 4 sites in 4 modules (constant 4) = the ratchet baseline of I18N-FOLLOWUP-2632 (`access_control_capture`, `access_control_people`, `bundle`, `signing`); REVIEW-FIXES' new note is a catalogue note |
| ruff F / backend lint | `python -m ruff check --select F smplwise`; `scripts/gate/lint_backend.py --root ../.. --strict` | All checks passed; 0 findings (ruff 0.17.5) |
| API inventory | `scripts/api_inventory.py` (venv) | exit 0, 1997 routes, version 2.63.1 |
| WisKey slot | `scripts/wiskey_bundle.py check` | `slot: none`, OK |
| registry | `scripts/project_status.py --write` | PASS, 926 tasks, 1040 requirements |
| release check | `scripts/release_check.py` (venv) | exit 1, "NOT ready": FAIL only the two UI-bundle rows (`www/arx-sw.js` arx-shell-2.63.0, `www/build-stamp.json` 2.63.0 - cleared by the runner rebuild) and "git tag for this version"; WARN green gate NOT_CHECKED (no `~/smplwise-results` on the PC). Every other row ok: one version everywhere (2.63.1 x5), bridge 0.10.12 copies identical, migrations contiguous (233), downgrade-safe since v2.62.0, design ratchet, no WisKey package outside the slot, the slot empty, 11 Dockerfile COPY sources tracked (incl. `wiskey_bundled/`) |
| unit specs (rows) | `npx playwright test -c playwright.unit.config.ts <73 specs> --workers=3`: `unit-ha-token-rotation-2631`, `unit-small-fixes-2631`, `unit-camwall-followup-2631`, `unit-wiskey-*` (incl. `-bundle-2631`), `unit-door-*`, `unit-akuvox-unlock-2621`, `unit-physical-confirm-2540`, the camera wall / camera screen units, `unit-arx-*`, `unit-fe-safety-fix-2520*`, `unit-no-ha-branding-2443`, `unit-notifications`, `unit-sw-tabs-2460`, `unit-review-*`, every `unit-i18n-*` | at `3905906fe`: exit 0, **771 passed, 4 skipped** |
| unit lane (full) | `npx playwright test -c playwright.unit.config.ts --workers=3` | at `3905906fe`: exit 0, **6,343 passed, 36 skipped**, 0 failed (10.3 min) |
| pytest: migrations | `test_migrations`, `test_migrations_263_upgrade`, `test_migration_downgrade_check` | exit 0, **38 passed** |
| pytest: release | `test_release_check`, `test_release_check_green_2560`, `test_version`, `test_release_notes_marker`, `test_gate_always_run`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_error_contract_inventory_2490`, `test_remote_access` | exit 1: **139 passed, 1 failed** - `test_release_check.py::test_repository_is_release_consistent` (the shipped `www` is the 2.63.0 build: the two UI-bundle rows above; "one version everywhere" passes). Expected before the runner rebuild, as on 2.63.0 |
| pytest: WisKey bundle / package / feed | `test_wiskey_bundle_2631`, `test_wiskey_pkg_2590`, `test_wiskey_feed_2600`, `test_wiskey_feed_ssrf_2600`, `test_wiskey_oneclick_2630` | exit 0, **259 passed** |
| pytest: door / intercom / access | `test_review_fixes_2631`, `test_akuvox_unlock_2621`, `test_door_result_2630`, `test_intercom`, `test_wiskey_door_path` / `_signed` / `_gate` / `_enable` / `_inventory` / `_overrides`, `test_door_automation_295`, `test_wxd10_door_jobs`, `test_security_review_wxd_fixes`, `test_access_control_wire`, `test_wire_access_2580`, `test_mfa_stepup_gates_2490`, `test_devices` | exit 0, **655 passed** |
| pytest: camera / relay / rooms | `test_color_followup_2621`, `test_color_flag_2620`, `test_video_secfix_2520`, `test_ha_camera_live`, `test_intercom_media`, `test_live_h265`, `test_live_socket_caps_2440`, `test_rbac_camera_scope`, `test_wall_rooms_2630`, `test_camera_sources_2410`, `test_camera_discovery_2500`, `test_camera_discovery_api_2500`, `test_demo_rooms_2631`, `test_readiness_96`, `test_camwall_redesign_2630` | exit 0, **570 passed** |
| pytest: i18n / system notes | `test_i18n_sysnotes_2630`, `test_i18n_errors_en_2520`, `test_i18n_backend_2490`, `test_i18n_runtime_errors_2520`, `test_correlation`, `test_route`, `test_storage`, `test_events_cache`, `test_energy_billing_api`, `test_water_billing_s3`, `test_notify_sources`, `test_notify_core`, `test_notify_email`, `test_notify_lang_senders_2520`, `test_notify_recipient_lang_2520`, `test_notify_factor_changed_en_2520`, `test_automations_notify`, `test_tickets_phone_verify`, `test_tickets_staff_links`, `test_cases`, `test_singletons_registered` | exit 0, **366 passed** |
| pytest: door notes after merge 6 | `test_i18n_sysnotes_2630`, `test_akuvox_unlock_2621`, `test_review_fixes_2631`, `test_door_result_2630` | at `5c8c08550`: **1 failed** (`test_the_door_answer_notes_keep_their_hebrew_and_have_english`; section 4.1) after 11 passed (`-x`); at `d528703ee`: **168 passed** |
| HA token rotation | (frontend only; no backend code refreshes HA tokens - the row's note section 5) | `unit-ha-token-rotation-2631` in the unit runs above |

### 4.0 Re-run after BULK-REBOOT-2631 (at `b0dab415f`)

The lead handed over `BULK-REBOOT-2631` after the checks above; the checks it can affect were run again on the merged tree:

| check | result |
|---|---|
| `tsc` app / tests / scripts | exit 0 / 0 / 0 |
| `npm run lint`; `unused-exports --enforce`; `lazy-tags-check` | exit 0; OK (46 / 52 = baseline); OK (2124 files, eager 379) |
| `i18n_missing_keys.mjs --ratchet` | exit 0: 33,919 keys (+56), missing 20, identical 3, gap 4, placeholder 1, hard-coded 0; `EN_RATCHET.json` unchanged |
| design ratchet | exit 0, the same counts |
| `gen_wire_types.py --check`; `wire_ratchet.py` | exit 0 (the row's `RecorderReboot` family is generated); 897 = baseline |
| `error_contract_inventory.py --check`; `request_strict_ratchet.py --check` | 0 legacy 422 sites; 144 (holds) |
| `i18n_backend_errors.py --check` | exit 0, without English 0 (2373 distinct constant texts, +7 vs `f2566c724`) |
| `i18n_system_notes.py` | 4 sites in 4 modules (= baseline; the row's notification guards add no Hebrew literal) |
| ruff F; `lint_backend.py --strict` | All checks passed; 0 findings |
| `api_inventory.py` | 2002 routes, 2.63.1 |
| `release_check.py` | the same three FAIL rows as above (the two UI-bundle rows, the tag) and the gate WARN; "one version everywhere" ok (2.63.1 x5) |
| pytest: BULK-REBOOT + neighbours | `test_bulk_reboot_2631`, `test_camera_reboot_2407`, `test_nvr_system`, `test_provision_vendor_guard`, `test_provision_isr`, `test_provision_isr_p2`, `test_provision_v2_2590`, `test_provision_nvr_write_script`, `test_provision_disabled`, `test_recorder_health`, `test_recorder_health_nn6`, `test_notify_sources`, `test_singletons_registered`, `test_i18n_errors_en_2520`, `test_i18n_sysnotes_2630`, `test_error_contract_inventory_2490`, `test_request_strict_f123_2520`, `test_router_common_helpers`, `test_router_sql_ratchet_2620`, `test_routers_table_2440`, `test_wire_ratchet_2480`, `test_wire_route_coverage_2460`, `test_wire_recorders_2470`, `test_wire_drift_2550`, `test_nvr_less`, `test_nvr_push_autoconf_2620`, `test_review_fixes_2631`: exit 0, **461 passed** |
| unit lane (full) | 6,391 tests: **6,343 passed, 36 skipped, 12 failed** in 33.5 min (10.3 min at `3905906fe`): all 12 are `Test timeout of 30000ms exceeded` in specs the row does not touch (`unit-arx-pending-tokens`, `unit-fe-safety-fix-2520-signout` x2, `unit-fix-fe3-2571-ui` x4, `unit-review-2600b-fixes` x3, `unit-step-up-queue-2540` x2), with the PC at 100 % CPU and ~2 GB free (the BULK-REBOOT pytest group and other agents beside it). Those five files plus `unit-recorder-reboot-2631`, run again on their own: **32 passed, 4 skipped, 0 failed** (2.4 min). Load timeouts, not a defect; the runner gate is the proof |

### 4.1 Merge fixes (row interactions the rows could not see)

- `d528703ee` - **the relay-not-at-rest door note follows I18N-SYSNOTES' door-note rule.** I18N-SYSNOTES-2631 pinned the door release
  notes in `test_i18n_sysnotes_2630` (exactly three levels; every English ends "This is not a confirmation that the door actually
  opened."); REVIEW-FIXES-2631 M1 added a fourth level whose English ended "This does not confirm that the door actually opened." The
  note's English now ends with the shared sentence (Hebrew unchanged; REVIEW-FIXES' own assertions - "did not read back at rest",
  "check that the door is locked", no other "opened" - still hold) and the test knows the fourth level.
- `3905906fe` - **the device test reads a relay not back at rest as the amber step.** SMALL-FIXES-2631's `doorStepOutcome()` (the
  automation / schedule device test) maps the shared door outcomes; REVIEW-FIXES-2631 added `relay_not_restored`, which fell into its
  `default` branch: a RED "refused" step that also stops the step - the opposite of M1 ("amber on every door surface"). Now
  `relay_not_restored` -> `unknown`, the dialog's existing amber step, with the door's own words ("... בדקו שהדלת נעולה"): never the
  success mark, never a red refusal; no new state, text, colour or control. The unit spec's exhaustive map and its fixture walk know the
  level (found by `tsconfig.tests.json` in this train's own run at `f2566c724`; another agent reported the same failure at `1c3ab802e`
  to the lead, who asked for exactly this - the fixture follows the new level union, not weakened). **For the lead:** the device test has no amber state of its own for "accepted but unsafe"; the
  amber `unknown` step is the closest existing look (its restore then reads "not known whether every device returned", the safe side).
  If a distinct look is wanted, that is a follow-up row.

## 5. Registry rows added by this train

- `RELEASE-2631-ALL` (IN_PROGRESS): this train.
- `HEADER-ORDER-WARMUP-2631` (IN_PROGRESS): `evidence-header-order-2620` moved to the production-build (preview) lane on the 2.63.0 train
  (`fix/2630r2`, `ad954a856`) and was 140 / 0 there under load in 2630r3 (the M3 wall case included). Its quarantine entry
  (`evidence-header-order-2620.spec.ts:432 [desktop] wall /live/wall 1100 ltr:`, expires 2026-12-18) is removed in this train in phase B,
  after the final 2.63.0 gate's result is read and `release/2630-all` is merged in (that merge also brings any later edit of
  `gate2_quarantine.json`). **Done 12.12** (`754e9d59e`): 2630r4 passed with the M3 wall case not red; the row stays IN_PROGRESS until the 2.63.1
  gate passes without the entry.
- `PIXEL-NOTICE-DARK-2631` (IN_PROGRESS): `pixel-home-next-2500.spec.ts:62 [desktop]` "wall notice board, all dark", 41 px of 40 under
  load (2630r3), quarantined until 2026-12-18 on `release/2630-all` (`e17838031`). Phase B: capture its diff images on the runner under
  load, then fix the cause or the mask - not a blind `maxDiffPixels` raise.

## 6. Phase B plan (after `v2.63.0` exists on origin; the runner only after the lead's explicit go)

Lead, 12.12: right after 2.63.0 is published, WisKey's two acceptance runs take the runner first (about 1-1.5 h); the runner work below
starts only when the lead says the runner is free. A small extra row (`AKUVOX-CONTRACT-2631`) may still be handed over before the build.

1. Merge the final `origin/release/2630-all` into `release/2631-all` (quarantine and docs commits of the 2.63.0 release); push.
2. HEADER-ORDER-WARMUP-2631: if the spec was green in the final 2.63.0 gate (preview lane), `gate_quarantine.py remove` its entry (kept in
   history); the runner's live list replaced by the committed file.
3. Build: `npm run build:addon` + `bundle-budget --dir ../smplwise_vms/www --enforce` on the runner through `runner_queue.py run --kind
   build`; the rebuilt `www`, `www-public` and build stamp back on the PC as one commit `release: 2.63.1 - rebuilt UI at <sha>`.
4. Pixel lane (`-g pixel-stable`, desktop / tablet / mobile, 127.0.0.1) on the built dist; refresh only baselines whose diffs the rows
   clearly cause, each looked at by eye and recorded: CAMWALL-FOLLOWUP (`visual-matrix` `live-wall-ready-{light,dark}-{desktop,tablet,
   mobile}` - the demo wall's area dropdown / phone area key), REVIEW-FIXES (none expected; the amber phone toast is in no pixel spec),
   WISKEY-BUNDLE (the WisKey version card; none expected with an empty slot), BULK-REBOOT (the NVR system card's reboot section is now
   the panel: watch `pixel-physical-confirm-2540` - its system card shots - and any Settings > connections baseline showing "מערכת
   ה־NVR"; lead, 12.12). PIXEL-NOTICE-DARK-2631: the shot's diff images under load.
5. Gate: `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2631-all --full` under `setsid nohup`, with a read-only
   memwatch log; the queue lock respected, no `ALLOW_BUSY`, no WisKey acceptance beside it, the nightly and other gates untouched.
6. On FAIL: test-only / stale-spec fixes on `fix/2631r1` merged into the train, then a re-run; a real product regression goes to the lead
   with a repro. On green: no tag, no publish - report.

### 6.1 Phase B on the PC and the pixel lane (12.12; runner clock UTC, local = UTC+2)

- `v2.63.0` appeared on origin at ~12:20 local (annotated tag `ec2ba1b28` -> `5b5a2ca9e`); merged (`699c785be`); HEADER-ORDER entry removed
  (`754e9d59e`). The lead's go (~13:20 local, the runner free since 13:19 after WisKey's acceptance runs and `gate_clean`): merge CAMGEAR,
  GATE-FLAKES, AKUVOX-CONTRACT; refresh GATE-FLAKES' 12 baselines and remove the PIXEL-NOTICE-DARK entry; at most 2 Playwright workers
  on the PC; AKUVOX-CONTRACT's small follow-up (Akuvox `{accepted: true}` without verification read neutral) only if it arrives within
  ~45 min of the PC re-checks.
- Runner state before: queue free, 14.7 GB available, load ~0.6. Every runner job below ran through `runner_queue.py run --kind build`
  (never `--allow-busy`), in its own detached worktree `~/work/r2631p` at the pushed head.

| step | result |
|---|---|
| `~/work/r2631p.sh e4ef65644`: dist build + `bundle-budget --dir dist --enforce`, `vite preview` on the runner's own address (as 2.63.0) | rc 0; entry gzip 652,224 B (636.9 KB), budget OK; package-lock identical |
| pixel lane `-g pixel-stable`, desktop + tablet + mobile, workers 4, no retries, no `-u` | rc 1: **616 passed, 6 failed, 366 skipped** (7.2 min): `pixel-home-next-2500:67` [desktop] wall notice board dark; `pixel-mb-filter-2520:30` [desktop] home notice board on tower B dark; `pixel-physical-confirm-2540:57` [mobile] light + dark; `visual-matrix` live-wall ready [mobile] light + dark |
| the 4 screenshot specs outside `-g pixel-stable` (3 projects, no `-u`) | rc 0: 52 passed, 26 skipped |
| `evidence-camgear-2631` (3 projects) | rc 0: 7 passed, 2 skipped |

Review by eye of every expected / actual / diff (copied to the PC):

- **Notice board, dark (GATE-FLAKES-2640 / PIXEL-NOTICE-DARK-2631).** The red pixels (41 and 56 - the same counts as 2630r3) are NOT in
  the corner: they are the first card's title ("החלפת נורות בלובי"), drawn with grayscale antialiasing in the old baselines and with
  subpixel (coloured-fringe) antialiasing in the pinned page; the corner differs by at most 4 levels (under the threshold). The old
  baselines do carry the PERF-2490 probe's faint bars (seen by eye, e.g. `mb-filter-home-rooms-dark-1440`); the new ones are clean. So
  the baselines were taken while the probe layer was up (which also switched the page's text to grayscale antialiasing); a shot taken
  after the probe ended differed in the title - the 2630r3 failure. The pin removes the probe, so the refreshed baselines are the page at
  rest. GATE-FLAKES' section 2.5 places the failing pixels in the corner; the corner bars are real but below the limit.
- **`pixel-physical-confirm-2540` mobile, "unknown result" (BULK-REBOOT-2631).** The status line's element shot is 43 px tall instead of 42;
  text, wrap and colours are the same. BULK-REBOOT moved the line above the new reboot panel (it was below the old reboot row): a sub-pixel
  position change. Desktop and tablet pass; the confirm dialog and output-row shots pass.
- **`visual-matrix` live-wall ready, mobile (CAMWALL-FOLLOWUP-2631, as its note says).** The demo wall now has rooms, so the phone's key
  row gains the area key (three keys); the row now sits on its own line under the title; the grid is unchanged. Desktop and tablet still
  pass (the note expected them to move too; they did not exceed the limit). Look question for the lead: the phone's title / key row now
  takes two lines on the demo wall.

`~/work/r2631u.sh` (dist of `r2631p`): refresh with `--update-snapshots` on exactly those tests - `pixel-home-next-2500 -g "wall notice
board, all"` and `pixel-mb-filter-2520 -g "home (notice board|shared rooms) on tower B"` with `=all` (the 12 files of GATE-FLAKES section 6,
light included), `pixel-physical-confirm-2540 -g "unknown result"` mobile and `visual-matrix -g "live-wall ready"` with `=changed`.
**16 files changed** (the 12, `pulse-unknown-{light,dark}-390-mobile`, `live-wall-ready-{light,dark}-mobile`); verify without `-u` (the four
spec files, 3 projects): **99 passed**, 15 skipped; the board / rooms tests `--repeat-each=5`: **60 passed**. Patch sha256 `d7af9a86d485`,
applied on the PC and committed (`748568b4d`); every new baseline looked at. Then the PIXEL-NOTICE-DARK entry was removed (`e85e916c0`; the
spec's line is now `:67`, so the old `:62` entry would not have matched anyway).

### 6.2 PC re-checks after CAMGEAR / GATE-FLAKES / AKUVOX-CONTRACT (at `e4ef65644`) and where phase B stands (12.12 ~14:15 local)

| check | result |
|---|---|
| `tsc` app / tests / scripts; `npm run lint`; `unused-exports --enforce`; `lazy-tags-check`; `i18n_missing_keys.mjs --ratchet` | all exit 0 (unused 46 / 52 = baseline; i18n: missing 20, gap 4, placeholder 1, hard-coded 0, `EN_RATCHET.json` unchanged) |
| design ratchet; `gen_wire_types.py --check`; `wire_ratchet.py` (897); `error_contract_inventory.py --check` (0); `request_strict_ratchet.py --check` (144); `i18n_backend_errors.py --check` (0 without English); `i18n_system_notes.py` (4 = baseline); ruff F; `lint_backend.py` (0) | all exit 0 |
| `release_check.py` | FAIL only the two UI-bundle rows (www still 2.63.0 until the rebuild commit) and the tag; "one version everywhere" ok |
| frontend unit, 2 workers: AKUVOX-CONTRACT's 12 files (`unit-akuvox-contract-2631`, `-unlock-2621`, `unit-door-result-2630`, `unit-small-fixes-2631`, `unit-wiskey-stations`, `-nav`, `unit-physical-confirm-2540`, `unit-i18n-en-ratchet-2490`, `unit-akuvox-open-2620`, `unit-akuvox-readonly-2610`, `unit-notifications`, `unit-wire-access-2580`) + `unit-recorder-reboot-2631` | **174 passed** |
| `evidence-camgear-2631` (runner, 3 projects) | 7 passed, 2 skipped (section 6.1) |
| pytest (venv, `SW_WIRE_STRICT=1`): AKUVOX-CONTRACT's door / intercom / access list (its section 6) + GATE-FLAKES' four files (`test_android_push_2550`, `test_gate_speed`, `test_presence`, `test_tempreport_297`) | exit 0, **852 passed**, 1 skipped (24 min) at `e4ef65644`, before the follow-up (section 6.4 re-runs the door list after it) |

**Status at this commit (the owner may switch accounts):** all three handed-over rows are merged (`9699507d8`, `8dbe2a62a`,
`55e323879`), the 16 baselines refreshed (`748568b4d`), both quarantine entries removed (`754e9d59e`, `e85e916c0`). AKUVOX-CONTRACT's
follow-up commit had not arrived (`origin/pilot/AKUVOX-CONTRACT-2631` still `abbc57972`). **Not started yet: the UI rebuild and the
gate.** Next steps for whoever continues (scripts are installed on the runner, nothing of them has run):

1. Wait for the AKUVOX follow-up up to ~45 min after the PC re-checks (lead); merge it `--no-ff` if it comes, re-run its unit / backend
   tests, push.
2. Build: on the runner `cd ~/work && setsid nohup python3 ~/gate2/runner_queue.py run --kind build --who op2631 --what
   'op2631:build-addon <sha>' --wait 1800 -- bash ~/work/r2631b.sh <sha> > ~/work/r2631b_queue.log 2>&1 < /dev/null &` (the pushed head);
   read `~/work/r2631b_out/summary.txt` (ALLDONE); copy `~/work/r2631b_out/www.patch` to the PC (`r.sh 'cat ...' > file`, compare
   sha256), `git apply`, commit `release: 2.63.1 - rebuilt UI at <sha>`, run `release_check.py` (only the tag may fail), push.
3. Quarantine: back up `~/gate2/gate2_quarantine.json` (`.bak-20261212c`) and replace it with the committed
   `scripts/gate/gate2_quarantine.json` (0 active entries); `gate_quarantine.py --file ~/gate2/gate2_quarantine.json check`.
   `engine_sync.py check --ref origin/release/2631-all` (the train changes no gate engine file).
4. Gate: `setsid nohup bash ~/work/r2631g.sh > ~/work/r2631g.nohup 2>&1 < /dev/null &` - it waits for the shared tests lock, starts
   `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2631-all --full` (log
   `~/smplwise-results/gate2_2631_run2631r1.log`; start line in `~/work/r2631g_start.txt`) and the read-only memwatch
   (`~/smplwise-results/memwatch_2631r1.log`). Report `~/smplwise-results/gate_release-2631-all_<sha>.{md,json,gate2.md}`.
5. On FAIL: test-only fixes on `fix/2631r1`; a real regression to the lead with a repro. On green: no tag, no publish - report.

### 6.3 AKUVOX-CONTRACT follow-up, the UI rebuild and gate run 2631r1 (12.12)

- **AKUVOX-CONTRACT-2631 follow-up** (lead, ~14:15 local): `origin/pilot/AKUVOX-CONTRACT-2631` at `aaa4d6e91` (code `2a0508976`: an Akuvox
  `{accepted: true}` without verification facts reads the neutral `received`; optional wire field
  `AccessControlDoorReleaseAccepted.unverified`, TS types regenerated) merged `--no-ff` at **`d1779879c`**, no conflict; the API inventory
  is unchanged (2002 routes); `wire_ratchet.py` 897 = baseline. Its CHANGELOG line is already covered by AKUVOX-CONTRACT's Fixed line
  (never green without both relay samples). PC re-checks after it: section 6.4.
- **UI rebuild** (`~/work/r2631b.sh d1779879c` through `runner_queue.py run --kind build`): `npm run build:addon` rc 0, package-lock
  identical, 403 source maps archived (none shipped), build stamp 2253 inputs, version 2.63.1; entry **652,168 B gzip** (`--enforce` OK);
  `release_check.py` on the runner: "ready for the owner's approval" (only the tag fails). Patch 15,820,953 B, sha256 `c830945e0533`,
  applied on the PC with the same `www` / `www-public` trees (`2df4eb782bc9` / `f2ad708f558a`): **`445fa9769`** `release: 2.63.1 - rebuilt
  UI at d1779879c`.
- **Runner before the gate:** `~/gate2/gate2_quarantine.json` backed up (`.bak-20261212c`) and replaced by the committed file (sha256
  `a7db4dd602d6` both; check: 0 active, 0 expired, 0 invalid); `engine_sync.py check --ref origin/release/2631-all`: installed tooling
  matches (engine sha256 `8764ba10a025`); queue free; no other gate, nightly or WisKey run.
- **Gate run 2631r1:** `~/work/r2631g.sh` (sets `~/.gate-pending`, waited 120 s for the push watcher's tests lock) started
  `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2631-all --full` under `setsid nohup` at **12:32:54 UTC
  (14:32:54 local)**, pid 3968027, at **`445fa9769`** (base `v2.63.0`; backend lint 0 findings; limit 17,850 s = 297 min; memory plan:
  14,708 MB available, 3 shards x 2,982 MB, room for 2 of 10 Playwright slots at first, the cap rising as shards end). The queue shows
  BUSY - release gate "release/2631-all".
  - **Where to read it (runner):** log `~/smplwise-results/gate2_2631_run2631r1.log`; start record `~/work/r2631g_start.txt`; gate checkout
    `~/work/gate-release-2631-all`; report `~/smplwise-results/gate_release-2631-all_445fa9769.{md,json,gate2.md}`; read-only memory log
    `~/smplwise-results/memwatch_2631r1.log` (ends with "gate process gone; low samples=..; min avail_mb=..").
  - Expected end: about 17:20 local (2.63.0's full gates took 163-165 min); hard limit 297 min (~19:30 local).
  - On FAIL: test-only fixes on `fix/2631r1`; a real regression to the lead with a repro. On PASS: no tag, no publish - report to the lead.

### 6.4 PC re-checks after the AKUVOX-CONTRACT follow-up (at `d1779879c` / `445fa9769`)

| check | result |
|---|---|
| `tsc` app / tests / scripts; `npm run lint`; `unused-exports --enforce` (46 / 52); `lazy-tags-check`; `i18n_missing_keys.mjs --ratchet` | all exit 0 (i18n unchanged: missing 20, gap 4, placeholder 1, hard-coded 0) |
| `gen_wire_types.py --check` (the follow-up's regenerated types); `wire_ratchet.py` | exit 0; 897 = baseline |
| design ratchet; `error_contract_inventory.py --check` (0); `request_strict_ratchet.py --check` (144); `i18n_backend_errors.py --check` (0 without English); `i18n_system_notes.py` (4); ruff F; `lint_backend.py` (0); `wiskey_bundle.py check` (slot none) | all exit 0 |
| `release_check.py` (after the rebuild commit) | **ready for the owner's approval** (exit 0) |
| frontend unit, 2 workers: AKUVOX-CONTRACT's 12 files + `unit-recorder-reboot-2631` | **175 passed** |
| pytest: AKUVOX-CONTRACT's door / intercom / access list (24 files: `test_akuvox_contract_2631`, `test_akuvox_unlock_2621`, `test_review_fixes_2631`, `test_door_result_2630`, `test_intercom`, the six `test_wiskey_door_*`, `test_door_automation_295`, `test_wxd10_door_jobs`, `test_security_review_wxd_fixes`, `test_bridge_key_pause_295`, `test_outage_run_t035`, `test_wire_access_2580`, `test_access_control_wire`, `test_mfa_stepup_gates_2490`, `test_i18n_errors_en_2520`, `test_error_contract_inventory_2490`, `test_i18n_sysnotes_2630`, `test_wire_ratchet_2480`, `test_wire_drift_2550`) | exit 0, **766 passed** (27 min; the same count the lead reported for the branch) |

### 6.5 Gate run 2631r1 result: FAIL - two stale test items of CAMWALL-FOLLOWUP-2631; test-only fix, NOT published

**2631r1**: FAIL (engine verdict fail; wall 164 min; 12:32:54 - ~15:17 UTC). Report `~/smplwise-results/gate_release-2631-all_445fa9769.{md,json,gate2.md}`
(lane logs in `gate_release-2631-all_445fa9769.logs/`).

| lane | passed / failed | flaky |
|------|-----------------|-------|
| backend lint (ruff F) | 0 findings | - |
| backend (3 shards) | 48,918 / **1** | 2 |
| preview | 28,762 / 0 | 2 |
| dev | 1,189 / 0 | 0 |
| fixture | 323 / 0 | 1 |
| visual | 72 / 0 | 0 |
| pixel | 526 / 0 | 0 |

| failure | class | action |
|---|---|---|
| **hard**, spec lint (`lint_spec_waits.py --new-since v2.63.0`): `evidence-camwall-followup-2631.spec.ts:140` - a geometry read (`scrollHeight`) right after a click with no animation wait | stale spec (CAMWALL-FOLLOWUP-2631's new spec; the 2630r1 class) | `expectNoScroll()` runs `settle(page)` before its measures |
| `test_scroll_allow_2480.py::test_the_real_allow_list_is_consistent` (failed twice): "allow-list entries that match no rule: screens/live-camera-css.ts `.stage-side`" | stale gate data (CAMWALL-FOLLOWUP removed that dead CSS, its allow entry stayed) | the entry removed from `scripts/design_ratchet_scroll_allow.json` |

Flaky (failed once, passed alone; none of them touched by this train's rows): `evidence-local-user-create-2438:204` [desktop, fixture],
`evidence-doorwin-295:157` [desktop], `evidence-frigate-ui:380` [desktop], `test_provision_sec2590` x2. The two pixel shots of
PIXEL-NOTICE-DARK (no quarantine entry any more) and the GATE-FLAKES tests did not fail; the pixel lane was 526 / 0 with no flaky.
Quarantine list at the verdict: 0 active. Memory (environment): memwatch minimum **1,410 MB** available at 13:15:45 UTC (three backend
shards running), 26 samples under 3 GB, swap at most ~1.2 GB; the memory guard held Playwright jobs several times and each resumed; no
OOM kill in the report's environment section.

`fix/2631r1` (`dbc6176ec`, test / gate data only, pushed): PC - `lint_spec_waits --new-since v2.63.0` 0 findings in 12 files;
`test_scroll_allow_2480` 4 passed; design ratchet unchanged (scroll-container 13); `tsc -p tsconfig.tests.json` exit 0; eslint on the
spec exit 0. Merged into the train at **`ca6b816d5`**; `release_check.py`: the shipped UI still matches its build inputs (stamp
`b7a042eb6269`, 2253 files; no rebuild needed), only the tag fails. A hard failure needs a FULL re-run (the engine's next step):
gate run 2631r2 (section 6.6).

### 6.6 Gate run 2631r2 (full tier at `685410be4`)

`~/work/r2631g2.sh` started `GATE_BACKEND_SHARDS=3 GATE_PW_SLOTS=10 ~/gate2/release_gate2.sh release/2631-all --full` under `setsid nohup`
at **15:34:56 UTC (17:34:56 local)**, pid 476893, at `685410be4` (`ca6b816d5` + this note; the tests lock was free); the runner's quarantine
list 0 active; nothing else heavy on the runner. Log `~/smplwise-results/gate2_2631_run2631r2.log`; start record `~/work/r2631g2_start.txt`;
report `~/smplwise-results/gate_release-2631-all_685410be4.{md,json,gate2.md}`; memory log `~/smplwise-results/memwatch_2631r2.log`.
Expected end about 20:20 local (hard limit about 22:30). On PASS: no tag, no publish - report to the lead.

### 6.7 Gate run 2631r2 result: PASS (at `685410be4`)

Finished 18:20:14 UTC (20:20 local), 165 min, engine verdict pass, gate-2 verdict **PASS**. Report
`~/smplwise-results/gate_release-2631-all_685410be4.{md,json,gate2.md}`. Counts: backend 48,921 passed / 0 failed (33 skipped);
preview 28,763 / 0 (1 flaky: `evidence-tickets-calendar.spec.ts:47 [mobile]`, failed once, passed alone); dev 1,189 / 0;
fixture 324 / 0; visual 72 / 0; pixel 526 / 0; tsc, build, fe_static, release_check, addon_build (Supervisor-like image build,
healthz) all PASS; backend lint lane 0 findings; quarantine list empty; peak load 37.3. The only red line in the release check is
the expected one: tag `v2.63.1` does not exist yet (created after the owner approves). Not published: publish needs the owner's
explicit approval (not pre-approved for 2.63.1).

## 7. NOT_RUN (phase A)

- On the PC: the full backend suite (only section 4's groups), the full unit lane (only the rows' unit specs, their neighbours and the
  i18n units), every evidence / layout spec in a browser, every pixel comparison (Linux baselines), the `www` rebuild, `docker build`.
- Anything on a device, the lab, a site, a recorder (BULK-REBOOT's Hikvision and Provision reboots are tested against fakes only), a
  station, WisKey, the WisKey download service or a real Home Assistant (HA 2027.1
  is not released; the token rotation is tested against a fake `/auth/token`).

## 8. Rollback

Each row reverts with its merge commit (`git revert -m 1 <merge>`); the merge fixes `d528703ee` and `3905906fe` go with REVIEW-FIXES-2631's
revert (`3905906fe` also with SMALL-FIXES-2631's). BULK-REBOOT-2631 stores nothing new (change-log and audit rows only; a running job
ends with an add-on restart). CAMGEAR-2631, GATE-FLAKES-2640 and AKUVOX-CONTRACT-2631 revert with their merges (`9699507d8`,
`8dbe2a62a`, `55e323879`); reverting GATE-FLAKES also needs the 12 notice-board baselines of `748568b4d` reverted (the unpinned specs
would draw the probe again) and the PIXEL-NOTICE-DARK quarantine entry back. No
migration was added; REVIEW-FIXES' 0232 / 0233 self-healing only adds missing objects. The WisKey bundle slot ships `NOTICE.txt` only,
so reverting WISKEY-BUNDLE-2631 changes nothing installed. An installation goes back to 2.63.0 by restoring the "auto-pre-upgrade"
backup "before upgrade 2.63.0 -> 2.63.1".
