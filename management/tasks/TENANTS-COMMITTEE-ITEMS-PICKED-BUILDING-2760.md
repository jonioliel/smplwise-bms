# TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760 — Residents' page, committee mode: the schedule value routes act in the building picked, like the other committee routes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-COMMITTEE-BUILDING-PICKER-2750, TENANTS-COMMITTEE-SCHEDULES-UI-2750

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
- **R-TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760-1 / AT-TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760-1:** The gate's committee schedule-value routes (services/tenants/gate_committee_items.py: the list, a value's history, a change request and its answers) read the picked building of the header X-Gate-Committee like the other committee routes: a member of two buildings sees and changes only the values of the building picked; a header that names a building the member has no committee seat in is refused with the same answer as on the other committee routes; without the header the rule is the other routes' rule for no pick; the phone sends the header on these routes too; every item's building is still checked against the member's seats; tests for one seat, two seats, a foreign building and an ended seat; no migration; change note

## Deliverables
- services/tenants/gate_committee_items.py, the residents' page's schedules part and their tests; docs/changes/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
