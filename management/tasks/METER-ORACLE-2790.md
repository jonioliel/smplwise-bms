# METER-ORACLE-2790 — The counting of the meters is checked against invented meters whose right total is known

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** qa | **Hardware:** False

**Dependencies:** METER-FALSE-READING-2790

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
- **R-METER-ORACLE-2790-1 / AT-METER-ORACLE-2790-1:** The total of a healthy meter is the truth, at most one reading late, and at no moment is more counted than was used; For every other kind of meter the number of cases that fail is written with its reason, and it only goes down; The product does not change

## Deliverables
- smplwise_vms/backend/tests/meter_oracle.py
- smplwise_vms/backend/tests/test_meter_oracle_2790.py
- docs/changes/METER-ORACLE-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
