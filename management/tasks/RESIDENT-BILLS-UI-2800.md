# RESIDENT-BILLS-UI-2800 — A resident's electricity and water bills on the residents' page: the card, one bill, all bills, consumption by month

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-2790, RESIDENT-SAME-PERSON-2780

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
- **R-RESIDENT-BILLS-UI-2800-1 / AT-RESIDENT-BILLS-UI-2800-1:** A resident who has bills sees what is to pay and by when on the home screen, opens a bill with its readings, lines and file, and sees the consumption month by month; whoever has none sees the page as it was; A bill corrected after it was paid says what was paid, the right amount, and asks for nothing; A bill that is not paid says how to pay as the management wrote it, and the settings say who changed it last; The office confirms or refuses a payment a resident reported, and sees which bills no resident is shown and why; The bills are loaded only for whoever has some; the page's first load stays under 45,056 B gzip; Nothing of a bill is saved on the phone or drawn for the next person on it

## Deliverables
- frontend/src/resident/bills.ts
- frontend/src/resident/bills-logic.ts
- frontend/src/resident/section-bills.ts
- frontend/src/resident/section-download.ts
- frontend/src/electricity/how-to-pay.ts
- frontend/src/customer-card/resident-bills-desk.ts
- docs/changes/RESIDENT-BILLS-UI-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
