# GATE-RUN1-FIX-2571 — The 15 failures of the 2.57 gate run 1 (and a hidden service-identity failure): English texts, device-key prompt, stale test expectations after the train rows

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** release | **Hardware:** False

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
- **R-GATE-RUN1-FIX-2571-1 / AT-GATE-RUN1-FIX-2571-1:** The 15 failures of the 2.57 gate run 1 (and a hidden service-identity failure): English texts, device-key prompt, stale test expectations after the train rows; merged into the 2.57.0 train, change note docs/changes/GATE-RUN1-FIX-2571.md.

## Deliverables
- Branch pilot/GATE-RUN1-FIX-2571, change note docs/changes/GATE-RUN1-FIX-2571.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
