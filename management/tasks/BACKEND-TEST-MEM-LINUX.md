# BACKEND-TEST-MEM-LINUX — Backend tests: measure the memory settings on the test server (MALLOC_ARENA_MAX, trim, collection every test)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-BACKEND-TEST-MEM-LINUX-1 / AT-BACKEND-TEST-MEM-LINUX-1:** On the test server, outside a gate window, the 11 files of the BACKEND-TEST-MEM note run five times (natural, MALLOC_ARENA_MAX=2, SW_MEM_PROBE_TRIM=1, both, SW_MEM_PROBE_GC_EVERY=1) and one balanced shard's file list runs natural against the best setting; the change note holds a table of peak and end RSS and wall time; the decision rule is recorded: a setting that saves at least 20 percent of a shard's growth without wall cost is adopted by GATE-BACKEND-MALLOC

## Deliverables
- the measurement table and the decision in docs/changes/BACKEND-TEST-MEM-LINUX.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
