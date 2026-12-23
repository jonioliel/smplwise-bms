# BILL-PAPER-WATER-2800 — The file of a water bill has the same page as the electricity bill, also for the staff

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-PAPER-2790, RESIDENT-BILLS-2790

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
- **R-BILL-PAPER-WATER-2800-1 / AT-BILL-PAPER-WATER-2800-1:** A water bill has a file with the page of the electricity bill, in the language of the bill; The file a resident opens and the file the staff open are the same; The words and the numbers are those of the bill on the screen; The file of an electricity bill does not change

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_pdf_html.py
- docs/changes/BILL-PAPER-WATER-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
