# RESIDENT-BILLS-TURNOVER-HOUR-2810 — The hour of a turnover on the bill in the residents' app

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-2790, TURNOVER-HOUR-AND-CARD-2800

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
- **R-RESIDENT-BILLS-TURNOVER-HOUR-2810-1 / AT-RESIDENT-BILLS-TURNOVER-HOUR-2810-1:** A bill that begins or ends at the hour of a turnover shows that hour in the residents' app, as the paper bill does; A bill of whole days looks as before

## Deliverables
- smplwise_vms/backend/smplwise/services/resident_bills.py
- frontend/src/resident/bills-logic.ts
- docs/changes/RESIDENT-BILLS-TURNOVER-HOUR-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
