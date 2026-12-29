# PICK-WHOLE-ROOM-2850 — A whole room or floor is marked with one press, in a schedule and in an automation

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-PICK-WHOLE-ROOM-2850-1 / AT-PICK-WHOLE-ROOM-2850-1:** One press marks a whole room or floor in the pickers of a schedule, an automation and a scene

## Deliverables
- docs/changes/PICK-WHOLE-ROOM-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
