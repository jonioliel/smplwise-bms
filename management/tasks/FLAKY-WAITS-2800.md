# FLAKY-WAITS-2800 — Two unit specs wait for the event and not for the time a loaded machine takes

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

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
- **R-FLAKY-WAITS-2800-1 / AT-FLAKY-WAITS-2800-1:** With a pause of 6 s where a loaded machine pauses, the old specs fail and the new ones pass; The page's own retry after five seconds has a test of its own; No wait time raised, nothing quarantined, no product code changed

## Deliverables
- frontend/tests/unit-arx-resilience-2540.spec.ts
- frontend/tests/unit-arx-platform-signin-2700.spec.ts
- docs/changes/FLAKY-WAITS-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
