# RESIDENT-VIEW-SUMS-2830 — The customer's card shows the sum of a bill as the residents' app shows it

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
- **R-RESIDENT-VIEW-SUMS-2830-1 / AT-RESIDENT-VIEW-SUMS-2830-1:** The customer's card shows the sum of a bill as the residents' app shows it

## Deliverables
- docs/changes/RELEASE-2830-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
