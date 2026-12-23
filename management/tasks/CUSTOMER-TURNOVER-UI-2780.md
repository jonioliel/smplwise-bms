# CUSTOMER-TURNOVER-UI-2780 — The screen of a unit passing from one customer to the next: choose, preview, approve, drafts and one undo

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** CUSTOMER-CARD-2780, CUSTOMER-TURNOVER-2780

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
- **R-CUSTOMER-TURNOVER-UI-2780-1 / AT-CUSTOMER-TURNOVER-UI-2780-1:** A preview in plain words before anything is saved; the final bill is marked as a draft that a person issues; Every blocker, missing, permanent and undo code of the contract shows its sentence and what can be done; a code the screen does not know shows its sentence and breaks nothing; Nothing scrolls on a desktop and a tablet; Hebrew and English, light and dark; whoever holds one side of the permissions only gets no request sent

## Deliverables
- frontend/src/customer-card/turnover-dialog.ts
- frontend/src/customer-card/turnover-logic.ts
- frontend/src/api/customer-turnover.ts
- docs/changes/CUSTOMER-TURNOVER-UI-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
