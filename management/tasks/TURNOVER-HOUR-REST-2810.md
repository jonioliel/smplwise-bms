# TURNOVER-HOUR-REST-2810 — What was left open around a turnover inside a day: prices, jumps and hours that are on no bill

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** TURNOVER-HOUR-AND-CARD-2800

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
- **R-TURNOVER-HOUR-REST-2810-1 / AT-TURNOVER-HOUR-REST-2810-1:** A price that is corrected after a turnover holds for the hours of that day; Hours that are on no bill are said with their quantity

## Deliverables
- smplwise_vms/backend/smplwise/services/before_issue.py
- smplwise_vms/backend/smplwise/services/bill_unbilled.py
- docs/changes/TURNOVER-HOUR-REST-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
