# TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750 — Tenants structure: a large floor on the phone pages its apartments instead of scrolling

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
- **R-TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750-1 / AT-TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750-1:** On the phone, the floor step of the structure screen shows at most 4 apartments per page with previous/next, so a floor of 5 to 8 apartments never scrolls in Hebrew or English at 360x640 and 412x915; tablet and desktop unchanged; evidence at three sizes in both languages; change note

## Deliverables
- the structure screen's floor step on the phone and its evidence spec; docs/changes/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
