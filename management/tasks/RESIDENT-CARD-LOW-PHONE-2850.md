# RESIDENT-CARD-LOW-PHONE-2850 — The card of a resident is whole on a low phone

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
- **R-RESIDENT-CARD-LOW-PHONE-2850-1 / AT-RESIDENT-CARD-LOW-PHONE-2850-1:** The card of a resident is whole on a low phone; at 360x620 it is still cut

## Deliverables
- docs/changes/RESIDENT-CARD-LOW-PHONE-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
