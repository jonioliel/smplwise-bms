# TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750 — Tenants structure: on a low phone the floor step shows the apartment list and the apartment card one after the other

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
- **R-TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750-1 / AT-TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750-1:** On a phone lower than about 700 px (360x640), choosing an apartment in the structure screen's floor step opens its card in place of the list, with a back button that returns to the same page and selection, so the step never scrolls in Hebrew or English; taller phones, tablet and desktop unchanged; evidence at three sizes in both languages; change note

## Deliverables
- the structure screen's floor step and its evidence spec; docs/changes/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
