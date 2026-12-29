# INTAKE-SAVE-LIMIT-2850 — A save in the approval queue ends, and says what is known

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
- **R-INTAKE-SAVE-LIMIT-2850-1 / AT-INTAKE-SAVE-LIMIT-2850-1:** A save in the queue of requests ends after 20 seconds without an answer, and the screen reads what happened

## Deliverables
- docs/changes/INTAKE-SAVE-LIMIT-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
