# BACKUP-NOT-INCLUDED-2820 — A project backup says what it does not have, and carries the pictures of its rows

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** IN_PROGRESS

**Owner role:** fullstack | **Hardware:** False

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
- **R-BACKUP-NOT-INCLUDED-2820-1 / AT-BACKUP-NOT-INCLUDED-2820-1:** The page, the restore dialog, the message after a restore and the archive itself name what is on the installation and not in the backup; the pictures of case items, residents' inquiries, sites and buildings come back; a new table that is neither carried nor named fails a test

## Deliverables
- smplwise_vms/backend/smplwise/services/backup_left_out.py
- smplwise_vms/backend/smplwise/services/backup.py
- frontend/src/components/sw-backup-left-out.ts
- docs/changes/BACKUP-NOT-INCLUDED-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
