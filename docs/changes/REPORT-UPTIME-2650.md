# REPORT-UPTIME-2650 - the monthly report counts a recorder's outage for its cameras

Branch `pilot/REPORT-UPTIME-2650` from `release/2641-all` (`b7f874d92`). Not merged. No migration, no new setting, no new screen.
It should be installed before 1 January, when the December reports go out.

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

## 3. Checks

| Check | Where | Result |
|---|---|---|
| `test_report_uptime_2650.py` before the change (17 tests) | PC | 17 failed. The case of the fault was also run by itself: 12 of 12 cameras at 100 % |
| the same file after it | PC, then runner | first 2 failed, then 1: three mistakes in the tests themselves (a column name, the escaped apostrophe in the PDF's HTML, an UPDATE of a policy row that did not exist yet); the product code was not touched for them. Final run: in the next row |
| backend, 20 files (this row, the monthly report, the building report, the recording proof, `recorder_down_2641`, the delivery, the PDF child), `SW_WIRE_STRICT=1` | runner | 1407 passed |
| `test_monthly_report_email_2650.py`, `test_monthly_report_review_2650.py` | PC | 27 passed, 1 skipped; 70 passed, 3 skipped (no fpdf2 / poppler on the PC) |
| wire types, design and response-model ratchets, ruff | runner | no difference; no count above the baseline; all checks passed |
| tsc (app, tests), eslint, build, bundle budget | runner | exit 0 |
| English catalogue ratchet (`scripts/i18n_missing_keys.mjs --ratchet`) | PC | exit 0, hard-coded 0, nothing to commit |
| unit: insights, i18n, rows, delivery, menu labels | runner | 142 passed, 4 skipped (picture tests) |
| `evidence-insights.spec.ts`, `evidence-insights-polish-2331.spec.ts`; desktop, tablet, phone | runner | 117 passed, 12 skipped (picture tests) |
| the PDF by the product's own path, both engines, Hebrew and English | runner | 4 files rendered and looked at |

Pictures (invented data), all looked at: `docs/evidence/REPORT-UPTIME-2650/` - the preview on three widths in both languages, the PDF page and
the fallback PDF.

One existing test changed its numbers: `test_the_availability_section_counts_the_offline_alerts_clipped_to_the_month` has a recorder that was
down for half an hour, and its two cameras now lose that half hour too.

NOT_RUN: a release gate on this branch, a real site's data, the add-on, a real mailbox.

## 4. Limits

- Measured from alerts. Time runs from the alert, so the first minutes of every outage (the waiting time) are not in the numbers; the note
  says so. Counting from the first silence would need the start of the silence to be stored, which it is not.
- The waiting times in the note are the ones set when the report is made, not those of every day of the month.
- A camera counts with the recorder it belongs to now. A camera moved to another recorder during the month takes the new one's outages.
- Versions before 2.64.1 also announced short silences of working recorders (2-4 minutes). Such rows are in the December numbers as minutes.
- "Lowest availability" lists eight devices, as before. A recorder with 16 cameras that was down fills it with its own cameras.

## 5. Open questions (the recommendation first; it is what was built)

1. **Quiet notices of versions before 2.64.1 (December has both kinds).** (a) count them for the cameras: the report never claims 100 % for a
   time nobody checked. (b) leave them out: kinder numbers for December, not proven.
2. **Eight cameras of one recorder in "Lowest availability".** (a) leave it as it is for December. (b) later: one line per recorder ("16 cameras
   of recorder B") and the list for cameras with faults of their own.

## 6. Found on the way, not changed

- "Camera faults", the section beside this one (`building_report.cameras`), reads `camera.*` and `recorder.*` only. An outage of the first
  recorder told by `nvr.offline` is missing there. With 2.64.1 the recorder is announced by `recorder.unreachable`, so this concerns December.
  Adding the source alone would list the fault twice for a month with the double rows; it needs the same merging.
- The preview's sentence for a month without a fault says "the whole month" also when the measurement began later; the PDF tells the two
  apart (`up_all_full_from`). The line above it does give the date.

## 7. For the lead

Registry, `management/tasks.json`: `REPORT-UPTIME-2650` - "Monthly report: a recorder's outage counts for its cameras; nvr.offline and
superseded rows are one outage; the note names the waiting times that are set". `management/test_catalog.json`:
`smplwise_vms/backend/tests/test_report_uptime_2650.py` (17 tests) and `frontend/tests/evidence-insights.spec.ts` (one test added).

Changelog, Hebrew: "בדוח המבנה החודשי: כשמקליט לא היה זמין, גם המצלמות שלו נספרות כלא זמינות (עד עכשיו הן הופיעו עם 100%). ההפסקה עצמה נספרת פעם אחת, וההערה מתחת לטבלה מציינת
את זמני ההמתנה שמוגדרים באתר." English: "Monthly building report: while a recorder was unavailable its cameras count as unavailable too (until now they were shown at
100%). The outage itself is counted once, and the note under the table gives the waiting times set at the site."
