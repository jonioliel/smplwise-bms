# FLAKY-TENANTS-2790 — The building screen and the file import fit a new window size before it is painted; the tests measure it once the page was told of it

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FLAKY-LOAD-2790, TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760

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
- **R-FLAKY-TENANTS-2790-1 / AT-FLAKY-TENANTS-2790-1:** No painted frame scrolls while the window goes lower and higher; The sweep of window heights passes when the browser tells of a new size late; No wait time raised, nothing quarantined

## Deliverables
- frontend/src/tenants/tenants-structure.ts
- frontend/src/tenants/tenants-import.ts
- frontend/tests/helpers/window-size.ts
- docs/changes/FLAKY-TENANTS-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
