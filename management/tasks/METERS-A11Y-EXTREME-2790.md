# METERS-A11Y-EXTREME-2790 — Meter control with the numbers of real installations: power given back, many floors, big meters on a phone and a tablet

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METER-CONTROL-2780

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
- **R-METERS-A11Y-EXTREME-2790-1 / AT-METERS-A11Y-EXTREME-2790-1:** Power that is given back has a line, a triangle and a scale by its size, its number keeps the minus, and a building that gives back shows no shares; Every floor of the tree can be reached in a building of 15 floors at 1366 x 768; Back from a meter returns to the page of the list, of the alerts or of the board it was opened from; At 360, 390, 768 and 1024 every number of a big meter stays in its card and covers no other, the page does not move, and no number is smaller than 11 px

## Deliverables
- frontend/src/meter-control/*
- frontend/tests/unit-meters-a11y-extreme-2790.spec.ts
- docs/changes/METERS-A11Y-EXTREME-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
