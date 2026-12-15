# REPORTS-ACCESS-2660 — A compact handover report card, and the recording certificates for building-report readers

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RECORDING-CERT-2650, PROOF-FIX-2641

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
- **R-REPORTS-ACCESS-2660-1 / AT-REPORTS-ACCESS-2660-1:** The handover report card in the settings is short (site readiness, the date of the last report, the copy that will be downloaded; the rest opens with one tap), so its column no longer scrolls on 1024x768 and 1366x768; a reader of the building reports without system.configure sees the monthly recording certificates (list, details, download, read only); a reader with a denied camera is refused a certificate (403 forbidden, reason camera_denied). GET /reports/handover gains last_report; no route added or removed. Change note docs/changes/REPORTS-ACCESS-2660.md.

## Deliverables
- Branch pilot/REPORTS-ACCESS-2660, change note docs/changes/REPORTS-ACCESS-2660.md, tests/test_reports_access_2660.py, unit-reports-access-2660.spec.ts, evidence-reports-access-2660.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
