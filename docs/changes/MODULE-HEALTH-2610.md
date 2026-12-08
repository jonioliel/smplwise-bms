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
