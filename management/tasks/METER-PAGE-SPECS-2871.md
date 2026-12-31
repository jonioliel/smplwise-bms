# METER-PAGE-SPECS-2871 — The test of the page of a meter presses the tab of the chart

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-METER-PAGE-SPECS-2871-1 / AT-METER-PAGE-SPECS-2871-1:** The test of the page of a meter presses the tabs that a tablet and a phone have; a test only

## Deliverables
- docs/changes/METER-PAGE-SPECS-2871.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
