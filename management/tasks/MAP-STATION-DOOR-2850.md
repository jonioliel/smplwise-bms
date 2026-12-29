# MAP-STATION-DOOR-2850 — A station's door on the floor map waits as long as everywhere else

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
- **R-MAP-STATION-DOOR-2850-1 / AT-MAP-STATION-DOOR-2850-1:** A station's door on the floor map waits 36 seconds for its answer, as on the other screens

## Deliverables
- docs/changes/MAP-STATION-DOOR-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
