# SILENT-METER-QUARTER-2810 — Two bills of a silent meter have all of its energy

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** TURNOVER-SEAL-2790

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
- **R-SILENT-METER-QUARTER-2810-1 / AT-SILENT-METER-QUARTER-2810-1:** The bill of a silent meter ends at the beginning of the quarter hour of its last reading, and the next one goes on from there; The two bills together are what the meter counted

## Deliverables
- docs/changes/SILENT-METER-QUARTER-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
