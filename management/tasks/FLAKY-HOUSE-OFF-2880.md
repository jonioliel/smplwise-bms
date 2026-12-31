# FLAKY-HOUSE-OFF-2880 — The spec of "turn everything off" in a building presses the button when it is on the screen

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-FLAKY-HOUSE-OFF-2880-1 / AT-FLAKY-HOUSE-OFF-2880-1:** The test waits for the button itself, passes 30 times in a row also when the reading of the devices is held back, and still fails when the press sends another building or none

## Deliverables
- docs/changes/FLAKY-HOUSE-OFF-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
