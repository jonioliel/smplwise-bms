# ACCESS-NAMES-AUTOMATIONS-2780 — Names instead of codes on the users page, and answers that fit an installation before its first sync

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
- **R-ACCESS-NAMES-AUTOMATIONS-2780-1 / AT-ACCESS-NAMES-AUTOMATIONS-2780-1:** A permission is shown by its name; every GET route answers on an empty installation without a 500; the automations screen says it was not synced yet

## Deliverables
- docs/changes/ACCESS-NAMES-AUTOMATIONS-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
