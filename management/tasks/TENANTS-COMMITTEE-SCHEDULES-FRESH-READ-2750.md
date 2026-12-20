# TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750 — Committee schedules: after every answered edit, a fresh read of the schedule decides how the change ends

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750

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
- **R-TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750-1:** After an answered edit the executor reads the schedule fresh (a read, never a write) and ends the change with the same decision function as the lost-answer path: the new value in a schedule that was disabled at the hand-over and is enabled now ends failed left_enabled; the new value in a schedule that is as it should be ends applied; the old value ends not_applied after the hold; any other value ends changed_outside; no read possible moves the change to unknown with its operation id for the janitor. Covers a failed re-read after a good answer, an ok answer without the value in the schedule, and a disable that worked but whose answer was lost; tests with the fake bridge and scheduler; change note. Must land before the feature is switched on in a building

## Deliverables
- the committee schedules executor (services/committee_schedules.py) and its tests; docs/changes/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
