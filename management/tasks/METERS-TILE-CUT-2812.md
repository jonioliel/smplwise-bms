# METERS-TILE-CUT-2812 — A number on a tile of meter control is never cut

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-METERS-TILE-CUT-2812-1 / AT-METERS-TILE-CUT-2812-1:** Meter control, the view of tiles: a large number is always shown whole. Before, a narrow tile could cut its first digit, for example 7,288 instead of 107,288. When there is no room for both, the unit is not shown beside the number.

## Deliverables
- docs/changes/METERS-TILE-CUT-2812.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
