# TENANTS-PAY-2690 — Tenant Relations: payment tracking - demands, per-apartment state, 'I paid', approval, reminders, export

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-GATE-2690, TENANTS-PAGE-2690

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
- **R-TENANTS-PAY-2690-1 / AT-TENANTS-PAY-2690-1:** Migration 0247 (the change request's 0254). A demand (one-off or monthly; amount as an integer of minor units) creates one row per unit of its audience; states unpaid / reported / paid / late / exempt on the building picture; 'I paid' moves the unit to reported and only an approval with a means and a reference moves it to paid (per the setting); reminders in the app before, on and after the due date; a resident sees only their own apartment and never which co-resident reported; the committee sees per the setting; the export matches the screen. No card, bank or standing-order field exists; the tab can be switched off. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-PAY-2690.md.

## Deliverables
- Branch pilot/TENANTS-PAY-2690, change note docs/changes/TENANTS-PAY-2690.md, tests/test_tenants_payments_2690.py, frontend/tests/evidence-tenants-payments-2690.spec.ts; areas: migrations/0247_tenants_payments.sql (the row branch's 0254), services/tenants/payments.py, gate_payments.py, routers/tenants_payments.py, wire/tenants_payments.py, frontend src/tenants/tenants-payments.ts, src/resident/section-payments.ts; migration 0247 (the change request's 0254)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
