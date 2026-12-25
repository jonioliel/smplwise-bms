# CUSTOMER-ROLE-BUILDING-2810 — The role of customer management for a site or a building

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-ROLE-2800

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
- **R-CUSTOMER-ROLE-BUILDING-2810-1 / AT-CUSTOMER-ROLE-BUILDING-2810-1:** Whoever holds the role for a building reads and changes the customers, units, meters, accounts and bills of that building alone; An id of another building answers as an id that does not exist; Of a customer of two buildings only the part of this one is shown, and nothing that reaches the other can be done; A route that is opened and does not say how it keeps to a building fails the tests

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_span.py
- docs/security/HA_IDENTITY_RBAC_HE.md
- docs/changes/CUSTOMER-ROLE-BUILDING-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
