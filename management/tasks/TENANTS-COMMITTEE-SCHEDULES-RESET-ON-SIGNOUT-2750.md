# TENANTS-COMMITTEE-SCHEDULES-RESET-ON-SIGNOUT-2750 — Committee schedules: the part is reset at the moment of sign-out, not only at the next draw

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P4 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TENANTS-COMMITTEE-SCHEDULES-RESET-2750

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
- **R-TENANTS-COMMITTEE-SCHEDULES-RESET-ON-SIGNOUT-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-RESET-ON-SIGNOUT-2750-1:** Signing out of the residents' page resets the committee schedules part (and committee mode) at that moment through a hook in the page's sign-out path, so nothing of it stays in memory until a later draw; unit test; change note

## Deliverables
- the residents' page sign-out path and the committee schedules part in frontend/src/resident/ and their unit spec; docs/changes/TENANTS-COMMITTEE-SCHEDULES-RESET-ON-SIGNOUT-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
