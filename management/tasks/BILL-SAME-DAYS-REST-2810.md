# BILL-SAME-DAYS-REST-2810 — Before a bill is issued: an approval is remembered for every part of a multiplied meter and ends with its bill, a settled reading is no reason any more, one automatic bill never stops the others

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800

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
- **R-BILL-SAME-DAYS-REST-2810-1 / AT-BILL-SAME-DAYS-REST-2810-1:** A multiplied meter with a part of 1 or less is asked about once, and its automatic bill is issued after one approval; An approval on a cancelled bill does not silence the next bill; a correction in force keeps it; A draft whose reading was settled is not shown as waiting; Something unexpected in one automatic bill leaves only that bill a draft, with a reason and a line in the audit log

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_same_days.py
- smplwise_vms/backend/smplwise/services/before_issue.py
- smplwise_vms/backend/smplwise/services/bill_ledger.py
- docs/changes/BILL-SAME-DAYS-REST-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
