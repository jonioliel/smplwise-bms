# BILLS-TOGETHER-2810 — The rows of the bills of 2.81 on one tree: the amounts, worked out by hand, where two rows meet

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** TURNOVER-SEAL-2790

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
- **R-BILLS-TOGETHER-2810-1 / AT-BILLS-TOGETHER-2810-1:** A correction that the window foretells is the amount that the correction then has; Hours that nobody pays for are said with what a correction would add, also inside the last quarter of an hour

## Deliverables
- docs/changes/BILLS-TOGETHER-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
