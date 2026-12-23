# CUSTOMER-SEPARATE-DETAILS-2800 — Taking apart a wrong match says which details were changed since, and with whom they stayed

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** CUSTOMER-FIXUPS-2790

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
- **R-CUSTOMER-SEPARATE-DETAILS-2800-1 / AT-CUSTOMER-SEPARATE-DETAILS-2800-1:** Before two customers are taken apart the screen lists the details that were changed since the match, and with whom each one stays; The result says it again, and each side can be corrected from there; Without a change since the match nothing is added to the screen; Whoever may not see a detail is not shown it here

## Deliverables
- docs/changes/CUSTOMER-SEPARATE-DETAILS-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
