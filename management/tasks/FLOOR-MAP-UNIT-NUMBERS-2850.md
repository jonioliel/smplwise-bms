# FLOOR-MAP-UNIT-NUMBERS-2850 — Every unit's number in the building's picture is read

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
- **R-FLOOR-MAP-UNIT-NUMBERS-2850-1 / AT-FLOOR-MAP-UNIT-NUMBERS-2850-1:** The number of every unit is read in the picture of the residents

## Deliverables
- docs/changes/FLOOR-MAP-UNIT-NUMBERS-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
