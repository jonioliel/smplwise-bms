# GATE-MEM-RECAL — Recalibrate the engine's memory estimate for each backend test chunk

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** engineering | **Hardware:** False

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
- **R-GATE-MEM-RECAL-1 / AT-GATE-MEM-RECAL-1:** The engine's memory estimate for each backend chunk is recalibrated from measurement: today it estimates under 3 GB while 3.5-5.5 GB were measured; the new values come from recorded runs, and the scheduler no longer overcommits. Low priority, after the weekend.

## Deliverables
- A branch of its own, the new estimates, the measurements, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
