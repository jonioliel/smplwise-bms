# TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 — Committee schedules: a change that leaves an off schedule on fails with left_enabled on both paths, and the screens name it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750-1:** When the answered path finds the schedule was off and is now on, the request fails with left_enabled like the unknown path (today it stays applied); the management board and the committee phone screen show the left_enabled failure in Hebrew and English (FAIL_WORDS, fail.left_enabled); tests; change note

## Deliverables
- the executor's answered path in smplwise/services/committee_schedules.py, the board and phone screen words, their tests; docs/changes/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
