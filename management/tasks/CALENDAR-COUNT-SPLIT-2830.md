# CALENDAR-COUNT-SPLIT-2830 — A series that is split goes on counting its dates

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-CALENDAR-COUNT-SPLIT-2830-1 / AT-CALENDAR-COUNT-SPLIT-2830-1:** A series with a number of dates that is edited from a date on keeps its number, and is compared on the dates that are stored

## Deliverables
- docs/changes/CALENDAR-COUNT-SPLIT-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
