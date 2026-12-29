# EMERGENCY-NEVER-WAITS-2850 — An emergency and disarming wait for nothing

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-EMERGENCY-NEVER-WAITS-2850-1 / AT-EMERGENCY-NEVER-WAITS-2850-1:** An emergency announcement, an emergency of the doors and disarming wait for nothing

## Deliverables
- docs/changes/EMERGENCY-NEVER-WAITS-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
