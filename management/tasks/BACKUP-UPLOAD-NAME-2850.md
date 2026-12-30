# BACKUP-UPLOAD-NAME-2850 — Two backup files uploaded in the same second are both kept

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
- **R-BACKUP-UPLOAD-NAME-2850-1 / AT-BACKUP-UPLOAD-NAME-2850-1:** Two backup files that are uploaded in the same second are both kept, and an upload counts the space that a backup beside it has still to take

## Deliverables
- docs/changes/BACKUP-UPLOAD-NAME-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
