# FIX-UTIL3-2571 — Third / fourth deep review utilities fixes CU3-03..CU3-37, CU4-10..12: meter replacement plausibility, preview and undo, void / re-issue double charge, report coverage, notice TV back-off, alarm not current, insights resend, readiness unknown

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-FIX-UTIL3-2571-1 / AT-FIX-UTIL3-2571-1:** Third / fourth deep review utilities fixes CU3-03..CU3-37, CU4-10..12: meter replacement plausibility, preview and undo, void / re-issue double charge, report coverage, notice TV back-off, alarm not current, insights resend, readiness unknown; merged into the 2.57.0 train, change note docs/changes/FIX-UTIL3-2571.md.

## Deliverables
- Branch pilot/FIX-UTIL3-2571, change note docs/changes/FIX-UTIL3-2571.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
