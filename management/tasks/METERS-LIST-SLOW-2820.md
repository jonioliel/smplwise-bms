# METERS-LIST-SLOW-2820 — The meters lists are drawn when the meters came, and say what is still missing

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** REVIEW

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TEST-LOAD-SENSITIVE-2820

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
- **R-METERS-LIST-SLOW-2820-1 / AT-METERS-LIST-SLOW-2820-1:** A read of the floors, the month or the alerts that never answers does not hold the list; What is not known is a sign of loading or of failure, never 0, a dash or an empty list; Try again opens a new read; More than 50 meters have the number of their month

## Deliverables
- frontend/src/components/late-read.ts
- frontend/src/api/electricity-meters.ts
- frontend/src/api/water.ts
- frontend/src/screens/meters-page-base.ts
- frontend/src/screens/water/page-meters.ts
- smplwise_vms/backend/smplwise/services/meter_totals.py
- frontend/tests/meters-list-slow-2820.spec.ts
- docs/changes/METERS-LIST-SLOW-2820.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
