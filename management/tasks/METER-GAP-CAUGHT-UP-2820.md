# METER-GAP-CAUGHT-UP-2820 — A meter that was silent for days and came back with everything it measured

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-METER-GAP-CAUGHT-UP-2820-1 / AT-METER-GAP-CAUGHT-UP-2820-1:** A meter that did not report for some days and came back: under the chart it says which days these were, and whether their consumption was split between them by time or added to the day it came back. Such a completion no longer raises by itself the alert about unusual water use, and no longer counts as unusual electricity use at night. While the meter is silent it says that the sum is not final.

## Deliverables
- docs/changes/METER-GAP-CAUGHT-UP-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
