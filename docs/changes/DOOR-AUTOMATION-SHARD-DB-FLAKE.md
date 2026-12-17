# DOOR-AUTOMATION-SHARD-DB-FLAKE - 26 setup errors in one shard: test apps' open connections reached the open-file limit (2.71)

## State and next step

- Branch `pilot/GATE-HARDEN-2710`, cut from `origin/release/2700-all` @ `219f0d797`. Test infrastructure only; no product code,
  no gate engine change.
- Root cause found and fixed in the test fixtures layer: `tests/support/db_pools.py` + a `pytest_runtest_teardown` wrapper in
  `tests/conftest.py`. Proof: `tests/test_db_pools_closed.py`.
- Next: the full backend suite of the 2.71 gate is the real check (no shard should hold hundreds of descriptors any more). The
  POSIX reproduction test runs there for the first time (NOT_RUN on the Windows workstation).

## 1. What failed

Gate 2.70 run 1 (`tr2700r1`, report `gate_release-2700-all_583dfd457`), backend shard 3 (`backend_s3.log`): 13,646 passed and
26 ERRORs, all in `tests/test_door_automation_295.py`, all at setup, all with the same frame:

```
tests/test_door_automation_295.py:88   app = create_app(settings)          (fixture `world`)
smplwise/main.py:134                    applied = app.state.db.migrate()
tests/db_template.py:148                copy_into(_TPL, self.path)
tests/db_template.py:111                src.backup(dst)
E   sqlite3.OperationalError: unable to open database file
```

Run alone, all 26 passed. The order (`backend_s3.progress`): the first 39 tests of the file passed, including those that build the
`world` app; from `test_disarm_is_always_allowed_to_a_holder_and_delete_disarms` on, EVERY test that builds the app errored, while
the tests of the file that build none (13 parametrised `manual_detection` cases, the DST and window rules) passed in between; the
last 13 tests (they build the same app through the `live` fixture) passed again, and so did the rest of the shard.

The two `sqlite3.connect()` calls of `copy_into` succeeded; the error came from the backup step, which opens further files (the
template's WAL and WAL index, the target's journal). SQLite reports a failed `open()` of any of them as SQLITE_CANTOPEN,
`unable to open database file`.

## 2. Evidence for the cause (runner, read only: logs and /proc)

- The backend shards run with a soft open-file limit of **1024** (`/proc/<pid>/limits`: `Max open files 1024 1048576`).
- A sample of the three live shards of the next 2.70 gate (`tr2700r2`, while this was investigated) showed **333, 71 and 236**
  open descriptors, almost all of them `data/smplwise.db`, `smplwise.db-wal` and `smplwise.db-shm` of test directories that were
  already deleted (`... (deleted)`; passed tests' `tmp_path` is removed at teardown). Grouped by test directory they belong to
  finished tests of many files (6 - 40 descriptors each).
- Workstation measurement (a diagnostic plugin counting live, open `sqlite3` connections after every test, the cyclic garbage
  collector switched off as a long shard sees it between full collections), `tests/test_door_automation_295.py` alone:
  **+2 open connections after every test that builds the app, 156 after the file**; never released. With the fix: **0 after
  every test** (93 passed both times, 247 s both times).

## 3. Mechanism

1. A test app is `create_app(settings)` driven by `TestClient(app)` without `with` (the `client` fixture, `make_client`, and the
   test worlds such as `world` here): its lifespan shutdown never runs.
2. That shutdown is what closes the pool of the app's long-lived Database handle (DB-CONN-POOL-2343: `main.py`, `close_pool`,
   the last shutdown step). A typical test leaves one durable and one mirror connection idle in it (up to 6 + 2).
3. The app is a reference cycle that reaches the oldest generation while its test runs, so only a FULL garbage collection frees it
   and closes its connections. CPython runs a full collection only when the objects promoted since the last one exceed a quarter of
   all long-lived objects; a shard runs 11,000 - 14,000 tests in one process, so full collections are rare.
4. Each open connection holds the database file and its WAL file, plus the WAL index once per file: about five descriptors per
   test app. Between two full collections they pile up; when a shard passes 1024, the next open fails. In tr2700r1 that happened
   inside `test_door_automation_295.py` (78 of its 93 tests build an app, about 390 descriptors with nothing collected); the failing setups then produced garbage until a
   full collection freed the old apps, which is why the shard recovered by itself.

So the file is not the cause; it is where the limit was crossed. The same can happen in any file of any shard: it depends on the
shard's mix and on when the collector runs.

Hypotheses checked and set aside:
- a `tmp_path` or temporary directory shared between shards: no - each shard has its own basetemp (`sN/tmp_bN`) and TMPDIR
  (`sN/tmp`, where the template lives);
- a janitor or fixture deleting a file during the run: a deleted directory fails at `connect()` (line 109), not at the backup; a
  deleted template file would be re-created empty by `connect()` and copied without an error;
- disk: a full `/dev/shm` gives `database or disk is full` / `disk I/O error`, not SQLITE_CANTOPEN, and the shard's next tests
  passed;
- related but separate: shard 2 of the same run logged two warnings with the same message from `automations._timer_fire` - a timer
  of a finished test's app opening a database whose directory was already removed. That is a leaked timer thread (warning only);
  not changed here.

## 4. The fix (test fixtures layer)

- `tests/support/db_pools.py`: `install(Database)` wraps `Database.__init__` once per process and records every POOLED handle in a
  weak set (nothing is kept alive); `close_all()` calls `close_pool()` on every recorded handle that still has idle connections.
- `tests/conftest.py`: `pytest_runtest_teardown` wrapper - after every fixture of the test (and of its module, when the module
  ends) has been torn down, `close_all()`. A lease still out (a worker thread still winding down) is closed when it ends, as the
  pool does on any invalidation; a module-scoped app simply opens a new connection on its next request.
- Not done, on purpose: raising the shards' soft limit (in the engine or conftest). It would hide this and any later descriptor
  leak instead of removing it. If wanted as a second line, it belongs in the engine's shard start (`backend_start_v2`), with a
  report line of the peak descriptors per shard.

## 5. Tests

`smplwise_vms/backend/tests/test_db_pools_closed.py`:

| Test | Proves |
|---|---|
| `test_only_pooled_handles_are_recorded_and_weakly` | the recorder is installed; only pooled handles are recorded; the record keeps nothing alive |
| `test_close_all_closes_a_test_apps_idle_connections_and_the_app_keeps_working` | a real test app's idle connections are closed (using them raises), and its next request works |
| `test_after_each_test_a_...` / `test_after_each_test_b_...` | the conftest hook ran after the first test: the app it left behind has no idle connection |
| `test_unclosed_pools_exhaust_the_open_file_limit_as_in_the_gate_and_closed_ones_do_not` (Linux) | the reproduction: collector off, the soft limit lowered to 40 above the current count; unclosed apps fail with `unable to open database file` (or EMFILE) within a handful; the same apps closed after each one run 15 times without an error |

Results on the workstation (Windows, 2026-12-17): 4 passed, 1 skipped (the Linux reproduction: NOT_RUN here, no open-file limit
to lower on Windows). `tests/test_door_automation_295.py`: 93 passed with the fix. Files that exercise the pool, the template
and module-scoped apps, with the conftest hook active (`test_db_conn_pool`, `test_db_template`, `test_db_gate`, `test_db_locking`,
`test_calendar_attendees_2343`, `test_mfa_stepup_gates_2490`, `test_rbac_camera_scope`, in one run with 11 gate test files):
530 passed, 15 skipped, 3 failed - the 3 are Windows-only `os.killpg` failures of `test_gate_trust_2570`, the same with the
base engine. ruff: the changed files are clean. The full backend suite was NOT run on the workstation (the gate runs it).

## 6. Rollback

Revert the commit: conftest loses the hook, the two new files go. Behaviour returns to "connections close when the collector runs".
