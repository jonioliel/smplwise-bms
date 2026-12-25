# FLAKY-WAITS-2810 — Three evidence specs wait for the answer and for the centre to stand

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FLAKY-WAITS-2800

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
- **R-FLAKY-WAITS-2810-1 / AT-FLAKY-WAITS-2810-1:** Under the load that provokes the race the old tests fail and the new ones pass; Repeated on a slow page they pass every time; No wait made longer, no check removed, no product code changed

## Deliverables
- frontend/tests/evidence-notifications.spec.ts
- frontend/tests/evidence-tenants-lobby-poster-warning-2750.spec.ts
- frontend/tests/evidence-viewing-report-2640.spec.ts
- docs/changes/FLAKY-WAITS-2810.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
