# TENANTS-NOSCROLL-WIDTH-CHECK-2750 — No-scroll specs also check that the page is never wider than the screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-TENANTS-NOSCROLL-WIDTH-CHECK-2750-1 / AT-TENANTS-NOSCROLL-WIDTH-CHECK-2750-1:** The 2690 and 2740 no-scroll evidence specs also assert document width equals viewport width (no sideways scroll) at every size and language they already cover; a mutant that widens one element by 1 px is caught; change note

## Deliverables
- the 2690 and 2740 no-scroll evidence specs; docs/changes/TENANTS-NOSCROLL-WIDTH-CHECK-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
