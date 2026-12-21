# GATE-FLAKY-CD4-2750 — Gate: make test_fix_cd4_2572 test_cd4_06 independent of timing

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
- **R-GATE-FLAKY-CD4-2750-1 / AT-GATE-FLAKY-CD4-2750-1:** tests/test_fix_cd4_2572.py::test_cd4_06 no longer depends on 0.2 s sleeps and a worker thread's timing: it waits on an explicit event or a fake clock, passes 50 of 50 runs in one process and under the recycled runner, and still fails on the behaviour it guards (mutant); change note

## Deliverables
- smplwise_vms/backend/tests/test_fix_cd4_2572.py; docs/changes/GATE-FLAKY-CD4-2750.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
