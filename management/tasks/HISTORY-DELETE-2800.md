# HISTORY-DELETE-2800 — What is past its time is deleted a little at every pass

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** backend | **Hardware:** False

**Dependencies:** HISTORY-SIZE-2790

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
- **R-HISTORY-DELETE-2800-1 / AT-HISTORY-DELETE-2800-1:** The state history, the audit log, the events and the device activity are deleted in short transactions, a share at every pass, and the rest goes at the next passes; A pass with nothing old does not take the write lock; A row that is not past its time is never deleted

## Deliverables
- smplwise_vms/backend/smplwise/services/janitors.py
- scripts/measure_old_rows.py
- docs/changes/HISTORY-DELETE-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
