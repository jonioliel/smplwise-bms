# BACKUP-SIZE-2820 — A backup file that is too large is called so, and the free space is checked before every copy (server)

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
- **R-BACKUP-SIZE-2820-1 / AT-BACKUP-SIZE-2820-1:** A file over the limit is refused with its size and the limit; without free space no partial file is written, no good copy is lost and the administrators are told; an upgrade without room for the whole copy still gets the tables, and says what is missing

## Deliverables
- smplwise_vms/backend/smplwise/services/backup.py
- smplwise_vms/backend/smplwise/services/backup_space.py
- smplwise_vms/backend/smplwise/routers/backup.py
- docs/changes/BACKUP-SIZE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
