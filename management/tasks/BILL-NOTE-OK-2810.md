# BILL-NOTE-OK-2810 — A change of the fixed note of the bills is confirmed like a change of the payment details

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** PAY-DETAILS-CONFIRM-2800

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
- **R-BILL-NOTE-OK-2810-1 / AT-BILL-NOTE-OK-2810-1:** The server saves a change of the fixed note only with a confirmation of exactly that change, unless the setting says it is only logged; A save that does not change the note asks nothing; The log and the notice name the note and never its words, for a restored backup too; The same window shows the note old beside new, in Hebrew and English, in three sizes

## Deliverables
- smplwise_vms/backend/smplwise/services/how_to_pay.py
- smplwise_vms/backend/smplwise/services/energy_billing.py
- frontend/src/electricity/pay-change.ts
- docs/changes/BILL-NOTE-OK-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
