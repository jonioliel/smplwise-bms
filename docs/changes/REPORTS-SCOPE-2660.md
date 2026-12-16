# REPORTS-SCOPE-2660 - the recording lists follow the reader's camera scope

## State and next step
- **State:** backend and frontend done and green on the runner. Runner frontend lane at 86ad70385: tsc app and tests, eslint and vite build 0; unit lane 6656 passed, 34 skipped; design ratchet 0; touched specs passed except 6 cases (the two REPORTS-SCOPE-2660 preview tests on 3 projects). Cause, found by a local reproduction: on the building report screen the summary figures are drawn as their own figures row above the report (`[data-kpis] [data-kpi=...]`), and the report's own summary section is left out whenever there are figures, so `[data-report-doc] [data-fig="recording"]` can never exist there. The product drew the recording figure and its "cameras not shown" note correctly. e27720883 gives the recording figure a free place among the four (needed, not enough; re-run at e27720883: 15 passed, 6 failed); 21bd8e02c reads the figure where the screen draws it, no assertion weakened (local desktop: 2 failed before, 2 passed after). Runner re-run at 21bd8e02c, the REPORTS-SCOPE-2660 cases of evidence-insights.spec.ts and evidence-reports-scope-2660.spec.ts on desktop, tablet and mobile: 21 passed.
- **Next step:** merge after `pilot/REPORTS-ACCESS-2660` (this branch is cut from it).

Branch `pilot/REPORTS-SCOPE-2660`, cut from `origin/pilot/REPORTS-ACCESS-2660` at `aacb8fd3b`. Follow-up of review finding R2-4. No site,
recorder, home system or WisKey was touched. All data in the tests is invented. This note was written by the row agent and committed by the
lead with the owner's approval (15.12).

## 1. The gap
REPORTS-ACCESS-2660 refuses the recording certificates to a report reader whose camera scope is narrowed by a deny, because a certificate
lists every camera. The same reader still read per-camera recording results through the recording section of the monthly building report
and through the recording-proof card and its month view.

## 2. What was chosen: filter, count, never name
- A camera a deny takes away from the reader is left out: no row, no name, no gap, no day.
- Every total is counted over the cameras shown only.
- One more count, `hidden`, is said in one sentence ("Cameras not shown here (no permission): N. Every figure in this section is of the
  cameras shown only."). It never says which cameras.
- "Clean" is judged on the cameras shown and worded "Every camera shown recorded without gaps …".
- When every camera is taken away, the building-report recording section is left out with reason `not_permitted`.
- The certificate stays refused (previous row), and it is not attached to such a reader's monthly e-mail.
- Which deny counts: the month view and the building report use `reports.building`; the card and its check use `system.configure` or
  `reports.building`. A deny of an unrelated permission, or an expired deny, takes nothing away.
- A reader with no deny reads exactly what he read before.
- No list path refuses, so there are no new refused-request audit rows. The audit row of a downloaded building-report PDF records how many
  cameras were left out (`hidden_cameras`), never which.

### 2.1 Paths
- **Changed:**
  - recording-proof card and check: filtered, `hidden`
  - month view: filtered, `totals.hidden`
  - building report recording section (preview, PDF, fallback, summary, e-mail, WhatsApp): filtered, or left out when no camera remains
  - monthly e-mail certificate attachment: skipped for a recipient with such a deny
- **Unchanged:**
  - building report "cameras" and "uptime" sections (`events.read`; follow-up after REPORT-UPTIME-2650)
  - recorder health (an administration view)
  - storage and settings configuration screens
  - health summary and health report (counts only)
  - `recording.proof` notifications (camera rows already scoped)
  - camera image health (already filtered)

## 3. Files
See the branch diff: `services/access.py` (`denied_cameras`), `services/recording_proof.py`, `routers/recording_proof.py`,
`wire/recording_proof.py` with the generated TS, `services/insights_access.py`, `services/building_report.py`, `routers/insights.py`,
`services/insights_delivery.py`, the frontend card, preview, figure and the Hebrew and English packs, and the tests listed in section 4.

## 4. Checks (runner)
- Red first at d73a2926d: 31 failed, 3 passed (the unchanged-behaviour tests).
- Green at 9ac60f601: 30 neighbouring files, 1925 collected, 1 failure (a test that stopped after one delivery pass; fixed in aadd416c3).
- At aadd416c3: the two new files plus the two monthly-mail files, 135 passed.
- Wire types check, wire ratchet and ruff: clean.
- Frontend lane: Runner frontend lane at 86ad70385: tsc app and tests, eslint and vite build 0; unit lane 6656 passed, 34 skipped; design ratchet 0; touched specs passed except 6 cases (the two REPORTS-SCOPE-2660 preview tests on 3 projects). Cause, found by a local reproduction: on the building report screen the summary figures are drawn as their own figures row above the report (`[data-kpis] [data-kpi=...]`), and the report's own summary section is left out whenever there are figures, so `[data-report-doc] [data-fig="recording"]` can never exist there. The product drew the recording figure and its "cameras not shown" note correctly. e27720883 gives the recording figure a free place among the four (needed, not enough; re-run at e27720883: 15 passed, 6 failed); 21bd8e02c reads the figure where the screen draws it, no assertion weakened (local desktop: 2 failed before, 2 passed after). Runner re-run at 21bd8e02c, the REPORTS-SCOPE-2660 cases of evidence-insights.spec.ts and evidence-reports-scope-2660.spec.ts on desktop, tablet and mobile: 21 passed.
- NOT_RUN: release gate, real add-on, site.

## 5. Open questions (built as recommended)
1. Lists: (a) filter and count (built); (b) refuse the whole card or section.
2. The building report "cameras" and "uptime" sections name cameras with no deny check: (a) apply the same rule with
   `denied_cameras(..., "events.read")` as a small row after REPORT-UPTIME-2650 is merged (recommended); (b) leave them.
3. A recorder-level `recording.proof` notification can name one camera: (a) leave it, only recorder administrators get it (recommended);
   (b) drop the camera name.
4. Certificate in the mail of a recipient with a deny: (a) not attached and not mentioned (built); (b) a line saying an administrator can
   download it.

## 6. Merge notes
Merge after REPORTS-ACCESS-2660. Expected overlaps, mostly added lines on this side: TEXTS-FLAKES-2660 (`recording_text`, `recording_html`,
`plain_lines`), REPORT-UPTIME-2650 (`building_report.py`), SHIFT-AUTO-2670 (`insights_delivery.py`, `routers/insights.py`), and
`frontend/tests/evidence-insights.spec.ts` (two tests appended).
