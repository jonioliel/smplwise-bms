# METER-FALSE-READING-2790 — A reset or a jump of a meter counts only after a new reading goes on from it, electricity and water

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P0 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-CONTROL-SERVER-2780, METER-READ-SPEED-2790, METER-SETTINGS-2790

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
- **R-METER-FALSE-READING-2790-1 / AT-METER-FALSE-READING-2790-1:** A single reading that does not fit the sequence is not counted as consumption; A reset or a jump counts only after a new reading that goes on from it, and a reset that the meter announces only when its number is possible in the time that passed; A jump is written with its quantity and with a note on the bill, whether it was counted or not; the known limits are in the change document; Meters that report as they should give the same bills as before; The same rule in electricity and in water

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_counter.py
- docs/changes/METER-FALSE-READING-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
