# BILL-REVIEW-FIXES-2800 — Six corrections of the 2.80 bills: a deleted account, a jump that was taken off, days that need no bill, the sentence of the paper, its notes and their causes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-JUMP-REMOVE-2800, BILL-DRAFT-CLEANUP-2800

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
- **R-BILL-REVIEW-FIXES-2800-1 / AT-BILL-REVIEW-FIXES-2800-1:** A correction is computed and issued after its account was deleted, and a deleted account gets no new bill; What was taken off an issued bill is not counted either in the months of a resident, the periods of the account and the empty days of a turnover, each jump once; Days that need no bill are not said to wait for one; The paper says that the consumption is less what was taken off, and the note about it is never cut; What was taken off is not explained by a calibration too, and a calibration beside it says its own part; An issued bill stays as it was; Electricity and water alike; The notice after the upgrade says how many addresses of the outgoing mail get less and how many are nobody's, and names none, in Hebrew and in English; The settings of the outgoing mail say which addresses belong to no user

## Deliverables
- smplwise_vms/backend/smplwise/services/bill_removed.py
- smplwise_vms/backend/smplwise/services/energy_billing.py
- smplwise_vms/backend/smplwise/services/water_billing.py
- smplwise_vms/backend/smplwise/services/resident_bills.py
- frontend/src/electricity/elec-format.ts
- docs/changes/BILL-REVIEW-FIXES-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
