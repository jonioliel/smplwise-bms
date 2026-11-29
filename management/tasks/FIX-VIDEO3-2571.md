# FIX-VIDEO3-2571 — Third deep review video fixes VD3-05, 06, 08, 09: recording windows split at the clock change, export evidence marks, NVR reboot / disk check hold, unknown settings change settled by a read, multimedia lost answer unknown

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
- **R-FIX-VIDEO3-2571-1 / AT-FIX-VIDEO3-2571-1:** Third deep review video fixes VD3-05, 06, 08, 09: recording windows split at the clock change, export evidence marks, NVR reboot / disk check hold, unknown settings change settled by a read, multimedia lost answer unknown; merged into the 2.57.0 train, change note docs/changes/FIX-VIDEO3-2571.md.

## Deliverables
- Branch pilot/FIX-VIDEO3-2571, change note docs/changes/FIX-VIDEO3-2571.md, tests

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
