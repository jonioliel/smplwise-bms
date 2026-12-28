# BILL-CREDIT-NEXT-2830 — What was paid above a bill comes off the next one

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-BILL-CREDIT-NEXT-2830-1 / AT-BILL-CREDIT-NEXT-2830-1:** What was paid above a bill comes off the next one (with BILL-CREDIT-ONCE and BILL-CREDIT-MARK)

## Deliverables
- docs/changes/BILL-CREDIT-NEXT-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
