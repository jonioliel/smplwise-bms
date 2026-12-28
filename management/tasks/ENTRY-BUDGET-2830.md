# ENTRY-BUDGET-2830 — The entry chunk back under its budget

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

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
- **R-ENTRY-BUDGET-2830-1 / AT-ENTRY-BUDGET-2830-1:** The sections of "my account" and the demo's sites are fetched on demand; the entry chunk is under its budget again, and the budget did not change

## Deliverables
- docs/changes/ENTRY-BUDGET-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
