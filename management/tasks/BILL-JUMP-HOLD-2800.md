# BILL-JUMP-HOLD-2800 — A bill with an unusual jump of a meter waits for an approval with a reason

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-FALSE-READING-2790, BILL-SAME-DAYS-WARN-2800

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
- **R-BILL-JUMP-HOLD-2800-1 / AT-BILL-JUMP-HOLD-2800-1:** A jump beyond the ordinary pace of its meter that changes the bill by more than 1 % leaves the bill a draft, and it is issued only by whoever manages the bills, with a reason that stays in its history; A healthy meter whose limit is too low does not stop its bills; above 50 times the limit it is asked about once; The automatic generation issues the other bills, and a turnover is saved and says that the final bill waits; Electricity and water alike

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_pace.py
- smplwise_vms/backend/smplwise/services/bill_readings.py
- smplwise_vms/backend/smplwise/services/before_issue.py
- frontend/src/electricity/before-issue.ts
- docs/changes/BILL-JUMP-HOLD-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
