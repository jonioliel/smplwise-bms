# TENANTS-NUMBER-CHANGE-CLOCK-2750 — Tenant Relations: the number change hide rule compares sub-second times, so a previous holder's request made in the same second as the change is hidden too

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
- **R-TENANTS-NUMBER-CHANGE-CLOCK-2750-1 / AT-TENANTS-NUMBER-CHANGE-CLOCK-2750-1:** The time of a card's number change and of the privacy and payment rows the hide rule compares are kept with sub-second precision (or an ordering column), and a row of the previous holder created in the same second as the change is hidden from the new phone; existing rows keep working without a backfill that changes their meaning; red first.

## Deliverables
- Backend change, migration if needed, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
