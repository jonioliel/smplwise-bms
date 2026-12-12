# GATE-FLAKES-2640 — Gate flakes: the repeat offenders of the 2.59-2.63 gates fixed at the cause (2.63.x row)

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P2 | **Status:** REVIEW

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
- **R-GATE-FLAKES-2640-1 / AT-GATE-FLAKES-2640-1:** The top repeat offenders of the release gates 2590r1-2630r3 and the nightlies 27.11-12.12 are fixed at their cause, one commit each, test code only: the presence write-lock test no longer inherits UnifiedPush from an environment variable an earlier test leaked; the gate_speed plan test compares v1 and v2 under a pinned runner-sized memory budget; the tempreport audit check ignores the number's digits inside random ids; the Ink / Sign notice-board test waits for each turn to settle instead of 1.5 s; the dark notice-board pixel specs pin the performance tier so the PERF-2490 idle probe layer is never in the shot (also PIXEL-NOTICE-DARK-2631; 12 Linux baselines need the train's runner refresh). Table, causes, stress runs and what was not reproduced: docs/changes/GATE-FLAKES-2640.md; target the 2.63.x train.

## Deliverables
- Branch pilot/GATE-FLAKES-2640, change note docs/changes/GATE-FLAKES-2640.md, tests (test code only)

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
