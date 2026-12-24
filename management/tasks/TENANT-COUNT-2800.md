# TENANT-COUNT-2800 — A person who holds several units is counted once on a floor, in the building and in a search

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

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
- **R-TENANT-COUNT-2800-1 / AT-TENANT-COUNT-2800-1:** Somebody with two units on one floor and one on another is one person on each floor and one in the building; A unit still shows everybody who is in it; One function on the server counts; no screen adds up the counts of the units

## Deliverables
- smplwise_vms/backend/smplwise/services/tenants/store.py
- frontend/src/tenants/residents-logic.ts
- docs/changes/TENANT-COUNT-2800.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
