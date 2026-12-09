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

## 5. Review fixes (Fable 09.12)

From `private/planning/review_2600_fable.md`, findings 4, 5, 6 and 17 (the LIVE-LOGS part). Branch `pilot/LIVE-LOGS-FIX-2610` on top of
`f40ecc038`.

* **Audit (finding 4).** `GET /health/logs/live` writes the `health.logs.view` row when `after` is absent OR lower than the ring's
  first held line (`LogRing.first_seq()`, read after the view - it only grows, so the check can audit more, never less). `after=0`
  returned the newest lines of the whole ring without a row; it is now a look like a first page. The screen's own poll (`after` = the
  newest line it has, always inside the ring) is still not audited.
  Follow-up (coordinator decision 09.12, closes the bypass that rule left: `after` at or above the first held line, for example exactly
  the first held number, still returned the newest lines without a row): `services/log_live.audit_due()` decides per user. On top of
  the full-read rule above, a row is written when the user has no row in the last `AUDIT_EVERY_S` = 300 s (whatever `after` is), and
  when a read returns a line that is not newer than the user's last audited read (its `last_seq`). The screen's own poll returns only
  newer lines, so inside the 5 minutes it writes no row. The per-user memory (`_AUDITED`, user id -> when, `last_seq`) lives in the
  process and is registered for the per-test reset; a restart empties it, so the first read after a restart is audited.
* **Redaction cache (finding 5).** `services/log_live._CACHE` is pruned by SEQUENCE at the start of every view - keys below the ring's
  first held number (or above its newest, a cleared ring's leftovers) go - and no longer evicted by insertion order. Measured with a spy
  on `redact()`: a full ring of 2000 warning lines, one new line, one poll = 4000 calls before, 2 after (the line's component name and
  message); a poll with nothing new = 0.
* **Restart (finding 6).** `frontend/src/screens/system-live-logs.ts` `tick`: when the answer's `last_seq` is lower than the screen's
  (`serverRestarted()` in `api/live-logs.ts` - line numbers start again with the process), the screen calls `reload()` instead of merging.
* **English text (finding 17).** `smplwise/error_text_en.json`: "Only a system administrator can view the live log." for the route's
  403 text.

Tests (each failed before the fix and passes after; `SW_WIRE_STRICT=1`, PC, Python 3.12 `.venv`, Node 24.21.0):

| Test | Before | After |
|---|---|---|
| `test_an_after_below_the_ring_is_audited_a_real_poll_is_not` | FAILED (after=0: no audit row) | passed |
| `test_one_new_line_costs_one_redaction_not_the_whole_ring` | FAILED (`assert 4000 <= 2`) | passed |
| `tests/test_i18n_errors_en_2520.py::test_every_constant_refusal_has_its_english_and_run_time_texts_only_go_down` | FAILED (`routers/health.py: 1` missing) | passed |
| `unit-live-logs-2610.spec.ts` "a server restart ... reloads instead of merging" | FAILED (no `serverRestarted` export) | passed |

The first version of the audit test asked for 5 matched lines after `after=0`; the INFO line of the fixture does not reach the ring in
that test (no `caplog` level), so it failed for that reason on both sides. Corrected to the 4 warning / error lines, then re-checked:
with the old `routers/health.py` it fails on the audit assertion (`after=0 read the whole ring without an audit row`), with the fix
`tests/test_live_logs_2610.py` passes (11 passed).

Related runs after the fix:

| Check | Result |
|---|---|
| Backend (`SW_WIRE_STRICT=1`): live logs, `test_i18n_errors_en_2520.py`, log export, singletons registered, health summary, health report, GET routes on the read connection | 798 tests: 797 passed, 1 FAILED - the audit test before its correction above; after the correction `test_live_logs_2610.py` alone: 11 passed |
| Node unit spec `unit-live-logs-2610.spec.ts` (`--workers=1`) | 8 passed |
| `tsc --noEmit -p tsconfig.json`, `npm run typecheck` | exit 0, exit 0 |
| ESLint on `src/api/live-logs.ts`, `src/screens/system-live-logs.ts` | exit 0 (the spec file is outside ESLint's pattern: ignored, warning only) |
| ruff | NOT_RUN (not installed in the PC `.venv`) |
| Full ESLint, Playwright evidence / pixel specs, the gate | NOT_RUN (runner) |

Follow-up (coordinator decision 09.12, per-user audit rule):

| Check | Result |
|---|---|
| `test_after_exactly_the_first_held_line_is_audited`, `test_a_user_reading_the_log_is_audited_at_least_every_five_minutes` on `7a1327259` (before) | 2 FAILED (`after = the first held line re-read the ring without an audit row`; no `_clock` / 5-minute rule) |
| `tests/test_live_logs_2610.py` after | 13 passed |
| `test_audited_refusals_sa2_04.py`, `test_refusal_audit_throttle.py`, `test_singletons_registered.py` | 21 passed, 1 FAILED: `test_ratchet_services_unaudited_403s_only_go_down` on `services/ha_client.py` - also FAILS on the unmodified row head `f40ecc038`; this branch does not touch that file (pre-existing, not from this change) |
| `test_get_routes_read_conn.py -k logs` (the live log route on the read connection) | 1 passed |

Run one group at a time on the PC (low memory).
