# METERS-RATIO-REST-2810 — What is left of the correction of a transformer ratio

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** METERS-RATIO-2790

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
- **R-METERS-RATIO-REST-2810-1 / AT-METERS-RATIO-REST-2810-1:** Power and current between the date of a correction and the moment it was saved are shown with the corrected ratio; The place of a water meter can be set on its card; A calibration that begins at the midnight that ends a period is counted once; A restore that merges leaves no meter with two open counter lives; A meter with a calibration that was replaced before 2.80 is not computed again: no old number changes

## Deliverables
- docs/changes/METERS-RATIO-REST-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
