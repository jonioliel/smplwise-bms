# OFFBOX-OWN-COPIES-2820 — An installation keeps to its own copies outside the computer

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
- **R-OFFBOX-OWN-COPIES-2820-1 / AT-OFFBOX-OWN-COPIES-2820-1:** Each installation now removes only the off-box copies it sent. After the upgrade, older copies stay at the target until someone deletes them there: their names do not say which installation sent them, and deleting them automatically could remove another site's copies. The target's card shows how many there are.

## Deliverables
- docs/changes/OFFBOX-OWN-COPIES-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
