# METER-REPLACE-START-2800 — A meter is replaced only with a start reading that a person read

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** METERS-EASY-CONNECT-2780, METER-SETTINGS-2790, METER-FALSE-READING-2790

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
- **R-METER-REPLACE-START-2800-1 / AT-METER-REPLACE-START-2800-1:** The server asks for the start reading in both replacements, electricity and water, and in their previews; On the screen the field is empty, and beside it stands what the meter shows now, when that is no longer the old meter; A start reading that is far from what the meter shows is said for every meter, electricity and water; The case of a replaced meter in the check against invented meters has no failure left

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_calibration.py
- frontend/src/electricity/meter-card.ts
- frontend/src/water/meter-card.ts
- docs/changes/METER-REPLACE-START-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
