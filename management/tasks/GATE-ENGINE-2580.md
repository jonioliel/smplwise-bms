# GATE-ENGINE-2580 — Release-gate engine: the --after anchor hole (CD5-01), heavy backend files in their own process, the engine install set (CD5-07)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-GATE-ENGINE-2580-1 / AT-GATE-ENGINE-2580-1:** Release-gate engine: the --after anchor hole (CD5-01), heavy backend files in their own process, the engine install set (CD5-07); merged into the 2.58.0 train, change note docs/changes/GATE-ENGINE-2580.md.

## Deliverables
- Branch pilot/GATE-ENGINE-2580, change note docs/changes/GATE-ENGINE-2580.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
