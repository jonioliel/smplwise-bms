# DAYS-NOT-BILLED-ALERT-2830 — Days that no bill will have are told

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
- **R-DAYS-NOT-BILLED-ALERT-2830-1 / AT-DAYS-NOT-BILLED-ALERT-2830-1:** A notice about days that no bill will have

## Deliverables
- docs/changes/DAYS-NOT-BILLED-ALERT-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
