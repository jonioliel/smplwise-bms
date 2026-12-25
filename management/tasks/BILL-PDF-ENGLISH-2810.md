# BILL-PDF-ENGLISH-2810 — The file of an electricity or a water bill in English, beside the Hebrew one

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** BILL-PAPER-WATER-2800, RESIDENT-BILLS-2790, BILL-PAPER-HOW-TO-PAY-2800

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
- **R-BILL-PDF-ENGLISH-2810-1 / AT-BILL-PDF-ENGLISH-2810-1:** The Hebrew file does not change by a letter, in both layouts; The English file has the numbers of the same sealed bill, says that it is a translation and that the Hebrew bill counts, and leaves what a person typed as it was written; Whoever may not have the file of a bill may not have its translation, with the same answer, in the office, at home and on the residents' gate

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_pdf_words.py
- smplwise_vms/backend/smplwise/services/tenants/gate_bills.py
- frontend/src/api/bill-pdf.ts
- frontend/src/resident/bills.ts
- docs/changes/BILL-PDF-ENGLISH-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
