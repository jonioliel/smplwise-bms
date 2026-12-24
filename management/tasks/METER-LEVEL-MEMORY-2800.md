# METER-LEVEL-MEMORY-2800 — A false number that goes on adds nothing, and a meter whose limit is too low says so once

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-SETTINGS-2790, METER-FALSE-READING-2790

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
- **R-METER-LEVEL-MEMORY-2800-1 / AT-METER-LEVEL-MEMORY-2800-1:** A false number that goes on for an hour and comes back adds nothing beyond what the meter measured; A meter at 3, 20 and 50 times its limit is counted whole, with one jump on the bill; A reading that was not counted and can have been true is on the bill with its amount; One alert for a meter whose limit is too low, until a person sets the limit

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_counter.py
- smplwise_vms/backend/smplwise/services/energy_store.py
- smplwise_vms/backend/smplwise/services/meter_limits.py
- docs/changes/METER-LEVEL-MEMORY-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
