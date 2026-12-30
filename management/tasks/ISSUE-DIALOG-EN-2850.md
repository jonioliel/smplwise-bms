# ISSUE-DIALOG-EN-2850 — The dialog before a bill is issued holds its longest case in English without scrolling, in electricity and in water (`BILL-NO-PAY-DETAILS-2830.md`)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** None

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
- **R-ISSUE-DIALOG-EN-2850-1 / AT-ISSUE-DIALOG-EN-2850-1:** The dialog before a bill is issued holds its longest case in English without scrolling, in electricity and in water (`BILL-NO-PAY-DETAILS-2830.md`)

## Deliverables
- docs/changes/RELEASE-2850-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
