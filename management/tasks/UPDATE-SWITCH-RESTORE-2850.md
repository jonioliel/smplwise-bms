# UPDATE-SWITCH-RESTORE-2850 — "install updates from Arx" that was off is off on a new computer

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
- **R-UPDATE-SWITCH-RESTORE-2850-1 / AT-UPDATE-SWITCH-RESTORE-2850-1:** "install updates from Arx" that was off is off on a new computer that is restored from a backup

## Deliverables
- docs/changes/UPDATE-SWITCH-RESTORE-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
