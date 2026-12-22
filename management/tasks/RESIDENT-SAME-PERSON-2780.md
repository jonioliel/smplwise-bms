# RESIDENT-SAME-PERSON-2780 — The residents' page: a request and its answer belong to one person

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
- **R-RESIDENT-SAME-PERSON-2780-1 / AT-RESIDENT-SAME-PERSON-2780-1:** A request goes only with a session of the device it was made for; an answer reaches only the person it was asked for; a new request without the two rules fails the spec

## Deliverables
- docs/changes/RESIDENT-SAME-PERSON-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
