# REPORT-UPTIME-2650 - the monthly report counts a recorder's outage for its cameras

Branch `pilot/REPORT-UPTIME-2650` from `release/2641-all` (`b7f874d92`). Not merged. No migration, no new user setting (one internal marker
row in `settings`, written once at start-up, never exported or restored: sections 2.2 and 2.3), no new screen.
It should be installed before 1 January, when the December reports go out.

## State and next step (15.12, code complete, proven on the runner)

**Stands, pushed:** sections 1-2 (a recorder's outage counts for its cameras), 2.1 (the faults section reads the same outages; "the whole
month" only when it was measured), 2.2 (the independent review of 15.12: R1-2, the camera-only line with the recorder alerts off; R1-1, the
lead's decision, quiet notices and short silences of before 2.64.1 stay on the recorder's row, with the marker of the upgrade) and 2.3 (the
review of that delta: F1, F2a, F3, F4 fixed; F2b kept and said in the release note). R1-3 is one line in section 4; R1-4 to R1-6, F5 and F6
are listed there as later rows.

The fixes of 2.3 (code commit `91f31f4cb`), runner, `slotb.sh`, own worktree, since removed:

| What was run (15.12, after the review of the delta) | Result |
|---|---|
| red, backend: `test_report_uptime_2650.py` (54) on the code before (`dba3573f9`) | 13 failed (the 13 new tests: restore x2, F2a x2, F3 x3, F4 x6), 41 passed |
| red, browser: the new F4 test on a build of the preview before the fix (`dba3573f9`'s `report-preview.ts`), desktop, tablet, phone | 3 failed of 3, each at the line written for it (the line stood beside "Outages 1": count 1, expected 0) |
| backend, the 22 files of this row (as below), `SW_WIRE_STRICT=1` | 1461 passed |
| backend, the 12 backup and restore files (`test_backup*.py`, `test_secfix_restore_*_2520.py`, `test_secfix_daily_backup_2520.py`, `test_harden271_backup_keys.py`, `test_bkpfix_295.py`, `test_core_reliability_2540_backup.py`, `test_safe2_backup_cards.py`) | 136 passed |
| wire types, design and response-model ratchets, ruff | no difference; no count above the baseline (892 = 892); all checks passed |
| tsc (app, tests), eslint `src`, English catalogue ratchet, build, bundle budget | exit 0 each |
| unit: insights, i18n, rows, delivery, menu labels | 142 passed, 4 skipped (picture tests) |
| `evidence-insights.spec.ts` + `evidence-insights-polish-2331.spec.ts` on the new build; desktop, tablet, phone | 129 passed, 12 skipped (picture tests) |
| the PDF of invented data (same two cases as below), both engines, both languages | 6 PDFs, 10 pages, same numbers as before (no case has a quiet `nvr.offline` row or a short outage alone); two pages looked at again |

PC first: the 13 new tests red on the code before (each at the assertion it was written for); after the fix the tests of sections 5 and 6, 19
passed. The earlier proof of 2.2 (code commit `48f2a1d9e`):

| What was run (15.12, runner, `slotb.sh`, own worktree, since removed) | Result |
|---|---|
| red, backend: `test_report_uptime_2650.py` (41) and `test_routers_table_2440.py::test_after_migrate_order` on the code before (`777e79a1e`) | 19 failed (the 17 new tests, the extended test that compares the preview's words, the start-up order), 23 passed (the older ones) |
| red, browser: the two new tests of `evidence-insights.spec.ts` on the released UI build (2.64.1), desktop, tablet, phone | 6 failed of 6 |
| backend, 22 files (the 20 of this row + `test_routers_table_2440.py`, `test_onboarding_2530.py`), `SW_WIRE_STRICT=1` | 1448 passed |
| wire types, design and response-model ratchets, ruff | no difference; no count above the baseline (892 = 892); all checks passed |
| tsc (app, tests), eslint `src`, English catalogue ratchet, build, bundle budget | exit 0 each; ratchet: hard-coded 0 -> 0, nothing to commit; the build of the two preview additions of 2.1 and of 2.2 passed |
| unit: insights, i18n, rows, delivery, menu labels | 142 passed, 4 skipped (picture tests) |
| `evidence-insights.spec.ts` + `evidence-insights-polish-2331.spec.ts` on the new build; desktop, tablet, phone | 126 passed, 12 skipped (picture tests) |
| the PDF of invented data by the product's own path (`building_report.build` -> `building_report_pdf.render`), Hebrew and English: rows of before the upgrade (main engine and fallback), recorder alerts off (main engine) | 6 PDFs, 10 pages, every page looked at: the note line, the cameras spared, the recorder rows kept, the camera-only line |

PC, before the runner: the new tests red on the code before (first failure `KeyError: 'up_all_full_cameras'`, stopped there with `-x`); after the
code, the new tests 22 passed and 1 failed - a mistake in the test (two minutes of a month round to 100 % and are not in "lowest"; the test now
reads the total), product code not touched for it. The runner run above is the final one.

**NOT_RUN:** a release gate on this branch, a real site's data or a real upgrade (the marker was tested with synthetic safety copies and settings),
a restore on a real installation (tested with archives the product's own `backup.create` wrote in a scratch data folder), a walk 2.65 -> older
-> 2.65 (the marker stays: `mark_upgrade` returns when a readable one is there, tested), the add-on, a real mailbox or WhatsApp message, `eslint` of the spec file (the eslint config ignores `tests/`), pixel baselines (none of this
row's pictures is a baseline; the picture tests are skipped in these lanes).

**Next step:** the lead merges it into the version before 1 January (2.65, or alone as 2.64.2). Nothing of this row is left on the runner.

## 1. The fault

"Camera and recorder availability" in the monthly building report read two alerts: `camera.offline` and `recorder.unreachable`. A recorder
that is down has ONE alert and its cameras have none (one alert per fault, on purpose), so its cameras stood at 100 % while nobody could see
or record them. Reproduced on the code of 2.64.1 with three recorders of four cameras, one of them down for two days: 12 of 12 cameras at
100 %, average 100 %, although the same section listed that recorder at 93.33 %. With the fix: 8 of 12, average 97.78 %, one outage.

Two more faults in the same numbers:
- the first recorder's outage that was told by `nvr.offline` was not counted at all. 2.64.1 closes the double row of an older version as
  superseded at the upgrade; when the row that stayed was the `nvr.offline` one, the outage ended in the report at the minute of the upgrade;
- the note under the table said "two minutes by default" for everything. A recorder is announced after `offline_after_min` (5 by default).

## 2. What changed (`services/building_report_extra.py`, `uptime`)

- **A camera's lost time** = its own outages and its recorder's, merged: a minute is lost once. It is clipped to the days since the camera
  was added, as before.
- **The count of outages** counts faults. A recorder's outage is one, whatever the number of its cameras. The column "Outages" of one
  camera's row says how often that camera was not available, so a recorder's outage is in it.
- **The first recorder:** the rows of `nvr.offline` and `recorder.unreachable` are one recorder's outages, merged. Told by either, by both,
  or with one of them closed at the upgrade, it is one outage from its first alert to its last end. Both directions of the upgrade are tested,
  and once with the real closing (`recorder_health.one_alert`).
- **An outage that takes nothing from the cameras:** the quiet notice of 2.64.1 "does not answer queries, but its live video was checked and
  works". The recorder's own row still shows it. Only that checked sentence counts. A quiet notice of an older version has no check behind it
  (RECORDER-DOWN-2641, section 2), so it counts.
- **The note** names the waiting times that are set now: the camera alert's own delay, and for a recorder the longer of `offline_after_min`
  and its alert's delay (they run side by side). It also says that time runs from the alert, and that a recorder's outage is its cameras' too. With
  the recorder alerts off it says that their outages may be missing, for their cameras as well.
- **The same numbers everywhere.** One data set feeds the PDF, the fallback PDF, the preview, the e-mail and the WhatsApp text. The fallback
  PDF now gives the down time of each line too, as the main one does. The preview gets the waiting times in `wait_min`, and a test compares
  its words with the PDF's in both languages.
- The PDF's figure "Down time" is the sum over all cameras. It now says so ("Down time, all cameras together"): eight hours of one recorder
  with 16 cameras are 128 camera hours.

### 2.1 Added after the first review (the lead's request: they affect the December report too)

- **"Camera and recording health", the faults section** (`building_report.cameras`), read `camera.*` and `recorder.*` rows one by one. An outage
  of the first recorder told by `nvr.offline` was missing: with nothing else in the month the report said "There were no camera or recorder
  faults this month". One whose named row the upgrade closed ended at that minute. Both sections now read the disconnection alerts through
  one function (`building_report_extra.disconnections`), so an outage is counted once in each, with the same minutes. Every other alert of
  a camera or a recorder (a disk, a clock, a picture) is counted as before. Two recorders that are down at the same time are two faults.
- **The preview said "the whole month"** also when the notifications reach back only to a part of it. It now has the PDF's two sentences,
  and writes the day the measurement began as the PDF does (12.09.2026; it was day, month and hour). The test that compares the two packs covers
  these sentences too.

### 2.2 Added after the independent review of 15.12 (`private/review/REVIEW_REPORT_ROWS_2026-12-15.md`, row 1)

- **R1-2, the recorder alerts off.** There is no recorder row then (by design), so "Every camera and recorder was available for the whole month"
  stood two lines above the note that says the recorders' outages may be missing. With `wait_min.recorder` None the line now speaks of the
  cameras only ("Every camera was available for the whole month." / "... since the measurement began, {d}."), the same switch `up_note` makes:
  `all_up_text` (PDF), the fallback PDF, which now prints that line as the main PDF does (it had no such line), and the preview
  (`upAllFullCameras`, `upAllFullCamerasFrom`). The e-mail and the WhatsApp summary say "camera availability" only, as before; a test holds it.
- **R1-1, rows of the versions before 2.64.1 (the lead's decision of 15.12: the kinder reading).** A recorder's row (`recorder.unreachable` or the
  first recorder's `nvr.offline`) that BEGAN before the site ran the recorder alerts of 2.64.1 and is a quiet notice (severity `info`: those
  versions took the video to play, and nobody checked it) or a silence shorter than 5 minutes (`OLD_SHORT_S`; they announced silences of two to
  four minutes of recorders that worked) takes nothing from the cameras. The recorder's own row, the faults section and the count "Outages" keep
  it, as before this row. A row is judged by its start: a quiet notice that began before the upgrade and lasted past it is left out whole; one
  that rose above `info` later counts (its severity never goes down). In a month in which such a row was left out, one note line under the
  table says so, with the day of the upgrade: "Before the system update on 15.09.2026, information notices about recorders and recorder breaks
  shorter than 5 minutes were counted for the recorder only, not for its cameras." (PDF, fallback, preview: `old_note`, `upOldNote`). The
  model carries `spared` (how many such rows touched the cameras' recorders in the month) and `upgrade_at`.
- **When the site was upgraded.** The database keeps no reliable record of it: the settings have no time (`app.version` is a bare value),
  `update_runs` knows only the updates started inside Arx, 2.64.1 added no migration (so no `schema_migrations.applied_at`), and no audit row
  is written at a start. So a marker is stored once at start-up (`report.uptime.upgrade` = `{at, version, how}`, never overwritten), by
  `startup_steps.mark_uptime_rules`, which runs BEFORE `record_version` while `app.version` still names the previous start's version
  (`building_report_extra.mark_upgrade`):
  - previous version older than 2.64.1, or none stored: this start is the moment (`how: start`) - exact for a site that goes from 2.64.0 or
    older straight to this version;
  - previous version 2.64.1 or newer (the site ran 2.64.1 before this version, which brings the marker): the latest pre-upgrade safety copy
    of an upgrade into 2.64.1 or newer (`backup.pre_upgrade` writes it at the first start of a new version with the note
    "before upgrade <old> -> <new>", and keeps five; `how: backup`), else the recording proof's first check under 2.64.1
    (`recording_proof.first_check`, only while the proof is on; `how: proof`), else this start. A later moment errs on the kind side: a short
    silence told by 2.64.1 in between is taken for an old one (2.64.1's own quiet notices say "the video plays" and are left out anyway).
  - A developer / test backend (`SW_DEV_USER`) writes no marker, and without a marker nothing is spared (every row counts, as on 14.12).

### 2.3 Fixed after the independent review of the delta (`private/review/REVIEW_REPORT_UPTIME_DELTA_2026-12-15.md`)

- **F1, a restore removed or replaced the marker.** It was an ordinary setting, so it travelled in every archive, and a restore in `replace`
  mode deleted it (an archive of before the marker) or wrote the archive's (another installation's). A restore does not restart the backend,
  so nothing marked it again before the next report. The marker is now on `backup.SETTINGS_KEEP`, beside the daily-copy state: runtime
  knowledge of THIS installation, never exported, never restored (the notifications it speaks of are in no archive either). An add-on backup
  that brings the whole database back brings its marker and its notifications together, as before.
- **F2a, a quiet row was spared whoever made it quiet.** The versions before 2.64.1 lowered only `recorder.unreachable` to `info`. Now only a
  quiet row of `recorder.unreachable` is left out for being quiet; a row of the first recorder's `nvr.offline` is left out only when it is
  shorter than 5 minutes (an `info` row of it exists only where that alert's severity was set to info, and then it is every real outage).
  While the `recorder.unreachable` alert's own severity is set to `info` (its policy now, else the catalogue's default), every row of it is
  quiet, the real outages too: none is left out for being quiet, the short ones still are (`_quiet_was_lowered`).
- **F3, a marker that cannot be read was never repaired.** `mark_upgrade` now writes again a marker that `upgrade_at` cannot read, once, by
  the same rules (a hand-edited row; F1 closes the restore path).
- **F4, "every camera and recorder was available" beside "Outages 1".** Two minutes of a month round to 100.00 %, so a short outage left the
  line of a month without an outage standing beside the count of one outage (and beside the old-rows note). The line is now decided by the
  count of outages, an open one included (`all_up`): PDF, fallback PDF and preview.
- **F2b, a long quiet notice of an old version with no evidence (kept, the lead's decision of 15.12, recommendation (a)).** In 2.62-2.64.0 a
  recorder whose video nobody had watched lately ("video unknown") was told with a quiet notice also when it was really down. Begun before
  the upgrade, such a row takes nothing from the cameras, whatever its length. The release note says so.

## 3. Checks

| Check | Where | Result |
|---|---|---|
| `test_report_uptime_2650.py` before the change (17 tests) | PC | 17 failed. The case of the fault was also run by itself: 12 of 12 cameras at 100 % |
| the same file after it | PC, then runner | first 2 failed, then 1: three mistakes in the tests themselves (a column name, the escaped apostrophe in the PDF's HTML, an UPDATE of a policy row that did not exist yet); the product code was not touched for them. Final run: in the next row |
| backend, 20 files (this row, the monthly report, the building report, the recording proof, `recorder_down_2641`, the delivery, the PDF child), `SW_WIRE_STRICT=1` | runner | 1407 passed |
| `test_monthly_report_email_2650.py`, `test_monthly_report_review_2650.py` | PC | 27 passed, 1 skipped; 70 passed, 3 skipped (no fpdf2 / PyMuPDF on the PC) |
| wire types, design and response-model ratchets, ruff | runner | no difference; no count above the baseline; all checks passed |
| tsc (app, tests), eslint, build, bundle budget | runner | exit 0 |
| English catalogue ratchet (`scripts/i18n_missing_keys.mjs --ratchet`) | PC | exit 0, hard-coded 0, nothing to commit |
| unit: insights, i18n, rows, delivery, menu labels | runner | 142 passed, 4 skipped (picture tests) |
| `evidence-insights.spec.ts`, `evidence-insights-polish-2331.spec.ts`; desktop, tablet, phone | runner | 117 passed, 12 skipped (picture tests) |
| the PDF by the product's own path, both engines, Hebrew and English | runner | 4 files rendered and looked at |

Pictures (invented data), all looked at: `docs/evidence/REPORT-UPTIME-2650/` - the preview on three widths in both languages, the PDF page and
the fallback PDF. Added on 15.12 (section 2.2): `preview-{desktop,tablet,mobile}-old-rows-{he,en}.png` (the note line in the preview),
`pdf-old-rows-*.png` and `pdf-fallback-old-rows-*.png` (the cameras spared, the recorders' rows kept, the note line; both engines),
`pdf-recorder-alerts-off-*.png` (the camera-only line). The checks of 15.12 are in the table at the top of this note.

One existing test changed its numbers: `test_the_availability_section_counts_the_offline_alerts_clipped_to_the_month` has a recorder that was
down for half an hour, and its two cameras now lose that half hour too.

NOT_RUN: a release gate on this branch, a real site's data, the add-on, a real mailbox.

## 4. Limits

- Measured from alerts. Time runs from the alert, so the first minutes of every outage (the waiting time) are not in the numbers; the note
  says so. Counting from the first silence would need the start of the silence to be stored, which it is not.
- The waiting times in the note are the ones set when the report is made, not those of every day of the month.
- A camera counts with the recorder it belongs to now. A camera moved to another recorder during the month takes the new one's outages.
- Versions before 2.64.1 also announced short silences of working recorders (2-4 minutes) and quiet notices nobody checked. Begun before the
  upgrade, such rows stay on the recorder's row and are left out for the cameras (sections 2.2, 2.3); after it they count. A site that goes back to
  a version older than 2.64.1 after the marker was stored writes old rows after it: they count for the cameras (strict, never flattering).
- A quiet notice of an old version is left out whatever its length, also where the recorder was really down and nobody had watched its video
  (review F2b, kept by the lead's decision; the release note says so). The note line names both kinds (quiet notices and short breaks) even in a
  month in which only one kind was left out.
- An outage that began as a quiet notice and turned real (the video failed later) counts for the cameras from its first minute: the row keeps
  one severity and one text, so the report cannot split it (review R1-3). Conservative, never flattering; a fix needs the moment of the
  escalation stored on the row.
- "Lowest availability" lists eight devices, as before. A recorder with 16 cameras that was down fills it with its own cameras.
- Later rows, not in this one (review R1-4 to R1-6): (R1-4) with the recorder alerts off, the first recorder's `nvr.offline` outage still
  counts for its cameras but no recorder row is printed to say whose outage it was; (R1-5) the note's recorder waiting time reads the policy of
  `recorder.unreachable` only, not `nvr.offline`'s own delay; (R1-6) a camera moved to another recorder in mid-month takes the new recorder's
  whole month (above).
- Later rows from the review of the delta: (F5) the note's date is the UTC day (as "measured from" is): an upgrade between midnight and 02:00 /
  03:00 Israel time is printed as the day before, in the PDF, the fallback and the preview alike; for a site that already ran 2.64.1 and has
  neither its pre-upgrade copy nor the recording proof the date is the first start of this version (question 3). (F6) the note line can show
  in a month in which it changed no number: a left-out row inside a counted outage of the same recorder, or before a camera was added, still
  counts in `spared` (the sentence stays true).

## 5. Open questions (the recommendation first; it is what was built)

1. **Quiet notices of versions before 2.64.1 (December has both kinds).** Decided by the lead on 15.12: (b) leave them out for the cameras, with
   the short silences, from the moment of the upgrade; one note line says so. Built (section 2.2).
2. **Eight cameras of one recorder in "Lowest availability".** (a) leave it as it is for December. (b) later: one line per recorder ("16 cameras
   of recorder B") and the list for cameras with faults of their own.
3. **The moment of the upgrade for a site that already runs 2.64.1** (the lab, any site upgraded before this version). (a) as built: its
   pre-upgrade safety copy, else the recording proof's first check, else the first start of this version - a later moment only spares a few
   short 2.64.1 rows more. (b) always the first start of this version: simpler, less exact.
4. **The section's title "Camera and recorder availability" while the recorder alerts are off.** (a) keep it: the note under the table says
   the recorders are not measured. (b) a camera-only title in that case (two more catalogue lines, the PDF, the preview and the contents page).
5. **A long quiet notice of an old version ("video unknown") that was a real outage (review F2b).** Decided by the lead on 15.12: (a) keep it
   left out for the cameras and say so in the release note (built, section 2.3). (b) leave out a quiet row only up to a length, for example
   one hour (one line in `_spared`; the note's sentence changes in four places).

## 6. Found on the way, not changed

- `nvr.storage` (a disk fault from the first recorder's own events) is not in the faults section, which reads `camera.*` and `recorder.*`.
  `recorder.disk`, from the health monitor, can describe the same fault, so adding it needs a rule that counts the two once.
- The faults section has no "measured from" line. It reads the same notifications, which are deleted `retention_days` (30 by default) after they
  ended, so faults of the first day of a 31-day month can be missing from a report made on the 1st.

### Decided, a row of its own later

A reader of the building report from whom a camera is denied still gets the **recording section** of the report (screen, PDF, monthly e-mail) and
`GET /recording-proof`, `/recording-proof/month` with that camera's name, gaps and days. REPORTS-ACCESS-2660 closed this for the recording
certificates only (one signed document about every camera: refused, 403 `camera_denied`). The recommendation, accepted by the lead on 14.12: the
same rule for the rest; the building report leaves the section out with the reason "no permission", which it already knows how to say. Not built
here: other rows own those files.

## 7. For the lead

Registry, `management/tasks.json`: `REPORT-UPTIME-2650` - "Monthly report: a recorder's outage counts for its cameras; nvr.offline and
superseded rows are one outage; the note names the waiting times that are set; quiet notices and short silences of before 2.64.1 stay on the
recorder's row; camera-only line with the recorder alerts off". `management/test_catalog.json`:
`smplwise_vms/backend/tests/test_report_uptime_2650.py` (54 tests), `frontend/tests/evidence-insights.spec.ts` (five tests added by this
row), `smplwise_vms/backend/tests/test_routers_table_2440.py` (the start-up order now names `mark_uptime_rules`).

Changelog, Hebrew: "בדוח המבנה החודשי: כשמקליט לא היה זמין, גם המצלמות שלו נספרות כלא זמינות (עד עכשיו הן הופיעו עם 100%). ההפסקה עצמה
נספרת פעם אחת, וההערה מתחת לטבלה מציינת את זמני ההמתנה שמוגדרים באתר. התראות מידע על מקליט שלא עונה והפסקות מקליט של פחות מ־5 דקות שהתחילו
לפני שהאתר עבר לגרסה 2.64.1 ומעלה לא נספרות למצלמות (הן נשארות בשורת המקליט). לכן בדוח של דצמבר ההתראות השקטות הישנות לא מורידות את זמינות
המצלמות, ושורה בדוח אומרת זאת. זה כולל התראות שקטות של גרסאות קודמות על מקליט שאיש לא צפה בווידאו שלו לאחרונה, גם אם המקליט באמת לא עבד
אז. השורה 'כל המצלמות והמקליטים היו זמינים' מופיעה רק בחודש בלי אף הפסקה. כשהתראות הניתוק של המקליטים כבויות, השורה של חודש בלי הפסקות
מדברת על המצלמות בלבד."

English: "Monthly building report: while a recorder was unavailable its cameras count as unavailable too (until now they were shown at 100%).
The outage itself is counted once, and the note under the table gives the waiting times set at the site. Information notices about a recorder
that does not answer, and recorder breaks shorter than 5 minutes, that began before the site moved to version 2.64.1 or later are not counted
for the cameras (they stay on the recorder's row). So in the December report the old quiet notices do not lower the cameras' availability, and
a line in the report says so. This includes the quiet notices that older versions gave for a recorder whose video nobody had watched lately,
even if the recorder was really down at the time. The line 'Every camera and recorder was available' appears only in a month without any
outage. With the recorder disconnection alerts off, the line of a month without an outage speaks of the cameras only."
