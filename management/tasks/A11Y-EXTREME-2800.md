# A11Y-EXTREME-2800 — The customers, the turnover and the residents' bills with long names and large sums, from a small phone to a wide screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** CUSTOMER-REVIEW-2790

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
- **R-A11Y-EXTREME-2800-1 / AT-A11Y-EXTREME-2800-1:** No sum is cut and no name covers a sum, at 360, 390, 768, 1024 and 1366 pixels; The final bill of a turnover shows its amount on a tablet held upright; What is found in the residents' bills is corrected on their own branch

## Deliverables
- docs/design/evidence/A11Y-EXTREME-2800/
- docs/changes/A11Y-EXTREME-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
