# CUSTOMER-FIXUPS-2790 — What was typed wrong about a customer can be put right; a match loses no detail; the same card in the water (off)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780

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
- **R-CUSTOMER-FIXUPS-2790-1 / AT-CUSTOMER-FIXUPS-2790-1:** Two who share a place let in nobody else after one of them left; the last day of a stay in a place with a meter is set by the turnover alone; The first day is corrected with the accounts of the place, or the bill in the way is named; A wrong match is taken apart without deleting a bill, a reading or an inquiry, and a right one loses no detail; The residents' side sees every customer alike; The customer card opens in the water

## Deliverables
- smplwise_vms/backend/smplwise/services/customer_corrections.py
- frontend/src/customer-card/card-corrections.ts
- docs/changes/CUSTOMER-FIXUPS-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
