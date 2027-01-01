# PAGE-KEEPS-ROW-2880 — The shared lists keep the row a person turned to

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
- **R-PAGE-KEEPS-ROW-2880-1 / AT-PAGE-KEEPS-ROW-2880-1:** The shared lists with pages keep the row a person turned to when the window changes its size or rows come and go; the marked ticket stays the same ticket

## Deliverables
- docs/changes/PAGE-KEEPS-ROW-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
