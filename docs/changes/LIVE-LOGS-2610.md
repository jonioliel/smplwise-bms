# LIVE-LOGS-2610 - the live log screen (system administrators only, redacted like the export)

Branch `pilot/LIVE-LOGS-2610`, cut from `origin/release/2590-train` at `7442c2259`. Owner plan
`private/planning/ha_2612_capabilities_plan_2026-12-07_HE.md` item 9 (wave C, 2.61; `versions_plan_2026-12-08_HE.md`, section 2.61).
The lead's brief adds: admin only; secrets, tokens and addresses redacted in what it shows; reuse the existing redaction helper.
No lab, Home Assistant, NVR, go2rtc or WisKey contact: fakes and the static demo only.

## 1. What the owner asked for, and where it is

| Plan item 9 / brief | Where |
|---|---|
| view the logs inside the product | Settings > Live log (`הגדרות › יומן חי`, `#/system/logs`), a new screen; a "Live log" link on the redacted export card |
| severity filter | "Level": info and above / warnings and errors / errors only (DEBUG only through a saved search) |
| error / warning count per component | card "שגיאות ואזהרות לפי רכיב": the top 8 components, totals; over the whole ring, whatever the filter; a click filters to it |
| saved searches | chips under the filters: apply in one click, delete, "save this search" with a name; the preference `logs.searches` (per administrator, at most 12) |
| redaction like the export | every component name and message goes through `services/log_export.redact()` (the export's own helper) on the server; the search runs on the redacted text, so a hidden value can never be confirmed by searching for it |
| admin only | `require_system_admin` (system.configure at the installation AND the system_admin role); refusals audited (`health.logs.view`, `not_system_admin`); the screen shows "open to system administrators only" |

## 2. What changed

* **`services/log_live.py` (new).** Reads the export's in-memory ring (`log_export.RING`, 2000 lines, memory only - a restart empties
  it). `view(min_level, query, component, after, limit)`: the newest lines first, filtered by the lowest level, a component (the logger
  name without `smplwise.`, or a prefix of it: `services.events_ingest` also matches `services.events_ingest.parser`) and a
  case-insensitive search on the redacted text and component; at most `limit` (1..200) with the full `matched` count. `after` = the
  newest `seq` the screen has: only newer lines (the live poll). Per-component error / warning counts (top 40) and totals over the whole
  ring; the ring's capacity, lines held and lines pushed out since the start. Redacted texts are cached per line (bounded by the ring),
  so a poll redacts only the new lines.
* **`services/log_export.py`**: the ring counts every appended line (`appended`) and `snapshot_seq()` returns the lines with the `seq`
  of the oldest - a stable number per line for the life of the process. The export itself is unchanged.
* **`GET /api/v1/health/logs/live`** (`routers/health.py`, wire model `HealthLogsLive`, generated `wire-health.ts`): `level`
  (DEBUG..CRITICAL, default INFO), `q` (<= 200), `component` (<= 120), `after` (>= 0), `limit` (1..200); 422 otherwise. System
  administrators only; read connection; `Cache-Control: no-store`. One audit row `health.logs.view` per opening or filter change (the
  level, whether a component / search was given, the matched count - never the search text); the live polls (`after` given) are not
  audited.
* **Preference `logs.searches`** (`services/user_prefs.py`, `routers/me.py` PrefsPatch): a list of at most 12 `{name 1-40, q <= 200,
  level, component <= 120}`, normalised (missing `q` / `component` = ""), any other key refused; `null` clears it.
* **Frontend**: `screens/system-live-logs.ts` (the screen), `api/live-logs.ts` (fetch + pure helpers: merge the newer lines, pages,
  saved searches), `api/live-logs-demo.ts` (the static demo, already redacted, loaded on demand), `i18n/live-logs.ts` + the English
  pack; the shell: settings tab `logs` (last in the row, `system.configure`, installation only), lazy screen, route, settings search
  entry; `components/health-log-export.ts`: the "Live log" link; `api/me-prefs.ts`: the preference's type.
  Live: every 4 s while on (only the lines after the newest one), paused while the browser tab is hidden, a "Pause" key keeps the page
  still for reading; the lines are paged (10 a page, 6 on a phone) - a control screen, no growing list. A click on a line shows its full
  text and its request id. Module look (settings stylesheet, `sw-field` selects, badges), no px literal.

## 3. Tests (real results)

Windows 11 PC, Python 3.12 (`.venv`), Node 24.21.0.

| Check | Result |
|---|---|
| Fail before: `tests/test_live_logs_2610.py` on the base with only `services/log_live.py` added (route, preference, wire model and ring counter stashed) | 9 tests: 6 FAILED, 3 passed (the component-name cases). Without the service file the module does not import. |
| Pass after: `tests/test_live_logs_2610.py` | 9 passed |
| Related backend suite (`SW_WIRE_STRICT=1`): live logs, log export, user prefs, me permissions, admin gate, singletons registered, wire ratchet, wire route coverage, GET routes on the read connection, routers table, health report, health summary | first run 843 tests: 842 passed, 1 FAILED (`test_get_routes_read_conn` - the route audits on success, so it cannot answer while another connection holds the write lock: registered in `AUDITS_ON_SUCCESS` like the other audited reads); after the fix `test_get_routes_read_conn.py` + `test_live_logs_2610.py`: 757 passed, 0 failed |
| Node unit specs `unit-live-logs-2610` (7) + `unit-i18n-en-ratchet-2490` + `unit-nav-labels-2436` (`--workers=1`) | 19 passed; earlier also `unit-i18n-lang-packs-2443`, `unit-i18n-arru-completeness-2550`, `unit-i18n-core`: passed (42/43 before the keywords moved into the catalogue, then the EN ratchet passed) |
| `tsc --noEmit -p tsconfig.json`, `npm run typecheck`, ESLint on the changed files | exit 0 (run before the last edit, which only changed the screen's two media-query breakpoints from px to em) |
| Design ratchet | no count above the baseline: px literals 25510 (the base's), native selects 262 (the selects sit in `sw-field`) |
| ruff, the full ESLint run, Playwright evidence / pixel specs, the full gate | NOT_RUN on the PC (runner) |

## 4. Limits, rollback

* The ring is the export's: the last 2000 lines in memory, from the add-on's own loggers at their configured level (INFO and up by
  default). Older lines and lines from before a restart are not there; the screen says so.
* The per-component counts are over the ring now, not over a day or since the start.
* A poll's `matched` adds the new matching lines to the first answer's count; the screen keeps at most 200 lines while it follows (the
  oldest leave its pages, not the server's ring).
* Rollback: revert the branch. The preference `logs.searches` stays unread (harmless).
