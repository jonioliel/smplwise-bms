# GATE-POOL-CHUNKS — Split the broad Playwright jobs into chunks of one or two workers

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** engineering | **Hardware:** False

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
- **R-GATE-POOL-CHUNKS-1 / AT-GATE-POOL-CHUNKS-1:** Wide Playwright jobs are split into chunks of 1-2 workers so they neither wait behind small jobs nor get cut by the time limit; a before and after timing from recorded runs goes in the change note. Low priority, after the weekend.

## Deliverables
- A branch of its own, the engine change, timing comparison, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
