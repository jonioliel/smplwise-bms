# WATER-TABLES-FIT-2830 — The tables of the water and of the electricity accounts, bills and customers fit their cards on a tablet

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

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
- **R-WATER-TABLES-FIT-2830-1 / AT-WATER-TABLES-FIT-2830-1:** No table of these pages hides or scrolls a column at 768 to 1440 px, in Hebrew and in English, with long names; the units kvar and kVA stay in their cells; the entries of 2.83 leave the list KNOWN of unit-meters-width-pages-2820

## Deliverables
- frontend/src/components/sw-table.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
