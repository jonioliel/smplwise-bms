# CUSTOMER-TURNOVER-2780 — One action when a unit passes from one customer to the next: last day, final draft, new account, undo (server, off)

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
- **R-CUSTOMER-TURNOVER-2780-1 / AT-CUSTOMER-TURNOVER-2780-1:** A preview that writes nothing; saved whole or not at all; the final bill is a draft a person issues; issued bills never change; days between two customers are on no bill; Neither customer reads a bill, a request, consumption or a document of the other; whoever holds one side of the permissions only is refused without a detail; One undo as long as no bill was issued; nothing changes while customers.enabled is off; No day is billed to two customers: a draft is checked again when it is issued, a draft over days after the last day stops the turnover, and days without a bill are said before the save

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_turnover.py
- smplwise_vms/backend/smplwise/services/account_span.py
- smplwise_vms/backend/smplwise/routers/customer_turnover.py
- smplwise_vms/backend/smplwise/wire/customer_turnover.py
- docs/changes/CUSTOMER-TURNOVER-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
