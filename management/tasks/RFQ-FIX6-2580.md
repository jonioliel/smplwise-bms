# RFQ-FIX6-2580 — RFQ server list after the sixth deep review (R6RA-01, 03, 04, 05, 09, 10, 11, 15)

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
- **R-RFQ-FIX6-2580-1 / AT-RFQ-FIX6-2580-1:** RFQ server list after the sixth deep review (R6RA-01, 03, 04, 05, 09, 10, 11, 15); merged into the 2.58.0 train, change note docs/changes/RFQ-FIX6-2580.md.

## Deliverables
- Branch pilot/RFQ-FIX6-2580, change note docs/changes/RFQ-FIX6-2580.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
