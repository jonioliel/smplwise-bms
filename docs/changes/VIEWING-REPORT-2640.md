# VIEWING-REPORT-2640 - camera viewing report (who watched which camera, when, for how long, live or recorded, what was exported)

Branch `pilot/VIEWING-REPORT-2640`, cut from `origin/release/2632-all` at `2d186436f`. Owner ideas page 12.12
(`private/planning/ideas_2026-12-12_HE.html`, card 7 "דוח צפייה במצלמות"; the page was left unanswered, so its recommendation
applies: the card is in the recommended 2.64 set). The row joins the combined 2.64.0 train (owner decision after the Fable review); the
train resolves the merge (section 8) - this branch merges nothing and tags nothing. PC only: no runner, no lab, no device, no Home
Assistant, NVR, go2rtc or WisKey contact - fakes, a mocked backend and the static demo.

**Migration: none.** The report reads `audit_log` through the existing indexes (`idx_audit_action_at (action, at)` from 0216 and
`idx_audit_at`); section 5 has the measurement. The train builder has no migration number to place for this row.

## 1. What the user gets, and where

| Asked | Where |
|---|---|
| A report of who watched which camera, when, for how long, live or recorded, and what was exported | Settings > Audit log > Viewing report (`הגדרות › יומן אודיט › דוח צפייה`, `#/system/audit/viewing`). Ways in: the "דוח צפייה" button in the audit log's header, the settings search ("צפייה", "מי צפה", "viewing report"), the address. `GET /api/v1/reports/viewing` |
| Built from the existing audit records | nothing new is recorded for viewing; the report reads the rows the media routers already write (section 3) |
| Sessions = start/stop pairs, open sessions handled, durations | live: the stop row's length; a running session (in the live registry) counts until now ("בצפייה עכשיו"); a start with no stop row that is no longer running is shown with no length ("ללא רישום סיום", never guessed). Playback: start / seek / stop paired by the session id (a repeated stop row never lengthens a session: the first one ends it); a session the playback registry no longer holds that never stopped (its idle lease expired) ends at its last row ("סיום משוער", a lower bound); a stop whose start row was never read shows "התחלה לא ידועה" and counts no time (no start is invented) |
| Filters: date range in local time by IANA zone, user, camera, area, kind | period: today / 7 days / 30 days / a range of local days (at most 366) in the installation's `time.zone`; a person; a camera (a recorder camera or a home-platform camera); a place (site, building or floor of the map); kinds (live, recordings, exports, refusals - chips, never all off) |
| Totals per user / per camera | three tabs in one card: by person, by camera, every view; 8 rows a page (4 on a phone, 3 while it shows a range of days: the date fields are one more line), no scrolling list; a person's or a camera's row opens its views (the filter is set, the tab switches) |
| CSV export | "CSV" in the header exports the table on screen (`view=users`, `cameras` or every line); UTF-8 with a BOM, every cell quoted, CRLF, the shared formula guard on every cell; times local to the report's zone (named in the header); lengths in seconds next to H:MM:SS; at most 50,000 data rows - more is refused (422 `csv_too_large`, "choose a shorter period or a filter", like `pdf_too_large`) |
| A printable PDF, reusing the PDF engine | "PDF להדפסה": the building report's isolated render child (WeasyPrint, fpdf2 fallback; scrubbed environment, timeout, memory / page / size caps); figures, per person, per camera and the newest 200 lines (the CSV carries all of them), page X / Y, a content digest; Hebrew or English by the reader's interface language |
| Strict authorization | `audit.read` at the installation (system administrators only; everyone else: the audited 403 of `require`, on all three routes); per camera, a camera the reader is denied `audit.read` on (a deny binding on its chain) is left out of the totals, the lists and the filter choices; a place deny hides the home-platform cameras anchored there too, and the denied place is never a choice or a label; a reader with any deny does not see removed cameras; a filter naming a denied camera or place answers exactly like one naming an unknown one (section 2) |
| Retention respected | no row older than `audit.retention_days` is read, even before the janitor pruned it (the playback lookback stops at the same edge); a period that starts earlier says where the report starts |
| Bounded work | every statement reads through `idx_audit_action_at`, stop rows up to a day after the period; a period holding more than 500,000 video audit rows is refused before it is read (422 `period_too_large`, "choose a shorter period"); the screen keeps the last report and says why |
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
  (downloads), refusals (orange when any). On a phone they are one summary line of four (people and cameras are the tabs' counts: one
  rule on the server, `viewing_report.counted` - a person or a camera with a view, an export, a download or a refusal).
* The card: on its top line the three tabs with their counts and the kind chips (live, recordings, exports, refusals, never all off;
  where a language needs it they wrap to a second row - no strip, nothing scrolls, no allow-list entry). The table is one line a row: a name or a place is
  cut at its own reading end (a Hebrew name in English, or a Latin one in Hebrew, keeps its start) with the whole text as its
  tooltip; the camera tab has a place column on a wide screen. On a phone the table keeps three or four short columns (`keep-columns`,
  not the card stack: by person - name, views, time; by camera - name, views, time; every view - when, kind, who · camera, length).
* One quiet foot line beside the pager: only when it applies, where a clamped period starts and "the newest 500 of N" on the
  every-view tab; then the zone, the retention and "viewing this report is logged" (that last part is left out on a phone).
* People: "המערכת" for a row no person acted in (an export cancelled when a permission was taken away), "(הוסר)" after a person who is
  no longer a user (never "active"); such a row opens nothing.
* "Today" is the installation zone's day of the browser's clock, checked every minute: past midnight a rolling period (today / 7 / 30
  days) reads again; the date fields' latest day moves on.
* States: loading, empty (with "clear filter" when a filter is on), error (with "try again"), forbidden; a 422 of the server (a period
  with too many records) keeps the report on screen and says why.

## 2. Privacy and authorization rules (docs/security)

* `audit.read` stays installation-only and system-administrator-only (docs/security/HA_IDENTITY_RBAC_HE.md section 15: "קריאת האודיט
  נשארת `audit.read` בכל ההתקנה (מנהל מערכת בלבד)"). The routes call `require(audit.read, installation)` first: a refusal writes the
  `audit.read` / denied row and answers 403 before anything is read.
* Camera scope inside the report (`services/viewing_report.Reach`): `services/access.camera_scope(audit.read)` - deny-overrides along
  the camera's chain (camera, its anchored floors and shared-room mirrors, building, site, installation), computed once per request.
  A reader without any deny binding (the administrator: `audit.read` at the installation and nothing taken away) sees everything,
  removed cameras included. For a reader with a deny:
  * a registered camera outside the scope is excluded in SQL and again in Python;
  * a camera no longer registered is left out (fail closed: its chain can no longer be checked, and removing a camera must not widen
    what a restricted reader sees - review M1);
  * a home-platform camera (`camera.*`, `resource_type ha_entity`) has no camera scope of its own: it follows the installation grant,
    less a deny on a place it is anchored on (its floor, that floor's building and site - the chain `access._chains` gives a camera
    there); one no longer known to the installation is left out like a removed camera (review M2);
  * a place on which (or above which) a deny lies is never a choice, and no label of a camera the reader sees names it.
  Group playback rows (installation-scoped) are expanded per member camera and each member is checked. The place choices list only
  places that hold a camera the reader reaches.
* No existence oracle (review L8): for a reader with a deny, a filter naming a denied camera or place and one naming an unknown camera
  or place get the same answer - an empty report, the asked id as the filter's name (a denied camera's or place's name is never
  printed) - and the same `audit.read` / `denied` row (`reason not_in_reach`). The unrestricted administrator still gets a 422 for a
  place that does not exist (a typing mistake is worth saying).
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
time inside the period is counted. One person's watching time on one camera is the union of their sessions there across the kinds
(two tabs on the same camera, or live and a recording of it at the same time, count once); the live and the recording columns are each
that kind's own union, so together they may be more than the watching time. A camera's time is the sum over people; the totals are the
sum over people. Rows are read from the period's start (playback: a day earlier, never before the retention edge) to a day after its end
(stop rows of sessions that ended after it).

## 4. What changed

Backend (`smplwise_vms/backend/smplwise/`)
* `services/viewing_report.py` - the period, the filters, `Reach`, the names and places, the statements, the pairing, the union and the
  summary; the server texts (`register("viewing", ...)`, Hebrew and English).
* `services/viewing_report_doc.py` - the CSV cells, the PDF's HTML and the fallback engine's lines, the digest, the file names.
* `services/viewing_report_pdf.py`, `services/viewing_report_engine.py` - the render child, a copy of the building report's. One
  difference in the fpdf2 fallback: the English report still prints Hebrew names, so its fallback fonts are the other bundled subsets
  (Hebrew or Latin, Noto Sans Cyrillic, Noto Sans Arabic - the files the HTML engine loads too) and every name / place is a bidi
  isolate put in drawing order before it is drawn (Hebrew and Arabic runs; the approach of SITE-HANDOVER-2640's engine; the building
  report's fallback has the same Latin-only fallback font that printed missing glyphs here before the fix - not checked or changed
  here, a note for its owner). In the PDF HTML every name and place sits in `<bdi>` with FSI ... PDI, in the tables and in the filter
  line.
* `services/tickets/text_hygiene.py` (shared, minimal) - `csv_cell` also guards a formula starter after leading whitespace, line breaks
  or invisible format characters (zero-width space, BOM, bidi marks): some importers trim before they evaluate (review L11). Its own
  test file gained the cases; one old assertion (`" =1"` kept as text) now expects the apostrophe.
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
* `scripts/design_ratchet_scroll_allow.json`: unchanged (the first version's `strip-x` entry for the phone chips was removed after the
  review: the chips wrap instead, owner rule "no scrolling in control screens").
* `docs/i18n/EN_RATCHET.json`: kept-on-purpose Hebrew 873 -> 874 (`--allow-raise`): the settings search row's Hebrew words (the
  search matches what the user types in Hebrew; its English words are in `keywordsEn`). Same reason as SITE-HANDOVER-2640's raise; when
  both rows meet in the train the count is re-run, not added by hand.

## 5. Tests and checks (this PC, `2d186436f` + this branch)

All run on this PC under the load of other agents (a shared FIFO limiter of two heavy jobs; free memory often under 1 GB), on the
branch head. First version (`4ee8bf934`): the counts are in that commit's copy of this note. After the Fable review fixes:

| Check | Result |
|---|---|
| Branch tests (venv, fpdf2 on `PYTHONPATH`): `test_viewing_report_2640` (39 passed, 1 skipped: the opt-in volume test), `test_tickets_text_hygiene` (35), and the users of the shared CSV guard: `test_tickets_251_security` (7), `test_tickets_tk251r` (49, 1 skipped as before), `test_wiskey_ops_views_2400` (32) | **162 passed, 2 skipped** (588 s) |
| Route-wide backend group with `SW_WIRE_STRICT=1` (NOT_RUN for the first version): `test_mfa_stepup_gates_2490`, `test_audited_refusals_sa2_04`, `test_get_routes_read_conn`, `test_wire_routers_b_2450` / `c_2470` / `d_2470` / `e_2480`, `test_rbac_matrix`, plus `test_rbac_camera_scope`, `test_singletons_registered`, `test_router_sql_ratchet_2620`, `test_wire_ratchet_2480`, `test_i18n_errors_en_2520`, `test_error_contract_inventory_2490`, `test_request_strict_f123_2520`, `test_routers_table_2440`, `test_sql_boundary_report` | **1391 passed, 2 failed** (2160 s): `test_get_routes_read_conn` - the report and its CSV answer 500 `database_busy` while another connection holds the write lock, because each answer writes its own audit row through the short side transaction, which waits for the lock by design. The test keeps such routes in `AUDITS_ON_SUCCESS` (checked without a held lock, still never on the write connection); the three report routes were added there (the PDF one too: it audits on success, and passed only because this fixture's render answers 503 before the audit). Re-run of the allow-list checks and the three report routes: **5 passed** (183 s) |
| Volume (`SW_PERF=1`, `test_a_year_of_a_thousand_sessions_a_day`: 1,000 sessions a day - 900 live, 100 recordings - on 32 cameras by 40 people for a year: 751,900 audit rows, 730,000 of them video rows) | **passed** (second run). The first run measured the year's report at **37.6 s** (364,417 sessions) and a week at **0.81 s** (latest) / **0.82 s** (old), about 51 µs a row under load - a cap of 1,000,000 rows would have let one report run ~50 s, too close to the screen's 60 s read deadline, so the cap became **500,000** (that run failed on the test's own week count: 7,002 is right - the 7,000 sessions that start inside the week and 2 that began up to four minutes before it and overlap it). Second run, heavier load: the year (730,000 video rows) is **refused in 0.82 s** (422 `period_too_large`; the count reads the index only); the largest period under the cap, half a year (363,251 rows, 180,043 sessions), **30.6 s** (about 84 µs a row); the latest week **1.38 s**, an old week **1.93 s** (7,002 sessions each). Bounds asserted: the refusal < 5 s, half a year < 40 s, a week < 3 s. Not measured on a quiet machine or on add-on hardware |
| Year of rows (`test_a_year_of_rows_is_read_within_a_bound`, `SW_PERF=1`) and the soft cap (`test_the_soft_cap_on_the_rows_one_report_reads`) | **passed** in both runs (second run with the volume test: 3 passed, 398 s) |
| `scripts/gen_wire_types.py --check` (after regenerating `wire-viewing-report.ts`) | exit 0 |
| `scripts/api_inventory.py --check` | exit 0, 2005 routes |
| `scripts/error_contract_inventory.py --check` / `request_strict_ratchet.py --check` | hold at 0 legacy 422 sites / 144 tolerant models |
| `scripts/wire_ratchet.py` | 897 = baseline |
| `scripts/design_ratchet.py` | no count above its baseline; scroll-container 13 with no allow-list entry for this row |
| `scripts/i18n_backend_errors.py --missing` | 0 without English (the three new refusal texts included) |
| `node scripts/i18n_missing_keys.mjs` | the `i18n/viewing-report` catalogue: 104 keys, 0 missing, 0 Hebrew in English; totals unchanged (missing 20 elsewhere, kept 874) |
| `py -3.12 -m ruff check` on the changed backend files and tests | all checks passed |
| ESLint on the 6 changed source files | exit 0, no output |
| `npx tsc --noEmit -p tsconfig.json` / `tsconfig.tests.json` / `tsconfig.scripts.json` | exit 0 / exit 0 / exit 0 |
| `npx vite build` | exit 0 |
| Unit (`playwright.unit.config.ts`): `unit-viewing-report-2640` (now also: the people and cameras figures equal the tables), `unit-nav-labels-2436`, `unit-i18n-lang-packs-2443`, `unit-i18n-en-ratchet-2490` | **32 passed** |
| Evidence `tests/evidence-viewing-report-2640.spec.ts` (desktop + mobile, 2 workers; the browser clock pinned to 10.12.2026 14:00 Asia/Jerusalem) | **13 passed, 1 skipped** (the audit-log way in runs on desktop only, by design); now also: the chips take at most two rows and never scroll, "התחלה לא ידועה" / "Start unknown", "המערכת" |
| `frontend: node scripts/unused-exports.mjs --enforce` | OK (46 / 52 = baseline) |
| Private-data scan of the diff (the values of `secrets/lab.env`, IP and MAC patterns; the two sample PDFs) | nothing found |

Evidence (`docs/evidence/VIEWING-REPORT-2640/`): the 22 screenshots re-taken by the evidence spec (the phone chips now wrap; the lines
show an unknown start and a system row); `sample-viewing-report-he.pdf` and `sample-viewing-report-en.pdf` re-rendered with the fpdf2
fallback engine and invented data, now with an unknown start, an export the system cancelled and a person removed since.

NOT_RUN here: the WeasyPrint render (not installed on this PC; the fallback engine was rendered and read), the pixel suites, the runner
gate, the lab. fpdf2 / uharfbuzz were importable only from a scratch path on this PC, not from the venv.

## 6. Known limits

Fixed after the Fable review (were limits or findings of the first version): removed or re-anchored cameras escaping a place deny for a
restricted reader (M1, fail closed); home-platform cameras ignoring a place deny (M2); playback rows up to a day older than the retention
edge (M3); a repeated stop row lengthening a session (L2); live and a recording at once counted twice (L4); the open-ended stop scan of
an old period (M5).

* A live session whose process ended under it (no stop row) and that started before the period is not shown (its start row is
  outside the period; nothing says it overlapped).
* A playback stop whose start row is more than one day before the period (or before the retention edge, or never written) is listed
  with "התחלה לא ידועה" and counts no time - a session longer than a day across the period's start loses its time inside the period.
  One whose rows are all older than that and that never stopped is not shown.
* A session that ends more than a day after the period's end: its stop row is not read, so a live one is listed without an end
  ("ללא רישום סיום") and a playback one ends at its last row read; neither is invented.
* An expired playback session (the idle lease) writes no stop row today; the report ends it at its last row ("סיום משוער"). A
  follow-up could write `video.playback.stop` with `reason: expired` from the janitor; the report already pairs such a row.
* The camera scope is evaluated when the report is read, not when the viewing happened: a camera moved from a denied floor to one the
  reader may see shows its whole history to that reader (inherent to a read-time scope; removed cameras fail closed, see above).
* The soft cap counts the period's video audit rows on the index (the person, camera and place filters are not part of the count: the
  statements read the same index range whatever they filter); a site of about 700 views a day or more reaches 500,000 such rows within a
  year and needs a shorter period (the measure and the reason for the number: section 5).
* The soft cap is a number of rows, not of seconds: on hardware slower than this PC a report near 500,000 rows can come close to the
  screen's 60 s read deadline (measured here: 51-84 µs a row under load). `services/viewing_report.MAX_READ_ROWS` is the one number to
  lower.
* The fpdf2 fallback (used only when WeasyPrint cannot load) prints an Arabic name in the right order but with unjoined letters.
* Monthly delivery of the report (e-mail / WhatsApp) is not part of this row (the building report's delivery could carry it later).
* The audit log's "דוח צפייה" button is in the API mode only (the demo audit log's look and its pixel baseline are unchanged); the demo
  reaches the report through the settings search or the address.

## 7. State

REVIEW. Not merged; NOT_RUN on the runner and in the lab. The acceptance test `AT-VIEWING-REPORT-2640-1` is NOT_RUN as a catalog record.

## 8. Merge notes (for the 2.64.0 train)

A trial merge into `release/2640-all` (`72398d145`, by the reviewer) conflicts in nine files. Resolve them like this; do not add
generated counts by hand:
* By hand: `frontend/src/screens/system-index.ts` - keep the train's rows (SITE-HANDOVER-TABS-2640 rewrote the neighbouring rows of the
  group: `ownTabs`, `alsoTabs`, the row budget under "owner rule 402") and add this row's `sub: true` entry under `audit`; then re-run
  the nav unit test (`unit-nav-labels-2436`).
* Regenerate, never merge: `frontend/src/i18n/lang/en.ts` (`node scripts/i18n-split-langs.mjs`), `contracts/API_INVENTORY.md`
  (`scripts/api_inventory.py`; expect the train's count + 3 routes), `docs/i18n/EN_RATCHET.json` (`node scripts/i18n_missing_keys.mjs
  --ratchet`, `--allow-raise` only for the settings search row's Hebrew words), `PROJECT_BOARD.html`, `management/STATUS.md`,
  `management/TRACEABILITY.md` (`scripts/project_status.py --write`, after taking both sides of `management/requirements.json` and
  `management/test_catalog.json` - each side adds its own rows).
* Re-run anyway (their counts are totals): `scripts/design_ratchet.py` (this row adds no allow-list entry any more) and
  `scripts/wire_ratchet.py`; `scripts/gen_wire_types.py --check`.

## 9. State at 13.12 17:35 (the PC goes offline for a few hours)

* Done: the first version (`4ee8bf934`) and every fix of the Fable review (M1-M6, L1-L14) on `pilot/VIEWING-REPORT-2640`, pushed
  (`7ae5d6dc6` before this section); the checks and their counts in section 5 - all green after the read-connection set was fixed.
* Left: nothing on this branch. For the 2.64.0 train: merge it as section 8 says. NOT_RUN and owned by the train / runner: the
  WeasyPrint render, the pixel suites, the runner gate, the lab, a full re-run of the route-wide group after the `AUDITS_ON_SUCCESS`
  edit (only the touched tests were re-run), the volume test on a quiet machine or add-on hardware.
* Next command (the train's merger, in its worktree of `release/2640-all`): `git merge --no-ff origin/pilot/VIEWING-REPORT-2640`, then
  the steps of section 8; on the runner, the gate as usual.
* Nothing of this row runs on the PC: no dev server, no limiter slot, no background job.
