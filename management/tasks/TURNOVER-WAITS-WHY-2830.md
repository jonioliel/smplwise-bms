# TURNOVER-WAITS-WHY-2830 — The last bill waits because of its days, and the turnover window says so

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-TURNOVER-WAITS-WHY-2830-1 / AT-TURNOVER-WAITS-WHY-2830-1:** The turnover window says why the last bill of the customer who left waits

## Deliverables
- docs/changes/TURNOVER-WAITS-WHY-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
