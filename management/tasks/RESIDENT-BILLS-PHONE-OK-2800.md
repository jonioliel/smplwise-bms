# RESIDENT-BILLS-PHONE-OK-2800 — The bills of a resident in the residents' app after a new phone number on the card: the rule that the owner chooses

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-2790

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
- **R-RESIDENT-BILLS-PHONE-OK-2800-1 / AT-RESIDENT-BILLS-PHONE-OK-2800-1:** The owner decides whether another administrator may approve the older bills also after the first week from the change of the number; The rule is written here when the owner has chosen it

## Deliverables
- docs/changes/RESIDENT-BILLS-PHONE-OK-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
