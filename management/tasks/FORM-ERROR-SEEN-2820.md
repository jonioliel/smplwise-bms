# FORM-ERROR-SEEN-2820 — What the server answers to Save is on the screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TURNOVER-SEAL-2790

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
- **R-FORM-ERROR-SEEN-2820-1 / AT-FORM-ERROR-SEEN-2820-1:** The refusal of a save is shown whole and not under the buttons, wherever the form is scrolled to; The buttons stay in view with it

## Deliverables
- frontend/src/components/seen.ts
- frontend/src/screens/water/page-accounts.ts
- frontend/src/screens/water/page-customers.ts
- frontend/tests/unit-form-error-seen-2820.spec.ts
- docs/changes/FORM-ERROR-SEEN-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
