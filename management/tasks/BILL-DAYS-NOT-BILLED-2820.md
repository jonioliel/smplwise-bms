# BILL-DAYS-NOT-BILLED-2820 — Days that no bill will ever have are said at once

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-BILL-DAYS-NOT-BILLED-2820-1 / AT-BILL-DAYS-NOT-BILLED-2820-1:** Days that no bill will ever have are said at once

## Deliverables
- docs/changes/BILL-DAYS-NOT-BILLED-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
