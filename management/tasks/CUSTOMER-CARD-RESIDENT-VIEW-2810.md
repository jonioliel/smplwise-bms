# CUSTOMER-CARD-RESIDENT-VIEW-2810 — The card of a customer shows what the resident sees

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-CUSTOMER-CARD-RESIDENT-VIEW-2810-1 / AT-CUSTOMER-CARD-RESIDENT-VIEW-2810-1:** The card of a customer shows what each of its residents sees of the bills in the app, by the rules of the residents' app itself; Whoever does not keep the bills does not see it

## Deliverables
- docs/changes/CUSTOMER-CARD-RESIDENT-VIEW-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
