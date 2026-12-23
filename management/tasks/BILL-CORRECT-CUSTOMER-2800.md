# BILL-CORRECT-CUSTOMER-2800 — The correction of a bill keeps the customer of the original bill

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-TURNOVER-2780, TURNOVER-SEAL-2790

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
- **R-BILL-CORRECT-CUSTOMER-2800-1 / AT-BILL-CORRECT-CUSTOMER-2800-1:** A correction is made for the customer of the bill that it corrects, also when the account or the place has another customer today; Its period stays inside the days of that customer; The same in electricity and in water

## Deliverables
- docs/changes/BILL-CORRECT-CUSTOMER-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
