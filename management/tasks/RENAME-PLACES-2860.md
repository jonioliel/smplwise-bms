# RENAME-PLACES-2860 — A name of our own for a floor or a room of the home system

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
- **R-RENAME-PLACES-2860-1 / AT-RENAME-PLACES-2860-1:** A floor, a sub-area and a room get a name of our own from the menus of the devices screen, and the linked place of the map takes it when it is marked; a meter with a place of its own goes under the floor by the link of the two floors, and by the name only without a link; the screens find a room by its id and not by its name; editing sub-areas goes by every floor of the map that the rooms stand on

## Deliverables
- docs/changes/RENAME-PLACES-2860.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
