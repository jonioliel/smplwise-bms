# FIX-CAL3-2571 — Third deep review calendar fixes CU3-01, 02, 05, 11..13 and more: re-linked series kept, degraded Microsoft series, iCal Windows zones / floating / all-day, Outlook series delete, pause stops a running sync, own deletions remembered

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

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
- **R-FIX-CAL3-2571-1 / AT-FIX-CAL3-2571-1:** Third deep review calendar fixes CU3-01, 02, 05, 11..13 and more: re-linked series kept, degraded Microsoft series, iCal Windows zones / floating / all-day, Outlook series delete, pause stops a running sync, own deletions remembered; merged into the 2.57.0 train, change note docs/changes/FIX-CAL3-2571.md.

## Deliverables
- Branch pilot/FIX-CAL3-2571, change note docs/changes/FIX-CAL3-2571.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
