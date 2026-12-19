# TENANTS-FORMER-RESIDENT-UI-2730 — Tenant Relations: the management screen can file a copy or erase request for a former resident

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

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
- **R-TENANTS-FORMER-RESIDENT-UI-2730-1 / AT-TENANTS-FORMER-RESIDENT-UI-2730-1:** In the privacy requests screen the manager can pick a former resident (a removed card not yet purged) and file a copy or erase request on their behalf, using the API that already accepts such a card; the list shows the card as former; no wait and no notice, as in the API. Evidence at three sizes. Target 2.73.

## Deliverables
- A branch on top of TENANTS-PRIVACY-DEPARTED-2730, the screen change, unit and evidence tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
