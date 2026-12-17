# TICKETS-NOSCROLL-FLAKE-2670 — The tickets board at 1440x900 scrolled once in the 2.66 gate (layout-noscroll-1366.spec.ts:129): investigated, not reproduced; the spec's settle hardened

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V1 | **Priority:** P3 | **Status:** DONE

**Owner role:** qa | **Hardware:** False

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
- **R-TICKETS-NOSCROLL-FLAKE-2670-1 / AT-TICKETS-NOSCROLL-FLAKE-2670-1:** The intermittent vertical scroll of the tickets board at 1440x900 seen once in the 2.66 gate (run2660r3) is investigated under load; when it is not reproduced and no product defect is found, the spec's settle wait is hardened (a 20 s ceiling, measured twice, the worse counting) and the row closes as not reproduced; it reopens on the next failure with the spec's printed 'bad' line.

## Deliverables
- FLAKES-2700 section 4 (branch pilot/FLAKES-2700, code 83f2ad264), frontend/tests/layout-noscroll-1366.spec.ts

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
