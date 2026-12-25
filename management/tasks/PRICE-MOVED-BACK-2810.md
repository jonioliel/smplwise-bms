# PRICE-MOVED-BACK-2810 — A price that is corrected and moved back is replaced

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
- **R-PRICE-MOVED-BACK-2810-1 / AT-PRICE-MOVED-BACK-2810-1:** One price holds from the day after the last bill; A price that a bill used stays

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_billing.py
- docs/changes/PRICE-MOVED-BACK-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
