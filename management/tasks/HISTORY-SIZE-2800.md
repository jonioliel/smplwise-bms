# HISTORY-SIZE-2800 — The disk space of old readings is given back, without holding the other work

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** HISTORY-SIZE-2790, HISTORY-DELETE-2800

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
- **R-HISTORY-SIZE-2800-1 / AT-HISTORY-SIZE-2800-1:** The file of the readings gets smaller after old readings are gone; While it does, no write waits longer than a limit that is measured and written down, with 107 meters; A stop or a power cut in the middle loses nothing, proved by repeated stops; Without that proof the row does not board

## Deliverables
- scripts/prove_history_rebuild.py
- docs/changes/HISTORY-SIZE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
