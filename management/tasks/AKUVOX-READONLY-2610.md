# AKUVOX-READONLY-2610 — An installed Akuvox station, read only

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
- **R-AKUVOX-READONLY-2610-1 / AT-AKUVOX-READONLY-2610-1:** An installed Akuvox station is shown read only through the station capabilities path; change note docs/changes/AKUVOX-READONLY-2610.md. Target 2.61.0; not part of the 2.60 train.

## Deliverables
- Branch pilot/AKUVOX-READONLY-2610 (pushed), change note docs/changes/AKUVOX-READONLY-2610.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
