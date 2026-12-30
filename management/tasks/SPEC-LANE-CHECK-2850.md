# SPEC-LANE-CHECK-2850 — What the full gate of 2.83 said after four hours, said in seconds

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
- **R-SPEC-LANE-CHECK-2850-1 / AT-SPEC-LANE-CHECK-2850-1:** A check that says in seconds which spec the gate would run on the wrong server or on a desktop only. No product code

## Deliverables
- docs/changes/SPEC-LANE-CHECK-2850.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
