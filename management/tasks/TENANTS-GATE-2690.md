# TENANTS-GATE-2690 — Tenant Relations: the residents' gate and device pairing (server) - building links, one-time code, device credential, sessions, limits, revoke

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-CORE-2690, TENANTS-WA-2690

**Chapters:** 

**Screens:** N/A

## Model policy — not a live model switch
```json
{
  "implementation": "deep",
  "review": "deep",
  "effort": "high",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-GATE-2690-1 / AT-TENANTS-GATE-2690-1:** Migration 0244 (the change request's 0251). The gate is a closed route family on the public listener, off by default, uniform 'not found' while off. Pairing by a number that is on a card and a one-time WhatsApp code; an unknown number is indistinguishable from outside; five wrong codes end the attempt; caps per number, network, link and installation before any database read; the device credential rotates at every exchange and reuse ends the device; Android exchanges are signed by a hardware-held key; limits X (numbers per apartment) and Y (devices per number) hold under parallel pairing; revoke, sign-out, number change and card removal end access on the next request; no gate value is accepted by an operator route and no operator route exists on the gate; nothing secret reaches a log, audit or activity row. Every test of the security document's test map for the server passes. Design: docs/changes/CR-TENANTS-2690.md and docs/security/TENANTS_RESIDENT_GATE.md. Change note docs/changes/TENANTS-GATE-2690.md.

## Deliverables
- Branch pilot/TENANTS-GATE-2690, change note docs/changes/TENANTS-GATE-2690.md, tests/test_tenants_gate_2690.py, tests/test_tenants_gate_attacks_2690.py; the public listener's isolation tests stay green; areas: migrations/0244_tenants_gate.sql (the row branch's 0251), services/tenants/gate_*.py, the listener's start condition and route family (public edge / runtime, smallest change), routers/tenants_devices.py, wire/tenants_gate.py; migration 0244 (the change request's 0251)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
