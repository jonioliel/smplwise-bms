# ANNOUNCE-TARGET-2790 — What a person chose does not change under the finger, and a door question says which door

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
- **R-ANNOUNCE-TARGET-2790-1 / AT-ANNOUNCE-TARGET-2790-1:** The targets of the announcement dialog keep their places and their identity while it is open; a target that goes away is not replaced; An announcement to more than one station is confirmed by the target's name and the number of stations, and goes to exactly those; Every screen that opens a door says which door, on the button and in the question, whenever the station has more than one, in the same words

## Deliverables
- frontend/src/access-control/door-question.ts
- frontend/src/screens/wiskey-stations-logic.ts
- docs/changes/ANNOUNCE-TARGET-2790.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
