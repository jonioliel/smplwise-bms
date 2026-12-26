# RESIDENT-BILLS-PHONE-OK-REST-2810 — What was left of the review of the new-number row on the resident's and the customer's card

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-PHONE-OK-2800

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
- **R-RESIDENT-BILLS-PHONE-OK-REST-2810-1 / AT-RESIDENT-BILLS-PHONE-OK-REST-2810-1:** Whoever may not confirm a number again reads who does, and has no button that the server refuses; Two presses ask one question, and what is shown is the newest answer, also when one was lost or came late; A customer's card asks nothing about a person whose residents the user only reads

## Deliverables
- frontend/src/customer-card/new-number.ts
- frontend/src/tenants/residents-card.ts
- docs/changes/RESIDENT-BILLS-PHONE-OK-REST-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
