# BILL-VOID-AFTER-PAID-2820 — A payment that no bill in force remembers

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** BILL-PAID-DIFFERENCE-2820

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
- **R-BILL-VOID-AFTER-PAID-2820-1 / AT-BILL-VOID-AFTER-PAID-2820-1:** A payment whose bill was voided: a bill that was marked as paid cannot be voided, only corrected. Before the correction is voided, and before a new bill is issued for the same days, the screen says which payment was already marked, how much and when, and the sum stays written in the lists and on the card of the customer.; When the correction of a paid bill was voided, a new automatic bill for the same days stays a draft and waits for a person. Until now it was sent.; A payment of a voided bill is not taken off the new bill by itself. The screen only says it, and the bill itself does not.

## Deliverables
- docs/changes/BILL-VOID-AFTER-PAID-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
