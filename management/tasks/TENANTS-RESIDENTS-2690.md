# TENANTS-RESIDENTS-2690 — Tenant Relations: the residents screen - tree, building picture, card panel, card editing, paired phones

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-CORE-2690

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
- **R-TENANTS-RESIDENTS-2690-1 / AT-TENANTS-RESIDENTS-2690-1:** Tree of building, floors and units beside the building picture by contact channel; the card panel shows name, role, masked phone with logged 'show', consent, app state (link not sent / link sent / paired phones with version) and revoke; create, edit, move and remove a card; changing the number warns that pairings end; the paired-phones list is empty-state safe before the gate row merges; committee holders see what the settings allow. Three screen sizes, both languages, no scrolling. No migration. Design: docs/changes/CR-TENANTS-2690.md. Change note docs/changes/TENANTS-RESIDENTS-2690.md.

## Deliverables
- Branch pilot/TENANTS-RESIDENTS-2690, change note docs/changes/TENANTS-RESIDENTS-2690.md, frontend/tests/evidence-tenants-residents-2690.spec.ts, frontend/tests/unit-tenants-residents-2690.spec.ts; areas: frontend src/tenants/tenants-residents.ts, card panel and editor; card routes only where the screen needs a field; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
