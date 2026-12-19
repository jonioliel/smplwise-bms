# FLAKE-TICKETS-CAL-2730 — evidence-tickets-calendar.spec.ts:47 [mobile] is quarantined as flaky: find the root cause, fix it and lift the quarantine before 2026-12-25

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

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
- **R-FLAKE-TICKETS-CAL-2730-1 / AT-FLAKE-TICKETS-CAL-2730-1:** The quarantined test passes 20 runs in a row on the phone project without retries, the quarantine entry is removed, and the cause is written in the change note (a product bug gets its own red test first). Target 2.73.

## Deliverables
- A branch of its own, the root fix, the quarantine entry removed, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
