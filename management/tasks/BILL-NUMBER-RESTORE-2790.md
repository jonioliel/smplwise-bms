# BILL-NUMBER-RESTORE-2790 — A bill number that was used is not given again after a restore to a new installation, across electricity and water

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** None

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
- **R-BILL-NUMBER-RESTORE-2790-1 / AT-BILL-NUMBER-RESTORE-2790-1:** Every kind of bill looks for a used number in the list and in the bills of every kind; A void bill keeps its number, and the water module may be off; Without a restore every bill gets the number it got before; The backup guide says which numbers a new installation cannot know

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_billing.py
- smplwise_vms/backend/tests/test_bill_number_restore_2790.py
- docs/user-guide/he/60-backup_HE.md
- docs/changes/BILL-NUMBER-RESTORE-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
