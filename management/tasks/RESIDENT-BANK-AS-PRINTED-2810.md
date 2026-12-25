# RESIDENT-BANK-AS-PRINTED-2810 — A resident sees beside a bill the payment details that were printed on it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-PAPER-HOW-TO-PAY-2800, RESIDENT-BILLS-UI-2800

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
- **R-RESIDENT-BANK-AS-PRINTED-2810-1 / AT-RESIDENT-BANK-AS-PRINTED-2810-1:** Beside a bill that is to pay the residents' app shows the payment details that were printed on it, also after they were changed; A bill without printed details shows today's

## Deliverables
- smplwise_vms/backend/smplwise/services/how_to_pay.py
- smplwise_vms/backend/smplwise/services/resident_bills.py
- frontend/src/electricity/pay-change-words.ts
- docs/changes/RESIDENT-BANK-AS-PRINTED-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
