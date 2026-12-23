# RESTORE-ERASED-2790 — A resident who was erased does not come back with a restore of an earlier backup

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMERS-2790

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
- **R-RESTORE-ERASED-2790-1 / AT-RESTORE-ERASED-2790-1:** A restore that replaces everything erases again whoever was erased since the backup; A restore that merges leaves out what the backup says about a resident who was erased; What was issued stays, and a customer who is here is not changed by the merge; The answer, the log and the backup screen say how many cards stayed out, and not whose

## Deliverables
- smplwise_vms/backend/smplwise/services/tenants/backup_lists.py
- smplwise_vms/backend/smplwise/services/customer_restore.py
- docs/changes/RESTORE-ERASED-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
