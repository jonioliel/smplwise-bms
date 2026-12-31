# WALL-ALARM-DIM-2870 — A wall screen is not dimmed while the alarm rings, or while a critical alert or an emergency announcement holds it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** WALL-ALARM-STATE-2870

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
- **R-WALL-ALARM-DIM-2870-1 / AT-WALL-ALARM-DIM-2870-1:** A wall screen is not dimmed while the alarm rings, or while a critical alert or an emergency announcement holds it

## Deliverables
- docs/changes/RELEASE-2870-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
