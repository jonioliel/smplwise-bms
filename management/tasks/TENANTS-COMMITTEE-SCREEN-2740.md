# TENANTS-COMMITTEE-SCREEN-2740 — Tenant Relations 1B: the committee and permissions screen - explicit committee membership per card, device approval for committee mode, the building's committee settings, recent actions

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P1 | **Status:** BACKLOG

**Owner role:** fullstack | **Hardware:** False

**Dependencies:** TENANTS-1B-CR-2740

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
- **R-TENANTS-COMMITTEE-SCREEN-2740-1 / AT-TENANTS-COMMITTEE-SCREEN-2740-1:** New tables for committee membership and approved devices; after the upgrade no card is a member and no device is approved, and a role label grants nothing. A holder of a new committee-management permission on the building enables, suspends and ends a membership (one live membership per card, same building) and approves or revokes a device. A number change, move or removal of the card ends its membership and approvals in the same transaction. New settings with bounds and per-building override. Every action writes an activity row and an audit row. A backup carries memberships but never a device approval. The screen does not scroll on desktop, tablet or phone, also with worst-case data; a switch the user may not change is shown locked. Module off: uniform 404 before any permission check. Change note docs/changes/TENANTS-COMMITTEE-SCREEN-2740.md.

## Deliverables
- A branch of its own, migration, services, routes, screen, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
