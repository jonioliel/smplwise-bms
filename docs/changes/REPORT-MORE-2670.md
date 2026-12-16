# REPORT-MORE-2670 - the monthly report's camera health and availability sections follow the reader's camera scope; five review follow-ups

## State and next step
- **State:** merged in the 2.67 train at `c05a2ce0f` from the row head `a3596316a`; backend and frontend green on the runner (section 5).
- **Next step:** ships with 2.67 after the release gate.

Branch `pilot/REPORT-MORE-2670`, cut from `origin/pilot/REPORTS-SCOPE-2660` at `96e2a86ca`. Follow-up of the reviews of 15.12 (report rows and the uptime delta): findings F5, F6, R1-4, R1-5, R1-6, and question 2 of REPORTS-SCOPE-2660. No site, recorder, home system or WisKey was touched. All data in the tests is invented.

## 1. Base
REPORTS-SCOPE-2660 is cut from REPORTS-ACCESS-2660 and does not contain REPORT-UPTIME-2650, whose code four of the six items change (`building_report_extra.uptime`, `_wait_min`, the old-rows note). So the first commit merges `origin/pilot/REPORT-UPTIME-2650` (6b2f47908) as it is, without conflicts. With it come that branch's other commits (the 2.64.1 release commits, its www rebuild and its registry lines).

## 2. The camera scope of the camera health and availability sections
Same rule as REPORTS-SCOPE-2660 ("filter, count, never name"):
- A camera a deny takes away from the reader is left out of both sections: no row, no name, no fault, no minute, not in a count.
- Every total is over the cameras shown; the section says how many are not shown in the recording section's sentence, the summary line adds the short form, the screen figure carries it as its note. Never which.
- A month without an outage: "Every camera shown was available ..."; without a fault: "There were no faults of the cameras shown or of the recorders this month."
- Every camera taken away: the section is left out with reason `not_permitted`.
- A recorder is not a camera: its rows and faults stay.
- Which deny counts: `events.read` or `reports.building` (the reader needs both), on the camera or its floor, building or site. Unrelated or expired denies take nothing away. A reader with no deny reads exactly what he read before.
- Applies to PDF, preview, fallback, summary and the scheduled mail (`insights_access.build_args`). The PDF audit row records the largest number any section left out (`hidden_cameras`), never which.

## 3. Review follow-ups
- F5: notes print the site's local day (`upgrade_day`, `measured_from_day`); an older stored model prints as before.
- F6: the old-rows note is on only when leaving such a row out changed a shown camera's lost time.
- R1-4: a recorder's row is printed whenever it has a counted span, also with the recorders' alerts off.
- R1-5: the first recorder waits the shorter of its own alert and the common one; the note shows a range ("2 to 5 min for a recorder") when recorders differ. Default note on multi-recorder sites changes from "5" to "2 to 5"; one expectation in `tests/test_report_uptime_2650.py` changed for it.
- R1-6: not changed - cannot happen (camera rows keyed by recorder and channel; nothing updates `cameras.recorder_id`). Pinned by a characterization test and a source-scan guard; neither failed first.

## 4. Files
`services/building_report_extra.py`, `services/building_report.py`, `services/building_report_layout.py`, `services/insights_access.py`, `routers/insights.py`; frontend `api/insights.ts`, `insights/report-preview.ts`, `insights/model.ts`, Hebrew and English packs; tests `tests/test_report_more_2670.py` (new), `tests/test_report_uptime_2650.py` (one expectation), `frontend/tests/evidence-insights.spec.ts` (three tests).

## 5. Checks
- Red (runner, tests at 580d98e14 = the code before the fix): tests/test_report_more_2670.py 36 failed, 4 passed (40), from the full progress line and the 36 FAILED lines of the saved log (the count line was hidden by a doubled -q: pyproject addopts already has -q). The 4 passes hold before the fix too (an older stored model, a site without the first recorder, the two moved-camera pins); on the old code the "expired" and "none" scope cases fail only for the missing `hidden` count.
- Frontend (runner, 5edd50fe9): red of the three preview tests on the screens before the fix: 6 failed, 3 passed (the two new-behaviour tests on desktop, tablet and mobile fail; the unchanged "reader without a deny" test passes). At the head: tsc app 0, tsc tests 0, eslint src 0, vite build 0, bundle budget OK, touched unit specs with the English ratchet and language pack specs 88 passed, 4 skipped; report specs (evidence-insights, insights-polish-2331, reports-scope-2660, reports-access-2660) on desktop, tablet and mobile 197 passed, 16 skipped; design ratchet 0.
- Backend at 5edd50fe9 (36 files, SW_WIRE_STRICT=1): 4 failures, all fixed without weakening a test:
  - test_the_day_of_the_update_is_the_sites_local_day[he/en]: local_day looked up `upgrade_at_day` while the model carries `upgrade_day` (5cb4f4be7).
  - test_a_recorders_outage_stays_and_is_counted_once_for_the_cameras_shown: the test world's recorder was dated by the wall clock (after the month) while its cameras are dated January; the test now dates it like its cameras (452889477).
  - test_singletons_registered: a recorder test starts the push listener and the per-test reset left it running; it is now registered with the reset, which stops it (a3596316a). Red at 5edd50fe9: 1 failed, 75 passed; at a3596316a: 76 passed.
- Backend at a3596316a (runner): the 36 files 2122 passed, 0 failed; the 12 push-listener neighbour files 194 passed; wire types, wire ratchet, ruff clean. No frontend file changed after 5edd50fe9.
- NOT_RUN: release gate, real add-on, site.

## 6. Open questions (built as recommended)
1. Scope: (a) filter and count (built); (b) leave both sections out for any reader with a camera deny.
2. Deny: (a) `events.read` or `reports.building` (built); (b) `events.read` only.
3. Recorder wait: (a) range "2 to 5" (built); (b) the longest only.

## 7. Merge notes
Overlaps, added lines on this side: `building_report.py`, `building_report_extra.py`, `routers/insights.py` (SHIFT-AUTO-2670), `frontend/tests/evidence-insights.spec.ts` (three tests before the REPORTS-FLAKES-2641 test).

## 8. Train merge (RELEASE-2670-TRAIN)
- Merged into `release/2670-all` at `c05a2ce0f` from the row head `a3596316a`.
- Conflict in the two report files against COUNT-NOUNS-2670: the 2.66 count-forms helper was kept, and the new "cameras not shown" sentence is written through it.
- PC after the merge: the report test files 155 passed, 1 skipped.
- This note was written by the lead from the row agent's draft (the agent's tool refused the write), with the owner's approval of 15.12.
