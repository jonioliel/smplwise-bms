# SMALL-FINDINGS-ROW-2790 — The compact state row: the tile keeps its size, the heading and the hint start together

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SMALL-FINDINGS-2780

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
- **R-SMALL-FINDINGS-ROW-2790-1 / AT-SMALL-FINDINGS-ROW-2790-1:** The tile of the compact state row keeps 34 x 34 px and its heading and hint start together, on a computer, a tablet and a phone; The pixel pictures that hold the row are refreshed on the runner and each one was looked at

## Deliverables
- frontend/src/components/sw-state-panel.ts
- frontend/tests/evidence-small-findings-2780.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
