# CUSTOMER-CARD-2780 — One customer behind the bills, the units and the residents: the customer card, the first matching, one creation form (off by default)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** PAGE-ACCESS-2770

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
- **R-CUSTOMER-CARD-2780-1 / AT-CUSTOMER-CARD-2780-1:** A mockup outside the menu, lazy, from the product's components, with invented data: the customer card, the ways in, one creation form with two doors, the same-customer question, the first matching, the residents' app; desktop, tablet and phone; Hebrew and English; nothing cut; The server base behind customers.enabled (off): one customer at a time in a place, one copy of the details, nothing linked without an answer, permissions of both sides, audit, erasure, backup; The real screens behind the same switch: the card with his units, people, bills, consumption and inquiries, the list, the form of before, the matching, the new customer from both sides; with the switch off the screens are as they were; A backup from before the customers, restored over customers that exist, leaves no customer without a name or pointing at what is gone

## Deliverables
- frontend/src/customer-card/*
- smplwise_vms/backend/smplwise/migrations/0263_customers.sql
- smplwise_vms/backend/smplwise/services/customers.py
- smplwise_vms/backend/smplwise/services/customer_parts.py
- smplwise_vms/backend/smplwise/services/customer_restore.py
- smplwise_vms/backend/smplwise/routers/customers.py
- smplwise_vms/backend/smplwise/routers/customer_parts.py
- docs/changes/CUSTOMER-CARD-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
