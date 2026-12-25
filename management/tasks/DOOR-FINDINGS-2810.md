# DOOR-FINDINGS-2810 — The open door question of the call banner waits while its door is not offered

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** DOOR-NAMES-AND-STALE-2800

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
- **R-DOOR-FINDINGS-2810-1 / AT-DOOR-FINDINGS-2810-1:** While the door of an open question is not offered, its yes is off, the banner says so and nothing is sent; When the door is offered again the same question can be answered

## Deliverables
- frontend/src/components/sw-incoming-call.ts
- docs/changes/DOOR-FINDINGS-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
