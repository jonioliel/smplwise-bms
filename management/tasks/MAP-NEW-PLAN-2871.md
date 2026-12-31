# MAP-NEW-PLAN-2871 — A plan that is published while the map is being read is not missed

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
- **R-MAP-NEW-PLAN-2871-1 / AT-MAP-NEW-PLAN-2871-1:** A plan that is published while the map reads its floor is not missed; the map reads its floor one reading at a time; it answers FLAKY-WALL-PLAN-2880

## Deliverables
- docs/changes/MAP-NEW-PLAN-2871.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
