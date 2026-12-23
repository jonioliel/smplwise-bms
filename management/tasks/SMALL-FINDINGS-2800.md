# SMALL-FINDINGS-2800 — The plan editor keeps its message after it reads the floor again, and two guides name pages that exist

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SMALL-FINDINGS-2790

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
- **R-SMALL-FINDINGS-2800-1 / AT-SMALL-FINDINGS-2800-1:** A pin or an area another editor changed first, and items that cannot be aligned by themselves, are said on the screen after the floor was read again; When the floor was not read, its reason is shown and unsaved pins stay marked; Every address in the settings that the two guides name is a row of the settings

## Deliverables
- frontend/src/screens/explore-plan-editor.ts
- docs/operations/LEGACY_ACCEPTANCE_CHECKLIST_HE.md
- docs/operations/MIGRATION_FROM_LEGACY_HE.md
- docs/changes/SMALL-FINDINGS-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
