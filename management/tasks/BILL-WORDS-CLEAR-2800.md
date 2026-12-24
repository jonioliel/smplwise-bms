# BILL-WORDS-CLEAR-2800 — What is said about the bills is true, and the payment details have one name

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** PAY-DETAILS-CONFIRM-2800, BILL-PAPER-HOW-TO-PAY-2800, RESIDENT-BILLS-UI-2800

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
- **R-BILL-WORDS-CLEAR-2800-1 / AT-BILL-WORDS-CLEAR-2800-1:** The nine texts of docs/changes/BILL-WORDS-CLEAR-2800.md say what the system does, in Hebrew and English, and on the page of the resident in Arabic and Russian too; Each payment detail has one name in the settings, in the confirmation, on both bills and on the page of the resident; The branch, the bank account and the telephone on the PDF are read from left to right

## Deliverables
- frontend/src/electricity/pay-change-words.ts
- frontend/src/electricity/how-to-pay.ts
- frontend/src/resident/bills.ts
- smplwise_vms/backend/smplwise/services/bill_pdf_model.py
- smplwise_vms/backend/smplwise/services/bill_pdf_html.py
- docs/changes/BILL-WORDS-CLEAR-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
