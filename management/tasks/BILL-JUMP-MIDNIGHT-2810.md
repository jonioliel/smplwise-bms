# BILL-JUMP-MIDNIGHT-2810 — A correction of a bill says that the next bill has the other part of the same jump

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** BILL-JUMP-REMOVE-2800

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
- **R-BILL-JUMP-MIDNIGHT-2810-1 / AT-BILL-JUMP-MIDNIGHT-2810-1:** When a jump goes over the midnight between two issued bills, whoever corrects the first one and changes there what is taken off is told that the second one needs a correction too, with its number, in electricity and in water; No bill is changed by itself

## Deliverables
- docs/changes/BILL-JUMP-MIDNIGHT-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
