# GATE-BACKEND-MALLOC — Release gate: the backend shards run with the allocator setting chosen by the measurement

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** engineering | **Hardware:** False

**Dependencies:** BACKEND-TEST-MEM-LINUX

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
- **R-GATE-BACKEND-MALLOC-1 / AT-GATE-BACKEND-MALLOC-1:** The chosen allocator setting is put into the environment of the gate's backend command in scripts/gate/release_gate.py (gate only, no product change); GATE_MEM_BACKEND_GROWTH_MB (7,500) and GATE_MEM_SHARD_BASE_MB (500) are recalibrated from the next gate's shard peaks; the selftest covers the environment; change note

## Deliverables
- scripts/gate/release_gate.py and its selftest; docs/changes/GATE-BACKEND-MALLOC.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
