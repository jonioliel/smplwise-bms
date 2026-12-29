# SIGN-OUT-WAIT-2850 — What the user sees while a sign-out waits for the server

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
- **R-SIGN-OUT-WAIT-2850-1 / AT-SIGN-OUT-WAIT-2850-1:** The page says "signing out" from the press, the wait is bounded, and the sign-in page says when the server did not confirm

## Deliverables
- docs/changes/SIGN-OUT-WAIT-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
