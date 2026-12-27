# SHIFT-FOLLOWUPS-SCREENS-2830 — The screens of the shift follow-ups, and a row for every kind of alert that is not critical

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
- **R-SHIFT-FOLLOWUPS-SCREENS-2830-1 / AT-SHIFT-FOLLOWUPS-SCREENS-2830-1:** Every kind of alert that the shift can take has a row on the notifications page, so it can be marked to ring also for those who are not on shift; the settings and messages of SHIFT-FOLLOWUPS-2830 have their controls, in Hebrew and in English, in the three sizes

## Deliverables
- frontend/src/shift
- frontend/src/screens/system-notifications.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
