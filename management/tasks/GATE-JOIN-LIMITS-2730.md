# GATE-JOIN-LIMITS-2730 — Resident gate joining: one network's share of a building keeps a ten-minute shape, its refusals show in health, and IPv6 joining is counted by a wider prefix

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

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
- **R-GATE-JOIN-LIMITS-2730-1 / AT-GATE-JOIN-LIMITS-2730-1:** With the default settings one client network can start as many pairings on one building in ten minutes as the join setting allows and at most two thirds of the building's hourly window in an hour; a refusal by that share is remembered and counted per building like the network and building windows, and the health line of the residents' gate says in one sentence that one network reached its share and where to raise the limit; IPv6 joining is counted by a wider prefix than today; the change note's sentence about a raised setting is corrected; red tests first, one per point. Target 2.73.

## Deliverables
- A branch on top of GATE-EDGE-VISIBILITY-2730, red tests, the change, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
