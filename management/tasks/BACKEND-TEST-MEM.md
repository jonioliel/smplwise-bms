# BACKEND-TEST-MEM — Find why backend test memory grows with the number of tests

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
- **R-BACKEND-TEST-MEM-1 / AT-BACKEND-TEST-MEM-1:** Find the cause of memory growth in the backend tests as the number of tests grows, starting with a small experiment on a workstation (growth per test, per fixture, per module); the finding and a proposed fix are written in a document, and the fix itself is a separate row. Low priority, after the weekend.

## Deliverables
- A short experiment, a document with the finding

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
