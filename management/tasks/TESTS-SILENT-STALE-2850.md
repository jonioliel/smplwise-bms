# TESTS-SILENT-STALE-2850 — Tests only: a date that is counted when the test asks, and no backend test starts in the last seconds of a day

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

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
- **R-TESTS-SILENT-STALE-2850-1 / AT-TESTS-SILENT-STALE-2850-1:** Tests only: a date that is counted when the test asks, and no backend test starts in the last seconds of a day

## Deliverables
- docs/changes/RELEASE-2831-TRAIN.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
