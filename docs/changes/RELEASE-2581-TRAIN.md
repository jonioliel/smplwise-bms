# RELEASE-2581-TRAIN - 2.58.1 (Provision, camera wall at scale, dropdown follow-on-scroll) release branch

Owner decision 08.12: 2.58.1 and 2.58.2 are one release with one gate. Branch `release/2581-train`, cut from `origin/release/2580-train` at `5f38a480f` (the head under the 2.58.0 gate). When 2.58.0 is
published the branch is re-based onto the v2.58.0 release commit. No version bump, no tag, `main` untouched.

## Contents

| # | Row | Source head | What |
|---|---|---|---|
| 1 | `PROVISION-TEST-CLARITY-2590` | `d48836ce3`, then follow-up `601ed829f` (change note only) | The NVR connection test names why it failed and the next step (typed reasons, TLS compatibility level, Frigate's bare handshake reason) |
| 2 | `PROVISION-V2-2590` | `6b55c7c4f` | Push-only Provision NVRs: unlisted alarm reads are never polled, the "יעד דחיפת התראות" panel shows the push target |
| 4 | `STICKY-BAR-2582` (head `2e8cb7c75`, contains `CAMWALL-SCALE-2590` @ `5ec7ddf27`) | `2e8cb7c75` | Camera wall at scale (120+ cameras: paging, per-page stream budget, filter by recorder / area / name, kiosk saved views, four Settings > Video & media rows) and the dropdown list that follows its chip on scroll (`components/anchor-follow.ts`) |
| 3 | `GATE-OOM-2590` | `cf1711086` | Gate engine only (`scripts/gate/*` and docs): a shard killed by the OOM killer is re-run alone, memory-aware slots. In this tree because the 2.58.1 targeted gate runs with this engine installed and `engine_sync.py check` refuses a gate whose installed engine differs from the release branch tree |

Row 3 changes no product file.

## Merge notes

- One merge commit per row, message `merge: RELEASE-2581-TRAIN - <ROW> (...)`; the test-clarity row has a second, follow-up merge
  for its newer head (docs only).
- The only conflict: `smplwise_vms/backend/smplwise/error_text_en.json`, both sides appended at the end. Both blocks kept (the last
  entry of the first block got its comma); the file parses as JSON with no duplicate key (2395 keys);
  `scripts/i18n_backend_errors.py` exit 0: 0 backend texts without English.
- `scripts/api_inventory.py` re-run: 1969 routes (was 1968 on `release/2580-train`; +1 = the push-setup route). The file is tracked and the
  V2 row already carried that regeneration, so the re-run produced no diff.
- `frontend/node_modules` in the worktree is a junction to the main checkout's (same `package-lock.json`); it is gitignored.

## PC results (Windows PC, Python 3.12 venv, Node 24.21.0; the runner was not used)

| Check | Result |
|---|---|
| pytest, one process, `SW_WIRE_STRICT=1`: `test_provision_push_only_2590`, `test_provision_v2_2590`, `test_provision_test_clarity_2590`, every `test_*provision*`, every `test_wire*`, `test_route*`, `test_nvr_connection`, `test_cr022_security_review`, `test_i18n_errors_en_2520` (49 files; no `*authz*` or `test_api_inventory*` file exists) | all passed, exit 0 (run before the docs-only follow-up merge) |
| after the follow-up merge (head `ccf4aa63c`): `test_provision_test_clarity_2590` 35 passed, `test_provision_tls_pin` 4, `test_provision_wiring` 22, `test_cr022_security_review` 34, `test_provision_push_only_2590` 29, `test_provision_v2_2590` 29 | all passed |
| `npm run typecheck`, `npm run lint` | exit 0, exit 0 (also after the train fixes below) |
| node unit specs (`playwright.unit.config.ts`): `unit-provision-push-setup-2590`, `unit-provision-test-clarity-2590`, `unit-i18n-en-ratchet-2490` | the one failure of the first run is fixed (train fixes below); the two Provision specs: 19 passed, 0 failed |
| `scripts/gen_wire_types.py --check` | exit 0 |
| `scripts/wire_ratchet.py` | ok, 897 unmodelled = baseline 897 |
| `scripts/i18n_backend_errors.py` | exit 0, 0 without English |
| ruff F on package `smplwise/` (system Python 3.12 `-m ruff`, 0.17.5; the venv has none, so `scripts/gate/lint_backend.py` reports NOT_RUN there) | All checks passed |
| ruff F on the changed `.py` files | 25 findings, all in `tests/test_cr022_security_review.py` (F401 x1, F811 x24: pytest fixtures `world`/`fake` imported and used as parameters); not in the blocking package lane, same kind as the 2.58.0 note |
| `npm run typecheck` | exit 0 |
| Gate selftests: `selftest_gate_oom_2590` | 71 OK, 0 BROKEN, PASSED |
| `selftest_gate_engine_2580` | 32 OK, 0 BROKEN, PASSED |
| `selftest_engine_sync` | 36 OK, 0 BROKEN, PASSED |
| `scripts/release_check.py` | NOT ready, expected: tag `v2.58.0` absent; green nightly NOT_CHECKED (no results dir on the PC); shipped UI stamp differs (frontend sources changed, the UI is rebuilt for the release); design-debt ratchet failed at first (+18), fixed below, now no count above the baseline |

### Train fixes (both blockers of the first assembly, fixed on this branch)

1. `87070af14` design-debt ratchet: the px literals of `components/nvr-push-setup.ts` (13) and of the new `.alertbox` rules in
   `components/nvr-connection-form.ts` (8) now use tokens. `release_check` ratchet after the fix: px-literal 25510 (baseline file 25513,
   base tree 25510), every other metric equal to the base (color-literal 1984, undefined-token 0, native-dialog 3, native-select 262,
   native-table 58, hand-switch 160, scroll-container 13); "no count above the baseline". The baseline file is not touched (it could be
   lowered to 25510 with `--update`). Mapping: 4px = `--sw-s-1`, 8px = `--sw-s-2`, 12px = `--sw-s-3`, 20px = `--sw-s-5`, 32px = `--sw-s-8`,
   1px border = `thin`, 3px border = `medium` (both already used as `thin` elsewhere; Chromium: 1px / 3px), the fallback in `var(--sw-r-sm, 8px)` dropped
   (the token is always defined). No exact token exists for 6px, 10px and 44px, so they are exact expressions of tokens, not a
   nearest value: 6px = `calc(var(--sw-s-1) * 1.5)`, 10px = `calc(var(--sw-s-1) * 2.5)`, 44px = `calc(var(--sw-s-10) + var(--sw-s-1))`
   (`--sw-touch-desktop` was not used: the look setting makes it 36 or 44). One approximation: the note's radius `var(--sw-radius-sm, 6px)`
   (an undefined token, always its 6px fallback) is now `var(--sw-r-xs)` = 6px in the classic skin; a skin that sets `--sw-r-xs` to pill
   would now round that small note. Pixel specs were not run for this change (NOT_RUN on the PC).
2. `e2ef6fcac` (test only): `unit-provision-test-clarity-2590.spec.ts` slice now ends at `/** CR-025: what the last test learned`
   (the old end caught the word "dismissible" in a doc comment, also on the row's own head). Both Provision unit specs: 19 passed, 0 failed.

After both: `npm run typecheck` exit 0, `npm run lint` exit 0, the six Provision pytest files passed (clarity 35, tls_pin 4, wiring 22,
cr022 34, push_only 29, v2 29).

### Merge of STICKY-BAR-2582 + CAMWALL-SCALE-2590 (08.12, one release with one gate)

- No conflicts. Migrations: none added, the last is `0229_cal_sync_error.sql` on every branch (no collision).
- `error_text_en.json` parses (2395 keys, no duplicate key); `i18n_backend_errors.py` exit 0, 0 without English. `api_inventory.py`: 1969 routes, no diff.
- PC after the merge: `gen_wire_types --check` exit 0; `wire_ratchet` 897 = baseline; `npm run typecheck` and `npm run lint` exit 0; node unit specs
  `unit-provision-push-setup-2590`, `unit-provision-test-clarity-2590`, `unit-camwall-scale-2590`, `unit-wall-count`: 47 passed, 0 failed
  (`sticky-bar-2582.spec.ts` needs a dev server: not run on the PC here, it is a runner step); pytest passed for the six Provision files
  (35 / 4 / 22 / 34 / 29 / 29), `test_camwall_scale_2590` 9, `test_lows_backend_2550_video` 6, `test_singletons_registered` 4.
- Design ratchet: the merge raised px-literal to 25536 (`live-wall.ts` +20, `kiosk-wall.ts` +4, `live-views.ts` +2) and native-select to 263.
  The px literals of the new CSS lines were turned into the same exact token expressions as above (`--sw-s-1/2`, `--sw-s-10`, `--sw-touch` = 36,
  `thin`, `calc(...)` for 2 / 6 / 14 / 44 / 92 / 150 / 200 px); px-literal is now 25509 (baseline 25513). **native-select stays 263 against a
  baseline of 262 (open)**: `areaControl()` in `screens/live-wall.ts` (the new area filter, CAMWALL-SCALE-2590) is a `<select>` outside
  an `<sw-field>`, like its sibling `recorderControl()`. Options: the owner accepts a baseline of 263 (`design_ratchet.py --update --allow-raise`), or the row
  is changed to an `sw-dropdown` / a field-wrapped select. Not changed here.
- Pixel specs were not run for the token change in the three wall files (NOT_RUN on the PC).

### Runner steps added by the wall and the sticky bar (in the 2.58.1 gate, after the engine install)

- Specs: `evidence-camwall-scale-2590.spec.ts`, `sticky-bar-2582.spec.ts` (`--project=desktop --workers=2`, dev server), the updated `wall-live-count.spec.ts`
  and `evidence-wall-hide.spec.ts` (the layout is a dropdown now), the saved-view / kiosk specs `evidence-multiselect-box`, `evidence-review-fixes`,
  `evidence-kiosk`, the dropdown / tab-row specs (`dropdown-*`, `evidence-tabs-*`, `layout-dd-*`, `unit-recorded-month`), tsc (all tsconfigs), eslint, vite build.
- Pixel refresh on the runner, in this branch, before the gate: the camera wall and the kiosk (`pixel-skin-qa-2403`, `pixel-medium-rest-2540`), the
  Settings > Video & media page (four new rows), and the push-setup panel / connection form of the Provision row. The dropdown chip screens (settings,
  security, infrastructure, tickets, WisKey, devices) are expected unchanged.
- The compare page and screenshots of the wall (desktop + phone, light + dark) were open items of the wall row.

### The owner's checks of the wall on the NMC site (read-only, after the install)

1. Settings > Video & media: wall profile "משני"; cameras per page 16 (4x4) for a control desk; page maximum 48 (default); live streams in the installation
   (`media.max_live_sessions`) about 48 + 10% for three screens; remote streams per entry 9-16.
2. Open the wall with the 62 cameras: one slim toolbar row, no dark side bands, paging by arrows / swipe / keys; pages above 16 tiles play the sub stream;
   tiles over the page budget show refreshing stills, not "connecting".
3. Filter by recorder (three recorders), by area (needs the cameras placed on maps) and by name search (appears from 13 cameras).
4. Kiosk: save a view (up to 200 cameras, layout up to 8x6), open it from the kiosk button (`#/kiosk/all?view=<id>`), page rotation every 20 s on an unattended screen.
5. Scroll the infrastructure and security pages with a list open: the dropdown list follows its chip and closes when the chip leaves the view.
6. Camera streams in go2rtc: sub stream H.264 direct from the NVR (see `docs/changes/CAMWALL-SCALE-2590.md` for the NVR / go2rtc settings and the bandwidth numbers).

## Targeted runner gate, to run after 2.58.0 is published and the branch is re-based

`scripts/gate/targeted_plan.py --base 5f38a480f` answers exit 2 (FULL GATE REQUIRED): its rule is for a test-only fix after a red gate,
and this diff has 19 product files. So the 2.58.1 gate is the change-based SELECT tier of `gate_entry.py` (`scripts/gate/README_GATE_FAST.md`:
SELECT only while the newest full nightly on main is green or red only through quarantined tests, else FULL), run on the re-based head.
`gate2_select.py select --base 5f38a480f --head HEAD` (on this head, before the re-base) selects 555 of 1239 backend files and 424 of 1419
specs (the error text file and the wire module are hubs); pixel: mapped specs only, 30 of 74; visual: run (`visual.mjs --touched`).
Re-run the selection after the re-base, the numbers may move. The files that must be in it either way:

- pytest: `test_provision_push_only_2590`, `test_provision_v2_2590`, `test_provision_test_clarity_2590`, every `test_provision_*`
  (`isr`, `isr_p2`, `isr_live_shape`, `push_addon`, `push_probe`, `push_token`, `tls_pin`, `wiring`, `encoding_write`, `vendor_guard`,
  `nvr_write_script`, `auth_downgrade`, `backchannel`, `disabled`, `export_credentials`, `live_source_cache`, `p3_wiring`, `playback`),
  `test_nvr_connection`, `test_cr022_security_review`, `test_recorder_health`, `test_recorder_health_nn6`, `test_i18n_errors_en_2520`,
  the wire / route set (`test_wire*`, `test_route*`, `test_wire_ratchet_2480`, `test_routers_table_2440`), `test_gate_hygiene`, and the
  new gate selftest `selftest_gate_oom_2590.py` with the other gate selftests.
- Playwright: `unit-provision-push-setup-2590`, `unit-provision-test-clarity-2590`, `evidence-provision-connection`,
  `evidence-provision-test-clarity-2590`, `evidence-nvr-connection`, `evidence-nvr-connection-live`, `layout-recorder-health`,
  `unit-i18n-en-ratchet-2490`, `unit-i18n-api-2442`, `unit-wire-access-2580` (all projects each header allows, on the server the header asks for).
- release_check (after the design-ratchet fix above), `tsc` for every `frontend/tsconfig.*.json`, and the UI rebuild for 2.58.1 (the
  shipped `www` stamp must match the sources).

## Runner install of the gate engine (GATE-OOM-2590), after the 2.58.0 gate ends and before the 2.58.1 gate

From `docs/changes/GATE-OOM-2590.md`, applied by the lead only on an idle runner (`gate_status.json` finished, no `gate2580-run*` unit
active, no entry check running). Install from this branch's tree, or from the tree the 2.58.1 gate checks out:

```
systemctl list-units 'gate2580-run*' --no-legend          # nothing active
git -C ~/smplwisebms fetch origin
git -C ~/smplwisebms worktree add --detach ~/work/install-2581 origin/release/2581-train   # the re-based head once it exists
python3 ~/work/install-2581/scripts/gate/engine_sync.py install --src ~/work/install-2581                      # dry run
python3 ~/work/install-2581/scripts/gate/engine_sync.py install --src ~/work/install-2581 --apply --suffix .bak_2590
python3 ~/work/install-2581/scripts/gate/engine_sync.py install --src ~/work/install-2581 --apply --suffix .bak_2590 \
    --files gate_summary.py,selftest_gate_oom_2590.py
cd ~/gate2 && python3 selftest_gate_oom_2590.py && python3 selftest_gate_engine_2580.py && python3 selftest_engine_sync.py
python3 ~/selftest_gate.py
python3 ~/gate2/engine_sync.py check --repo ~/smplwisebms --ref origin/release/2581-train
sudo -u sw journalctl -k -n 1 --no-pager; sudo -u sw dmesg | tail -1     # can the gate's user read the kernel log?
```

Keep the gate start helper as is (`systemd-run --unit=gate<ver>-run<n> --uid=sw -p OOMPolicy=continue -p OOMScoreAdjust=300
-p MemoryMax=<cap>`). Adding `sw` to `systemd-journal` (only if the kernel log is unreadable) is a system change: owner's approval first.
NOT_RUN on the PC: `selftest_gate.py` (POSIX only) and any real OOM kill.

## The owner's site steps (after the 2.58.1 install)

1. Add-on, Configuration > Network: give `18091/tcp` a host port (18091 is fine), save, restart the add-on.
2. Arx, per NVR: Settings > NVR connection > edit > "אירועים" = "דחיפה מהמכשיר" (push), save (restart when asked).
3. Open "יעד דחיפת התראות" > "הצג": no warning note should remain; copy the values.
4. On each NVR's web page, alarm server form: switch ON; server address = the IPv4 address shown; port = the port shown; URL = the path
   shown (starts with `/`, ends with `/SendAlarmStatus`); heartbeat ON, 30 s (5 to 30 works). Save.
5. Verify (read-only): one add-on log line per NVR "GetSupportedAPIs lists no alarm-status read; alarms arrive only by push", no more
   `provision events (...): source_error ... HTTP 400`; the panel shows "התקבלו N הודעות מה־NVR" with N growing within a minute.

## NOT_RUN

Anything on the runner (no runner job was started; it is busy with the 2.58.0 gate); a live device or site; `selftest_gate.py`; the
Playwright evidence specs of the two rows beyond what the rows' own notes record.
