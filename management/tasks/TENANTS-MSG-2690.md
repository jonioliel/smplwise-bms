# TENANTS-MSG-2690 — Tenant Relations: messages - audience, preview, delivery to app / board / WhatsApp, receipts, reminder

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-CORE-2690, TENANTS-WA-2690, TENANTS-GATE-2690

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
- **R-TENANTS-MSG-2690-1 / AT-TENANTS-MSG-2690-1:** Migration 0245 (the change request's 0252). An audience is chosen by a ready rule or on the building picture; the preview (people, in the app, by WhatsApp, on the board, who will not get it and why, WhatsApp count and estimated time) equals what is sent; a second press confirms; the message reaches the app of every card in the audience and nobody else; WhatsApp goes only where the setting and the consent allow, inside the share; the notice-board item appears on that building's boards only; a withdrawn message leaves the app; read receipts follow the setting; a reminder goes to those who did not read; recipients are fixed at send time. Resident side: the home feed and 'read'. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-MSG-2690.md.

## Deliverables
- Branch pilot/TENANTS-MSG-2690, change note docs/changes/TENANTS-MSG-2690.md, tests/test_tenants_messages_2690.py, frontend/tests/evidence-tenants-messages-2690.spec.ts; areas: migrations/0245_tenants_messages.sql (the row branch's 0252), services/tenants/messages.py, audience.py, delivery.py, gate_messages.py, routers/tenants_messages.py, wire/tenants_messages.py, frontend src/tenants/tenants-messages.ts, src/resident/section-messages.ts; migration 0245 (the change request's 0252)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
