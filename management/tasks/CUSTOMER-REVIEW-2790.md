# CUSTOMER-REVIEW-2790 — A customer lets go of a place when the place, or the customer, goes; the creation form saves what it shows (off)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMERS-2790, CUSTOMER-FIXUPS-2790, UNIT-TYPES-2780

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
- **R-CUSTOMER-REVIEW-2790-1 / AT-CUSTOMER-REVIEW-2790-1:** Removing the billing customer ends his stays and takes him off the lists; where his residents live he stays their customer, and bills again have the same number; Merging two units carries the customer over and refuses two different ones; removing a unit that has a customer asks with his name first, and nothing is left on a unit that is gone; His details are kept by the buildings where he holds a place; an older backup gets the unit types as the migration gives them; The creation form waits for the answer it shows, asks about everybody who may be the same customer, and says which days wait for a bill made by hand

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_places.py
- smplwise_vms/backend/smplwise/services/tenants/structure.py
- frontend/src/tenants/tenants-structure.ts
- frontend/src/customer-card/create-dialog.ts
- frontend/src/customer-card/same-dialog.ts
- docs/changes/CUSTOMER-REVIEW-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
