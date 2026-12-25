# BACKUP-SHARED-FILES-2830 — The stored files of a site are kept once and shared by all its automatic backups (server)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** BACKUP-SIZE-2820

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
- **R-BACKUP-SHARED-FILES-2830-1 / AT-BACKUP-SHARED-FILES-2830-1:** Seven daily copies of a site with 5 GiB of files take about as much space as one of them; every copy can still be restored and downloaded whole; no copy a customer has today is deleted or changed

## Deliverables
- smplwise_vms/backend/smplwise/services/backup.py

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
