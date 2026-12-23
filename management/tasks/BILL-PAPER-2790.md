# BILL-PAPER-2790 — The paper of an electricity bill: columns, quantities, names in English and the second page; the history of an account begins with the account

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-TURNOVER-2780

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
- **R-BILL-PAPER-2790-1 / AT-BILL-PAPER-2790-1:** The heading of a column of numbers stands over the numbers and a quantity reads as in a Hebrew sentence; A text with no Hebrew or Arabic letter is laid out from the left, on the screen and in the PDF; On a bill of two pages the past periods and the notes go to the second page together, and the mark of the bill is on every page; The words, the numbers and the order of the page do not change; an issued bill keeps its file; The history, the comparison and the chart begin on the first day of the account

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_pdf_html.py
- frontend/src/electricity/elec-bill-paper.ts
- docs/changes/BILL-PAPER-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
