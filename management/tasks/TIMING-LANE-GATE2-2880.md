# TIMING-LANE-GATE2-2880 — The tests of wall-clock time run by themselves after every gate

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
- **R-TIMING-LANE-GATE2-2880-1 / AT-TIMING-LANE-GATE2-2880-1:** A gate on a branch that is only in the private mirror is followed by the run of these tests without a hand, and their result, or NOT_RUN with the reason, is in the report of that gate

## Deliverables
- docs/changes/TIMING-LANE-GATE2-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
