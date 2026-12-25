# INTAKE-URGENT-RINGS-2811 — An urgent request that waits for approval rings in the quiet hours

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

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
- **R-INTAKE-URGENT-RINGS-2811-1 / AT-INTAKE-URGENT-RINGS-2811-1:** An urgent report that waits for approval rings in the quiet hours too. Until now such a report did not ring at night. It goes to the system administrator, as before.

## Deliverables
- docs/changes/INTAKE-URGENT-RINGS-2811.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
