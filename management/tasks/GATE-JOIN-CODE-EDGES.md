# GATE-JOIN-CODE-EDGES — Administrator join code: not burned when a request is refused after matching, and the administrator is told when the number is on hold

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-GATE-JOIN-CODE-EDGES-1 / AT-GATE-JOIN-CODE-EDGES-1:** The administrator's join code is not consumed when the request is refused after the code matched, and the administrator receives a message when the number is placed on hold; Hebrew and English texts; tests for both edges; target version 2.73.

## Deliverables
- A branch of its own, tests first, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
