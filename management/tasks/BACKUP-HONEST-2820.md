# BACKUP-HONEST-2820 — Nobody is told that there is a good backup when there is none (server)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** IN_PROGRESS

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
- **R-BACKUP-HONEST-2820-1 / AT-BACKUP-HONEST-2820-1:** An uploaded file or a copy of the tables alone does not count as this installation's backup; a backup without its electricity or water measurements is marked, opens the notification and never pushes out the last one that has them, here and off the machine

## Deliverables
- smplwise_vms/backend/smplwise/services/backup.py
- smplwise_vms/backend/smplwise/services/backup_measured.py
- smplwise_vms/backend/smplwise/services/backup_offbox.py
- docs/changes/BACKUP-HONEST-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
