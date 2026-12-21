# TENANTS-COMMITTEE-BUILDING-PICKER-2750 — Tenant Relations: a card that is a committee member in more than one building picks the building in committee mode

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P3 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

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
- **R-TENANTS-COMMITTEE-BUILDING-PICKER-2750-1 / AT-TENANTS-COMMITTEE-BUILDING-PICKER-2750-1:** A phone whose card holds committee memberships in two or more buildings sees a building picker in committee mode; every committee request carries the picked building and the server checks the membership in it on every request; one building only shows no picker; a membership that ends drops its building at the next request; red first.

## Deliverables
- Backend and residents' page change, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
