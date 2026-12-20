# GATE-ESLINT-TESTS-2750 — Release gate: eslint also checks the test files, in its own background step

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-GATE-ESLINT-TESTS-2750-1 / AT-GATE-ESLINT-TESTS-2750-1:** The release gate runs `lint:tests` (frontend/tests, from ESLINT-TESTS-2730) as a second background step with its own time budget and memory cap beside the existing src lint; a finding fails the gate; selftest covers pass, finding and timeout; change note

## Deliverables
- scripts/gate/ release gate step and its selftest; docs/changes/GATE-ESLINT-TESTS-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
