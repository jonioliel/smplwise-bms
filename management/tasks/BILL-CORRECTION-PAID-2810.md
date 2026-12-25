# BILL-CORRECTION-PAID-2810 — A corrected bill of a bill that was marked as paid says the amount that was marked and the difference

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-BILL-CORRECTION-PAID-2810-1 / AT-BILL-CORRECTION-PAID-2810-1:** The corrected bill says the amount of the bill that was marked as paid, and what is to add, to refund, or that there is no difference; It asks for no payment and names no due date; An issued bill does not change

## Deliverables
- docs/changes/BILL-CORRECTION-PAID-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
