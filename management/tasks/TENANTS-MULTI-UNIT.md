# TENANTS-MULTI-UNIT — Tenant Relations: one person, several units - a card's extra units in the same building, messages once per person, payments per unit (the 2.70 train)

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
- **R-TENANTS-MULTI-UNIT-1 / AT-TENANTS-MULTI-UNIT-1:** Migration 0252 (tenant_card_units). A card keeps its home unit and gains up to 20 extra units of the same building (live, not vacant, not the home unit, not twice); only tenants.manage on the building adds or removes one (POST / DELETE /tenants/cards/{card_id}/units, revision-checked, logged and audited; a committee caller gets the audited 403). Messages count and send once per person; payment rows stay per unit and reach the linked cards; the apartment's number rules count linked cards; merge / remove with a target / wizard removal / card move treat links like cards; the residents' list and search show the person in each unit (extra_unit); the gate's api/me, api/charges and a new inquiry know every unit of the card and refuse another unit (422 unit_id); the residents' page shows a unit picker only for more than one unit; the import's 'extra units' column adds links and never removes one; 'my data', the purge, the erasure, retention and the backup cover the links. Change note docs/changes/TENANTS-MULTI-UNIT.md.

## Deliverables
- Branch pilot/TENANTS-MULTI-UNIT (cut from release/2690-all at 872f55cd5, merged with it at c1785102f; head fe2a39572), change note docs/changes/TENANTS-MULTI-UNIT.md, tests/test_tenants_multi_unit_2700.py, frontend/tests/unit-tenants-multi-unit-2700.spec.ts, evidence-tenants-multi-unit-2700 and evidence-resident-multi-unit-2700; migration 0252_tenants_card_units.sql

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
