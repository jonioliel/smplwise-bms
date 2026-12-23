# BILL-JUMP-HOLD-2800 — A bill that holds a jump of a meter that was counted stays a draft until a person approves it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-BILL-JUMP-HOLD-2800-1 / AT-BILL-JUMP-HOLD-2800-1:** An automatic bill with a jump that was counted is not issued by itself: it stays a draft and says why; A person sees the day and the quantity of the jump and approves the bill, or does not; A bill without a jump is issued as before; The same in electricity and in water

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_ledger.py
- docs/changes/BILL-JUMP-HOLD-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
