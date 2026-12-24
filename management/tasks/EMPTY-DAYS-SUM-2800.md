# EMPTY-DAYS-SUM-2800 — The empty days of a turnover: one sum of electricity and one of water, and the accounts by name on a press

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-EMPTY-DAYS-SUM-2800-1 / AT-EMPTY-DAYS-SUM-2800-1:** With several accounts the head of the preview has one sum for each unit, and an account that stays is not in it; A press opens the accounts by name; Escape and a press elsewhere close the list and leave the window open; An account without a reading is said and is not counted as 0; Names, days and figures of a turnover with several meters do not lie on each other at 360, 390, 768, 1024 and 1366; The number of the places, the names and the lists of a customer of 17 places are whole

## Deliverables
- frontend/src/customer-card/turnover-dialog.ts
- frontend/src/customer-card/turnover-logic.ts
- frontend/src/customer-card/*
- docs/changes/EMPTY-DAYS-SUM-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
