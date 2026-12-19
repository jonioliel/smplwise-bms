# TENANTS-MOVE-START-DATE-2730 — A card moved to another unit shows the previous resident's payment rows of that unit, in the app and in the copy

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
- **R-TENANTS-MOVE-START-DATE-2730-1 / AT-TENANTS-MOVE-START-DATE-2730-1:** The period of a card in a unit starts at the later of its move-in date and the day it moved into this unit; payment rows of the unit from before that are not shown, not reported by the resident and not in the copy. Red test first. Target 2.73.

## Deliverables
- A branch of its own, red tests, the fix, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
