# RELEASE-2581-TRAIN - 2.58.1 (Provision only) release branch

Branch `release/2581-train`, cut from `origin/release/2580-train` at `5f38a480f` (the head under the 2.58.0 gate). When 2.58.0 is
published the branch is re-based onto the v2.58.0 release commit. No version bump, no tag, `main` untouched.

## Contents

| # | Row | Source head | What |
|---|---|---|---|
| 1 | `PROVISION-TEST-CLARITY-2590` | `d48836ce3`, then follow-up `601ed829f` (change note only) | The NVR connection test names why it failed and the next step (typed reasons, TLS compatibility level, Frigate's bare handshake reason) |
| 2 | `PROVISION-V2-2590` | `6b55c7c4f` | Push-only Provision NVRs: unlisted alarm reads are never polled, the "יעד דחיפת התראות" panel shows the push target |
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
| `npm run typecheck`, `npm run lint` (eslint src) after the follow-up merge | exit 0, exit 0 |
| node unit specs (`playwright.unit.config.ts`): `unit-provision-push-setup-2590`, `unit-provision-test-clarity-2590`, `unit-i18n-en-ratchet-2490` | 24 passed, **1 failed**: `unit-provision-test-clarity-2590.spec.ts:91` (see below) |
| `scripts/gen_wire_types.py --check` | exit 0 |
| `scripts/wire_ratchet.py` | ok, 897 unmodelled = baseline 897 |
| `scripts/i18n_backend_errors.py` | exit 0, 0 without English |
| ruff F on package `smplwise/` (system Python 3.12 `-m ruff`, 0.17.5; the venv has none, so `scripts/gate/lint_backend.py` reports NOT_RUN there) | All checks passed |
| ruff F on the changed `.py` files | 25 findings, all in `tests/test_cr022_security_review.py` (F401 x1, F811 x24: pytest fixtures `world`/`fake` imported and used as parameters); not in the blocking package lane, same kind as the 2.58.0 note |
| `npm run typecheck` | exit 0 |
| Gate selftests: `selftest_gate_oom_2590` | 71 OK, 0 BROKEN, PASSED |
| `selftest_gate_engine_2580` | 32 OK, 0 BROKEN, PASSED |
| `selftest_engine_sync` | 36 OK, 0 BROKEN, PASSED |
| `scripts/release_check.py` | NOT ready, expected: tag `v2.58.0` absent; green nightly NOT_CHECKED (no results dir on the PC); shipped UI stamp differs (frontend sources changed, the UI is rebuilt for the release); **design-debt ratchet FAIL, see below** |

### Failing unit spec (row defect, also on the row's own head)

`unit-provision-test-clarity-2590.spec.ts:91` slices `nvr-connection-form.ts` from `private outcomeBox()` to `private testExtras()` and
expects no `dismiss` in it, but the slice ends with the doc comment of `testExtras` ("dismissible warnings"), so `not.toContain('dismiss')`
fails. The same slice fails on `origin/pilot/PROVISION-TEST-CLARITY-2590` alone (comment at line 454 there), so it is not a merge
effect. Test-only fix for the row: end the slice at `/** CR-025: what the last test learned`. Not changed in this branch.

### Design-debt ratchet (blocking before the 2.58.1 gate)

`px-literal`: `origin/release/2580-train` actual 25510 (baseline file 25513); this branch 25531, i.e. +21 versus the base tree and
+18 above the baseline, so the check fails. The increase is entirely in two files: `components/nvr-push-setup.ts` 0 -> 13 (new, V2 row)
and `components/nvr-connection-form.ts` 19 -> 27 (V2 + test-clarity). All other metrics equal the base (color-literal 1984,
native-select 262, native-dialog 3, native-table 58, hand-switch 160, scroll-container 13). Not fixed here (a product-style change, and
the baseline is not raised without the owner): replace those px values with size / spacing tokens in a train-fix commit, as the 2.58.0
train did in `c2904346c`.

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
