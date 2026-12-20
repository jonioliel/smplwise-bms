# BACKEND-TEST-APP-CYCLE — Backend tests: free a test application when its test ends, instead of at the next full collection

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
- **R-BACKEND-TEST-APP-CYCLE-1 / AT-BACKEND-TEST-APP-CYCLE-1:** Only if BACKEND-TEST-MEM-LINUX shows that the pile of dead applications weighs more on the test server than on the workstation: the teardown of the app-building fixtures and helpers (make_client, the test worlds) breaks the application's cycle (routes, middleware stack, app state, dependency overrides); the memory probe shows no pile of dead applications; the mixed run's slope falls; test_route_cache.py and the suite still pass; product code unchanged; change note

## Deliverables
- the app-building test fixtures and helpers in smplwise_vms/backend/tests/; docs/changes/BACKEND-TEST-APP-CYCLE.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
