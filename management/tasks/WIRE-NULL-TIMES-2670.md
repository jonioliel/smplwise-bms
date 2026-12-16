# WIRE-NULL-TIMES-2670 — Three answers with a time that is null while something is pending (HA entity before its state, a running automation run, a managed WisKey run) and the trace of a running run no longer answers 500

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** PERSON-VALIDUNTIL-2670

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
- **R-WIRE-NULL-TIMES-2670-1 / AT-WIRE-NULL-TIMES-2670-1:** The response models allow null where the route answers null while something is pending: HaEntity state / state_seen_at (an entity listed before any state), the automation runs list and run detail finished_at / duration_ms (a run still going), the managed WisKey job finished_at (and core_gate of the upgrade answer) while it runs; automation_trace._ms no longer crashes (500) on the trace of a running run. Change note docs/changes/WIRE-NULL-TIMES-2670.md.

## Deliverables
- Branch pilot/WIRE-NULL-TIMES-2670, wire models ha / automations / wiskey_managed, services/automation_trace.py, tests/test_wire_null_times_2670.py (new), change note docs/changes/WIRE-NULL-TIMES-2670.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
