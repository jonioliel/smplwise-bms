# WATER-CLIMB-WARN-2810 — A climb below the limit of a meter, beside a fall, is said before the bill is issued; an automatic water bill with one stays a draft

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-JUMP-HOLD-2800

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
- **R-WATER-CLIMB-WARN-2810-1 / AT-WATER-CLIMB-WARN-2810-1:** The issue window says the climb and its quantity, in electricity and in water, and the amount does not change; An automatic water bill whose doubtful climbs are more than a tenth of it stays a draft, and a setting turns that off

## Deliverables
- smplwise_vms/backend/smplwise/services/meter_climb.py
- docs/changes/WATER-CLIMB-WARN-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
