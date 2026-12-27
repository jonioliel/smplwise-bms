# BILL-REMOVED-TWICE-2820 — Two bills do not take off more than false numbers added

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
- **R-BILL-REMOVED-TWICE-2820-1 / AT-BILL-REMOVED-TWICE-2820-1:** When two false jumps were taken off two bills and the meter was back at its level later, the two bills together no longer take off more than was counted by mistake.

## Deliverables
- docs/changes/BILL-REMOVED-TWICE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
