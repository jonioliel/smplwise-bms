# PAGE-ACCESS-2770 — Page access and recorder access per user and role: the server (contract, storage, enforcement) and the approved mockup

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
- **R-PAGE-ACCESS-2770-1 / AT-PAGE-ACCESS-2770-1:** The choice of a user or a role closes pages, routes, recorders and cameras on the server; it only narrows; a system administrator is never limited; a person without a choice gets what he had; Every permission and every API route is owned by a page or named as common

## Deliverables
- smplwise_vms/backend/smplwise/page_catalogue.json
- smplwise_vms/backend/smplwise/page_routes.json
- smplwise_vms/backend/smplwise/services/page_access.py
- docs/changes/PAGE-ACCESS-2770-CONTRACT.md

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
