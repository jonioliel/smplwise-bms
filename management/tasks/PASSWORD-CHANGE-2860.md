# PASSWORD-CHANGE-2860 — Changing a password on request

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-PASSWORD-CHANGE-2860-1 / AT-PASSWORD-CHANGE-2860-1:** An Arx user changes their own password in the account page, an administrator changes the password of another Arx user, and the user is told

## Deliverables
- docs/changes/PASSWORD-CHANGE-2860.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
