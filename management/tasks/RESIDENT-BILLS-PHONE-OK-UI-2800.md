# RESIDENT-BILLS-PHONE-OK-UI-2800 — The bills of the days before a new number, on the resident's card and on his customer's card (screen)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-PHONE-OK-2800, RESIDENT-BILLS-UI-2800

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
- **R-RESIDENT-BILLS-PHONE-OK-UI-2800-1 / AT-RESIDENT-BILLS-PHONE-OK-UI-2800-1:** Both cards say whether the bills of the days before a new number wait, are open or are closed, and who confirmed it; The word is given and taken back only by the buttons that the server allows, after a question that says what it opens; why there is no button is said in words; Whoever may not see it, and an installation whose residents get no bills, see the cards as they were

## Deliverables
- frontend/src/customer-card/new-number.ts
- frontend/src/customer-card/new-number-words.ts
- frontend/src/tenants/residents-card.ts
- frontend/src/customer-card/card-view.ts
- docs/changes/RESIDENT-BILLS-PHONE-OK-2800-SCREEN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
