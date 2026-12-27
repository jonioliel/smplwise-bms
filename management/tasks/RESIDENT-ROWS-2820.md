# RESIDENT-ROWS-2820 — My bookings of a resident does not flicker when the entries differ in height

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** SHIFT-SCREENS-2820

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
- **R-RESIDENT-ROWS-2820-1 / AT-RESIDENT-ROWS-2820-1:** At every height of the screen the number of entries on a page settles; No entry is cut when more than one is drawn

## Deliverables
- frontend/src/calendars/resident.ts
- frontend/src/components/fit-rows.ts
- frontend/tests/unit-resident-rows-2820.spec.ts
- docs/changes/RESIDENT-ROWS-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
