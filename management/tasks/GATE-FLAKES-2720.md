# GATE-FLAKES-2720 — Full-gate flakes seen in the 2.70 and 2.71 full runs: stabilise each one or quarantine it with a ticket

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-GATE-FLAKES-2720-1 / AT-GATE-FLAKES-2720-1:** Each test that flickered in the full runs of 2.70 and 2.71 is either fixed at its root cause (no retry-only masking) or quarantined with a ticket, an owner and an expiry date; the list of tests comes from the recorded gate runs; targeted re-runs of every touched test pass repeatedly; no product behaviour changes.

## Deliverables
- A branch of its own, the list of flaky tests with the decision per test, the fixes or quarantine entries, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
