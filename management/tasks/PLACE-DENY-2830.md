# PLACE-DENY-2830 — A deny on a place, for a holder of the whole installation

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
- **R-PLACE-DENY-2830-1 / AT-PLACE-DENY-2830-1:** The rules of a block by floor, building and site are the same on every screen and when devices, the alarm and screens are operated. The block applies to everything in this place. A device whose location is not recorded in the system is not blocked.

## Deliverables
- docs/changes/PLACE-DENY-2830.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
