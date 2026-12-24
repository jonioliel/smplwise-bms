# BILL-JUMP-REMOVE-2800 — A false jump of a meter is taken off a draft bill, with an amount and a reason

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** BILL-JUMP-HOLD-2800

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
- **R-BILL-JUMP-REMOVE-2800-1 / AT-BILL-JUMP-REMOVE-2800-1:** Whoever issues bills takes a false jump off a draft or puts it back, with a reason, never more than the jump and never below zero; The paper has the amount and the time, the log of the bill has the name and the reason too, and the readings stay; A jump over the end of a period leaves both bills, each its own part, and the next bill says which bill it waits for; Electricity and water alike

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_removed.py
- smplwise_vms/backend/smplwise/services/energy_consumption.py
- frontend/src/electricity/bill-jump.ts
- docs/changes/BILL-JUMP-REMOVE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
