# BILL-PAPER-HOW-TO-PAY-2800 — The printed electricity and water bill says how to pay, as on the day it was issued

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-UI-2800, PAY-DETAILS-CONFIRM-2800, BILL-PAPER-2790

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
- **R-BILL-PAPER-HOW-TO-PAY-2800-1 / AT-BILL-PAPER-HOW-TO-PAY-2800-1:** How to pay is sealed into a bill when it is issued and printed after the sum; a bill issued before keeps its paper to the letter; It is not printed when the setting is off, nothing is to pay, or the bill corrects a paid one; the setting prints by default; The usual bill stays on the same number of pages in both PDF layouts, and the longest details stay inside the sheet

## Deliverables
- smplwise_vms/backend/smplwise/services/how_to_pay.py
- smplwise_vms/backend/smplwise/services/bill_pdf_html.py
- smplwise_vms/backend/smplwise/services/bill_pdf_engine.py
- frontend/src/electricity/elec-bill-paper.ts
- frontend/src/screens/water/page-bills.ts
- docs/changes/BILL-PAPER-HOW-TO-PAY-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
