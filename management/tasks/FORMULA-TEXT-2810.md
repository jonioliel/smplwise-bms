# FORMULA-TEXT-2810 — The text of an account formula keeps its brackets

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METERS-RATIO-2790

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
- **R-FORMULA-TEXT-2810-1 / AT-FORMULA-TEXT-2810-1:** A sum that is subtracted is written in brackets, in electricity and in water; The calculation does not change

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_formula.py
- docs/changes/FORMULA-TEXT-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
