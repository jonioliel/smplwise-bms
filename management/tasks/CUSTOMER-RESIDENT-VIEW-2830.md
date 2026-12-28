# CUSTOMER-RESIDENT-VIEW-2830 — "what the resident sees" on the customer's card, for the office, over 2.81

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-CUSTOMER-RESIDENT-VIEW-2830-1 / AT-CUSTOMER-RESIDENT-VIEW-2830-1:** What the residents' app shows the people of a customer, on the customer's card

## Deliverables
- docs/changes/CUSTOMER-RESIDENT-VIEW-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
