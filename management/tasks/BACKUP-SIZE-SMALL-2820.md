# BACKUP-SIZE-SMALL-2820 — The backup page tells the size, the limit, and when there is no room

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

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
- **R-BACKUP-SIZE-SMALL-2820-1 / AT-BACKUP-SIZE-SMALL-2820-1:** The size of every backup: its size is written beside every backup. A file that is too large is stopped before it is sent, with an explanation of how to restore it all the same. If a copy was not made because there is no free space, the screen says how much is missing.

## Deliverables
- docs/changes/BACKUP-SIZE-SMALL-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
