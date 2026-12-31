# EMERGENCY-UNLOCK-FIRST-2870 — The open that cancels an emergency lock leaves at once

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
- **R-EMERGENCY-UNLOCK-FIRST-2870-1 / AT-EMERGENCY-UNLOCK-FIRST-2870-1:** An emergency open that cancels an active emergency lock leaves at once, with no wait and no limit

## Deliverables
- docs/changes/EMERGENCY-UNLOCK-FIRST-2870.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
