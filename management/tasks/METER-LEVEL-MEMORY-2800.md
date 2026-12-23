# METER-LEVEL-MEMORY-2800 — A meter keeps the level it had before a drop or a jump, and says when its limit is probably too low

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** METER-SETTINGS-2790, METER-FALSE-READING-2790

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
- **R-METER-LEVEL-MEMORY-2800-1 / AT-METER-LEVEL-MEMORY-2800-1:** After a drop or a jump the reading that follows is judged against the level before it, in electricity and in water; A pace that stays wrong is not confirmed as consumption; A meter whose limit is probably too low has an alert that says so and where the limit is set; Meters that report as they should give the same bills as before

## Deliverables
- smplwise_vms/backend/smplwise/services/energy_counter.py
- docs/changes/METER-LEVEL-MEMORY-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
