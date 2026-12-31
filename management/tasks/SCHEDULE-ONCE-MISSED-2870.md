# SCHEDULE-ONCE-MISSED-2870 — A schedule on a place that runs once, and an hour that Arx missed

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** SCHEDULE-AREA-TARGET-2850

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
- **R-SCHEDULE-ONCE-MISSED-2870-1 / AT-SCHEDULE-ONCE-MISSED-2870-1:** A one-time schedule that was missed while there was no connection runs when the connection returns within ten minutes

## Deliverables
- docs/changes/SCHEDULE-ONCE-MISSED-2870.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
