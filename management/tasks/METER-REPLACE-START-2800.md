# METER-REPLACE-START-2800 — A meter is replaced only with the start reading of the new one

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** METERS-EASY-CONNECT-2780, METER-SETTINGS-2790, METER-FALSE-READING-2790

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
- **R-METER-REPLACE-START-2800-1 / AT-METER-REPLACE-START-2800-1:** A replacement without a start reading is refused, in electricity and in water; A start reading far from what the new meter shows needs an explicit confirmation; The number of the old meter is never offered as the start reading of the new one

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_calibration.py
- smplwise_vms/backend/smplwise/routers/energy_meters.py
- smplwise_vms/backend/smplwise/routers/water.py
- frontend/src/electricity/meter-card.ts
- frontend/src/water/meter-card.ts
- docs/changes/METER-REPLACE-START-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
