# METER-REPLACE-REFUSED-READING-2810 — A final reading of a replaced meter that is not counted is said before it is saved, and on the bill

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** BILL-JUMP-REMOVE-2800, METER-REPLACE-START-2800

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
- **R-METER-REPLACE-REFUSED-READING-2810-1 / AT-METER-REPLACE-REFUSED-READING-2810-1:** A final reading that is not counted is said before the replacement is saved, with the amount and the reason, and needs a confirmation; The bill of that time says it, on the screen and on the paper, and does not wait for another approval; A replacement from before the upgrade is said in new drafts; An issued bill does not change; The same in electricity and in water

## Deliverables
- smplwise_vms/backend/smplwise/services/final_reading.py
- smplwise_vms/backend/smplwise/services/energy_store.py
- smplwise_vms/backend/smplwise/services/energy_calibration.py
- smplwise_vms/backend/smplwise/services/energy_provider.py
- smplwise_vms/backend/smplwise/services/energy_billing.py
- smplwise_vms/backend/smplwise/services/water_billing.py
- smplwise_vms/backend/smplwise/services/bill_readings.py
- smplwise_vms/backend/smplwise/routers/water.py
- frontend/src/electricity/meter-card.ts
- frontend/src/water/meter-card.ts
- docs/changes/METER-REPLACE-REFUSED-READING-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
