# TENANTS-NOSCROLL-WIDTH-STRICT-OLDER-2750 — Older no-scroll evidence specs also use the strict no-sideways-scroll check

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P4 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TENANTS-NOSCROLL-WIDTH-CHECK-2750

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
- **R-TENANTS-NOSCROLL-WIDTH-STRICT-OLDER-2750-1 / AT-TENANTS-NOSCROLL-WIDTH-STRICT-OLDER-2750-1:** The no-scroll evidence specs older than 2690 that still allow a pixel of sideways overflow, or have no width check, call the shared strict helper (document width never above the window width) at the sizes and languages they already cover; a mutant that widens one element by 1 px is caught; change note

## Deliverables
- the older no-scroll evidence specs in frontend/tests/ and the shared helper; docs/changes/TENANTS-NOSCROLL-WIDTH-STRICT-OLDER-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
