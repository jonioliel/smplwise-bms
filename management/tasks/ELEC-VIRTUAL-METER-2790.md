# ELEC-VIRTUAL-METER-2790 — A main meter that does not report is a dash, with the sum of the units under it as a virtual meter

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** ELEC-ONE-PLACE-2790, METER-TOTALS-2790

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
- **R-ELEC-VIRTUAL-METER-2790-1 / AT-ELEC-VIRTUAL-METER-2790-1:** When the main meter does not report, its number is a dash and the screen says since when; Under it stands the sum of the units, named a virtual meter; The meters page, the control page and the home page say the same

## Deliverables
- frontend/src/electricity/totals.ts
- smplwise_vms/backend/smplwise/services/meter_totals.py
- docs/changes/ELEC-VIRTUAL-METER-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
