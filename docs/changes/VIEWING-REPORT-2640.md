# VIEWING-REPORT-2640 - camera viewing report (who watched which camera, when, for how long, live or recorded, what was exported)

Branch `pilot/VIEWING-REPORT-2640`, cut from `origin/release/2632-all` at `2d186436f`. Owner ideas page 12.12
(`private/planning/ideas_2026-12-12_HE.html`, card 7 "דוח צפייה במצלמות"; the page was left unanswered, so its recommendation
applies: the card is in the recommended 2.64 set). Merged only after the owner's choice: no train merge, no tag. PC only: no runner,
no lab, no device, no Home Assistant, NVR, go2rtc or WisKey contact - fakes, a mocked backend and the static demo.

**Migration: none.** The report reads `audit_log` through the existing indexes (`idx_audit_action_at (action, at)` from 0216 and
`idx_audit_at`); section 5 has the measurement. The train builder has no migration number to place for this row.

## 1. What the user gets, and where

| Asked | Where |
|---|---|
| A report of who watched which camera, when, for how long, live or recorded, and what was exported | Settings > Audit log > Viewing report (`הגדרות › יומן אודיט › דוח צפייה`, `#/system/audit/viewing`). Ways in: the "דוח צפייה" button in the audit log's header, the settings search ("צפייה", "מי צפה", "viewing report"), the address. `GET /api/v1/reports/viewing` |
| Built from the existing audit records | nothing new is recorded for viewing; the report reads the rows the media routers already write (section 3) |
| Sessions = start/stop pairs, open sessions handled, durations | live: the stop row's length; a running session (in the live registry) counts until now ("בצפייה עכשיו"); a start with no stop row that is no longer running is shown with no length ("ללא רישום סיום", never guessed). Playback: start / seek / stop paired by the session id; a session the playback registry no longer holds that never stopped (its idle lease expired) ends at its last row ("סיום משוער", a lower bound) |
| Filters: date range in local time by IANA zone, user, camera, area, kind | period: today / 7 days / 30 days / a range of local days (at most 366) in the installation's `time.zone`; a person; a camera (a recorder camera or a home-platform camera); a place (site, building or floor of the map); kinds (live, recordings, exports, refusals - chips, never all off) |
| Totals per user / per camera | three tabs in one card: by person, by camera, every view; 8 rows a page (4 on a phone, 3 while it shows a range of days: the date fields are one more line), no scrolling list; a person's or a camera's row opens its views (the filter is set, the tab switches) |
| CSV export | "CSV" in the header exports the table on screen (`view=users`, `cameras` or every line); UTF-8 with a BOM, every cell quoted, CRLF, the shared formula guard on every cell; times local to the report's zone (named in the header); lengths in seconds next to H:MM:SS |
| A printable PDF, reusing the PDF engine | "PDF להדפסה": the building report's isolated render child (WeasyPrint, fpdf2 fallback; scrubbed environment, timeout, memory / page / size caps); figures, per person, per camera and the newest 200 lines (the CSV carries all of them), page X / Y, a content digest; Hebrew or English by the reader's interface language |
| Strict authorization | `audit.read` at the installation (system administrators only; everyone else: the audited 403 of `require`, on all three routes); per camera, a camera the reader is denied `audit.read` on (a deny binding on its chain) is left out of the totals, the lists and the filter choices, and a filter naming it is the audited 403 of that camera |
| Retention respected | no row older than `audit.retention_days` is read, even before the janitor pruned it; a period that starts earlier says where the report starts |
| The report access itself audited | `reports.viewing.read` / `.csv` / `.pdf`: the period, the zone, the filter ids, the counts (and the CSV view, the PDF language and digest) - never a name |

### The screen

Everything fits the screen with no scrolling, the document or the app's own scrolling body: measured at 1366x768 and on a phone
(375x812 and the evidence run's 390x844), in Hebrew and in English, on all three tabs.

* Header: the title, the back arrow to the audit log, CSV and PDF (disabled while a read is on its way or the period is empty). The
  description line is left out on a phone (the title says it).
* One filters row: the period keys, two date fields for a range (checked before any request: both days, the end not in the future, the
  start not after the end, at most 366 days), person, camera, place. A refused range is said in the gap under the row, so nothing below
  it moves. On a phone the period is a select and the four choices sit two to a row.
* Six figures: views (live / recordings), watching time (H:MM:SS; how many are watching now or have no end), people, cameras, exports
  (downloads), refusals (orange when any). On a phone they are one summary line of four (people and cameras are the tabs' counts).
* The card: on its top line the three tabs with their counts and the kind chips (live, recordings, exports, refusals, never all off; on
  a phone one strip, where a longer language slides sideways inside the strip). The table is one line a row: a name or a place is
  cut at its own reading end (a Hebrew name in English, or a Latin one in Hebrew, keeps its start) with the whole text as its
  tooltip; the camera tab has a place column on a wide screen. On a phone the table keeps three or four short columns (`keep-columns`,
  not the card stack: by person - name, views, time; by camera - name, views, time; every view - when, kind, who · camera, length).
* One quiet foot line beside the pager: only when it applies, where a clamped period starts and "the newest 500 of N" on the
  every-view tab; then the zone, the retention and "viewing this report is logged" (that last part is left out on a phone).
* States: loading, empty (with "clear filter" when a filter is on), error (with "try again"), forbidden.

## 2. Privacy and authorization rules (docs/security)

* `audit.read` stays installation-only and system-administrator-only (docs/security/HA_IDENTITY_RBAC_HE.md section 15: "קריאת האודיט
  נשארת `audit.read` בכל ההתקנה (מנהל מערכת בלבד)"). The routes call `require(audit.read, installation)` first: a refusal writes the
  `audit.read` / denied row and answers 403 before anything is read.
* Camera scope inside the report (`services/viewing_report.Reach`): `services/access.camera_scope(audit.read)` - deny-overrides along
  the camera's chain (camera, its anchored floors and shared-room mirrors, building, site, installation), computed once per request.
  Rows of a registered camera outside it are excluded in SQL; a camera no longer registered is decided on its own id
  (`rbac.authorize`); a home-platform camera (`camera.*`, `resource_type ha_entity`) has no camera scope - its rows follow the
  installation grant (the rule of the live route for those cameras). Group playback rows (installation-scoped) are expanded per member
  camera and each member is checked. The place choices list only places that hold a camera the reader reaches.
* Names: people by their display name, cameras by their name and place; no entity id is shown when a name exists; refusal reason
  codes and permission names stay out of the screen and the PDF (a refusal says in words what was asked: live, recordings, export);
  the CSV keeps them in their own columns for an administrator's spreadsheet.
* The audit rows of the report hold ids and counts only. `Cache-Control: private, no-store` on the CSV and the PDF.

## 3. The audit rows read

| Row | Written by | Used for |
|---|---|---|
| `video.live.start` {session, stream} | routers/media.py `_live_relay` | a session with no stop row (running / unclosed) |
| `video.live.stop` {session, seconds, bytes_down, reason} | routers/media.py | a live session: [stop - seconds, stop]; `access_lost` / `upstream_failure` shown |
| `video.playback.start` {session, start_at} / `.seek` / `.stop` | routers/playback.py | a playback session, its first recording position, the number of seeks |
| `video.playback.group` {group, cameras, missing, start_at} / `.group.seek` / `.group.stop` | routers/playback_groups.py | one playback session per member camera that played |
| `video.export.create` {job, from, to} / `.download` / `.delete` / `.cancel` | routers/exports.py, services/rbac_admin.py | the export lines and counts |
| `video.live` / `video.playback` / `video.export`, decision `denied` | rbac.require, the remote live cap | the refusal lines and counts |

Time: every instant inside is UTC epoch seconds; the period's edges are 00:00 local of the first day and 24:00 local of the last day,
each converted by the zone's rules (`services/timeutil.local_day_bounds`). The period is half-open: a session that ended exactly at
00:00 of the first day belongs to the day before only. A session crossing an edge is listed with its real start and end; only its
time inside the period is counted. One person's time on one camera is the union of their sessions there (two tabs
on the same camera count once); a camera's time is the sum over people; the totals are the sum over people.

## 4. What changed

Backend (`smplwise_vms/backend/smplwise/`)
* `services/viewing_report.py` - the period, the filters, `Reach`, the names and places, the statements, the pairing, the union and the
  summary; the server texts (`register("viewing", ...)`, Hebrew and English).
* `services/viewing_report_doc.py` - the CSV cells, the PDF's HTML and the fallback engine's lines, the digest, the file names.
* `services/viewing_report_pdf.py`, `services/viewing_report_engine.py` - the render child, a copy of the building report's. One
  difference in the fpdf2 fallback: the English report still prints Hebrew names, so its fallback font is the Hebrew subset and every
  name / place is a bidi isolate put in drawing order before it is drawn (the approach of SITE-HANDOVER-2640's engine; the building
  report's fallback has the same Latin-only fallback font that printed missing glyphs here before the fix - not checked or changed
  here, a note for its owner).
* `routers/viewing_report.py` - the three routes; mounted after `insights` in `routers/__init__.py`.
* `wire/viewing_report.py` - the response models (the CSV and the PDF in `NO_JSON`); `scripts/gen_wire_types.py` family
  `ViewingReport` -> `frontend/src/api/generated/wire-viewing-report.ts`.
* `contracts/API_INVENTORY.md` regenerated (3 routes).

Frontend (`frontend/src/`)
* `screens/system-viewing-report.ts` (the screen), `api/viewing-report.ts` (calls and pure helpers), `api/viewing-report-demo.ts`
  (the demo answer, loaded on demand), `i18n/viewing-report.ts` + `i18n/lang/en/i18n/viewing-report.ts` (moved by
  `scripts/i18n-split-langs.mjs`; `i18n/lang/en.ts` regenerated - the train re-runs the script).
* Shell: the route `#/system/audit/viewing` (before `#/system/audit`; the audit tab stays lit and its `audit.read` gate covers it), the
  lazy screen, a settings search row, the "דוח צפייה" button in the audit log's header (API mode).
* `scripts/design_ratchet_scroll_allow.json`: one reviewed entry, kind `strip-x` - the kind chips' strip on a phone (`.kinds`: one line,
  a longer language slides sideways inside it; the screen itself never scrolls). The scroll-container count stays at its baseline.
* `docs/i18n/EN_RATCHET.json`: kept-on-purpose Hebrew 873 -> 874 (`--allow-raise`): the settings search row's Hebrew words (the
  search matches what the user types in Hebrew; its English words are in `keywordsEn`). Same reason as SITE-HANDOVER-2640's raise; when
  both rows meet in the train the count is re-run, not added by hand.

## 5. Tests and checks (this PC, `2d186436f` + this branch)

All run on this PC, under the load of other agents (a shared limiter of two heavy jobs), on the branch head.

| Check | Result |
|---|---|
| `tests/test_viewing_report_2640.py` (venv, fpdf2 on `PYTHONPATH`) | **33 passed**, 0 skipped (446 s under load) |
| Structural backend tests: `test_router_sql_ratchet_2620`, `test_singletons_registered`, `test_wire_ratchet_2480`, `test_routers_table_2440`, `test_i18n_errors_en_2520`, `test_rbac_camera_scope`, `test_error_contract_inventory_2490`, `test_request_strict_f123_2520`, `test_sql_boundary_report` | **100 passed** (before the last edits of the PDF fallback text; those touch no route, table or wire model) |
| Year of rows (`test_a_year_of_rows_is_read_within_a_bound`, `SW_PERF=1`: year < 4 s, week < 2 s) | passed; the year's report ~1.4-2.2 s and an old week ~0.5 s under load, after one warm-up request (the first request of a test process pays a fixed ~7 s that is not the report's) |
| `scripts/gen_wire_types.py --check` | exit 0 |
| `scripts/api_inventory.py --check` | exit 0, 2005 routes |
| `scripts/error_contract_inventory.py --check` / `request_strict_ratchet.py --check` | hold at 0 / 144 |
| `scripts/wire_ratchet.py` | 897 = baseline |
| `scripts/design_ratchet.py` | no count above its baseline (scroll-container 13, with the `strip-x` entry) |
| `scripts/i18n_backend_errors.py --missing` | 0 without English |
| `node scripts/i18n_missing_keys.mjs --ratchet` | kept 874 (the raise above), no viewing key missing |
| `frontend: node scripts/unused-exports.mjs --enforce` | OK (46 / 52 = baseline) |
| `npx tsc --noEmit -p tsconfig.json` / `tsconfig.tests.json` / `tsconfig.scripts.json` | exit 0 / exit 0 / exit 0 |
| `py -3.12 -m ruff check` on the 7 new backend files | all checks passed (3 unused test variables removed first; those 3 tests re-run: 3 passed) |
| ESLint on the 9 changed source files | 0 errors, 0 warnings (the two spec files are outside the lint config) |
| `npx vite build` | exit 0 |
| Unit (`playwright.unit.config.ts`): `unit-viewing-report-2640`, `unit-nav-labels-2436`, `unit-i18n-lang-packs-2443`, `unit-i18n-en-ratchet-2490` | **32 passed** |
| Evidence `tests/evidence-viewing-report-2640.spec.ts` (`SW_BASE_URL=http://127.0.0.1:4396/`, desktop + mobile, 2 workers) | **13 passed, 1 skipped** (the audit-log way in runs on desktop only, by design) |
| impeccable detector on `system-viewing-report.ts`, `system-audit.ts` | no findings |
| Fit measured by hand in the browser (demo mode, which also shows the "demo data" line) | 1366x768: nothing hidden on any tab, range error shown; 375x812: nothing hidden on any tab, Hebrew and English |

Evidence (`docs/evidence/VIEWING-REPORT-2640/`): 22 screenshots - `ready-people`, `ready-cameras`, `ready-lines`,
`filtered-lines`, `range-refused`, `ready-people-en`, `ready-lines-en`, `state-loading`, `state-empty`, `state-error`,
`state-forbidden`, each `-desktop` (1366x768 or 1440x900) and `-mobile` (390x844); `sample-viewing-report-he.pdf` and
`sample-viewing-report-en.pdf` (the fpdf2 fallback engine, invented data).

NOT_RUN here: the WeasyPrint render (not installed on this PC; the fallback engine was rendered and read), the pixel suites, the route-wide backend group (`test_mfa_stepup_gates_2490`, `test_audited_refusals_sa2_04`,
`test_get_routes_read_conn`, `test_wire_routers_*` with `SW_WIRE_STRICT=1`, `test_rbac_matrix`, ...), the runner gate, the lab.
fpdf2 / uharfbuzz were importable only from a scratch path on this PC, not from the venv.

## 6. Known limits

* A live session whose process ended under it (no stop row) and that started before the period is not shown (its start row is
  outside the period; nothing says it overlapped).
* A playback session whose start row is more than one day before the period is counted from that day's edge, and one whose rows
  are all older than that and that never stopped is not shown.
* An expired playback session (the idle lease) writes no stop row today; the report ends it at its last row ("סיום משוער"). A
  follow-up could write `video.playback.stop` with `reason: expired` from the janitor; the report already pairs such a row.
* A report of an old period reads the stop rows from the period's start to now (a session may end long after it starts); on a year of a
  busy site this stays within the bound measured in section 5.
* Monthly delivery of the report (e-mail / WhatsApp) is not part of this row (the building report's delivery could carry it later).
* The audit log's "דוח צפייה" button is in the API mode only (the demo audit log's look and its pixel baseline are unchanged); the demo
  reaches the report through the settings search or the address.

## 7. State

REVIEW. Not merged; NOT_RUN on the runner and in the lab. The acceptance test `AT-VIEWING-REPORT-2640-1` is NOT_RUN as a catalog record.
