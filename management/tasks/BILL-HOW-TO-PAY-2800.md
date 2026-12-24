# BILL-HOW-TO-PAY-2800 — A bill that is not paid says how to pay, with the words and the payment details of the settings

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-2790, RESIDENT-BILLS-UI-2800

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
- **R-BILL-HOW-TO-PAY-2800-1 / AT-BILL-HOW-TO-PAY-2800-1:** The billing settings have a text "how to pay" and payment details, and whoever may change the billing settings changes them; They stand on every bill that is not paid, on the resident's page and in its file, and not on a paid one; Without a text nothing is shown; The system does not collect money and does not ask for a card; A change is written in the audit log

## Deliverables
- smplwise_vms/backend/smplwise/services/how_to_pay.py
- frontend/src/electricity/how-to-pay.ts
- docs/changes/RESIDENT-BILLS-UI-2800.md
- docs/changes/BILL-PAPER-HOW-TO-PAY-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
