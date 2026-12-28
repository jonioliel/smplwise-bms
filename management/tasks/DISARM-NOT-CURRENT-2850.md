# DISARM-NOT-CURRENT-2850 — Disarming works while the state on the screen is not current (document: DISARM-NOT-CURRENT-FIX.md)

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
- **R-DISARM-NOT-CURRENT-2850-1 / AT-DISARM-NOT-CURRENT-2850-1:** Disarming works while the state on the screen is not current (document: DISARM-NOT-CURRENT-FIX.md)

## Deliverables
- docs/changes/RELEASE-2831-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
