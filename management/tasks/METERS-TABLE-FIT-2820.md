# METERS-TABLE-FIT-2820 — The tables of the electricity and water meters are not wider than their cards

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
- **R-METERS-TABLE-FIT-2820-1 / AT-METERS-TABLE-FIT-2820-1:** At every width from 900 to 1440 px the table is not wider than its card, in Hebrew and English, also with the longest names and the mark of an alert; A row that is higher than the others does not stop the browser in the list of meter control

## Deliverables
- frontend/src/components/sw-table.ts
- frontend/src/components/fit-rows.ts
- frontend/src/meter-control/overview.ts
- frontend/tests/unit-meters-rows-tall-2820.spec.ts
- frontend/src/screens/electricity/page-meters.ts
- frontend/src/screens/water/page-meters.ts
- frontend/src/meter-control/touches.ts
- frontend/src/meter-control/live.ts
- frontend/tests/unit-meters-table-fit-2820.spec.ts
- frontend/tests/water-meters-table-fit-2820.spec.ts
- docs/changes/METERS-TABLE-FIT-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
