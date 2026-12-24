# UNIT-WINDOW-LEAK-2800 — A unit spec leaves the globals as it found them, and a guard fails the file that does not

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FLAKY-LOAD-2790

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
- **R-UNIT-WINDOW-LEAK-2800-1 / AT-UNIT-WINDOW-LEAK-2800-1:** The order of the specs that failed the 2.79 gate fails on the base and passes on the branch; Every unit spec that touches a global calls the guard and leaves nothing behind; No product code is changed and no check is weakened

## Deliverables
- frontend/tests/helpers/page-globals.ts
- frontend/tests/unit-page-globals-2800.spec.ts
- docs/changes/UNIT-WINDOW-LEAK-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
