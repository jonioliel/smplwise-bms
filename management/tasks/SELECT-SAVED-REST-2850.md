# SELECT-SAVED-REST-2850 — Three more lists show the value that is saved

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
- **R-SELECT-SAVED-REST-2850-1 / AT-SELECT-SAVED-REST-2850-1:** The special days of the electricity, the presence places and the contact card show the value that is saved, also after a save that was refused

## Deliverables
- docs/changes/SELECT-SAVED-REST-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
