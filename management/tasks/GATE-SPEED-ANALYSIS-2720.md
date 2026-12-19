# GATE-SPEED-ANALYSIS-2720 — Analysis of the full-gate run times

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
- **R-GATE-SPEED-ANALYSIS-2720-1 / AT-GATE-SPEED-ANALYSIS-2720-1:** A document only: where the time of the full run goes (per shard, per file, queueing, memory), measured from the recorded runs, with ranked proposals and an estimate of the saving for each; no engine change in this row.

## Deliverables
- A document in docs/ with the measurements

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
