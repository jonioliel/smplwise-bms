# RESTORE-KEEPS-REMOVED-2810 — Restore: a mail address and a no-bill decision that were removed since the backup stay removed

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** MAIL-BY-PERSON-2800, BILL-DRAFT-CLEANUP-2800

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
- **R-RESTORE-KEEPS-REMOVED-2810-1 / AT-RESTORE-KEEPS-REMOVED-2810-1:** An address that left the recipients with its person does not come back with a full restore, with or without the users; An address nobody can know about gets no notification until an administrator approves it; A merge does not bring back a decision that was taken back; A user whose personal data was deleted stays deleted after a restore and after a merge

## Deliverables
- smplwise_vms/backend/smplwise/services/notify_mail_restore.py
- smplwise_vms/backend/smplwise/services/customer_restore.py
- docs/changes/RESTORE-KEEPS-REMOVED-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
