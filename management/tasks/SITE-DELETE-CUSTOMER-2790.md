# SITE-DELETE-CUSTOMER-2790 — A floor that a customer holds is not deleted, and nobody is registered in a place that is gone

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMERS-2790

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
- **R-SITE-DELETE-CUSTOMER-2790-1 / AT-SITE-DELETE-CUSTOMER-2790-1:** While the customers are on, a floor is not deleted when a customer holds it or a unit in it, today or later, and the answer says who, to whoever may see that customer; While they are off the floor goes and the stay ends, with a line in the log; No undo, date or restore brings a stay back to a place that was removed; Accounts, bills, drafts and readings are not touched

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_places.py
- smplwise_vms/backend/smplwise/routers/catalog.py
- docs/changes/SITE-DELETE-CUSTOMER-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
