# HISTORY-SIZE-2790 — The state history keeps the numbers of the electricity meters thinned

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-CONTROL-SERVER-2780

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
- **R-HISTORY-SIZE-2790-1 / AT-HISTORY-SIZE-2790-1:** A connected meter keeps one value an hour of each measurement in the state history, or one every five minutes when its sensor is on a map, and every outage with its time; Every other entity, the map, the tickets, the reports and the bills are as before; What was stored before the rule is not rewritten and stays until it is 30 days old

## Deliverables
- docs/changes/HISTORY-SIZE-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
