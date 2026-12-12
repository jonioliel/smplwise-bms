# REVIEW-FIXES-2631 — Fixes for the 2.63.0 senior review (M1, M2, M4, L1-L6)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P1 | **Status:** REVIEW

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
- **R-REVIEW-FIXES-2631-1 / AT-REVIEW-FIXES-2631-1:** The 2.63.0 review findings M1, M2, M4 and L1-L6 fixed test-first, one commit per finding, as recorded in the change note docs/changes/REVIEW-FIXES-2631.md; target the 2.63.x train.

## Deliverables
- Branch pilot/REVIEW-FIXES-2631, change note docs/changes/REVIEW-FIXES-2631.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
