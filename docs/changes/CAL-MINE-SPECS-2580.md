# CAL-MINE-SPECS-2580 - the calendar connections screen hides "link calendar" on another person's connection; the `sessions` and `remote` sign-in specs get their own data

Base: `origin/release/2570-train` (9e6ba5902). Version train: 2.58 (not the 2.57 train).

## 1. FIX-CALENDAR-2570, left open: `mine` on the connections list

- `GET /calendar/connections` (and every other answer that carries a connection: add, pause / resume, authorize, sync) now carries
  `mine` (additive, ADR-015): true when the caller owns the connection or is a system administrator - exactly the rule the server
  enforces for a binding (`_own`, CU2-03). `wire/calendar_sync.py::CalSyncConnection.mine`, the generated types and
  `frontend/src/api/calendars.ts` follow.
- `system-calendar-sync.ts`: "שיוך יומן" is shown only when `mine !== false` (an older server that does not send the field keeps the old
  behaviour). Nothing else on the card changed. Compare page: `private/planning/cal_mine_2580_compare_2026-11-29.html`
  (desktop + phone, light + dark); no pixel baseline is touched (the demo store sends no `mine`).
- Tests: `test_calendar_sync_fix_2570.py::test_the_connections_list_says_which_ones_are_mine` (backend) and
  `frontend/tests/evidence-cal-mine-2580.spec.ts` (page; also writes the compare pictures with `SW_MINE_SHOTS=<folder>`).

## 2. FIX-SECURITY2-2570 SA2-05, left open: `evidence-arx-sessions` and `evidence-arx-remote` in the gate

Causes found:
- `evidence-arx-sessions` counted the remote sign-ins of the whole shared backend (the card lists every user's) and signed in `dana`, whose
  second factor the `second-factor` spec enrols and resets - a half-run of that spec changed what the sessions spec saw. Now it has its
  own two users, seeded by `arx_fake_ha.py` (`ofer`, administrator; `ron`, a user with two devices; no other spec signs them in), and
  every count is taken over the rows of those two users only. Its reloads of a browser that the server just revoked now retry
  (`reload()`): the revoked page starts its own navigation to the sign-in page and a reload that met it failed with "Not attached to an
  active page" / `ERR_ABORTED`.
- `evidence-arx-remote` ("a user with MFA gets the code step" and the owner-screenshots test): the sign-out click waited on a user menu
  that the shell's first render had closed again or that the page behind it covered (`devices-building intercepts pointer events`).
  `signOut()` now opens the menu again until the click lands (`expect(...).toPass`).
- Gate flags and docs: see the results below (`fixture_specs.json`, `test_fixture_job.py`, `RUNNER_FIXTURE_JOB.md`).

## Gate flags

`evidence-arx-sessions` and `evidence-arx-remote` are `"gate": true` in `frontend/tests/fixtures/fixture_specs.json`
(`test_fixture_job.py` and `RUNNER_FIXTURE_JOB.md` follow) - after 5 of 5 green runs (below).

## Tests (runner, slot B; REAL results)

| Run | Before (base 9e6ba5902 + new test) | After (branch ef4a2f3a2) |
|---|---|---|
| `test_calendar_sync_fix_2570.py::test_the_connections_list_says_which_ones_are_mine` | FAILED (`KeyError: 'mine'`) | passed |
| `test_calendar_sync_fix_2570.py` | - | 20 passed |
| `test_calendar_sync_2300.py` / `test_calendar_connect_2330.py` / `test_wire_calendar_2470.py` / `test_error_contract_inventory_2490.py` | - | 38 / 30 / 3 / 7 passed |
| ruff (3 files), `gen_wire_types.py --check`, `tsc --noEmit`, `npm run typecheck` | - | all exit 0 |
| eslint (changed src) | - | 0 errors (the spec file is on eslint's ignore list) |
| `evidence-cal-mine-2580.spec.ts` (desktop + mobile, light + dark) | 4 failed (button still there with `mine: false`) | 4 passed |
| arx fixture group (all 5 specs, one shared backend, `scripts/fixture_job.py --project=desktop`), 5 runs | the earlier spec versions failed in most runs (sessions count / reload, remote sign-out timeout) | 5 of 5 runs: 12 passed, exit 0 |

Compare page: `private/planning/cal_mine_2580_compare_2026-11-29.html` (desktop + phone, light + dark).

NOT_RUN: `test_fixture_job.py` after the flag flip (queued, see the report), the rest of the backend suite and the pixel suites (no look change).
