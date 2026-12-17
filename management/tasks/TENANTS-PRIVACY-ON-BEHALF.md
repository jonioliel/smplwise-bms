# TENANTS-PRIVACY-ON-BEHALF — Tenant Relations: an operator screen to record a privacy request (a copy or erasure) on behalf of a resident

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-PRIVACY-2690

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
- **R-TENANTS-PRIVACY-ON-BEHALF-1 / AT-TENANTS-PRIVACY-ON-BEHALF-1:** A holder of tenants.manage records a resident's request for a copy or for erasure from the privacy tab (the server route already exists; the client call recordRequest was removed in 2.69 because no screen used it); the request follows the existing rules (one open request per card and kind, a request the same user recorded is handled by another manager), Hebrew and English, no scrolling.

## Deliverables
- Branch pilot/TENANTS-PRIVACY-ON-BEHALF, the privacy tab, its unit and evidence specs, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
