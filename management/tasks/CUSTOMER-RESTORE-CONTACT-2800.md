# CUSTOMER-RESTORE-CONTACT-2800 — A contact who was removed does not come back when a backup is merged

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
- **R-CUSTOMER-RESTORE-CONTACT-2800-1 / AT-CUSTOMER-RESTORE-CONTACT-2800-1:** A restore that merges leaves a removed contact removed, with what was open to that contact; The message after the restore says how many contacts were left out; A restore that replaces brings back what the backup holds, as before

## Deliverables
- docs/changes/CUSTOMER-RESTORE-ACCESS-2800.md
- smplwise_vms/backend/tests/test_customer_restore_removed_2800.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
