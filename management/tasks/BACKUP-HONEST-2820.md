# BACKUP-HONEST-2820 — Nobody is told that there is a good backup when there is none (server)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-BACKUP-HONEST-2820-1 / AT-BACKUP-HONEST-2820-1:** If "the last backup has missing measurements" appears, do not delete old backups before you check. The message also stays after a very old backup was restored on purpose.

## Deliverables
- docs/changes/BACKUP-HONEST-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
