# BACKEND-TEST-MEM - why the backend test process grows with the number of tests

Row `BACKEND-TEST-MEM` (P3, QA). Branch `pilot/BACKEND-TEST-MEM`, cut from `origin/pilot/TRAIN-2740` at `65c4d9df1`.
A measurement on the workstation and an opt-in measuring tool; no product change, no change to how the suite runs. The fixes are
proposed as new rows (section 6).

## 1. The finding in short

There is no per-test leak big enough to explain the growth. A finished test leaves about **6 KB** of live Python objects behind.
What grows is made of three parts (all measured on the workstation, Windows):

1. **First touch (the largest part, bounded).** The first application of a process costs ~150 MB: lazy imports, the database
   template, and the first route analysis. After that, every router a test reaches for the first time is analysed once and kept
   by the test route cache (`tests/support/route_cache.py`). That costs ~33 KB per route and include context: ~18 KB of Python
   objects plus ~15 KB of native pydantic-core memory, which tracemalloc does not see. All routes of the main application come to
   ~70 MB (2,145 entries). Lazy product imports, linecache and pydantic / fastapi caches are first-touch costs as well. The same
   module costs **+61.6 MB when it runs third and +3.6 MB when it runs eleventh** (`test_fleet_report_215.py`;
   `test_tickets_public_server.py`: +75.4 MB and +4.1 MB).
2. **The heap's high-water mark (what continues).** Every test application is a reference cycle of 0.55-1.6 MB of Python objects
   (more when its test reached more routers) that only a full collection frees. The collector runs one only every ~35-45 tests
   here, so 20-38 dead applications pile up at once. The process grows to hold that pile next to the live data, and after the
   collection it keeps most of that memory: pymalloc keeps an arena while any block in it is alive, and the C heap gives back
   only part. The mark rises again whenever a later pile is bigger or fragmentation pins arenas. **With identical work it levels
   off**: 27 tests run 8 times end at 556, 556, 557, 567, 569, 569 MB at successive collections (pymalloc flat at 179 arenas from
   test 135). Building, using and dropping 100-150 applications outside pytest is flat after the first ~40.
3. **Per-test residue (~6 KB per test, unbounded but small).** pytest's reports, one `WriteGate` per test database in
   `smplwise.db._gates`, fastapi's call-identity LRU entries (bounded at 4,096) and a few other per-database registries.

In the mixed run (442 tests, 11 files) private memory grew 548 -> 679 MB (+131 MB, 233 KB per test after the first 20 %). A
second run gave 547 -> 678 MB. After a full collection, +93-96 MB stayed from test 40 to the end:

- **~50 MB route analysis**: 1,600 new route-cache entries, of which ~24 MB are Python objects and ~23 MB native;
- **~5 MB** for two tickets public-server applications that two global objects keep (once per process, section 3.2);
- **~15 MB** other live data: lazy imports, linecache, the schema cache, reports, registries;
- **~20-25 MB** free room the process keeps inside pymalloc's arenas and the C heap.

Taking the pile of dead applications away completely (a full collection after every test) saves 28 MB of the 131, and those
collections cost 293 s over the 442 tests, more than half of the run's own time. The cheaper levers help even less:
`gc.freeze()` -7 MB, a full collection at every module end +2 MB, and a full collection every 25 tests does not stop the climb.

This experiment could not look at the runner (section 7). There, the GATE-MEM-2630 model, fitted to 3-, 4- and 6-shard gates,
says the shards together grow by about the same ~7.5 GB whatever their number. First touch costs each process the same again
(a few hundred MB here), so on Linux most of the growth follows the work, not the number of processes.

Part 2 alone could be that growth. Late in the mixed run, with few or no new routes, an app-building file still added
3.6-10.9 MB. Times the ~400 files of a
3-way shard, that is 1.5-4.4 GB, the same order as the gate's 2-3 GB per shard.

Linux's allocator may add to it, and only the runner can tell how much. glibc gives threads their own malloc arenas (up to 8
per core, 128 on the runner) and keeps the freed memory of each one. A test request runs on a new thread every time: `TestClient`
without `with` opens a blocking portal (a thread and an event loop) per request, and sync endpoints run on anyio worker threads.
This is the known pattern that `MALLOC_ARENA_MAX=2` and `malloc_trim` address. Measuring it takes environment variables only,
and the committed probe makes it one command (section 6, first row).

No small, safe change was shown to reduce the growth on the workstation. As the task asks for a fix that is not small, no
fix is built here. What is committed is the measuring tool, so the runner measurement and any later fix can be judged with the
same numbers.

## 2. How it was measured

**Machine and versions.** The owner's workstation: Windows 11, 8 logical CPUs, 15.7 GiB. It was heavily loaded by other jobs (CPU
at 100 % most of the session). Python 3.12.10 from the repository venv, fastapi 0.141.1, starlette 1.6.0, pytest 9.1.1.

- Every pytest pass went through the PC queue (`run_heavy.sh`). The passes of one batch shared one queue slot, one pass at a time.
- Nothing ran on the runner. The task forbade it. The later invitation to use the runner could not be acted on: the session's
  permission check refused it, and then the 2.74 gate started.
- `psutil` is not installed in the venv. The probe reads the counters psutil reads, directly:
  - Windows: `GetProcessMemoryInfo` (working set = resident memory, `PrivateUsage` = private bytes) and `GetProcessHandleCount`;
  - Linux: `/proc/self/status` (VmRSS, RssAnon) and `/proc/self/fd`.

**The probe** - `smplwise_vms/backend/tests/support/mem_probe.py`. It is opt-in: loaded only with `-p support.mem_probe` and
`SW_MEM_PROBE_OUT` (usage in its docstring), and `python tests/support/mem_probe.py <report.json>` prints the summary. It records:

- per test, after its teardown:
  - private and resident memory, and handles;
  - live FastAPI applications, `Database` handles and TestClients (weakly tracked, so nothing is kept alive);
  - Python threads, and the collector's generation counts and full (generation-2) collections;
  - the size of the route-analysis cache;
- per fixture (`name@scope`): the resident memory and (with tracing) the Python allocations of its setup;
- at a warm-up mark (test 40; 54 in the repeat runs) and at the end, each after a full collection:
  - memory;
  - a census of live objects by type (the growth between the two marks is what the run KEEPS, garbage excluded);
  - live thread names;
  - pymalloc's own accounting (`sys._debugmallocstats`: arenas held, bytes used, free space inside held arenas);
  - what the uncollected garbage held;
- `SW_MEM_PROBE_TRACE=1`: tracemalloc from the warm-up mark, so every trace still alive at the end is an allocation made after
  warm-up that is still referenced (by file, line and traceback). While tracemalloc runs, CPython reports no pymalloc
  statistics, and the private bytes include tracemalloc's own tables;
- `SW_MEM_PROBE_GC_EVERY=N`: a full collection every N tests, with memory, pymalloc and traced bytes before and after;
- `SW_MEM_PROBE_CHAIN=1`: for an application still alive at the end, the path that keeps it alive. One forward walk
  (`gc.get_referents`) runs from every module's globals and every thread's frame locals. The first version walked backwards
  through `gc.get_referrers`: it scans the whole heap per step and never finished;
- candidate switches, to measure a fix before writing it:
  - `SW_MEM_PROBE_GC_MODULE=1`: a full collection at every module end;
  - `SW_MEM_PROBE_TRIM=1`: the same collection, then the C heap's free memory handed back to the system (glibc `malloc_trim(0)`,
    the CRT's `_heapmin()`);
  - `SW_MEM_PROBE_FREEZE=1`: `gc.freeze()` once the tests are collected.
  Allocator settings (`MALLOC_ARENA_MAX`, ...) need no switch; they are recorded in the report.

The first version of the probe leaked itself. It built a ctypes `Structure` class on every reading, and ctypes caches every
`POINTER()` type: 35 objects and 7.45 KB per reading, 4,298 types in the first 442-test pass (P1). That pass is kept only as a
record. `tests/test_mem_probe.py` now pins "a reading keeps nothing alive".

**The test files** (442 tests, in this order, in one process):

| file | tests | what it builds |
|---|---|---|
| `test_access.py` | 4 | apps |
| `test_device_activity.py` | 31 | apps |
| `test_intercom_authority.py` | 27 | apps |
| `test_alarm.py` | 38 | apps |
| `test_wkpeer_295.py` | 109 | nothing (pure unit tests) |
| `test_calendar_engine_2300.py` | 45 | one app per module |
| `test_wiskey_relay_map_export_2320.py` | 32 | apps |
| `test_notify_sources.py` | 37 | apps started `with TestClient` |
| `test_bridge_native_keyset_2520.py` | 32 | nothing (pure unit tests) |
| `test_tickets_public_server.py` | 36 | its own public-server apps and listeners |
| `test_fleet_report_215.py` | 51 | apps |

The set mixes app-building files of ordinary cost from different areas, two pure-unit files as a control, a module-scoped app and
two files that run the lifespan. It is 104 runner-seconds of the suite's 18,297 (1,226 files, `gate2_costs.json`).

**The passes.** Every pytest pass passed all its tests. Times are pytest's own, on a loaded machine, so they compare nothing.

| pass | what | result |
|---|---|---|
| P1c natural | no forced collection: as the gate runs it | 442 passed, 474 s |
| P2b attribution | a full collection every 25 tests, tracemalloc (6 frames) from test 40 | 442 passed, 1,820 s |
| P3 candidate | a full collection at the end of every module | 442 passed, 468 s |
| P5 candidate | `gc.freeze()` after collection (301,871 objects frozen) | 442 passed, 402 s |
| P8 candidate | a full collection after every test (no pile of dead applications) | 442 passed, 661 s |
| P9 natural | P1c again, with pymalloc's accounting at the marks | 442 passed, 499 s |
| P4 repeat | the 27 tests of `test_intercom_authority.py` 8 times each (`--sw-repeat 8`): identical work | 216 passed, 248 s |
| P4b repeat | P4, a full collection every 27 tests, tracemalloc from test 54 | 216 passed, 597 s |
| P4c repeat | P4, a full collection every 27 tests, pymalloc's accounting | 216 passed, 230 s |
| P6 apps | outside pytest: 150 apps one after another (`make_client`, GET `/api/v1/me`, idle pool closed, app dropped): plain / `gc.collect()` after every app / and `_heapmin()` | 3 x rc 0 |
| P7 actions | outside pytest: 100 apps per mode, one more part of a test's work each time (section 3.5) | 5 x rc 0 |
| smoke A | the committed probe: 3 files, a collection every 10 tests, holder walk (first version) | 67 passed, 337 s |
| smoke B | the committed probe: `SW_MEM_PROBE_TRIM=1`, 3 files including `test_mem_probe.py` | 59 passed, 1 skipped (by design: the probe is loaded), 116 s |
| P10 holder | the committed probe on `test_tickets_public_server.py` alone, forward holder walk | 36 passed, 95 s; both holders named |
| P11 routes | outside pytest: one app's full route walk (`warm_routes`), three apps in a row, with and without the test route cache, with and without tracemalloc | 3 x rc 0 |

## 3. Measurements

### 3.1 The mixed run (442 tests, one process)

The slope is of private memory, after the first 20 % of the tests. "Kept" is after a full collection, from test 40 to the end.

| pass | private MB: test 1 -> end | resident MB: test 1 -> end | slope | kept | full collections by the collector | most dead apps waiting at once |
|---|---|---|---|---|---|---|
| P1c natural | 548 -> 679 | 338 -> 473 | 233 KB/test | 585 -> 681 MB (+96 MB, 244 KB/test) | 9 | 38 |
| P3 collection per module | 548 -> 681 | 339 -> 476 | 279 KB/test | 582 -> 679 MB (+97 MB) | 18 | 37 |
| P5 `gc.freeze()` | 547 -> 672 | 339 -> 466 | 242 KB/test | 578 -> 671 MB (+93 MB) | 12 | 26 |
| P8 collection per test | 547 -> 650 | 339 -> 446 | 221 KB/test | 568 -> 650 MB (+82 MB) | 442 forced (293 s) | 4 (built within one test) |
| P9 natural (P1c again) | 547 -> 678 | 338 -> 475 | 235 KB/test | 584 -> 677 MB (+93 MB) | 9 | 38 |

Per module in P1c: private memory at the module's last test minus at the previous module's last test. "New routes" are new
entries in the route-analysis cache.

| module | tests | private | new routes | most dead apps waiting |
|---|---|---|---|---|
| test_access.py | 4 | +6.3 MB | 21 | 3 |
| test_device_activity.py | 31 | +30.6 MB | 347 | 23 |
| test_intercom_authority.py | 27 | +9.0 MB | 0 | 23 |
| test_alarm.py | 38 | +24.7 MB | 134 | 25 |
| test_wkpeer_295.py (no app) | 109 | +0.0 MB | 0 | 21 (left over) |
| test_calendar_engine_2300.py (one module app) | 45 | +14.3 MB | 1,289 | 1 |
| test_wiskey_relay_map_export_2320.py | 32 | +27.3 MB | 168 | 23 |
| test_notify_sources.py | 37 | +10.9 MB | 0 | 31 |
| test_bridge_native_keyset_2520.py (no app) | 32 | -0.1 MB | 0 | 28 (left over) |
| test_tickets_public_server.py | 36 | +4.1 MB | 9 | 38 |
| test_fleet_report_215.py | 51 | +3.6 MB | 0 | 25 |

What the run shows:

- **The same module, early and late:**

  | module | early | late |
  |---|---|---|
  | `test_fleet_report_215.py` | third (after `test_access.py` and `test_mem_probe.py`, smoke B): **+61.6 MB**, route cache 186 -> 1,486 | eleventh (P1c): **+3.6 MB** |
  | `test_tickets_public_server.py` | third (smoke A): **+75.4 MB**, route cache -> 2,154 | tenth (P1c): **+4.1 MB** |

- The two pure-unit files add nothing (0.0 and -0.1 MB over 141 tests): the growth comes with applications.
- Per-fixture setup cost (P1c, resident memory): the fixtures that build an application are where the heap grows, because that
  is where a new app is built while earlier ones are still garbage:

  | fixture | setups | resident memory per setup | where |
  |---|---|---|---|
  | `w` | 67 | 464 KB | the test worlds |
  | `app_s` | 29 | 506 KB | `test_device_activity.py` |
  | `alarm_app` | 29 | 150 KB | |
  | `app_client` | 20 | 122 KB | |
  | `client` | 29 | 32 KB | |
  | `tmp_path` | 215 | 3 KB | |
  | `settings`, `monkeypatch`, `_process_state_is_per_test` | | 0 | |

- A full collection gave back little or nothing: at the end of P1c it freed 2 of 4 dead apps and private memory stayed at
  679 MB. In P2b's 17 forced collections (up to 24 dead apps each), private memory moved by 0-6 MB. On Windows, `_heapmin()`
  after the collection handed back 20.4 MB over 3 module ends (smoke B).
- Threads: only the main thread was alive at every mark, and the most seen at once was 3. No thread is left running.
- pytest keeps every phase report of every test until the end: 1,327 reports and 121 KB of captured log text, about 0.3 KB per
  test.
- Handles (Windows only): up to 10,038, and ~3,760 after the final collection. They follow the dead apps, ~220-240 per app:
  each `fastapi.routing._IncludedRouter` holds a lock (233 per app), and a CPython lock on Windows is a kernel semaphore. No
  file handle is left open: the pool is closed after each test (DOOR-AUTOMATION-SHARD-DB-FLAKE). On Linux a lock is not a
  descriptor.

### 3.2 What is alive after a full collection (P2b, tracemalloc from test 40)

Python allocations made after test 40 and still referenced at the end: **45.4 MB over 402 tests (113 KB/test)**. By origin:

| origin | MB | what it is |
|---|---|---|
| fastapi route analysis kept by the test route cache: `route_cache.py` keys 6.7, `pydantic/fields.py` 5.0, `fastapi/dependencies/utils.py` 2.8, the cached context templates (`route_cache.py:125`) 2.5, `fastapi/routing.py` 1.9, `fastapi/utils.py`, `pydantic`, `pydantic_core`, `typing` ~5 | ~24 | 1,600 new cache entries (554 -> 2,154), ~15 KB of Python each, plus ~15 KB native that tracemalloc does not see (section 3.7); bounded by the routes the product mounts x their include contexts |
| per-app copies of the route contexts (`route_cache.py:120`, `dataclasses.replace` for the requesting app) | 3.3 | the copies held by the 2 applications still alive at the end (below) |
| `smplwise/services/tickets/ratelimit.py:504-505` | 2.3 | 200 rate-limit tables of the tickets public-server worlds that stay alive |
| `linecache` | 1.8 | source lines read for tracebacks (bounded by the files) |
| `smplwise/db.py:1551` schema cache | 0.9 | bounded at 64 database files |
| `_pytest/reports.py` | 0.6 | the reports above |
| modules imported lazily after test 40 | ~1 | |

Garbage measured at the forced collections: traced memory fell 11.6 -> 0.3, 39.3 -> 4.7 and 55.6 -> 28.2 MB for 16-22 dead
apps each time. So **a dead app holds 0.6-1.6 MB of Python memory**. For the 27 identical tests of P4b it was 11-13 MB for 21-22
apps, 0.55 MB each.

Two applications built in `test_tickets_public_server.py` stay alive after the final collection in every pass. There are always
two, at the same two tests, so this is not a per-test growth. The probe's holder walk (P10) names both holders:

- **`test_the_app_is_never_wrapped_even_at_trace_level`** sets `uvicorn.error` to TRACE and loads a uvicorn `Config`. uvicorn
  still builds its `MessageLoggerMiddleware`, although the product then serves the unwrapped app, which is what the test checks.
  That middleware attaches a `trace` closure to the global `uvicorn.asgi` logger, and the closure keeps the middleware, the
  `PublicApp` and its application:
  `concurrent.futures._base.LOGGER -> logging.Manager -> loggerDict['uvicorn.asgi'] -> trace closure -> MessageLoggerMiddleware
  -> PublicApp -> FastAPI`.
- **`test_the_main_app_serves_no_public_route`** runs the lifespan (`with TestClient(create_app(...))`). Starting the janitor
  gives the module-level `smplwise.services.events_ingest.LISTENER` a timezone closure over the application, and nothing clears
  it at shutdown. `LISTENER` is already listed in `tests/singletons_unregistered.txt`.

Each holder keeps only the last such application (the next one replaces it), so at most one each per process.

### 3.3 Identical work (P4, P4b, P4c: 27 tests x 8)

From test 54 to test 216 (162 tests):

| measure | result |
|---|---|
| private memory, natural (P4) | 546 -> 577 MB: +31 MB, ~200 KB/test. Over the whole run 386 -> 577 MB; the first app alone (test 49) +154 MB: lazy imports and the template |
| private memory after each collection every 27 tests (P4c) | 548, 556, 556, 557, 567, 569, 569 MB: **levels off** |
| pymalloc after each collection (P4c) | 172 -> 178 -> 178 -> 179 -> 179 -> 179 -> 179 arenas. Used blocks 165.2 -> 166.3 MB (+1.1 MB). Free inside held arenas ~11 MB: the room the next pile reuses |
| private memory outside pymalloc (P4c) | +21 MB in all, of which +7 MB arenas, ~14 MB C heap (allocations over 512 bytes, sqlite, pydantic-core), in steps |
| Python allocations alive after a collection (P4b, traced) | 0.3 -> 1.3 MB: **+1.0 MB, ~6 KB/test** |
| live objects after a collection (P4 census) | +981 lists, 833 dicts, 510 tuples, 489 `_CallIdentity`, 486 `TestReport`, 162 `WriteGate` (with its lock and deque), 160 functions |

Where P4's growth fell, by how many applications were waiting at the time: with 0-4 waiting, +3.1 MB over 23 tests; with 25-29
waiting, +10.2 MB over 24 tests. The process grows while garbage piles up.

### 3.4 Applications alone (P6, outside pytest, 150 apps)

| mode | private MB at app 10 -> 60 -> 150 | pymalloc arenas (1 MiB) | used blocks |
|---|---|---|---|
| plain (dead apps wait for the collector) | 535 -> 548 -> 549 | 165 -> 176 -> 177 | 159-172 MB (saw-tooth) |
| `gc.collect()` after every app | 532 -> 534 -> 534 | 162, flat | 159 MB, flat |
| and `_heapmin()` | 532 -> 531 -> 532 | 162, flat | 159 MB, flat |

Building an application, making one request, closing its pool and dropping it does **not** grow the process: flat from app 60
to app 150. The dead apps waiting for the collector raise the mark by ~15 MB (549 vs 534) and no more.

### 3.5 One part of a test's work at a time (P7, outside pytest, 100 apps per mode)

| mode | what each app does | private MB at app 10 -> 40 -> 100 | arenas | objects tracked (saw-tooth) |
|---|---|---|---|---|
| app | `make_client`, GET `/api/v1/me` (the `app_client` fixture) | 534 -> 549 -> 549 | 165 -> 176 -> 176 | 0.68-0.81 M |
| bind | and `conftest.bind()` (a non-pooled `Database`, one write) | 535 -> 548 -> 551 | 165 -> 176 -> 176 | 0.68-0.80 M |
| rawconn | and a plain `sqlite3.connect()` left to the collector (as `test_intercom_authority.authority()` does) | 538 -> 550 -> 551 | 165 -> 176 -> 176 | 0.68-0.80 M |
| rawclosed | the same connection closed by the test | 537 -> 551 -> 551 | 165 -> 176 -> 176 | 0.68-0.80 M |
| requests | `make_client` and 20 GETs over 6 paths (one 404) | 644 -> 651 -> 650 (650-687 between collections) | 208 -> 217 -> 218 | 1.01-1.14 M |

None of these grows per app. More routers reached cost a one-time step: +110 MB by app 10 (their route analysis, lazy imports).
After that each dead app is bigger, because every app carries its own copy of every analysed route context. The saw-tooth
between collections becomes ~35 MB, and Windows hands part of it back (687 -> 651 MB).

### 3.6 No pile of dead applications (P8: a full collection after every test)

| measure | P9 natural | P8 a collection after every test |
|---|---|---|
| private MB, test 1 -> end | 547 -> 678 (+131) | 547 -> 650 (+103) |
| kept after a collection, test 40 -> end | 584 -> 677 (+93) | 568 -> 650 (+82) |
| pymalloc arenas, test 40 -> end | 191 -> 232 | 180 -> 220 |
| pymalloc used blocks at the end | 211.5 MB | 212.1 MB |
| collection time | the collector's own (9 full collections) | 442 forced, 293 s (0.66 s each) |

Per module, P8 against P9:

| module | P8 | P9 |
|---|---|---|
| `test_device_activity.py` | +15.3 MB | +30.4 MB |
| `test_alarm.py` | +13.2 MB | +25.2 MB |
| `test_wiskey_relay_map_export_2320.py` | +9.0 MB | +28.4 MB |
| `test_fleet_report_215.py` | -0.1 MB | +5.0 MB |
| `test_calendar_engine_2300.py` | +29.1 MB | +10.7 MB |

`test_calendar_engine_2300.py` runs the other way. Its 1,289 new route analyses fitted into room that earlier piles had left in
the natural run; the run without a pile had no such room.

The live Python memory at the end is the same in both runs (211.5 and 212.1 MB). The pile only decides how much free room the
process holds: about 28 MB of the 131 here. Collecting after every test costs more time than half of the run itself.

### 3.7 The route analysis, Python and native (P11, outside pytest)

One application walks all routers (`warm_routes`: a 404 path builds every router's route state), is dropped, and two more
follow. "traced" is from the same steps run with tracemalloc on.

| step | with the route cache: private MB / arenas / used MB / traced MB / entries | without it (`SW_TEST_ROUTE_CACHE=0`): private MB / arenas / used MB |
|---|---|---|
| app 1 built (GET `/me`) | 530 / 162 / 159 / 0 / 3 | 530 / - / - |
| app 1 walked all routers | 600 / 199 / 196 / 42 / 2,145 | 586 / 189 / 186 |
| app 1 dropped, collected | 600 / 199 / 195 / 39 / 2,145 | 573 / 189 / 161 |
| app 2 built, walked, dropped | 607 / 200 / 195 / 39 / 2,145 | 579 / 189 / 161 |
| app 3 built, walked, dropped | 607 / 200 / 195 / 39 / 2,145 | 577 / 189 / 161 |

- The cache keeps ~70 MB for all routes of the main application: 39 MB of Python objects (traced) and ~31 MB of native
  pydantic-core memory. That is ~33 KB per entry.
- It is filled once: the second application adds 7 MB once, the third nothing.
- Without the cache the process sits ~30 MB lower, but every application pays the analysis again: "about 4-10 s" per full walk
  (TEST-DEBT-2412), and 73 % of fixture time in BACKEND-SUITE-COST-2560's profile.

## 4. What grows, piece by piece

1. **First touch, bounded: the biggest early part.**
   - the first application: +154 MB (lazy imports, the database template, the first route analysis);
   - every router reached for the first time: ~33 KB per route and include context (~18 KB Python, ~15 KB native), kept by
     the test route cache (BACKEND-SUITE-COST-2560). The cache pays for itself many times over in time: before it, the analysis
     was 73 % of fixture time;
   - lazy product imports, linecache, pydantic / fastapi caches.

   The limit is what the product mounts. In these runs the cache reached 2,154 entries (~70 MB) and then stopped growing. A
   module that runs late finds most of this already paid (section 3.1). The cache also keeps, for good, the routes of routers
   that a test builds itself (10 test files do). Those are new route objects every time, but only tens of entries over the
   suite.
2. **The high-water mark of the heap: what continues.**
   - Dead test applications are reference cycles. 20-38 of them wait at once for a full collection, and each holds 0.55-1.6 MB
     of Python objects plus native memory (pydantic-core validators, sqlite) and ~230 locks.
   - The process grows to hold that pile next to the live data. After the collection it keeps most of it: pymalloc keeps an
     arena while any block in it is alive, and the long-lived data that arrives meanwhile (cache entries, reports, registries)
     sits among the garbage.
   - The mark rises again whenever a later pile is bigger: bigger apps, because more routes are analysed per app, or more apps
     per collection cycle.
   - With identical work it levels off (P4c, P6, P7). In the mixed run it keeps rising slowly: ~70-300 KB per app-building test
     late in the run (`test_fleet_report_215.py`: +3.6 MB over 51 tests with no new route).
3. **Per-test residue, ~6 KB per test.**
   - pytest's three reports per test;
   - one `WriteGate` per test database in `smplwise.db._gates`, never removed;
   - fastapi's `_CallIdentity` LRU entries (bounded at 4,096; they keep the per-app endpoint closures);
   - the per-database registries `rbac._CUSTOM_CACHE`, `energy_store._STORES` and `bridge_keys._BOOT_HW`.

   Over the ~1,226 files of the suite this is tens of MB, not GB.
4. **Two retained tickets public-server applications**, ~3-6 MB together, once per process. Not a growth (section 3.2).
5. **Not a cause:**
   - threads: none is left;
   - files: the pool is closed after every test;
   - captured output: 0.3 KB per test;
   - plain fixtures (`tmp_path` 3 KB, `settings` 0);
   - a plain sqlite connection left to the collector (P7);
   - the probe itself, after its fix.

## 5. What was tried and does not help (on the workstation)

| tried | effect | note |
|---|---|---|
| `gc.freeze()` after collection (P5) | -7 MB of 131 | the collector does less work (P5 was the fastest pass), the memory is the same |
| a full collection at every module end (P3) | +2 MB | 11 collections, 9.3 s in all, up to 1.26 s each |
| a full collection every 25-27 tests (P2b, P4b, P4c) | private memory still climbs after each collection | |
| `_heapmin()` after collections (P6, smoke B) | 20.4 MB handed back over 3 module ends in smoke B | the high-water mark is reached again by the next pile |
| a full collection after every test (P8) | -28 MB of 131 at the end; the same live memory | 442 collections, 293 s: more than half of the run's time |

What stays is live route analysis (Python and native) and free room the process already holds. Collecting sooner shrinks only
the free room, and at most by a fifth here. Its cost has to stay below what the gate can pay, and a full collection's own time
grows with the heap: ~0.55-1.3 s each here.

## 6. Proposed fix (new rows)

1. **`BACKEND-TEST-MEM-LINUX`** (P2, QA, runner, outside a gate window). Measure on the runner what the workstation cannot:
   - the 11 files of section 2, four runs: natural, `MALLOC_ARENA_MAX=2`, `SW_MEM_PROBE_TRIM=1`, and both;
   - then one balanced shard's file list (from the gate's shard plan), natural against the best setting.

   Acceptance: a table of peak and end RSS and wall time in the change note. The decision rule: if a setting saves at least 20 %
   of a shard's growth without wall cost, row 2 adopts it. Commands: section 7.
2. **`GATE-BACKEND-MALLOC`** (P2, gate; depends on 1). Put the chosen allocator setting into the environment of `backend_cmd`
   (`scripts/gate/release_gate.py`): gate only, no product change. Then recalibrate `GATE_MEM_BACKEND_GROWTH_MB` (7,500) and
   `GATE_MEM_SHARD_BASE_MB` (500) from the next gate's shard peaks. Less shard memory means more Playwright slots beside the shards.
3. **`BACKEND-TEST-APP-CYCLE`** (P3, tests; only if row 1 finds that the pile of dead apps weighs more on the runner than the
   fifth it weighs here: the `gc1` run of section 7 measures it). Free a test application when its test ends instead of at
   the next full collection: break the app's cycle in the teardown of the app-building fixtures and helpers (`make_client`, the
   test worlds), for example by dropping the router's routes, the middleware stack, `app.state` and the dependency overrides.
   Product code stays as it is. Acceptance: the probe shows no pile of dead apps (`apps` stays at 0-1), the mixed run's slope
   falls, and `test_route_cache.py` and the suite still pass.
4. **`BACKEND-TEST-REGISTRY-PRUNE`** (P4, tests). Remove the per-database entries of a test database at teardown through
   `smplwise.test_reset` (`db._gates`, `rbac._CUSTOM_CACHE`, `energy_store._STORES`, `bridge_keys._BOOT_HW`). Small (KB per test),
   but these are the only unbounded live residues. Worth it together with row 3, or if row 1 shows on Linux that small
   long-lived objects among garbage pin arenas.
5. Optional, P4: release the two retained tickets public-server applications. Each is once per process and a few MB:
   - the `uvicorn.asgi` logger's `trace` closure: one line in the test's `finally`;
   - `events_ingest.LISTENER`'s timezone closure: cleared at the lifespan's end, or `LISTENER` registered with `test_reset`. This
     is a product change.

Not proposed: moving the route cache or turning it off. It is bounded, and it is what made the suite affordable.

## 7. Limits and NOT_RUN

- **Windows only.** The workstation is not the runner. glibc's per-thread arenas, `malloc_trim` and `MALLOC_ARENA_MAX` cannot be
  measured on Windows; the Windows CRT heap is shared by all threads.
- **NOT_RUN: everything on the runner.** Runner access was refused to this session by the permission check, and then the 2.74
  gate started (no slotb job may run beside it). The commands, from `smplwise_vms/backend` of this branch, for a quiet runner
  (not beside a gate):

  ```bash
  FILES="tests/test_access.py tests/test_device_activity.py tests/test_intercom_authority.py tests/test_alarm.py tests/test_wkpeer_295.py tests/test_calendar_engine_2300.py tests/test_wiskey_relay_map_export_2320.py tests/test_notify_sources.py tests/test_bridge_native_keyset_2520.py tests/test_tickets_public_server.py tests/test_fleet_report_215.py"
  mkdir -p /tmp/memprobe
  run() { tag=$1; shift; env PYTHONPATH=tests SW_MEM_PROBE_OUT=/tmp/memprobe/$tag.json "$@" \
    python -m pytest -p support.mem_probe -o addopts= -q -p no:cacheprovider --basetemp=/dev/shm/memprobe_$tag $FILES \
    > /tmp/memprobe/$tag.log 2>&1; echo "$tag rc=$?"; rm -rf /dev/shm/memprobe_$tag; }
  run natural
  run arena2 MALLOC_ARENA_MAX=2
  run trim SW_MEM_PROBE_TRIM=1
  run arena2_trim MALLOC_ARENA_MAX=2 SW_MEM_PROBE_TRIM=1
  run gc1 SW_MEM_PROBE_GC_EVERY=1
  FILES="tests/test_intercom_authority.py --sw-repeat 8" run repeat SW_MEM_PROBE_WARM=54 SW_MEM_PROBE_GC_EVERY=27
  python tests/support/mem_probe.py /tmp/memprobe/*.json > /tmp/memprobe/summary.txt
  ```

  The shard-size pass of row 1 uses one shard's file list from the gate's plan in place of `$FILES`, `natural` and the best
  setting, about an hour each.
- **NOT_RUN: the whole suite in one process** on the workstation. It is too long for the loaded PC, and the question was the
  mechanism, not a total.
- The workstation was at 100 % CPU, so times are not comparable between passes. Memory figures are, because every pass ran alone
  in its process. The first two passes with the leaking probe (P1) and with the unbounded backward holder search (P2, stopped by
  me, no report) are not used.
- The probe counts private bytes: `PrivateUsage` on Windows, `RssAnon` on Linux. Resident memory moves with them here.

## 8. Registry lines for the lead

- task `BACKEND-TEST-MEM` (epic QA, P3) -> **REVIEW**. Requirement `R-BACKEND-TEST-MEM-1`: "The cause of the backend test
  memory growth is measured on a workstation per test, per fixture and per module, and written with a proposed fix; the fix is a
  separate row". Evidence: this note. Commits on `pilot/BACKEND-TEST-MEM`: the test (red), the probe (green), the probe's
  forward holder walk, this note.
- test `AT-BACKEND-TEST-MEM-1` (unit + measurement): `tests/test_mem_probe.py`, 5 passed on the workstation (Windows, Python
  3.12.10). Red on the base: collection error, no module `support.mem_probe`. The measurement passes are listed in section 2
  (workstation, through the PC queue). The runner part is NOT_RUN (section 7).
- new rows for the backlog (section 6): `BACKEND-TEST-MEM-LINUX` (P2), `GATE-BACKEND-MALLOC` (P2, after it),
  `BACKEND-TEST-APP-CYCLE` (P3), `BACKEND-TEST-REGISTRY-PRUNE` (P4).
