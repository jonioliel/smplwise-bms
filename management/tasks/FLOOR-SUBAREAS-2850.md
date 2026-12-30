# FLOOR-SUBAREAS-2850 — A level between a floor and its rooms

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-FLOOR-SUBAREAS-2850-1 / AT-FLOOR-SUBAREAS-2850-1:** A floor with many rooms is divided into sub-areas in the settings, and they are seen on the home screen, in the choice of a room and in the filters of the lists; migration 0283

## Deliverables
- docs/changes/FLOOR-SUBAREAS-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
