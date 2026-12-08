# GATE-RUN1-FIX-2580 - gate run 1 of the 2.58 train (release/2580-train @ d73c27276, --full): classification and fixes

Branch `pilot/GATE-RUN1-FIX-2580` from `release/2580-train` @ `f5fdc9197`. Test-only. Report:
`~/smplwise-results/gate_release-2580-train_d73c27276.{md,gate2.md,json}` (FAIL in 79 min, the engine stopped early).

## Classification (every failure of the report)

| # | failure | class | action |
|---|---|---|---|
| 1 | [tsc] `tsc --noEmit tsconfig.tests.json` rc=134 "JavaScript heap out of memory" | run fault caused by the release agent's runner set-up | the gate ran as a systemd unit with `MemoryMax=13G` (then 14.5G); Node sizes its default heap from the cgroup limit: 2240 MB inside the unit vs 4288 MB outside (measured: `systemd-run -p MemoryMax=13G/14.5G` -> 2240, `infinity` -> 4288). Run 2 runs without a memory cap |
| 2 | [fe_static] ESLint rc=-6 (same heap abort, log `fe_static_eslint.log`) | same as 1 | same |
| 3 | [baseline] tsc 0 vs 1, preview 4384 vs 23818, backend 10838 vs 44902 | consequence of 1, 2, 4, 5 (early stop, killed processes) | none |
| 4 | [preview] `preview_desktop-tablet-mobile`: no report, rc=137 | run fault: OOM kill inside the capped unit (11:05 UTC, 1.5 GB process) | none (memory) |
| 5 | [backend] shards 1, 3, 4: no pytest summary | run fault: OOM kills inside the capped unit (11:05 and 11:22 UTC, python 0.7-2.1 GB) | none (memory) |
| 6 | [lint] `evidence-util-followups-2580.spec.ts:54` geometry read after a click with no wait | spec lint (UTIL-FOLLOWUPS-2580's new spec); the click is in the phone branch, the read in the desktop one - a heuristic hit, but polling is right anyway | the read is an `expect.poll` |
| 7 | [backend] `test_gate_always_run.py::test_every_package_scanner_is_listed_or_reviewed` | stale registry (WIRE-ACCESS-2580's new `test_wire_access_2580.py` walks the app routes but is not on `gate_always_run.json`) | listed under `backend` with its reason |
| 8 | [backend] `test_wiskey_ops_views_2400.py::test_capacity_stores_samples_once_and_serves_the_trend` (KeyError `entry-c`) | stale test, time bomb: the fake's capacity samples are dated 2026-11-03, the trend keeps the last 30 days of the real clock (`wiskey_ops_views.series`), so from 2026-12-03 the series is empty. Product correct | the samples are taken a few hours before the run (`datetime.now`) |
| - | flaky (passed alone): `unit-mfa-reset-channel-ui-2520:104`, `evidence-tickets-handlers:165`, `pixel-home-next-2500:62`, `pixel-mb-filter-2520:30` | load | none |

No product defect found.

## Tests (real results)

PC (Windows, `.venv`, one pytest process):
- BEFORE: the gate's own retries (`backend_retry.log`): #7 failed twice (`['test_wire_access_2580.py']` missing), #8 failed twice (KeyError `entry-c`).
- AFTER: `tests/test_gate_always_run.py` + `tests/test_wiskey_ops_views_2400.py`: 51 passed.
- `scripts/gate/lint_spec_waits.py frontend/tests/evidence-util-followups-2580.spec.ts`: 0 findings (before: 1, the gate's lint item);
  `--new-since v2.56.0`: 0 findings in 62 files.
- NOT_RUN on the PC: the spec itself (Playwright) - it runs in gate run 2.
