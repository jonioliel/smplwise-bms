# BILL-SAME-DAYS-WARN-2800 — Before a bill is issued: days that were billed already on the same meter, and readings that were not ordinary

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** TURNOVER-SEAL-2790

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
- **R-BILL-SAME-DAYS-WARN-2800-1 / AT-BILL-SAME-DAYS-WARN-2800-1:** A meter that is divided between accounts up to a whole is not said; over a whole the other bills and the days are named; A jump, counted or not, a restart and a reading that is still held are said with the day and the amount; Days whose readings were deleted are said and stop nothing; The automatic generation leaves such a bill as a draft, and the notice and the list say why; Issuing anyway is kept with who and when; Two people who issue together: the second one is told

## Deliverables
- smplwise_vms/backend/smplwise/services/before_issue.py
- smplwise_vms/backend/smplwise/services/bill_same_days.py
- smplwise_vms/backend/smplwise/services/bill_readings.py
- frontend/src/electricity/before-issue.ts
- docs/changes/BILL-SAME-DAYS-WARN-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
