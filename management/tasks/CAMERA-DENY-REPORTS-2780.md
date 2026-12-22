# CAMERA-DENY-REPORTS-2780 — The pages of the whole installation follow a deny on a camera

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** REVIEW

**Owner role:** backend | **Hardware:** False

**Dependencies:** PAGE-ACCESS-2770-SWEEP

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
- **R-CAMERA-DENY-REPORTS-2780-1 / AT-CAMERA-DENY-REPORTS-2780-1:** A page whose permission is held over the installation names no camera that a deny or a recorder choice closes to the reader; A save by a person who was not shown a camera leaves it as it was; The hand-over document says in one sentence that it is partial when something was left out; Whoever has no deny and no choice, and a system administrator, reads exactly what he had

## Deliverables
- smplwise_vms/backend/smplwise/services/page_sources.py
- smplwise_vms/backend/smplwise/services/closed_names.py
- docs/changes/CAMERA-DENY-REPORTS-2780.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
