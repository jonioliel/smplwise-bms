# REPORT-MORE-2670 — The monthly report's camera health and availability sections follow the reader's camera scope; five review follow-ups

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** REPORTS-SCOPE-2660, REPORT-UPTIME-2650

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "balanced",
  "review": "balanced",
  "effort": "medium",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-REPORT-MORE-2670-1 / AT-REPORT-MORE-2670-1:** In the monthly building report the camera health and availability sections follow the reader's camera scope like the recording section: a camera a deny (events.read or reports.building, on the camera or its floor, building or site) takes away is left out - no row, name, fault or minute, not in a count - every total is over the cameras shown and the section says how many are not shown (never which); with every camera taken away the section is left out as not_permitted; recorders stay; the same in the PDF, the preview, the fallback, the summary and the scheduled mail, and the PDF audit row records the largest number left out. Review follow-ups: the notes print the site's local day, the old-rows note only when it changed a shown camera's lost time, a recorder's row whenever it has a counted span, the first recorder waits the shorter of its own alert and the common one (a range in the note when recorders differ). The change note docs/changes/REPORT-MORE-2670.md is not in the repository (see RELEASE-2670-ALL).

## Deliverables
- Branch pilot/REPORT-MORE-2670 (cut from pilot/REPORTS-SCOPE-2660 96e2a86ca, merges pilot/REPORT-UPTIME-2650 6b2f47908), services/building_report_extra.py, services/building_report.py, services/building_report_layout.py, services/insights_access.py, routers/insights.py, insights/report-preview.ts, insights/model.ts, tests/test_report_more_2670.py, tests/test_report_uptime_2650.py (one expectation), evidence-insights (three tests); no change note in the repository

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
