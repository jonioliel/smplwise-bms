# ROW-UNDER-FINGER-2880 — A press never acknowledges an alert that just came under the finger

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
- **R-ROW-UNDER-FINGER-2880-1 / AT-ROW-UNDER-FINGER-2880-1:** In the water alerts, the generator alerts and the notification centre, a press right after the rows moved does not reach the alert that took the place of another one; the alert of a shift had this rule since 2.82 and now uses the shared one

## Deliverables
- docs/changes/ROW-UNDER-FINGER-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
