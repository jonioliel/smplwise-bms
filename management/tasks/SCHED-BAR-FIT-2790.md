# SCHED-BAR-FIT-2790 — The schedules are fitted again when the bar over them takes a second row

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FLAKY-LOAD-2790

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
- **R-SCHED-BAR-FIT-2790-1 / AT-SCHED-BAR-FIT-2790-1:** At 1366x768 the list of the schedules does not scroll when the counts of the other kinds arrive after it; No wait time raised, nothing quarantined

## Deliverables
- frontend/src/screens/devices-schedules.ts
- frontend/tests/evidence-noscroll-295.spec.ts
- docs/changes/SCHED-BAR-FIT-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
