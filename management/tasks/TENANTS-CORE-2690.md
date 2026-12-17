# TENANTS-CORE-2690 — Tenant Relations foundation: units and cards, activity log, settings, permissions and roles, module switch, category shell

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** None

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
- **R-TENANTS-CORE-2690-1 / AT-TENANTS-CORE-2690-1:** Migration 0243 (the change request's 0250) (tenant_units, tenant_cards, tenant_activity). With tenants.enabled off nothing changes for any role, route, screen or backup. With it on: a user without a tenants.* permission sees nothing of the list; a building-scoped holder never gets a row of another building (list, id probe, audience); a number is stored once per apartment; a list never carries a full number and 'show' writes its log row first; the activity log refuses updates; settings keep their bounds and audit every change; the roles tenants_manager / tenants_committee / tenants_treasurer and the committee visibility settings work as CR section 7. The file-part registry and the gate-router registry exist as empty interfaces. Design: docs/changes/CR-TENANTS-2690.md. Change note docs/changes/TENANTS-CORE-2690.md.

## Deliverables
- Branch pilot/TENANTS-CORE-2690, change note docs/changes/TENANTS-CORE-2690.md, tests/test_tenants_core_2690.py, frontend/tests/unit-tenants-core-2690.spec.ts; areas: migrations/0243_tenants_core.sql (the row branch's 0250), services/tenants/ (model, store, settings_doc, access, activity, scope), routers/tenants.py, wire/tenants.py, roles.json, rbac texts, backup lists, frontend src/tenants shell + settings page + rail entry behind the switch; migration 0243 (the change request's 0250)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
