# SCHEDULES-OFF-HINT-2790 — The settings of the schedules say that the schedules are off and how to turn them on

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
- **R-SCHEDULES-OFF-HINT-2790-1 / AT-SCHEDULES-OFF-HINT-2790-1:** While the switch is off the line of the component says so and where it is turned on; The installation steps have a step for the switch; The button that checks again asks for a new check and keeps changes that were not saved

## Deliverables
- frontend/src/screens/system-schedules.ts
- frontend/tests/unit-schedules-off-hint-2790.spec.ts
- docs/changes/SCHEDULES-OFF-HINT-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
