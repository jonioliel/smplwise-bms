# BACKUP-HONEST-REST-2830 — A new start for the measurements of the backup, the hourly history, and files that are gone (server)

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
- **R-BACKUP-HONEST-REST-2830-1 / AT-BACKUP-HONEST-REST-2830-1:** A manager can say that missing measurements are meant: a backup starts the comparison again, the last good one is held for the days of the setting, and nothing starts when a file cannot be read; lost hours are missed; files on record that are gone are a number on the health page; the readiness page says what is missing

## Deliverables
- smplwise_vms/backend/smplwise/services/backup_measured.py
- smplwise_vms/backend/smplwise/services/backup.py
- smplwise_vms/backend/smplwise/routers/backup.py
- docs/changes/BACKUP-HONEST-REST-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
