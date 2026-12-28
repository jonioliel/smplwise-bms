# HOME-CONFIRM-DOUBLE-2830 — A double tap does not answer a question that has just opened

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
- **R-HOME-CONFIRM-DOUBLE-2830-1 / AT-HOME-CONFIRM-DOUBLE-2830-1:** The "yes" of a question in the home interface, and of the door question of a call, counts only once the question has stood for 800 ms, so a double tap does not answer it

## Deliverables
- docs/changes/HOME-CONFIRM-DOUBLE-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
