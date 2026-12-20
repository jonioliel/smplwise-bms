# TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 — Tenants structure: on the tablet a large floor pages 6 apartments at a time

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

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
- **R-TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750-1 / AT-TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750-1:** On the tablet (1024x768), the structure screen's floor step pages 6 apartments at a time so a floor of 8 never scrolls in Hebrew or English; phone and desktop unchanged; evidence in both languages; change note

## Deliverables
- the structure screen's floor step and its evidence spec; docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
