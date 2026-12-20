# TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750 — Committee schedules: an unknown outcome on a schedule that was off and is now on stops the exposed value

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750-1 / AT-TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750-1:** When the reading that settles an unknown outcome finds the schedule was off before the change and is on now, the exposed value is stopped with a reason and the request is not recorded as done; test with the fake component; change note

## Deliverables
- the settle read in smplwise/services/committee_schedules.py and its test; docs/changes/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
