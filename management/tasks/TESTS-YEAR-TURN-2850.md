# TESTS-YEAR-TURN-2850 — The customer specs have a clock of their own, so the turn of the year does not change them. Tests only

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
- **R-TESTS-YEAR-TURN-2850-1 / AT-TESTS-YEAR-TURN-2850-1:** The customer specs have a clock of their own, so the turn of the year does not change them. Tests only

## Deliverables
- docs/changes/RELEASE-2850-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
