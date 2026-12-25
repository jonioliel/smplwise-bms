# SENSOR-PICK-FAST-2810 — Choosing a sensor for a meter is fast on a large site; accounts and customers by name are in counting order

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-NAME-ORDER-2800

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
- **R-SENSOR-PICK-FAST-2810-1 / AT-SENSOR-PICK-FAST-2810-1:** The sensors to choose from are the same ones in the same order as before, and only the ones of the page are read whole; Accounts and customers that are listed by name are in counting order, and the search, the filters and the pages are as they were; Floors written (-1) and with the minus on the word are before floor 0

## Deliverables
- smplwise_vms/backend/smplwise/services/sensor_pick.py
- smplwise_vms/backend/smplwise/services/natural_name.py
- docs/changes/SENSOR-PICK-FAST-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
