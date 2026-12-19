# TENANTS-IMPORT-AREA-COLUMN-2730 — Tenant Relations: an area column in the resident and unit import

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-TENANTS-IMPORT-AREA-COLUMN-2730-1 / AT-TENANTS-IMPORT-AREA-COLUMN-2730-1:** The import accepts an optional area column (square metres, a positive number with up to one decimal), fills the unit's area that the rate-per-metre charge uses, reports a bad value per line without stopping the file, and the template and guide name the column. Target 2.73.

## Deliverables
- A branch of its own, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
