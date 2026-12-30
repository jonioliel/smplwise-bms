# UPGRADE-REHEARSAL-2850 — The upgrade rehearsal knows a backup that holds the shift teams

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-UPGRADE-REHEARSAL-2850-1 / AT-UPGRADE-REHEARSAL-2850-1:** A document only: what the rehearsal of an upgrade still has to expect of a full restore. The work itself moves to a later version

## Deliverables
- docs/changes/UPGRADE-REHEARSAL-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
