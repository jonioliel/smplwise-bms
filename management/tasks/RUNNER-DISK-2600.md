# RUNNER-DISK-2600 — Runner disk hygiene for the push watcher's worktrees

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
- **R-RUNNER-DISK-2600-1 / AT-RUNNER-DISK-2600-1:** Runner disk hygiene for the push watcher's worktrees (tooling); change note docs/changes/RUNNER-DISK-2600.md. Not part of the 2.60 train.

## Deliverables
- Branch pilot/RUNNER-DISK-2600, change note docs/changes/RUNNER-DISK-2600.md, runner scripts and self-test

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
