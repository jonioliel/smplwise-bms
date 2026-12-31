# RESTORE-SIGNIN-NOTICE-2870 — After a restore on a new installation, say that sign-in settings are to be chosen again

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-RESTORE-SIGNIN-NOTICE-2870-1 / AT-RESTORE-SIGNIN-NOTICE-2870-1:** After a restore on another installation, the page says that sign-in settings are to be chosen again

## Deliverables
- docs/changes/RESTORE-SIGNIN-NOTICE-2870.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
