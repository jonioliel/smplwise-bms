# GATE-EDGE-VISIBILITY — Request line and counters for the public gate, and a cap on the failure line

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
- **R-GATE-EDGE-VISIBILITY-1 / AT-GATE-EDGE-VISIBILITY-1:** The public gate gets a request log line and counters, and the failure line is capped so it cannot grow without bound; no personal data in the lines; tests cover the counters and the cap; target version 2.73.

## Deliverables
- A branch of its own, tests first, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
