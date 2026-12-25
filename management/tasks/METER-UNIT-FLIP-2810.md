# METER-UNIT-FLIP-2810 — One reading of a meter in another unit does not stop the meter without a word

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** METERS-RATIO-2790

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
- **R-METER-UNIT-FLIP-2810-1 / AT-METER-UNIT-FLIP-2810-1:** One reading in another unit (MWh and not kWh) does not stop the counting of the meter, or the stop is said in an alert; No consumption is lost; An issued bill does not change

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_unit.py
- smplwise_vms/backend/smplwise/services/energy_sampler.py
- smplwise_vms/backend/smplwise/services/energy_store.py
- smplwise_vms/backend/smplwise/services/water_sampler.py
- smplwise_vms/backend/smplwise/services/meter_alerts.py
- smplwise_vms/backend/smplwise/services/meter_measurements.py
- frontend/src/meter-control/meter-page.ts
- docs/changes/METER-UNIT-FLIP-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
