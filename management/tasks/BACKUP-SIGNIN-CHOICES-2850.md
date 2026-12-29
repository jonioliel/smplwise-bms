# BACKUP-SIGNIN-CHOICES-2850 — The narrower choices about signing in come back on a new computer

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
- **R-BACKUP-SIGNIN-CHOICES-2850-1 / AT-BACKUP-SIGNIN-CHOICES-2850-1:** The stricter choices about signing in are part of a backup and come back on a new computer

## Deliverables
- docs/changes/BACKUP-SIGNIN-CHOICES-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
