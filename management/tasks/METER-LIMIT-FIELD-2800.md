# METER-LIMIT-FIELD-2800 — The limit of a meter has a field, with what its transformer can carry

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** None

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
- **R-METER-LIMIT-FIELD-2800-1 / AT-METER-LIMIT-FIELD-2800-1:** The limit of an electricity meter and of a water meter is seen and set from the page of the meter; A meter behind a transformer is offered what the transformer can carry; The audit trail says the old number and the new one

## Deliverables
- frontend/src/electricity/limit-dialog.ts
- frontend/src/electricity/meter-limit.ts
- docs/changes/METER-LIMIT-FIELD-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
