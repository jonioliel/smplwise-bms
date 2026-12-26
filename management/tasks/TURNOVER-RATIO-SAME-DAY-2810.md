# TURNOVER-RATIO-SAME-DAY-2810 — A customer leaves on the day the transformer ratio changes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METERS-RATIO-REST-2810, TURNOVER-HOUR-AND-CARD-2800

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
- **R-TURNOVER-RATIO-SAME-DAY-2810-1 / AT-TURNOVER-RATIO-SAME-DAY-2810-1:** Each of the two bills is by the ratio of its own hours; The two bills together are what the meter counted

## Deliverables
- docs/changes/TURNOVER-RATIO-SAME-DAY-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
