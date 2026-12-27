# BILL-REMOVED-NEIGHBOUR-2820 — What a neighbour on the same meter took off is not off my bills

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
- **R-BILL-REMOVED-NEIGHBOUR-2820-1 / AT-BILL-REMOVED-NEIGHBOUR-2820-1:** When two customers share a meter, what was taken off the bill of one no longer counts as taken off the bill of the other.

## Deliverables
- docs/changes/BILL-REMOVED-NEIGHBOUR-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
