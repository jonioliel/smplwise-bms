# BACKUP-UPLOAD-PARTS-2820 — A backup file of any size is uploaded in parts, so that it can be restored on a new computer (server)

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
- **R-BACKUP-UPLOAD-PARTS-2820-1 / AT-BACKUP-UPLOAD-PARTS-2820-1:** A backup of 300 MiB made on one installation is uploaded in parts to a new one and restored there with every file; an upload goes on after a cut; only its owner sees it; what is damaged or no backup is refused before a restore; leftovers are removed after a day

## Deliverables
- smplwise_vms/backend/smplwise/services/backup_upload.py
- smplwise_vms/backend/smplwise/routers/backup_uploads.py
- docs/changes/BACKUP-SIZE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
