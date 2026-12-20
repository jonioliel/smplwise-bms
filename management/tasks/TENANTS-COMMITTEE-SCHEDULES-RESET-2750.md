# TENANTS-COMMITTEE-SCHEDULES-RESET-2750 — Committee schedules: signing out clears the schedules part together with committee mode

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-TENANTS-COMMITTEE-SCHEDULES-RESET-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-RESET-2750-1:** The committee schedules part of the phone app is reset by the same reset as committee mode, so after sign-out, device end or building change nothing of it stays in memory; unit test; change note

## Deliverables
- frontend/src/resident/ committee mode reset and the schedules part, unit spec; docs/changes/TENANTS-COMMITTEE-SCHEDULES-RESET-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
