# UNIT-STRIP-RESTLESS-2810 — The line of the customer over a resident's card does not open and close by itself

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** LOW-SCREEN-CUTS-2810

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
- **R-UNIT-STRIP-RESTLESS-2810-1 / AT-UNIT-STRIP-RESTLESS-2810-1:** At every window height from 440 to 960 the line changes at most twice and then stands still, at three sizes, in Hebrew and English; Nothing of the resident's card is cut at those heights

## Deliverables
- frontend/src/customer-card/unit-strip.ts
- frontend/tests/unit-strip-restless-2810.spec.ts
- frontend/tests/bills-new-number-2800.spec.ts
- docs/changes/UNIT-STRIP-RESTLESS-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
