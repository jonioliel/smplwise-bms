# SETTLE-SHADOW-2630 — Settle / shadow follow-up (2.63.0 row)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** IN_PROGRESS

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
- **R-SETTLE-SHADOW-2630-1 / AT-SETTLE-SHADOW-2630-1:** The settle and shadow follow-up, as scoped in the change note docs/changes/SETTLE-SHADOW-2630.md; target 2.63.0.

## Deliverables
- Branch pilot/SETTLE-SHADOW-2630, change note docs/changes/SETTLE-SHADOW-2630.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
