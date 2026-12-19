# TENANTS-COMMITTEE-STEPUP-2740 — Tenant Relations 1B: step-up on adding a committee member, resuming one, and naming the chair

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-TENANTS-COMMITTEE-STEPUP-2740-1 / AT-TENANTS-COMMITTEE-STEPUP-2740-1:** When step-up is turned on, adding a committee member, resuming a suspended one and changing a member's capacity to chair each require a fresh step-up, the same way as the phone approval; with step-up off nothing changes; red tests first, one per action. Must land before TENANTS-COMMITTEE-MODE-2740 is released. Target 2.74.

## Deliverables
- A branch on top of TENANTS-COMMITTEE-SCREEN-2740, red tests, the change, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
