# METERS-EASY-CONNECT-2780 — Many electricity meters connected in one action, SATEC meters included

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
- **R-METERS-EASY-CONNECT-2780-1 / AT-METERS-EASY-CONNECT-2780-1:** The wizard finds the meters of the infrastructure, proposes a name, a floor and a unit, and connects them together; one that fails does not stop the others; A transformer ratio is applied once, also to a number a person types from the face of the meter; with ratio 1 nothing changes; A main meter is not counted twice in the totals; A meter that reports in mWh is refused with the reason

## Deliverables
- docs/changes/METERS-EASY-CONNECT-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
