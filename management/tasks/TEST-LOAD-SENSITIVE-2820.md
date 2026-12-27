# TEST-LOAD-SENSITIVE-2820 — Six tests that failed only under load wait for the event and not for the time

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FLAKY-WAITS-2810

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
- **R-TEST-LOAD-SENSITIVE-2820-1 / AT-TEST-LOAD-SENSITIVE-2820-1:** Each changed test passes every time when it is repeated beside other jobs; No check removed, nothing quarantined, no product code changed

## Deliverables
- smplwise_vms/backend/tests/test_db_gate.py
- frontend/tests/unit-read-back-2780.spec.ts
- frontend/tests/unit-resident-2690.spec.ts
- frontend/tests/unit-arx-resilience-2540.spec.ts
- frontend/tests/elec-existing-abilities-2780.spec.ts
- frontend/tests/pixel-access-status.spec.ts
- docs/changes/TEST-LOAD-SENSITIVE-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
