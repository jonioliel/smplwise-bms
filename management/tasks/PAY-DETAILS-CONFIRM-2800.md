# PAY-DETAILS-CONFIRM-2800 — A change of the bank account, the payment link or the free words of the bills is confirmed, old beside new

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** RESIDENT-BILLS-2790, RESIDENT-BILLS-UI-2800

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
- **R-PAY-DETAILS-CONFIRM-2800-1 / AT-PAY-DETAILS-CONFIRM-2800-1:** The server saves a change of the payee, the bank, the branch, the account, the payment link or the free words only with a confirmation of exactly that change, unless the setting says it is only logged; The setting asks (default), asks and tells the main administrator, or only logs; its own change is always logged, and only whoever manages the billing settings changes it; The settings screen shows every changed detail old beside new, and a refused question saves nothing; A restored backup that brings other details is logged, and told by the setting that was there before it

## Deliverables
- smplwise_vms/backend/smplwise/services/how_to_pay.py
- smplwise_vms/backend/smplwise/routers/energy_billing.py
- smplwise_vms/backend/smplwise/services/backup.py
- frontend/src/electricity/pay-change.ts
- frontend/src/electricity/elec-settings.ts
- docs/changes/PAY-DETAILS-CONFIRM-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
