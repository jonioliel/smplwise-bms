# CR-ROUTER-SQL-2620 - SQL out of the routers: inventory at 2.61, nothing left to move, a ratchet for the whole layer

Branch `pilot/CR-ROUTER-SQL-2620`, base `origin/release/2610-all` at `37b986ac9`. Code-review programme `MASTER_PLAN.md` section 3.6,
finding **05:P2-07**; continues row `CR-ROUTER-SQL-2450` (first step, B, C, D, HA all merged; E found nothing). Target 2.62.0.
No product code change: no version bump, no migration, no route change, no wire change, no frontend change, no pixel change.

## Inventory at the base

Two counts over every router module, the same as the earlier steps plus the storage-boundary scanner:

- `grep -cE '\.execute(many|script)?\('` over `smplwise/routers/` (sub-packages included);
- `scripts/sql_boundary_report.py --json` (ast: execute calls and SQL string literals, plain and f-strings), layer `router`.

| Router | execute calls | SQL literals | Status |
|---|---|---|---|
| `wiskey_installer_common.py` | 2 | 0 | excluded (WisKey; both calls are transaction control `BEGIN`, no SQL statement) |
| `wiskey_relay_map.py` | 1 | 1 | excluded (WisKey; one `SELECT display_name, username FROM users` read) |
| every other module under `routers/` (218 of 220 files) | 0 | 0 | done by the earlier steps |
| the public ticket portal routers under `services/tickets/public_*.py` (build an `APIRouter`) | 0 | 0 | already clean |

`ha.py`, `energy_billing.py`, `energy_meters.py`, `water.py`, `water_billing.py` - open at the end of batch D/E - hold 0 at this base.
A text search for SQL keywords in the routers finds only English prose and HA domain names (`select`), no statement.

So the brief's "up to 6 routers with the most remaining SQL, skipping doors / emergency / WisKey / Akuvox / access-control station /
app_download" selects **no router**: the only two left are WisKey routers, owned by other branches. **0 routers moved, 0 router
commits.** SQL counts in the router layer: before 3 execute calls / 1 SQL literal (all WisKey), after the same.

## Ratchet added (there was none for the whole layer)

The wire tests of batches B/C/D (`test_wire_routers_{b_2450,c_2470,d_2470}.py`) each pin their own routers at 0 statements; nothing
pinned the layer, so a new statement in any other router passed. New `tests/test_router_sql_ratchet_2620.py`:

- walks every file under `smplwise/routers/` and every other backend module that contains `APIRouter(` (the ticket portal routers);
- counts `.execute()` / `.executemany()` / `.executescript()` calls and SQL literals with `scripts/sql_boundary_report.scan_file`
  (no import of the application, the same rules as the boundary report);
- fails when any module is above its entry in `BASELINE` (an unlisted module's baseline is 0). Only an increase fails; when a
  router loses SQL, lower or remove its entry in the same commit;
- `BASELINE` = `routers/wiskey_installer_common.py` {execute 2, sql 0}, `routers/wiskey_relay_map.py` {execute 1, sql 1};
- plus a consistency check of the baseline (sorted, no all-zero entry), a check that the walk sees the routers (more than 100,
  `services/tickets/public_portal.py` included), and a positive control on a small tree (a router and an `APIRouter` module with
  SQL are caught, a store module is not, the comparison reports exactly the over-baseline counts).

It walks the routers tree, so it is listed in `tests/gate_always_run.json` (`backend`) in the same commit, as
`test_gate_always_run.py` requires.

## Tests actually run (workstation, `C:/cloude/smplwisebms/.venv`, `pytest -p no:xdist`, `SW_WIRE_STRICT=1`)

| Test files | Result |
|---|---|
| `test_router_sql_ratchet_2620`, `test_gate_always_run`, `test_sql_boundary_report`, `test_no_ip_literals`, `test_wire_drift_2550`, `test_wire_ratchet_2480`, `test_wire_routers_b_2450`, `test_wire_routers_c_2470`, `test_wire_routers_d_2470` | **363 collected: 362 passed, 1 failed** (the failure is the pre-existing one below; exit code 1). The progress line is read for the counts (the configured `-q` plus `-q` prints no summary line). |

Static: `ruff check` on the new test file: **All checks passed** (ruff 0.17.5). `python scripts/api_inventory.py`: 1991 routes,
`contracts/API_INVENTORY.md` **unchanged** (no diff).

**Pre-existing failure on the base, not from this branch:** `test_gate_always_run.py::test_every_package_scanner_is_listed_or_reviewed`
fails at `37b986ac9` because three Akuvox scanners added in 2.61 are not on `gate_always_run.json`:
`test_akuvox_readonly_ratchet_2610.py`, `test_akuvox_readonly_round2_2610.py`, `test_akuvox_readonly_round3_2610.py`. The new ratchet
file is listed and is not in the missing set. Left for the Akuvox / 2.61 release owner (Akuvox is outside this row's scope); the 2.61
gate will report the same failure, since this guard is on its own always-run list.

NOT_RUN: full backend suite and per-router area suites (no router or service changed, so there is no touched router area); runner;
frontend; pixels.

## Left on purpose / remaining

- `wiskey_relay_map.py` (one read of `users`) and `wiskey_installer_common.py` (two `BEGIN`) - for whoever next owns the WisKey
  routers; lower the ratchet baseline in the same commit.
- Store-helper de-duplication across the per-router store modules (programme clean-up, unchanged from batch D's note).
