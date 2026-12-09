# STICKY-BAR-2582 — An open dropdown list follows its chip on scroll and closes when the chip leaves

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** DONE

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
- **R-STICKY-BAR-2582-1 / AT-STICKY-BAR-2582-1:** An open dropdown list follows its chip on scroll and closes when the chip leaves; released in 2.59.0 (release/2590-all, tag v2.59.0 = 34fcb7918), change note docs/changes/STICKY-BAR-2582.md.

## Deliverables
- Branch pilot/STICKY-BAR-2582 (2.58.1 train, released inside 2.59.0), change note docs/changes/STICKY-BAR-2582.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
