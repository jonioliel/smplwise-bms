# CUSTOMERS-SPEED-2790 — The customers, their form, the accounts and the water of a period are read in a few questions, however many there are

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780, METER-READ-SPEED-2790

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
- **R-CUSTOMERS-SPEED-2790-1 / AT-CUSTOMERS-SPEED-2790-1:** With 500 customers, 187 meters and two years of bills every list of the customers, the accounts and the meters answers under 200 ms (median), and every answer is the same

## Deliverables
- docs/changes/CUSTOMERS-SPEED-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
