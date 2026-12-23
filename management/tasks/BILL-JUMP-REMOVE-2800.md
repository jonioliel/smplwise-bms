# BILL-JUMP-REMOVE-2800 — A false jump of a meter is taken off a draft bill, with a reason

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** BILL-JUMP-HOLD-2800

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
- **R-BILL-JUMP-REMOVE-2800-1 / AT-BILL-JUMP-REMOVE-2800-1:** Who may write bills takes a jump off a draft and writes why; The bill says what was taken off, who did it and the reason; An issued bill does not change; The same in electricity and in water

## Deliverables
- docs/changes/BILL-JUMP-REMOVE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
