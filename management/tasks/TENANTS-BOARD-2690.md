# TENANTS-BOARD-2690 — Tenant Relations: notice board as a tab, notice-board-only mode, site kind and its vocabulary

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
  "effort": "low",
  "escalation": "Triage the failure; at most 2 repair attempts, then explicit review. No automatic spending authorization."
}
```

## Acceptance
- **R-TENANTS-BOARD-2690-1 / AT-TENANTS-BOARD-2690-1:** With the module off the rail and the notice board are unchanged (same pixels, same addresses, same permissions). With it on the notice board is a tab of the category, old addresses still open, and a user with only notices.* works as before inside that single tab; a building without units keeps its boards. The setting site.kind (residential / commercial / mixed) swaps the vocabulary in both languages. No migration. Design: docs/changes/CR-TENANTS-2690.md. Change note docs/changes/TENANTS-BOARD-2690.md.

## Deliverables
- Branch pilot/TENANTS-BOARD-2690, change note docs/changes/TENANTS-BOARD-2690.md, tests/test_tenants_board_2690.py, frontend/tests/evidence-tenants-board-2690.spec.ts; areas: rail and router entries, redirects, site.kind setting, vocabulary keys; no migration

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
