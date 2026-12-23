# CUSTOMER-TWO-DOORS-2780 — One creation form, two doors: a customer of the bills and of the residents is one customer from the start (off)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-CARD-2780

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
- **R-CUSTOMER-TWO-DOORS-2780-1 / AT-CUSTOMER-TWO-DOORS-2780-1:** The electricity's, the water's and the residents' creation save the customer, his place, his number, his contact and his accounts together or not at all; one account for the meters of a whole floor; The same customer is asked about before every save, and nobody is joined without an answer; the form shows what will be created before it is saved; Each side sees its own part only, also in the question; while customers.enabled is off the three routes answer as before

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_doors.py
- smplwise_vms/backend/smplwise/routers/customer_doors.py
- smplwise_vms/backend/smplwise/wire/customer_doors.py
- contracts/examples/customer-two-doors.example.json
- docs/changes/CUSTOMER-TWO-DOORS-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
