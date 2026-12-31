# PLACE-NAME-FLOORS-2880 — Who names a floor that is linked to no floor of the map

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
- **R-PLACE-NAME-FLOORS-2880-1 / AT-PLACE-NAME-FLOORS-2880-1:** A floor of the home system that is linked to no floor of the map is named by the floors its rooms stand on; server code, no migration, no new text, no change of the API

## Deliverables
- docs/changes/PLACE-NAME-FLOORS-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
