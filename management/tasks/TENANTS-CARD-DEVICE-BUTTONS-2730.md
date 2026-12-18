# TENANTS-CARD-DEVICE-BUTTONS-2730 — Tenant Relations: two buttons on the resident card of the management screen - approve a device that waits for approval, and cancel the hold of a number that was put on hold

> Generated card. Edit management/tasks.json, then run this script with --write.

**Phase:** V2 | **Priority:** P2 | **Status:** BACKLOG

**Owner role:** frontend | **Hardware:** False

**Dependencies:** TENANTS-PRIVACY-ON-BEHALF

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
- **R-TENANTS-CARD-DEVICE-BUTTONS-2730-1 / AT-TENANTS-CARD-DEVICE-BUTTONS-2730-1:** The resident card on the management screen shows an 'approve device' button for a device that waits for approval and a 'cancel hold' button for a number that was put on hold. The server already supports both operations, so only the buttons and their wiring are missing; each button shows only for a holder of the matching permission, confirms the result, and handles refusals; Hebrew and English, no scrolling on desktop, tablet or phone; tests for both buttons, including refusal and a user without the permission.

## Deliverables
- A small frontend branch of its own, tests, change note

## Guardrails
Read AGENTS.md and the linked master chapters. Inspect legacy code before replacement. No production configuration writes, physical commands, spending, or claims of passing unrun tests. Record commit, environment, commands and evidence.
