# SUBAREA-STATE-2860 — The row of a sub-area says whether something in it is on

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
- **R-SUBAREA-STATE-2860-1 / AT-SUBAREA-STATE-2860-1:** The row of a sub-area on the home screen says whether something in it is on, and how many of each kind, not of the lights alone

## Deliverables
- docs/changes/SUBAREA-STATE-2860.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
