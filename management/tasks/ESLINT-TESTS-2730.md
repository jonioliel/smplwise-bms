# ESLINT-TESTS-2730 — eslint ignores frontend/tests: lint the test files too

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
- **R-ESLINT-TESTS-2730-1 / AT-ESLINT-TESTS-2730-1:** eslint.config.mjs lints tests/** with rules suited to Playwright specs; every existing finding is fixed or carries a written reason; npm run lint covers the tests and passes. Target 2.73.

## Deliverables
- A branch of its own, the config change, fixes, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
