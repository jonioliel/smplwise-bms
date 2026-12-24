# CUSTOMER-PHONE-SCOPE-2800 — Customers: the phone of a resident card goes only to who may see phones in its building

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-FIXUPS-2790, TURNOVER-HOUR-AND-CARD-2800, CUSTOMER-ROLE-2800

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
- **R-CUSTOMER-PHONE-SCOPE-2800-1 / AT-CUSTOMER-PHONE-SCOPE-2800-1:** Separating two customers, the first matching and the card in a turnover ask `sees_phones` for the building of the card; Whoever may see phones gets the answers of before; The answer of a separation says that a phone stays on the card, also when the card has none

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_corrections.py
- smplwise_vms/backend/smplwise/services/customers.py
- smplwise_vms/backend/smplwise/services/turnover_card.py
- docs/changes/CUSTOMER-PHONE-SCOPE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
