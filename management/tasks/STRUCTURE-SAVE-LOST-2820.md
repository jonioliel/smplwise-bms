# STRUCTURE-SAVE-LOST-2820 — A change of a unit is not lost while another one is saved

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SMALL-FINDINGS-2810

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
- **R-STRUCTURE-SAVE-LOST-2820-1 / AT-STRUCTURE-SAVE-LOST-2820-1:** What is typed in one field of a unit stays when the other is saved; Enter in a field during a save is sent after it

## Deliverables
- frontend/src/tenants/tenants-structure.ts
- frontend/tests/evidence-tenants-structure-2690.spec.ts
- docs/changes/STRUCTURE-SAVE-LOST-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
