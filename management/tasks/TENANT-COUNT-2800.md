# TENANT-COUNT-2800 — A resident of several units is counted once in every sum of the building tree

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760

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
- **R-TENANT-COUNT-2800-1 / AT-TENANT-COUNT-2800-1:** In every level that shows a sum (floor, wing, building, site) a resident with several units is counted once; A person with two units on two floors is 1 on each floor and 1 in the building; The same calculation on every screen that shows the sum

## Deliverables
- docs/changes/TENANT-COUNT-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
