# MODULE-HEALTH-2610 — A health page per module, the start-up times kept, the Home Assistant components we depend on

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
- **R-MODULE-HEALTH-2610-1 / AT-MODULE-HEALTH-2610-1:** A health page per module, the start-up times kept, the Home Assistant components we depend on; merged into the 2.60.0 train (release/2600-all), change note docs/changes/MODULE-HEALTH-2610.md.

## Deliverables
- Branch pilot/MODULE-HEALTH-2610, change note docs/changes/MODULE-HEALTH-2610.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
