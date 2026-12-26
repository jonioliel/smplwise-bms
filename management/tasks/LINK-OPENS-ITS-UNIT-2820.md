# LINK-OPENS-ITS-UNIT-2820 — A link to a unit opens that unit, and reads nobody else

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-LINK-OPENS-ITS-UNIT-2820-1 / AT-LINK-OPENS-ITS-UNIT-2820-1:** A link from a customer's card to a unit opens that unit at once. Before, the first unit of the building opened for a moment, with the card of another resident. When the unit or the resident of the link is no longer there, the screen says so and opens nobody else instead.

## Deliverables
- docs/changes/LINK-OPENS-ITS-UNIT-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
