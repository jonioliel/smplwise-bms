# BUTTON-DISABLED-2830 — A button that is off takes no press, and a physical action does not depend on the button alone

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
- **R-BUTTON-DISABLED-2830-1 / AT-BUTTON-DISABLED-2830-1:** A button that is off takes no press beside it; arming and the emergency announcement check it themselves

## Deliverables
- docs/changes/BUTTON-DISABLED-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
