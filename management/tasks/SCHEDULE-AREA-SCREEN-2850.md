# SCHEDULE-AREA-SCREEN-2850 — A schedule on a whole floor, sub-area or room (the screens)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SCHEDULE-AREA-TARGET-2850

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
- **R-SCHEDULE-AREA-SCREEN-2850-1 / AT-SCHEDULE-AREA-SCREEN-2850-1:** The choice of a whole area in the schedule editor, who is in it, and what each run did

## Deliverables
- docs/changes/SCHEDULE-AREA-SCREEN-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
