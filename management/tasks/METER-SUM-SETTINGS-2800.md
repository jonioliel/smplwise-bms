# METER-SUM-SETTINGS-2800 — How a sum of meters is shown is a choice in the settings, and a virtual meter is named in the load now and in the monthly report

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** ELEC-VIRTUAL-METER-2790, METER-TOTALS-2790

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
- **R-METER-SUM-SETTINGS-2800-1 / AT-METER-SUM-SETTINGS-2800-1:** The sum of several main meters nobody placed is the units or a dash, as chosen in the settings; The numbers of the meters page are of the chosen place or of the whole building, as chosen in the settings; The defaults are what 2.79 shows; The load now and the monthly report show a dash and a virtual meter when the main meter has no number

## Deliverables
- frontend/src/screens/electricity/settings-sums.ts
- smplwise_vms/backend/smplwise/services/meter_totals.py
- docs/changes/METER-SUM-SETTINGS-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
