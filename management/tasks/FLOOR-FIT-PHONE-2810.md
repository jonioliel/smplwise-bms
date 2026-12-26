# FLOOR-FIT-PHONE-2810 — Two tests that failed on a busy machine without a fault in the product: the states of the floor step on a phone, and the generation fence

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** qa | **Hardware:** False

**Dependencies:** TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750, FLAKY-TENANTS-2790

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
- **R-FLOOR-FIT-PHONE-2810-1 / AT-FLOOR-FIT-PHONE-2810-1:** The states of the floor step pass 20 times in a row on a machine that is short of processor time, with the limit unchanged; The same states are measured at the same sizes; The fence tests pass when the transaction takes longer than the limit of the fence

## Deliverables
- frontend/tests/evidence-tenants-floor-fit-by-height-2750.spec.ts
- smplwise_vms/backend/tests/test_wiskey_m12_s3_maintenance.py
- docs/changes/FLOOR-FIT-PHONE-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
