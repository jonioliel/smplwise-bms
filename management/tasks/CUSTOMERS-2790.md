# CUSTOMERS-2790 — One customer everywhere: the card, both doors, the turnover and the unit types on one branch, with the undo of a closed turnover and one name for a unit (off)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780, CUSTOMER-TURNOVER-UI-2780, UNIT-TYPES-2780, CUSTOMER-FIXUPS-2790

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
- **R-CUSTOMERS-2790-1 / AT-CUSTOMERS-2790-1:** One person goes from a new customer in the electricity to the card of whoever left, and reads the same names and words all the way; A turnover is undone, and the next customer is entered, after its window was closed; A unit has the name of its type on every customer screen; Before the approval it is said who moves to the next customer, and up to which day somebody receives the bills; With the switch off nothing of this is on the screens, except the two details named in the release notes

## Deliverables
- frontend/src/customer-card/turned-row.ts
- smplwise_vms/backend/smplwise/wire/unit_name.py
- docs/changes/CUSTOMERS-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
