# METER-TREE-ONLY-MAIN-2800 — The only main meter is proposed as the feeder of the others only where it can be true, and taking such proposals together asks first

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** METER-CONTROL-SERVER-2780, METER-CONTROL-2780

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
- **R-METER-TREE-ONLY-MAIN-2800-1 / AT-METER-TREE-ONLY-MAIN-2800-1:** The main meter is not proposed when another meter stands at the top of the tree in the building, when it is in another building, or when it measured clearly less in the last day than the meters it would feed; Take all suggestions asks first, with the names, when a proposal rests only on there being one main meter; a refusal changes nothing; The other proposals are as they were

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_tree.py
- smplwise_vms/backend/smplwise/routers/energy_control.py
- frontend/src/electricity/meter-tree-model.ts
- frontend/src/screens/electricity/settings-tree.ts
- docs/changes/METER-TREE-ONLY-MAIN-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
