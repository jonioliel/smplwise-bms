# CAL-MINE-SPECS-2580 — Calendar connections hide 'link calendar' on another person's connection; sessions / remote sign-in specs get their own data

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
- **R-CAL-MINE-SPECS-2580-1 / AT-CAL-MINE-SPECS-2580-1:** Calendar connections hide 'link calendar' on another person's connection; sessions / remote sign-in specs get their own data; merged into the 2.58.0 train, change note docs/changes/CAL-MINE-SPECS-2580.md.

## Deliverables
- Branch pilot/CAL-MINE-SPECS-2580, change note docs/changes/CAL-MINE-SPECS-2580.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
