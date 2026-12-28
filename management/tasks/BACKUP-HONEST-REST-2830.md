# BACKUP-HONEST-REST-2830 — What is left of "nobody is told that there is a good backup when there is none" (server, 2.83)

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
- **R-BACKUP-HONEST-REST-2830-1 / AT-BACKUP-HONEST-REST-2830-1:** The health and the readiness pages say what a backup misses; the server can start a new count of the measurements, and the button that asks for it is BACKUP-START-HERE-2830

## Deliverables
- docs/changes/BACKUP-HONEST-REST-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
