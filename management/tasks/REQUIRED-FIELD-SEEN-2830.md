# REQUIRED-FIELD-SEEN-2830 — A form that is not saved because of a field goes to that field

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FORM-ERROR-SEEN-2820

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
- **R-REQUIRED-FIELD-SEEN-2830-1 / AT-REQUIRED-FIELD-SEEN-2830-1:** After Save the first field that is marked is whole on the screen with its message, and has the focus, at three sizes; Whoever asked for less motion gets no animation; Whoever went on to another field is not moved

## Deliverables
- frontend/src/components/first-fault.ts
- frontend/src/main.ts
- frontend/tests/helpers/form-page.ts
- frontend/tests/unit-required-field-seen-2830.spec.ts
- frontend/tests/unit-form-error-seen-2820.spec.ts
- docs/changes/REQUIRED-FIELD-SEEN-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
