# BILL-REMOVED-TAKER-2810 — What other bills took off the same false numbers of a meter is counted for every account, before more is offered

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-LEVEL-MEMORY-2800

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
- **R-BILL-REMOVED-TAKER-2810-1 / AT-BILL-REMOVED-TAKER-2810-1:** What the bills of other accounts took off the same false numbers leaves less to take off, also over a turnover and with three customers one after the other; What was taken off somebody else's bill is not counted as taken off mine; An issued bill does not change

## Deliverables
- docs/changes/BILL-REMOVED-TAKER-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
