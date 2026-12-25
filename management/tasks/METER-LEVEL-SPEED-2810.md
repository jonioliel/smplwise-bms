# METER-LEVEL-SPEED-2810 — The level memory costs nothing on a plain reading, and a bill says what it cannot explain

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-METER-LEVEL-SPEED-2810-1 / AT-METER-LEVEL-SPEED-2810-1:** A plain reading comes to what the rules come to, with one copy of the state; A consumption that differs from its readings without a known cause is said without a cause; An opening or closing reading that is a false number is said to be one, on the bill of electricity and on the one of water

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_counter.py
- smplwise_vms/backend/smplwise/services/energy_billing.py
- docs/changes/METER-LEVEL-SPEED-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
