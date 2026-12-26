# SEARCH-FILTER-COUNT-2810 — The badge of the filters key on the residents screen counts the filters, not the search text

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TENANTS-RESIDENTS-2690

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
- **R-SEARCH-FILTER-COUNT-2810-1 / AT-SEARCH-FILTER-COUNT-2810-1:** A search text alone shows no number on the filters key; A search text and one filter show 1; The name of the key says the same number

## Deliverables
- frontend/src/tenants/tenants-residents.ts
- docs/changes/SEARCH-FILTER-COUNT-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
