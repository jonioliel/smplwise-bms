# TENANTS-UNIT-KIND-PARKING-2740 — Tenant Relations: parking as a unit kind

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** None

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
- **R-TENANTS-UNIT-KIND-PARKING-2740-1 / AT-TENANTS-UNIT-KIND-PARKING-2740-1:** Parking is a unit kind beside apartment, shop, office, storage and vacant: a migration for the kind, the import accepts it, the split-by-kind charge offers it, the screens show it in Hebrew and English; existing storage units are left as they are. Target 2.74.

## Deliverables
- A branch of its own, the migration, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
