# FLAKY-ARX-DEFAULT-2880 — The spec of the administrators' default says which step was slow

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
- **R-FLAKY-ARX-DEFAULT-2880-1 / AT-FLAKY-ARX-DEFAULT-2880-1:** A step that is held back is the one that the failure names, the setting is put back also after a failure, and the test passes 30 times in a row

## Deliverables
- docs/changes/FLAKY-ARX-DEFAULT-2880.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
