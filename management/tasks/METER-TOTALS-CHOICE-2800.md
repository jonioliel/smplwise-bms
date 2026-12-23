# METER-TOTALS-CHOICE-2800 — The settings choose what is shown for several main meters that are not arranged, and for a floor

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** METER-TOTALS-2790, ELEC-ONE-PLACE-2790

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
- **R-METER-TOTALS-CHOICE-2800-1 / AT-METER-TOTALS-CHOICE-2800-1:** With several main meters that are not arranged yet: the sum of the units and why (as delivered), or a dash; With a floor chosen on the page of the meters: the numbers of the floor (as delivered), or of the whole building, and the screen says which; The choice is one for all the screens and the monthly report; Without a change in the settings everything is as in 2.79; A bill does not change

## Deliverables
- docs/changes/METER-TOTALS-CHOICE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
