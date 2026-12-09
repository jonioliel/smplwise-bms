# MODULE-HEALTH-2610 - a health page per module, the start-up times kept, the Home Assistant components we depend on

Branch `pilot/MODULE-HEALTH-2610`, cut from `origin/release/2590-train` at `7442c2259`. Owner plan
`private/planning/ha_2612_capabilities_plan_2026-12-07_HE.md` item 8 (wave C, 2.61; `versions_plan_2026-12-08_HE.md`, section 2.61).
No question of the plan concerns this item; nothing was decided beyond its scope. No lab, Home Assistant, NVR, go2rtc or WisKey contact:
fakes and the static demo only.

## 1. What the owner asked for, and where it is

| Plan item 8 | Where |
|---|---|
| keep the start-up phase times and show them: "what is loading now and what is slowest" | card "זמני עלייה" (start-up times): this start's time to answer, the phases still running, the slowest phases as bars, the earlier starts with "slower / faster than usual" |
| "active since" per module | card "בריאות לפי מודול" (health by module): one tile per module with its status, "active since", checks and background tasks; a tile opens the module's own page |
| the Home Assistant components we depend on, read only: are they active and when they came up | card "רכיבים במערכת הבית שאנחנו תלויים בהם": state, how long Home Assistant took to set each one up, and since when Arx has seen it active |

All three are in Settings > Health and jobs (`הגדרות › בריאות ועבודות`), under the health report, for a user who may edit the system
settings (`system.configure`, the same as the report; the server checks it).

## 2. What changed

* **`services/module_health.py` (new).**
  * `BOOT`, the start-up clock: `create_app` times `migrations`, `repairs` (the after-migrate steps), `connections` (the stored
    settings overlaid on the add-on options) and `routes`; the lifespan times `workers` (the whole start-up handler), then marks the
    process ready. In the background: `discovery` (the first camera discovery) and `warmup` with its steps (`warmup.routes`, ...).
    A phase still running is "loading now".
  * The start is kept once it settles (the end of the warm-up thread, or at once when there is no warm-up): appended to the setting
    `health.boot_history` (JSON, the last 10 starts: when, time to ready, the finished phases' times, the slowest). Before this row the
    times went to the log only (`startup warm-up done: {...}`); that line stays.
  * Modules (14): the health report's checks grouped by module (`MODULES`; a recorder's clock check goes to video, an unknown future
    check to core), each module's background workers (`WORKERS`: alive when their thread runs; "stopped" when a thread ended; "not
    started"), the module's own switch where it has one (tickets, scenarios, notice board: off = "off" whatever its workers do).
    "Active since" = when this process started the module's work (`BOOT.started(...)`, one added line after each start in `main.py`),
    or, for a module started later (a switch turned on), when Arx first saw a worker of it running (`since_kind: "seen"`).
    A worker that ended is shown on the module's page but does not turn the module yellow by itself: several workers stop by design
    when their module is switched off.
  * Home Assistant components: one WebSocket session (`config_entries/get`, `integration/setup_info`), cached 60 s, `fresh=1` reads
    again. Listed: the Arx bridge (`smplwise_bridge`, required - missing = error) and, only when installed, WisKey
    (`hikvision_intercom`), the Hikvision integrations, ONVIF, the phone app (`mobile_app`) and Music Assistant (an optional component
    that fails is "warn", never "error"). Only domains, counts, states and seconds leave the module - never an entry id or title (an
    entry title can hold an address). Home Assistant does not report when an entry came up; "seen active since" is Arx's own first
    sighting and the card says so.
* **`GET /api/v1/health/modules`** (`routers/health.py`, wire model `HealthModules`, generated `frontend/src/api/generated/wire-health.ts`):
  system.configure; cached device probes (`probe=False`) unless `fresh=1`; the network reads run outside the request's transaction;
  labels in the reader's language (`localize`). Writes nothing.
* **`main.py`**: the phase marks and one `BOOT.started(<module>)` line after each module's start (additive lines only).
  **`startup_warmup.py`**: the warm-up thread records its phase and steps and settles the start.
* **Frontend**: `components/module-health-panel.ts` (the three cards; tiles eight to a page with `sw-pager`, the ones that need a look
  first; a module page in place with "back"; the history five to a page), `api/module-health.ts` (fetch + pure helpers),
  `api/module-health-demo.ts` (the static demo's answer, loaded on demand), `i18n/module-health.ts` + the English pack. Drawn by
  `screens/system-diagnostics.ts` in the health tab (live and in the static demo), imported by the tab's chunk
  `screens/system-diagnostics-health.ts`. Module look of the health cards (tone bar at the start edge, status badges); no px literal.

## 3. Tests (real results)

Windows 11 PC, Python 3.12 (`.venv`), Node 24.21.0.

| Check | Result |
|---|---|
| Fail before: `tests/test_module_health_2610.py` on the base with only `services/module_health.py` added (no route, no start-up wiring) | 19 tests: 5 FAILED, 14 passed. Without the service file the module does not import (collection error). |
| Pass after: `tests/test_module_health_2610.py` | 19 passed |
| Related backend suite (`SW_WIRE_STRICT=1`): module health, start-up warm-up, singletons registered, wire ratchet, wire route coverage, GET routes on the read connection, routers table, health report (+ characterisation), health summary, health pollers, health go2rtc, log export | 863 passed, 0 failed, 0 skipped (1979 s) |
| Node unit spec `tests/unit-module-health-2610.spec.ts` (`--workers=1`) | 5 passed |
| `tsc --noEmit -p tsconfig.json` (app) | exit 0 |
| `npm run typecheck` (tests + scripts tsconfigs) | exit 0 |
| ESLint on the changed and new frontend files | exit 0 |
| Design ratchet (`scripts/release_check.py` design part) | px literals 25510 against baseline 25513 (not raised); no colour literals added |
| ruff, the full ESLint run, Playwright evidence / pixel specs, the full gate | NOT_RUN on the PC (runner) |

## 4. Limits, rollback

* "Active since" is about this process: a restart of the add-on starts every module again. A worker restarted inside the process is
  seen at the next look at the page (its "since" follows the state change), not at the moment it happened.
* "Seen active since" of a Home Assistant component is Arx's first sighting since this process started, not the moment the component
  came up inside Home Assistant (Home Assistant does not expose it).
* The start-up history keeps the last 10 starts in one settings row; a start that never settles (the process stopped during the
  warm-up) is not kept.
* Rollback: revert the branch. The setting `health.boot_history` stays unread (harmless).

## 5. Review fixes (Fable 09.12)

From `private/planning/review_2600_fable.md`, finding 16 (LOW). Branch `pilot/MODULE-HEALTH-FIX-2610` on top of `d80cba501`.

* **A worker that is itself a thread.** `services/module_health.worker_state` now checks `isinstance(obj, threading.Thread)` first:
  `thumbnails.WORKER` is a `Thread` subclass with no `thread` attribute and always read "idle". A thread object reads "running" while
  alive, "stopped" once it ran and ended, "idle" when it was never started here (`ident is None`).
* **`fresh=1` has a minimum interval.** `module_health.take_fresh()`: a fresh check (new device probes, a new Home Assistant session)
  runs at most once per `FRESH_MIN_S` = 30 s for the whole add-on; a fresh asked sooner is answered from the caches (the answer's
  `checked_at` shows its age). The route asks `take_fresh()` before it invalidates the health report.
* **One Home Assistant read at a time.** `ha_view` takes `_HA_LOCK` around the read; a reader that waited behind a read reuses that
  read's answer (a read counter in `_HA_CACHE`), so readers that miss the 60 s cache together open one session, not one each.
* Not changed: `fresh` is still not audited (the review did not ask for it; `system.configure` only).

Tests (each failed before the fix and passes after; `SW_WIRE_STRICT=1`, PC, Python 3.12 `.venv`):

| Test | Before | After |
|---|---|---|
| `test_a_worker_that_is_itself_a_thread_reads_its_own_state` | FAILED (`'idle' == 'running'`) | passed |
| `test_fresh_has_a_minimum_interval` (route: a second fresh 5 s later makes no Home Assistant read and no probe; after 30 s it does) | FAILED (2 reads) | passed |
| `test_concurrent_misses_share_one_home_assistant_session` (3 threads, empty cache, a 0.3 s fake read) | FAILED (3 sessions) | passed |

Related backend run after the fix (`SW_WIRE_STRICT=1`): `test_module_health_2610.py`, `test_singletons_registered.py`,
`test_health_report.py`, `test_health_summary.py`, `test_health_report_char_2450.py`, `test_get_routes_read_conn.py` - 778 tests:
776 passed, 2 FAILED. The two are `test_get_routes_read_conn.py::test_converted_get_answers_while_the_write_lock_is_held` for
`GET /api/v1/calendar/module` and `GET /api/v1/calendar/connections/{cid}/calendars` (`database_busy`), run while a second 800-test
suite ran on the same PC; rerun alone (`-k calendar`, 20 tests): 20 passed. This change does not touch the calendar routes.
Node (no frontend file changed in this fix): `tests/unit-module-health-2610.spec.ts` (`--workers=1`) 5 passed; app `tsc --noEmit -p tsconfig.json` exit 0.
ruff: NOT_RUN (not installed in the PC `.venv`). Full ESLint, Playwright evidence / pixel specs, the gate: NOT_RUN (runner).
