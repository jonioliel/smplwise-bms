# PLAYER-MINIMAP-2600 — Camera player: the mini-map takes a press in its corners; the demo's dead PTZ controls are gone

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** engineering | **Hardware:** False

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
- **R-PLAYER-MINIMAP-2600-1 / AT-PLAYER-MINIMAP-2600-1:** Camera player: the mini-map takes a press in its corners; the demo's dead PTZ controls are gone; merged into the 2.60.0 train (release/2600-all), change note docs/changes/PLAYER-MINIMAP-2600.md.

## Deliverables
- Branch pilot/PLAYER-MINIMAP-2600, change note docs/changes/PLAYER-MINIMAP-2600.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
