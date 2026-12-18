# GATE-BACKEND-RECYCLE — Run the backend tests in several short processes in sequence so memory does not grow over the run

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** engineering | **Hardware:** False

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
- **R-GATE-BACKEND-RECYCLE-1 / AT-GATE-BACKEND-RECYCLE-1:** Backend tests run in several short processes in sequence; peak memory over a run is measured before and after and shown not to grow along the run. Low priority, after the weekend.

## Deliverables
- A branch of its own, the engine change, measurements, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
