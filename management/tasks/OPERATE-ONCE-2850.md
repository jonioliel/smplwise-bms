# OPERATE-ONCE-2850 — One press in the full interface sends a physical action once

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
- **R-OPERATE-ONCE-2850-1 / AT-OPERATE-ONCE-2850-1:** One press in the full interface sends a physical action once; a command without an answer ends after 20 seconds, the door of a station after 36, and the screen says that it is not known

## Deliverables
- docs/changes/OPERATE-ONCE-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
