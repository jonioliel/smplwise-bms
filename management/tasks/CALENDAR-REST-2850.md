# CALENDAR-REST-2850 — What the calendar rooms work of 2.83 left for later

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
- **R-CALENDAR-REST-2850-1 / AT-CALENDAR-REST-2850-1:** "this and following" keeps the dates that were taken out of a series, the screens name the whole series when it is cancelled, and a series is compared on the dates that it holds

## Deliverables
- docs/changes/CALENDAR-REST-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
