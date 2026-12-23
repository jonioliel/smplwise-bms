# UNIT-TYPES-2780 — Unit types: the administrator names what a unit is (apartment, shop, floor, hotel room, storeroom, parking or any name)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-STRUCT-2690, TENANTS-UNIT-KIND-PARKING-2740, PAGE-ACCESS-2770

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
- **R-UNIT-TYPES-2780-1 / AT-UNIT-TYPES-2780-1:** Types are added, renamed, translated and removed without a release; each behaves like a base kind; Every screen, message, export and the residents' app shows the unit's own type and number; a test fails on a fixed word; A default type per building and floor; the type of many units changes at once, all or nothing; An import with an unknown type offers to map it or to create it; Existing units of a 2.76 database keep their behaviour and their name

## Deliverables
- smplwise_vms/backend/smplwise/services/tenants/unit_types.py
- smplwise_vms/backend/smplwise/services/tenants/gate_unit_names.py
- smplwise_vms/backend/smplwise/migrations/0264_tenants_unit_types.sql
- frontend/src/tenants/unit-types.ts
- frontend/src/tenants/structure-types.ts
- docs/changes/UNIT-TYPES-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
