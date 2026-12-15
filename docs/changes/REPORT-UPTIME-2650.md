# REPORT-UPTIME-2650 - the monthly report counts a recorder's outage for its cameras

Branch `pilot/REPORT-UPTIME-2650` from `release/2641-all` (`b7f874d92`). Not merged. No migration, no new setting, no new screen.
It should be installed before 1 January, when the December reports go out.

## State and next step (15.12, interim: R1-1 and R1-2 of the review are in the code, the runner proof is running)

The runner job `~/work/REPORT-UPTIME-2650-out/jc.sh` (red first, then backend, static, build, unit, browser, the PDF) runs on the pushed head;
its results go into section 3 when it ends. Until then the table below is the state of 14.12.

## State of 14.12 (kept until the 15.12 proof is in)

**Stands, pushed, code complete:** sections 1-2 (a recorder's outage counts for its cameras) and section 2.1 (the faults section reads the same
outages through one function; the preview says "the whole month" only when it was measured).

| What was run | Result |
|---|---|
| sections 1-2, commit `eb8588788`: backend 20 files, unit, browser on three sizes, static checks, PDF | green on the runner, table in section 3 |
| section 2.1, red first: the 8 new or changed backend tests on the code before it | PC: 6 failed, 2 passed (those two cases were right already) |
| section 2.1, commit `95f749789`: `test_report_uptime_2650.py` | PC: 24 passed |
| `test_monthly_report_email_2650.py` | PC: 27 passed, 1 skipped |
| `test_insight215_report.py` | PC: 12 passed, 2 failed: the PDF child has no fpdf2 on this PC (known, passed on the runner at `eb8588788`) |

**NOT_RUN for section 2.1:** everything on the runner (backend 20 files, tsc, eslint, build, unit, browser) and the new browser test in any form, red or
green. So the frontend part of 2.1 is not compiled or tested yet; do not merge it before that.

**Next step.** One job for all of it waits in the runner's slot queue and runs by itself: first the new browser test on the released UI (must fail,
`red.txt`), then the rest (must pass). Read it:

    bash C:/cloude/smplwisebms/private/handoff-package/scripts-2026-12-14/r.sh 'cd ~/work/REPORT-UPTIME-2650-out; ls jb.done; tail -n 4 red.txt be.txt unit.txt evid.txt; grep -E "^==|^exit" static-be.txt static-fe.txt'

No `jb.done` and nothing queued: start it again in `~/work` with `setsid nohup ./slotb.sh bash REPORT-UPTIME-2650-out/ja.sh > /dev/null 2>&1 &`. Green: put the numbers
into section 3, remove this section, then remove the runner's worktree `~/work/REPORT-UPTIME-2650` (first the link `frontend/node_modules`, with `rm`) and
`~/work/REPORT-UPTIME-2650-out`.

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
superseded rows are one outage; the note names the waiting times that are set". `management/test_catalog.json`:
`smplwise_vms/backend/tests/test_report_uptime_2650.py` (24 tests) and `frontend/tests/evidence-insights.spec.ts` (two tests added).

Changelog, Hebrew: "בדוח המבנה החודשי: כשמקליט לא היה זמין, גם המצלמות שלו נספרות כלא זמינות (עד עכשיו הן הופיעו עם 100%). ההפסקה עצמה נספרת פעם אחת, וההערה מתחת לטבלה מציינת
את זמני ההמתנה שמוגדרים באתר." English: "Monthly building report: while a recorder was unavailable its cameras count as unavailable too (until now they were shown at
100%). The outage itself is counted once, and the note under the table gives the waiting times set at the site."
