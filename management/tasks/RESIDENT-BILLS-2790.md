# RESIDENT-BILLS-2790 — A resident's electricity and water bills in the residents' app: bills, file, consumption by month, "I paid" (server, off)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-CARD-2780, RESIDENT-SAME-PERSON-2780, TURNOVER-SEAL-2790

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
- **R-RESIDENT-BILLS-2790-1 / AT-RESIDENT-BILLS-2790-1:** Off by default; a person marked to receive bills gets only the issued bills whose whole period is inside the stay, and everything else is one uniform answer; A report marks nothing paid; the receipt follows the management's own mark; opening a bill is logged; files are limited; Consumption by month from the entry to the exit, never a number of other days; An independent reading of who sees what is closed before the row boards

## Deliverables
- smplwise_vms/backend/smplwise/services/resident_bills.py
- smplwise_vms/backend/smplwise/services/tenants/gate_bills.py
- smplwise_vms/backend/smplwise/routers/resident_bills.py
- docs/changes/RESIDENT-BILLS-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
