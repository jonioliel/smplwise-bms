# LOAD-FAILED-REST-A2-2830 — LOAD-FAILED-REST-A-2830, second part - bookmarks, shared rooms and "my bookings"

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-LOAD-FAILED-REST-A2-2830-1 / AT-LOAD-FAILED-REST-A2-2830-1:** LOAD-FAILED-REST-A-2830, second part - bookmarks, shared rooms and "my bookings"

## Deliverables
- docs/changes/LOAD-FAILED-REST-A2-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
