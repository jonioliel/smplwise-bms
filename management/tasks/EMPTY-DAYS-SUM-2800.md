# EMPTY-DAYS-SUM-2800 — The empty days of a turnover: one sum of electricity and one of water, and the accounts by name on a press

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** BILL-DRAFT-CLEANUP-2800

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
- **R-EMPTY-DAYS-SUM-2800-1 / AT-EMPTY-DAYS-SUM-2800-1:** The empty days of a turnover are said as one sum of electricity and one of water; A press shows the accounts by name

## Deliverables
- docs/changes/EMPTY-DAYS-SUM-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
