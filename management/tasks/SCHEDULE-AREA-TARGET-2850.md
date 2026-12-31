# SCHEDULE-AREA-TARGET-2850 — A schedule on a whole floor, sub-area or room

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-SCHEDULE-AREA-TARGET-2850-1 / AT-SCHEDULE-AREA-TARGET-2850-1:** A schedule names a place and kinds of devices; who it acts for is worked out when the hour comes, with the rights of whoever saved it

## Deliverables
- docs/changes/SCHEDULE-AREA-TARGET-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
