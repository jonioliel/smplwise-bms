# CUSTOMER-FORM-ASK-2810 — The form of a new customer keeps its line of what will be made up to date

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FLAKY-WAITS-2800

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
- **R-CUSTOMER-FORM-ASK-2810-1 / AT-CUSTOMER-FORM-ASK-2810-1:** The new test fails without the change and passes with it; What is saved does not change; The neighbours of the form pass in three sizes

## Deliverables
- frontend/src/customer-card/create-dialog.ts
- frontend/tests/customer-review-2790.spec.ts
- docs/changes/CUSTOMER-FORM-ASK-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
