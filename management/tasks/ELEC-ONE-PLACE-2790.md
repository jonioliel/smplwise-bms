# ELEC-ONE-PLACE-2790 — How much a building used is one number on the meters page, the control page, the home page and the monthly report, with the units and the difference beside it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** METER-TOTALS-2790, ELEC-METERS-2780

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
- **R-ELEC-ONE-PLACE-2790-1 / AT-ELEC-ONE-PLACE-2790-1:** The same building and the same place are the same number on every screen; Beside the number of a main meter stand what the units measured and the difference; The home page counts every meter the person may see; Without a main meter, or when it has no number, the screen says the sum of the units and why

## Deliverables
- frontend/src/electricity/totals-read.ts
- frontend/src/electricity/totals.ts
- frontend/src/api/electricity-totals.ts
- frontend/tests/elec-one-number-2790.spec.ts
- docs/changes/ELEC-ONE-PLACE-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
