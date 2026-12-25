# METER-CLOCK-JUMP-2810 — The count of a meter goes on when the clock of the server is corrected

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-READ-SPEED-2790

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
- **R-METER-CLOCK-JUMP-2810-1 / AT-METER-CLOCK-JUMP-2810-1:** After the clock of the server is corrected, forward or back, the count goes on with the next reading; No consumption is lost and none is counted twice; The same in electricity and in water; The change of the hour in summer and in winter changes nothing

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_clock.py
- smplwise_vms/backend/smplwise/services/energy_store.py
- smplwise_vms/backend/smplwise/services/energy_sampler.py
- smplwise_vms/backend/smplwise/services/water_sampler.py
- docs/changes/METER-CLOCK-JUMP-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
