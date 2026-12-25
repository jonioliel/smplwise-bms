# ELEC-CLIMB-WARN-2810 — An automatic electricity bill with a large doubtful climb of a meter stays a draft, with a setting of its own

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** WATER-CLIMB-WARN-2810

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
- **R-ELEC-CLIMB-WARN-2810-1 / AT-ELEC-CLIMB-WARN-2810-1:** An automatic electricity bill whose doubtful climbs are more than a tenth of it stays a draft and says why; a person issues it; A setting sends it as usual, and water keeps its own; No amount changes

## Deliverables
- docs/changes/ELEC-CLIMB-WARN-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
