# METER-REPLAY-2820 — Old readings that a gateway sends once more after it was cut off are not counted again

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-LEVEL-MEMORY-2800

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
- **R-METER-REPLAY-2820-1 / AT-METER-REPLAY-2820-1:** The time without readings is counted once, for electricity and for water, up to the bill; A counter that fell, began again or was replaced is counted as before; What may be missing in a doubtful case is told with its amount before the bill is issued; While old readings wait, the card of the meter says until when, and an alert says that leaks of a water meter are not checked

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_counter.py
- smplwise_vms/backend/smplwise/services/energy_store.py
- smplwise_vms/backend/smplwise/services/water_runtime.py
- docs/changes/METER-REPLAY-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
