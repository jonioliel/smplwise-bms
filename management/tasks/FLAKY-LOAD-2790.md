# FLAKY-LOAD-2790 — Tests that fail only on a busy server: the cause of each, and the app's own files no longer wait for their stored copy

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** FLAKY-CAPTURE-SCREENSHOT-2490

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
- **R-FLAKY-LOAD-2790-1 / AT-FLAKY-LOAD-2790-1:** Each failure is made to happen on demand and passes after the fix, or is written down as not reproduced; A slow or full disk does not hold or fail the next screen; Every browser configuration installs the guard of a refused picture; No wait time raised, nothing quarantined

## Deliverables
- frontend/src/pwa/shell-cache.ts
- frontend/src/pwa/sw.ts
- frontend/tests/helpers/load-lab.ts
- docs/changes/FLAKY-LOAD-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
