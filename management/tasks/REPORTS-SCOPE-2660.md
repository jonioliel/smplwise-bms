# REPORTS-SCOPE-2660 — The recording lists follow the reader's camera scope

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** REPORTS-ACCESS-2660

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
- **R-REPORTS-SCOPE-2660-1 / AT-REPORTS-SCOPE-2660-1:** A camera a deny takes away from the reader is left out of the recording-proof card, its month view and the building report's recording section (no row, name, gap or day); every total counts the cameras shown only; one sentence says how many are not shown, never which; with every camera taken away the section is left out (not_permitted). Change note docs/changes/REPORTS-SCOPE-2660.md.

## Deliverables
- Branch pilot/REPORTS-SCOPE-2660, change note docs/changes/REPORTS-SCOPE-2660.md, tests/test_reports_scope_2660.py, tests/test_reports_scope_delivery_2660.py, evidence-reports-scope-2660.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
