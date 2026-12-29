# FIRE-BAR-ON-TOP-2850 — The red bar of a fire alarm over every open window

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-FIRE-BAR-ON-TOP-2850-1 / AT-FIRE-BAR-ON-TOP-2850-1:** The bar of a fire alarm stays above an open window, drawer, editor and player. It is drawn in the labelled demo only for now

## Deliverables
- docs/changes/FIRE-BAR-ON-TOP-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
