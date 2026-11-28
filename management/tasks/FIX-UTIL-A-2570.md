# FIX-UTIL-A-2570 — Second deep review comms / utilities fixes CU2-04..CU2-08, CU2-14..CU2-18, CU2-22..CU2-28, CU2-33: emergency readiness installation-wide, mains red, temperature excursion timer, water billed guards, electricity tariff edit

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
- **R-FIX-UTIL-A-2570-1 / AT-FIX-UTIL-A-2570-1:** Second deep review comms / utilities fixes CU2-04..CU2-08, CU2-14..CU2-18, CU2-22..CU2-28, CU2-33: emergency readiness installation-wide, mains red, temperature excursion timer, water billed guards, electricity tariff edit; merged into the 2.57.0 train, change note docs/changes/FIX-UTIL-A-2570.md.

## Deliverables
- Branch pilot/FIX-UTIL-A-2570, change note docs/changes/FIX-UTIL-A-2570.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
