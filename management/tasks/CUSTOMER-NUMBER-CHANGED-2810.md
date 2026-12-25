# CUSTOMER-NUMBER-CHANGED-2810 — A card whose phone was changed says so and when, also without old bills

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-PHONE-OK-REST-2810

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
- **R-CUSTOMER-NUMBER-CHANGED-2810-1 / AT-CUSTOMER-NUMBER-CHANGED-2810-1:** Without a bill of the days before a new number, the resident's card and the customer's card say that the number was changed and on which day; No digit of the old number is shown, and the change is said once

## Deliverables
- frontend/src/customer-card/new-number.ts
- frontend/src/customer-card/new-number-words.ts
- frontend/src/customer-card/card-view.ts
- frontend/src/tenants/residents-card.ts
- docs/changes/CUSTOMER-NUMBER-CHANGED-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
