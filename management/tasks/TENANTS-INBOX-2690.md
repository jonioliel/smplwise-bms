# TENANTS-INBOX-2690 — Tenant Relations: inquiries - resident side, inbox, replies, turn into a service ticket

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
- **R-TENANTS-INBOX-2690-1 / AT-TENANTS-INBOX-2690-1:** Migration 0246 (the change request's 0253). A resident writes to the committee or to the management with a subject and one photo (through the existing image intake); the inquiry appears as new only for those it was addressed to; free and canned replies reach the resident's app; 'open a service ticket' creates exactly one ticket through the single ticket-creation path, needs tickets.create, and is absent while the tickets module is off; the resident sees 'in handling' with the ticket's number and the close; an offline inquiry is sent once. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-INBOX-2690.md.

## Deliverables
- Branch pilot/TENANTS-INBOX-2690, change note docs/changes/TENANTS-INBOX-2690.md, tests/test_tenants_inquiries_2690.py, frontend/tests/evidence-tenants-inbox-2690.spec.ts; areas: migrations/0246_tenants_inquiries.sql (the row branch's 0253), services/tenants/inquiries.py, gate_inquiries.py, routers/tenants_inquiries.py, wire/tenants_inquiries.py, frontend src/tenants/tenants-inbox.ts, src/resident/section-inquiries.ts; migration 0246 (the change request's 0253)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
