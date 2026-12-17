# TENANTS-STRUCT-2690 — Tenant Relations: structure editor - wizard, per-floor edit, rename / merge / remove with a move, file import with a preview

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
- **R-TENANTS-STRUCT-2690-1 / AT-TENANTS-STRUCT-2690-1:** A wizard run produces exactly the units of its dry run; floors come from the tree and a missing floor can be added; per-floor counts differ; a unit with cards cannot be removed without moving them; rename keeps cards and pairings; merge moves the cards in one transaction; a hand-added unit gets a letter and does not renumber its neighbours; a CSV or Excel import shows what will be created and which rows are wrong before anything is stored, and applying a stale preview is refused; commercial wording. No scrolling on desktop, tablet and phone. No migration. Design: docs/changes/CR-TENANTS-2690.md. Change note docs/changes/TENANTS-STRUCT-2690.md.

## Deliverables
- Branch pilot/TENANTS-STRUCT-2690, change note docs/changes/TENANTS-STRUCT-2690.md, tests/test_tenants_structure_2690.py, tests/test_tenants_import_2690.py, frontend/tests/evidence-tenants-structure-2690.spec.ts; areas: services/tenants/structure.py, importer.py, routers/tenants_structure.py, wire/tenants_structure.py, frontend src/tenants/tenants-structure.ts + import dialog; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
